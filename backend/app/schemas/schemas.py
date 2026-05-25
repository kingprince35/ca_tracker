from datetime import datetime
from typing import List, Optional
from decimal import Decimal

from pydantic import BaseModel, EmailStr, field_validator

from app.models.models import (
    UserRole, ClientStatus, ComplianceStatus,
    TaskStatus, TaskPriority, QueryStatus,
)


# ── Auth ───────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    firm_name: str
    name: str
    email: EmailStr
    password: str
    registration_code: str = ""

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


# ── Firm ───────────────────────────────────────────────────────────────────────

class FirmCreate(BaseModel):
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = None
    membership_no: Optional[str] = None


class FirmUpdate(FirmCreate):
    name: Optional[str] = None


class FirmOut(BaseModel):
    id: int
    name: str
    address: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    website: Optional[str]
    membership_no: Optional[str]
    is_active: bool

    model_config = {"from_attributes": True}


# ── User ───────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: UserRole = UserRole.staff
    phone: Optional[str] = None

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    firm_id: int
    name: str
    email: str
    role: UserRole
    phone: Optional[str]
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Client ─────────────────────────────────────────────────────────────────────

class ClientCreate(BaseModel):
    name: str
    pan: str
    gstin: Optional[str] = None
    business_type: Optional[str] = None
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    assigned_to_id: Optional[int] = None
    status: ClientStatus = ClientStatus.active

    @field_validator("pan")
    @classmethod
    def pan_format(cls, v):
        if not v:
            return v
        v = v.upper().strip()
        if len(v) != 10:
            raise ValueError("PAN must be 10 characters")
        return v

    @field_validator("gstin")
    @classmethod
    def gstin_format(cls, v):
        if not v or not v.strip():
            return None
        v = v.upper().strip()
        if len(v) != 15:
            raise ValueError("GSTIN must be 15 characters")
        return v

    @field_validator("email")
    @classmethod
    def email_empty_to_none(cls, v):
        if not v or not v.strip():
            return None
        return v.strip().lower()


class ClientUpdate(ClientCreate):
    name: Optional[str] = None
    pan: Optional[str] = None


class ClientOut(BaseModel):
    id: int
    firm_id: int
    name: str
    pan: str
    gstin: Optional[str]
    business_type: Optional[str]
    contact_person: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    address: Optional[str]
    city: Optional[str]
    state: Optional[str]
    pincode: Optional[str]
    status: ClientStatus
    assigned_to_id: Optional[int]
    assigned_to: Optional[UserOut]
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Compliance ─────────────────────────────────────────────────────────────────

class ComplianceCreate(BaseModel):
    client_id: int
    compliance_type: str
    period: str
    due_date: datetime
    assigned_to_id: Optional[int] = None
    fees: Optional[Decimal] = Decimal("0")
    remarks: Optional[str] = None
    is_recurring: bool = False
    recurrence_months: Optional[int] = None


class ComplianceUpdate(BaseModel):
    status: Optional[ComplianceStatus] = None
    filing_date: Optional[datetime] = None
    remarks: Optional[str] = None
    fees: Optional[Decimal] = None
    assigned_to_id: Optional[int] = None
    due_date: Optional[datetime] = None


class ComplianceOut(BaseModel):
    id: int
    firm_id: int
    client_id: int
    client: Optional[ClientOut]
    assigned_to_id: Optional[int]
    assigned_to: Optional[UserOut]
    compliance_type: str
    period: str
    due_date: datetime
    filing_date: Optional[datetime]
    status: ComplianceStatus
    remarks: Optional[str]
    fees: Optional[Decimal]
    is_recurring: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Task ───────────────────────────────────────────────────────────────────────

class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    client_id: Optional[int] = None
    assigned_to_id: Optional[int] = None
    priority: TaskPriority = TaskPriority.medium
    due_date: Optional[datetime] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    assigned_to_id: Optional[int] = None
    due_date: Optional[datetime] = None


class TaskOut(BaseModel):
    id: int
    firm_id: int
    client_id: Optional[int]
    client: Optional[ClientOut]
    assigned_to_id: Optional[int]
    assigned_to: Optional[UserOut]
    created_by_id: int
    title: str
    description: Optional[str]
    priority: TaskPriority
    status: TaskStatus
    due_date: Optional[datetime]
    completed_at: Optional[datetime]
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Query ──────────────────────────────────────────────────────────────────────

class QueryCreate(BaseModel):
    client_id: int
    subject: str
    description: str


class QueryReply(BaseModel):
    reply: str


class QueryOut(BaseModel):
    id: int
    firm_id: int
    client_id: int
    client: Optional[ClientOut]
    raised_by_id: int
    raised_by: Optional[UserOut]
    subject: str
    description: str
    reply: Optional[str]
    replied_by_id: Optional[int]
    replied_at: Optional[datetime]
    status: QueryStatus
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Document ───────────────────────────────────────────────────────────────────

class DocumentOut(BaseModel):
    id: int
    client_id: int
    file_name: str
    file_size_kb: Optional[int]
    file_type: Optional[str]
    category: Optional[str]
    description: Optional[str]
    uploaded_by: Optional[UserOut]
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Audit Log ──────────────────────────────────────────────────────────────────

class AuditLogOut(BaseModel):
    id: int
    user: Optional[UserOut]
    action: str
    entity_type: Optional[str]
    entity_id: Optional[int]
    details: Optional[str]
    ip_address: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Dashboard ──────────────────────────────────────────────────────────────────

class DashboardStats(BaseModel):
    total_clients: int
    active_clients: int
    overdue_count: int
    pending_count: int
    completed_this_month: int
    open_tasks: int
    open_queries: int


# ── Pagination ─────────────────────────────────────────────────────────────────

class PaginatedResponse(BaseModel):
    items: list
    total: int
    page: int
    page_size: int
    total_pages: int
