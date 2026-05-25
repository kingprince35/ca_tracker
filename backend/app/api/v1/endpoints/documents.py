import mimetypes
import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.api.v1.deps import get_current_user, require_staff_or_admin

from app.core.config import settings
from app.db.session import get_db
from app.models.models import Client, Document, User, UserRole
from app.schemas.schemas import DocumentOut
from app.services.audit import log_action

router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".xlsx", ".xls", ".csv", ".doc", ".docx", ".zip"}


@router.get("/{client_id}", response_model=list[DocumentOut])
def list_documents(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    client = db.query(Client).filter(
        Client.id == client_id,
        Client.firm_id == current_user.firm_id,
    ).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found.")

    return (
        db.query(Document)
        .options(joinedload(Document.uploaded_by))
        .filter(Document.client_id == client_id)
        .order_by(Document.created_at.desc())
        .all()
    )


@router.post("/{client_id}", response_model=DocumentOut, status_code=201)
async def upload_document(
    client_id: int,
    file: UploadFile = File(...),
    category: str = Form("General"),
    description: str = Form(""),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    client = db.query(Client).filter(
        Client.id == client_id,
        Client.firm_id == current_user.firm_id,
    ).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"File type {ext} is not allowed.")

    content = await file.read()
    size_kb = len(content) // 1024
    if size_kb > settings.MAX_UPLOAD_SIZE_MB * 1024:
        raise HTTPException(status_code=400, detail=f"File exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB} MB.")

    upload_dir = Path(settings.UPLOAD_DIR) / str(current_user.firm_id) / str(client_id)
    upload_dir.mkdir(parents=True, exist_ok=True)

    safe_filename = f"{uuid.uuid4().hex}{ext}"
    file_path = upload_dir / safe_filename
    with open(file_path, "wb") as f:
        f.write(content)

    doc = Document(
        firm_id=current_user.firm_id,
        client_id=client_id,
        uploaded_by_id=current_user.id,
        file_name=file.filename,
        file_path=str(file_path),
        file_size_kb=size_kb,
        file_type=ext.lstrip("."),
        category=category,
        description=description,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    log_action(db, current_user, "upload_document", "document", doc.id, f"Uploaded {file.filename} for {client.name}")
    return doc


@router.delete("/{document_id}", status_code=204)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.firm_id == current_user.firm_id,
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    if os.path.exists(doc.file_path):
        os.remove(doc.file_path)

    db.delete(doc)
    db.commit()


@router.get("/file/{document_id}")
def download_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.firm_id == current_user.firm_id,
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    if not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="File not found on server.")
    mime_type, _ = mimetypes.guess_type(doc.file_name)
    return FileResponse(
        path=doc.file_path,
        filename=doc.file_name,
        media_type=mime_type or "application/octet-stream",
    )
