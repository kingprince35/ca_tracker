from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.api.v1.deps import get_current_user, require_admin, require_staff_or_admin
from app.db.session import get_db
from app.models.models import (
    Client, Compliance, Task, Query as QueryModel, User, UserRole,
    TaskStatus, QueryStatus, ComplianceStatus, AuditLog,
)
from pydantic import BaseModel, field_validator
from app.schemas.schemas import (
    TaskCreate, TaskOut, TaskUpdate,
    QueryCreate, QueryOut, QueryReply,
    UserCreate, UserOut, UserUpdate,
    DashboardStats, PaginatedResponse, AuditLogOut,
)


class AdminPasswordReset(BaseModel):
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_length(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v
from app.core.security import hash_password
from app.services.audit import log_action

# ── Tasks ──────────────────────────────────────────────────────────────────────

tasks_router = APIRouter(prefix="/tasks", tags=["Tasks"])


@tasks_router.get("", response_model=PaginatedResponse)
def list_tasks(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    client_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    query = db.query(Task).options(
        joinedload(Task.client), joinedload(Task.assigned_to)
    ).filter(Task.firm_id == current_user.firm_id)

    if current_user.role == UserRole.staff:
        query = query.filter(Task.assigned_to_id == current_user.id)
    if client_id:
        query = query.filter(Task.client_id == client_id)
    if search:
        query = query.filter(Task.title.ilike(f"%{search}%"))
    if status:
        query = query.filter(Task.status == status)
    if priority:
        query = query.filter(Task.priority == priority)

    total = query.count()
    items = query.order_by(Task.due_date.asc()).offset((page - 1) * page_size).limit(page_size).all()
    return PaginatedResponse(
        items=[TaskOut.model_validate(i) for i in items],
        total=total, page=page, page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@tasks_router.post("", response_model=TaskOut, status_code=201)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    task = Task(**payload.model_dump(), firm_id=current_user.firm_id, created_by_id=current_user.id)
    db.add(task)
    db.commit()
    db.refresh(task)
    log_action(db, current_user, "create_task", "task", task.id, f"Created task: {task.title}")
    return TaskOut.model_validate(task)


@tasks_router.put("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    task = db.query(Task).filter(Task.id == task_id, Task.firm_id == current_user.firm_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if current_user.role == UserRole.staff and task.assigned_to_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only update tasks assigned to you.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    if task.status == TaskStatus.completed and not task.completed_at:
        task.completed_at = datetime.utcnow()
    db.commit()
    db.refresh(task)
    return TaskOut.model_validate(task)


@tasks_router.delete("/{task_id}", status_code=204)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    task = db.query(Task).filter(Task.id == task_id, Task.firm_id == current_user.firm_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()


# ── Queries ────────────────────────────────────────────────────────────────────

queries_router = APIRouter(prefix="/queries", tags=["Queries"])


@queries_router.get("", response_model=PaginatedResponse)
def list_queries(
    status: Optional[str] = Query(None),
    client_id: Optional[int] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(QueryModel).options(
        joinedload(QueryModel.client), joinedload(QueryModel.raised_by)
    ).filter(QueryModel.firm_id == current_user.firm_id)

    if current_user.role == UserRole.client:
        client = db.query(Client).filter(Client.client_user_id == current_user.id).first()
        if client:
            query = query.filter(QueryModel.client_id == client.id)

    if client_id:
        query = query.filter(QueryModel.client_id == client_id)
    if status:
        query = query.filter(QueryModel.status == status)

    total = query.count()
    items = query.order_by(QueryModel.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return PaginatedResponse(
        items=[QueryOut.model_validate(i) for i in items],
        total=total, page=page, page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@queries_router.post("", response_model=QueryOut, status_code=201)
def create_query(
    payload: QueryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = QueryModel(**payload.model_dump(), firm_id=current_user.firm_id, raised_by_id=current_user.id)
    db.add(item)
    db.commit()
    db.refresh(item)
    return QueryOut.model_validate(item)


@queries_router.post("/{query_id}/reply", response_model=QueryOut)
def reply_to_query(
    query_id: int,
    payload: QueryReply,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    item = db.query(QueryModel).filter(
        QueryModel.id == query_id, QueryModel.firm_id == current_user.firm_id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Query not found.")
    item.reply = payload.reply
    item.replied_by_id = current_user.id
    item.replied_at = datetime.utcnow()
    item.status = QueryStatus.replied
    db.commit()
    db.refresh(item)
    return QueryOut.model_validate(item)


@queries_router.post("/{query_id}/resolve", response_model=QueryOut)
def resolve_query(
    query_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    item = db.query(QueryModel).filter(
        QueryModel.id == query_id, QueryModel.firm_id == current_user.firm_id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Query not found.")
    item.status = QueryStatus.resolved
    db.commit()
    db.refresh(item)
    return QueryOut.model_validate(item)


# ── Users ──────────────────────────────────────────────────────────────────────

users_router = APIRouter(prefix="/users", tags=["Team"])


@users_router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return db.query(User).filter(User.firm_id == current_user.firm_id).all()


@users_router.post("", response_model=UserOut, status_code=201)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=400, detail="A user with this email already exists.")

    user = User(
        firm_id=current_user.firm_id,
        name=payload.name,
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        role=payload.role,
        phone=payload.phone,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    log_action(db, current_user, "create_user", "user", user.id, f"Created user: {user.name} ({user.role})")
    return user


@users_router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id, User.firm_id == current_user.firm_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@users_router.post("/{user_id}/reset-password")
def admin_reset_password(
    user_id: int,
    payload: AdminPasswordReset,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id, User.firm_id == current_user.firm_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Use 'Change Password' to update your own password.")
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    log_action(db, current_user, "admin_reset_password", "user", user.id, f"Admin reset password for {user.name}")
    return {"message": f"Password reset successfully for {user.name}."}


@users_router.delete("/{user_id}", status_code=204)
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
    user = db.query(User).filter(User.id == user_id, User.firm_id == current_user.firm_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.is_active = False
    db.commit()


# ── Dashboard ──────────────────────────────────────────────────────────────────

dashboard_router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@dashboard_router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    firm_id = current_user.firm_id
    now = datetime.utcnow()
    first_of_month = now.replace(day=1, hour=0, minute=0, second=0)

    clients_q = db.query(Client).filter(Client.firm_id == firm_id)
    compliance_q = db.query(Compliance).filter(Compliance.firm_id == firm_id)
    tasks_q = db.query(Task).filter(Task.firm_id == firm_id)
    queries_q = db.query(QueryModel).filter(QueryModel.firm_id == firm_id)

    if current_user.role == UserRole.staff:
        compliance_q = compliance_q.filter(Compliance.assigned_to_id == current_user.id)
        tasks_q = tasks_q.filter(Task.assigned_to_id == current_user.id)

    return DashboardStats(
        total_clients=clients_q.count(),
        active_clients=clients_q.filter(Client.status == "Active").count(),
        overdue_count=compliance_q.filter(Compliance.status == ComplianceStatus.overdue).count(),
        pending_count=compliance_q.filter(Compliance.status == ComplianceStatus.pending).count(),
        completed_this_month=compliance_q.filter(
            Compliance.status == ComplianceStatus.completed,
            Compliance.filing_date >= first_of_month,
        ).count(),
        open_tasks=tasks_q.filter(Task.status != TaskStatus.completed).count(),
        open_queries=queries_q.filter(QueryModel.status == QueryStatus.open).count(),
    )


# ── Audit Logs ─────────────────────────────────────────────────────────────────

audit_router = APIRouter(prefix="/audit", tags=["Audit"])


@audit_router.get("", response_model=list[AuditLogOut])
def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return (
        db.query(AuditLog)
        .options(joinedload(AuditLog.user))
        .filter(AuditLog.firm_id == current_user.firm_id)
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
        .all()
    )
