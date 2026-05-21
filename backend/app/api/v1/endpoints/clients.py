from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.api.v1.deps import get_current_user, require_admin, require_staff_or_admin
from app.db.session import get_db
from app.models.models import Client, User, UserRole
from app.schemas.schemas import ClientCreate, ClientOut, ClientUpdate, PaginatedResponse
from app.services.audit import log_action

router = APIRouter(prefix="/clients", tags=["Clients"])


def _get_client_or_404(db: Session, client_id: int, firm_id: int) -> Client:
    client = db.query(Client).filter(
        Client.id == client_id,
        Client.firm_id == firm_id,
    ).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found.")
    return client


@router.get("", response_model=PaginatedResponse)
def list_clients(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Client).options(
        joinedload(Client.assigned_to)
    ).filter(Client.firm_id == current_user.firm_id)

    # Staff sees only their assigned clients; clients see only their own
    if current_user.role == UserRole.staff:
        query = query.filter(Client.assigned_to_id == current_user.id)
    elif current_user.role == UserRole.client:
        query = query.filter(Client.client_user_id == current_user.id)

    if search:
        query = query.filter(
            or_(
                Client.name.ilike(f"%{search}%"),
                Client.pan.ilike(f"%{search}%"),
                Client.gstin.ilike(f"%{search}%"),
                Client.city.ilike(f"%{search}%"),
            )
        )
    if status:
        query = query.filter(Client.status == status)

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    return PaginatedResponse(
        items=[ClientOut.model_validate(c) for c in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("", response_model=ClientOut, status_code=201)
def create_client(
    payload: ClientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    existing = db.query(Client).filter(
        Client.firm_id == current_user.firm_id,
        Client.pan == payload.pan.upper(),
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="A client with this PAN already exists.")

    client = Client(
        **payload.model_dump(),
        firm_id=current_user.firm_id,
    )
    db.add(client)
    db.commit()
    db.refresh(client)
    log_action(db, current_user, "create_client", "client", client.id, f"Created client: {client.name}")
    return ClientOut.model_validate(client)


@router.get("/{client_id}", response_model=ClientOut)
def get_client(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    client = _get_client_or_404(db, client_id, current_user.firm_id)
    return ClientOut.model_validate(client)


@router.put("/{client_id}", response_model=ClientOut)
def update_client(
    client_id: int,
    payload: ClientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    client = _get_client_or_404(db, client_id, current_user.firm_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(client, field, value)
    db.commit()
    db.refresh(client)
    log_action(db, current_user, "update_client", "client", client.id, f"Updated client: {client.name}")
    return ClientOut.model_validate(client)


@router.delete("/{client_id}", status_code=204)
def delete_client(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    client = _get_client_or_404(db, client_id, current_user.firm_id)
    log_action(db, current_user, "delete_client", "client", client.id, f"Deleted client: {client.name}")
    db.delete(client)
    db.commit()
