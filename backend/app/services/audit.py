from typing import Optional
from sqlalchemy.orm import Session
from app.models.models import AuditLog, User


def log_action(
    db: Session,
    user: User,
    action: str,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
):
    """Record an action in the audit log. Call after every write operation."""
    log = AuditLog(
        firm_id=user.firm_id,
        user_id=user.id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        ip_address=ip_address,
    )
    db.add(log)
    db.commit()
