import enum
from datetime import datetime

from sqlalchemy import (
    Boolean, Column, DateTime, Enum, ForeignKey,
    Integer, Numeric, String, Text, UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db.session import Base


class UserRole(str, enum.Enum):
    super_admin = "super_admin"
    firm_admin = "firm_admin"
    staff = "staff"
    client = "client"


class ComplianceStatus(str, enum.Enum):
    pending = "Pending"
    in_progress = "In Progress"
    completed = "Completed"
    overdue = "Overdue"


class TaskStatus(str, enum.Enum):
    open = "Open"
    in_progress = "In Progress"
    completed = "Completed"
    cancelled = "Cancelled"


class TaskPriority(str, enum.Enum):
    high = "High"
    medium = "Medium"
    low = "Low"


class QueryStatus(str, enum.Enum):
    open = "Open"
    replied = "Replied"
    resolved = "Resolved"


class ClientStatus(str, enum.Enum):
    active = "Active"
    inactive = "Inactive"


# ── Firm ───────────────────────────────────────────────────────────────────────

class Firm(Base):
    __tablename__ = "firms"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    address = Column(Text)
    phone = Column(String(20))
    email = Column(String(100))
    website = Column(String(200))
    membership_no = Column(String(50))   # ICAI membership number
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="firm")
    clients = relationship("Client", back_populates="firm")


# ── User ───────────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), nullable=False, unique=True, index=True)
    hashed_password = Column(String(200), nullable=False)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.staff)
    phone = Column(String(20))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_login = Column(DateTime)

    firm = relationship("Firm", back_populates="users")
    assigned_clients = relationship("Client", foreign_keys="Client.assigned_to_id", back_populates="assigned_to")
    tasks = relationship("Task", foreign_keys="Task.assigned_to_id", back_populates="assigned_to")
    audit_logs = relationship("AuditLog", back_populates="user")


# ── Client ─────────────────────────────────────────────────────────────────────

class Client(Base):
    __tablename__ = "clients"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    assigned_to_id = Column(Integer, ForeignKey("users.id"), index=True)

    name = Column(String(200), nullable=False)
    pan = Column(String(10), nullable=False)
    gstin = Column(String(15))
    business_type = Column(String(50))   # Private Ltd, LLP, Proprietorship, etc.
    status = Column(Enum(ClientStatus), default=ClientStatus.active)

    contact_person = Column(String(100))
    phone = Column(String(20))
    email = Column(String(100))
    address = Column(Text)
    city = Column(String(100))
    state = Column(String(100))
    pincode = Column(String(10))

    # Login for client portal
    client_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("firm_id", "pan", name="uq_firm_pan"),
    )

    firm = relationship("Firm", back_populates="clients")
    assigned_to = relationship("User", foreign_keys=[assigned_to_id], back_populates="assigned_clients")
    client_user = relationship("User", foreign_keys=[client_user_id])
    compliances = relationship("Compliance", back_populates="client", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="client", cascade="all, delete-orphan")
    queries = relationship("Query", back_populates="client", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="client", cascade="all, delete-orphan")


# ── Compliance ─────────────────────────────────────────────────────────────────

class Compliance(Base):
    __tablename__ = "compliances"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    assigned_to_id = Column(Integer, ForeignKey("users.id"), index=True)

    compliance_type = Column(String(100), nullable=False)
    period = Column(String(50), nullable=False)
    due_date = Column(DateTime, nullable=False)
    filing_date = Column(DateTime)
    status = Column(Enum(ComplianceStatus), default=ComplianceStatus.pending)
    remarks = Column(Text)
    fees = Column(Numeric(12, 2), default=0)

    # Recurring config
    is_recurring = Column(Boolean, default=False)
    recurrence_months = Column(Integer)    # e.g. 1 for monthly, 3 for quarterly

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    client = relationship("Client", back_populates="compliances")
    assigned_to = relationship("User", foreign_keys=[assigned_to_id])


# ── Task ───────────────────────────────────────────────────────────────────────

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=True, index=True)
    assigned_to_id = Column(Integer, ForeignKey("users.id"), index=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    title = Column(String(300), nullable=False)
    description = Column(Text)
    priority = Column(Enum(TaskPriority), default=TaskPriority.medium)
    status = Column(Enum(TaskStatus), default=TaskStatus.open)
    due_date = Column(DateTime)
    completed_at = Column(DateTime)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    client = relationship("Client", back_populates="tasks")
    assigned_to = relationship("User", foreign_keys=[assigned_to_id], back_populates="tasks")
    created_by = relationship("User", foreign_keys=[created_by_id])


# ── Query ──────────────────────────────────────────────────────────────────────

class Query(Base):
    __tablename__ = "queries"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    raised_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    subject = Column(String(300), nullable=False)
    description = Column(Text, nullable=False)
    reply = Column(Text)
    replied_by_id = Column(Integer, ForeignKey("users.id"))
    replied_at = Column(DateTime)
    status = Column(Enum(QueryStatus), default=QueryStatus.open)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    client = relationship("Client", back_populates="queries")
    raised_by = relationship("User", foreign_keys=[raised_by_id])
    replied_by = relationship("User", foreign_keys=[replied_by_id])


# ── Document ───────────────────────────────────────────────────────────────────

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    file_name = Column(String(300), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size_kb = Column(Integer)
    file_type = Column(String(50))
    category = Column(String(100))   # GST, TDS, Income Tax, etc.
    description = Column(Text)

    created_at = Column(DateTime, default=datetime.utcnow)

    client = relationship("Client", back_populates="documents")
    uploaded_by = relationship("User", foreign_keys=[uploaded_by_id])


# ── Audit Log ─────────────────────────────────────────────────────────────────

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    firm_id = Column(Integer, ForeignKey("firms.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True)

    action = Column(String(100), nullable=False)
    entity_type = Column(String(50))
    entity_id = Column(Integer)
    details = Column(Text)
    ip_address = Column(String(45))

    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="audit_logs")
