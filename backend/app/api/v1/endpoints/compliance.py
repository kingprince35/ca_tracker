from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.api.v1.deps import get_current_user, require_admin, require_staff_or_admin
from app.db.session import get_db
from app.models.models import Client, Compliance, User, UserRole, ComplianceStatus
from app.schemas.schemas import ComplianceCreate, ComplianceOut, ComplianceUpdate, PaginatedResponse
from app.services.audit import log_action

router = APIRouter(prefix="/compliance", tags=["Compliance"])


def _get_or_404(db: Session, item_id: int, firm_id: int) -> Compliance:
    item = db.query(Compliance).filter(
        Compliance.id == item_id,
        Compliance.firm_id == firm_id,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Compliance record not found.")
    return item


@router.get("", response_model=PaginatedResponse)
def list_compliance(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    compliance_type: Optional[str] = Query(None),
    client_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Compliance).options(
        joinedload(Compliance.client),
        joinedload(Compliance.assigned_to),
    ).filter(Compliance.firm_id == current_user.firm_id)

    if current_user.role == UserRole.staff:
        query = query.filter(Compliance.assigned_to_id == current_user.id)
    elif current_user.role == UserRole.client:
        client = db.query(Client).filter(Client.client_user_id == current_user.id).first()
        if client:
            query = query.filter(Compliance.client_id == client.id)
        else:
            return PaginatedResponse(items=[], total=0, page=1, page_size=page_size, total_pages=0)

    if client_id:
        query = query.filter(Compliance.client_id == client_id)
    if search:
        query = query.join(Client).filter(
            or_(Client.name.ilike(f"%{search}%"), Compliance.compliance_type.ilike(f"%{search}%"))
        )
    if status:
        query = query.filter(Compliance.status == status)
    if compliance_type:
        query = query.filter(Compliance.compliance_type == compliance_type)

    # Auto-mark overdue (use a plain query without joinedload — bulk UPDATE doesn't support it)
    now = datetime.utcnow()
    db.query(Compliance).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.due_date < now,
        Compliance.status.notin_([ComplianceStatus.completed, ComplianceStatus.overdue]),
    ).update({"status": ComplianceStatus.overdue}, synchronize_session=False)
    db.commit()

    total = query.count()
    items = query.order_by(Compliance.due_date.asc()).offset((page - 1) * page_size).limit(page_size).all()

    return PaginatedResponse(
        items=[ComplianceOut.model_validate(i) for i in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("", response_model=ComplianceOut, status_code=201)
def create_compliance(
    payload: ComplianceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    client = db.query(Client).filter(
        Client.id == payload.client_id,
        Client.firm_id == current_user.firm_id,
    ).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found.")

    item = Compliance(**payload.model_dump(), firm_id=current_user.firm_id)
    db.add(item)
    db.commit()
    db.refresh(item)
    log_action(db, current_user, "create_compliance", "compliance", item.id,
               f"Created {item.compliance_type} for {client.name}")
    return ComplianceOut.model_validate(item)


@router.put("/{item_id}", response_model=ComplianceOut)
def update_compliance(
    item_id: int,
    payload: ComplianceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    item = _get_or_404(db, item_id, current_user.firm_id)

    # Staff can only update status/remarks on assigned items
    if current_user.role == UserRole.staff:
        if item.assigned_to_id != current_user.id:
            raise HTTPException(status_code=403, detail="You can only update compliance assigned to you.")
        allowed = {"status", "remarks", "filing_date"}
        update_data = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if k in allowed}
    else:
        update_data = payload.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(item, field, value)

    if item.status == ComplianceStatus.completed and not item.filing_date:
        item.filing_date = datetime.utcnow()

    db.commit()
    db.refresh(item)
    log_action(db, current_user, "update_compliance", "compliance", item.id, f"Updated status to {item.status}")
    return ComplianceOut.model_validate(item)


@router.delete("/{item_id}", status_code=204)
def delete_compliance(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    item = _get_or_404(db, item_id, current_user.firm_id)
    db.delete(item)
    db.commit()
