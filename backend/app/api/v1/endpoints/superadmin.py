from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.v1.deps import require_super_admin
from app.core.security import hash_password
from app.db.session import get_db
from app.models.models import Client, Compliance, Firm, User, UserRole

router = APIRouter(prefix="/superadmin", tags=["Super Admin"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class CreateFirmRequest(BaseModel):
    firm_name: str
    admin_name: str
    admin_email: EmailStr
    admin_password: str

    @field_validator("admin_password")
    @classmethod
    def password_length(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("firm_name", "admin_name")
    @classmethod
    def not_empty(cls, v):
        if not v.strip():
            raise ValueError("This field cannot be empty")
        return v.strip()


class FirmListItem(BaseModel):
    id: int
    name: str
    is_active: bool
    user_count: int
    client_count: int
    compliance_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class PlatformStats(BaseModel):
    total_firms: int
    active_firms: int
    total_users: int
    total_clients: int
    total_compliances: int


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/stats", response_model=PlatformStats)
def get_platform_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    return PlatformStats(
        total_firms=db.query(func.count(Firm.id)).scalar() or 0,
        active_firms=db.query(func.count(Firm.id)).filter(Firm.is_active == True).scalar() or 0,
        total_users=db.query(func.count(User.id)).scalar() or 0,
        total_clients=db.query(func.count(Client.id)).scalar() or 0,
        total_compliances=db.query(func.count(Compliance.id)).scalar() or 0,
    )


@router.get("/firms", response_model=List[FirmListItem])
def list_firms(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    firms = db.query(Firm).order_by(Firm.created_at.desc()).all()
    result = []
    for firm in firms:
        user_count = db.query(func.count(User.id)).filter(User.firm_id == firm.id).scalar() or 0
        client_count = db.query(func.count(Client.id)).filter(Client.firm_id == firm.id).scalar() or 0
        compliance_count = db.query(func.count(Compliance.id)).filter(Compliance.firm_id == firm.id).scalar() or 0
        result.append(FirmListItem(
            id=firm.id,
            name=firm.name,
            is_active=firm.is_active,
            user_count=user_count,
            client_count=client_count,
            compliance_count=compliance_count,
            created_at=firm.created_at,
        ))
    return result


@router.post("/firms", status_code=201)
def create_firm(
    payload: CreateFirmRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    if db.query(User).filter(User.email == payload.admin_email.lower()).first():
        raise HTTPException(400, "A user with this email already exists.")

    firm = Firm(name=payload.firm_name)
    db.add(firm)
    db.flush()

    admin = User(
        firm_id=firm.id,
        name=payload.admin_name,
        email=payload.admin_email.lower(),
        hashed_password=hash_password(payload.admin_password),
        role=UserRole.firm_admin,
    )
    db.add(admin)
    db.commit()
    db.refresh(firm)

    return {
        "message": f"Firm '{firm.name}' created successfully.",
        "firm_id": firm.id,
        "firm_name": firm.name,
        "admin_email": admin.email,
    }


@router.patch("/firms/{firm_id}/toggle")
def toggle_firm(
    firm_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    firm = db.query(Firm).filter(Firm.id == firm_id).first()
    if not firm:
        raise HTTPException(404, "Firm not found.")

    firm.is_active = not firm.is_active
    # Also deactivate/reactivate all users in that firm
    db.query(User).filter(User.firm_id == firm_id).update(
        {"is_active": firm.is_active}, synchronize_session=False
    )
    db.commit()

    action = "activated" if firm.is_active else "deactivated"
    return {"message": f"Firm '{firm.name}' {action} successfully.", "is_active": firm.is_active}
