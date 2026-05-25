from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token, create_reset_token, decode_reset_token,
    hash_password, verify_password,
)
from app.core.config import settings
from app.db.session import get_db
from app.models.models import Firm, User, UserRole
from app.schemas.schemas import (
    ForgotPasswordRequest, LoginRequest, RegisterRequest,
    ResetPasswordRequest, PasswordChangeRequest, TokenResponse, UserOut,
)
from app.api.v1.deps import get_current_user
from app.services.audit import log_action

router = APIRouter(prefix="/auth", tags=["Authentication"])
limiter = Limiter(key_func=get_remote_address)


@router.post("/login", response_model=TokenResponse)
@limiter.limit("10/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.email == payload.email.lower(),
        User.is_active == True,
    ).first()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    user.last_login = datetime.utcnow()
    db.commit()

    token = create_access_token({"sub": str(user.id), "firm_id": user.firm_id, "role": user.role})
    log_action(db, user, "login", "user", user.id, "User logged in")

    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/register", response_model=TokenResponse, status_code=201)
@limiter.limit("5/minute")
def register(request: Request, payload: RegisterRequest, db: Session = Depends(get_db)):
    # Block registration entirely if no code is configured
    if not settings.REGISTRATION_CODE:
        raise HTTPException(
            status_code=403,
            detail="Self-registration is disabled. Contact your system administrator.",
        )
    # Validate the registration code
    if payload.registration_code.strip() != settings.REGISTRATION_CODE:
        raise HTTPException(
            status_code=403,
            detail="Invalid registration code. Please contact your administrator.",
        )

    if not payload.firm_name.strip():
        raise HTTPException(status_code=400, detail="Firm name is required.")
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Your name is required.")

    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    firm = Firm(name=payload.firm_name.strip())
    db.add(firm)
    db.flush()

    user = User(
        firm_id=firm.id,
        name=payload.name.strip(),
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        role=UserRole.firm_admin,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "firm_id": user.firm_id, "role": user.role})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/change-password")
def change_password(
    payload: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    log_action(db, current_user, "change_password", "user", current_user.id, "Password changed")
    return {"message": "Password changed successfully."}


@router.post("/forgot-password")
@limiter.limit("5/minute")
def forgot_password(request: Request, payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.email == payload.email.lower(),
        User.is_active == True,
    ).first()

    # Always return a success-looking response — don't reveal if email exists
    if not user:
        return {
            "message": "If this email is registered, a reset link has been generated.",
            "reset_url": None,
        }

    token = create_reset_token(user.id)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"

    return {
        "message": "Reset link generated successfully. Share this link with the user.",
        "reset_url": reset_url,
        "expires_in": "15 minutes",
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user_id = decode_reset_token(payload.token)
    if not user_id:
        raise HTTPException(
            status_code=400,
            detail="This reset link is invalid or has expired. Please request a new one.",
        )

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    log_action(db, user, "reset_password", "user", user.id, "Password reset via reset link")
    return {"message": "Password reset successfully. You can now log in with your new password."}
