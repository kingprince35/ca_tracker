import io
from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.api.v1.deps import require_staff_or_admin
from app.db.session import get_db
from app.models.models import Client, Compliance, User

router = APIRouter(prefix="/export", tags=["Export"])


@router.get("/compliance/excel")
def export_compliance_excel(
    client_id: int = Query(None),
    status: str = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment

    query = db.query(Compliance).options(
        joinedload(Compliance.client)
    ).filter(Compliance.firm_id == current_user.firm_id)

    if client_id:
        query = query.filter(Compliance.client_id == client_id)
    if status:
        query = query.filter(Compliance.status == status)

    records = query.order_by(Compliance.due_date.asc()).all()

    wb = Workbook()
    ws = wb.active
    ws.title = "Compliance Tracker"

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(fill_type="solid", fgColor="185FA5")

    headers = ["Client Name", "PAN", "Compliance Type", "Period", "Due Date", "Filing Date", "Status", "Remarks", "Fees (Rs.)"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")

    for row_num, item in enumerate(records, 2):
        ws.cell(row=row_num, column=1, value=item.client.name if item.client else "")
        ws.cell(row=row_num, column=2, value=item.client.pan if item.client else "")
        ws.cell(row=row_num, column=3, value=item.compliance_type)
        ws.cell(row=row_num, column=4, value=item.period)
        ws.cell(row=row_num, column=5, value=item.due_date.strftime("%d-%m-%Y") if item.due_date else "")
        ws.cell(row=row_num, column=6, value=item.filing_date.strftime("%d-%m-%Y") if item.filing_date else "")
        ws.cell(row=row_num, column=7, value=item.status.value if item.status else "")
        ws.cell(row=row_num, column=8, value=item.remarks or "")
        ws.cell(row=row_num, column=9, value=float(item.fees) if item.fees else 0)

    for col in ws.columns:
        max_len = max(len(str(cell.value or "")) for cell in col)
        ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 40)

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"compliance_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/clients/excel")
def export_clients_excel(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill

    clients = db.query(Client).filter(Client.firm_id == current_user.firm_id).all()

    wb = Workbook()
    ws = wb.active
    ws.title = "Clients"

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(fill_type="solid", fgColor="185FA5")

    headers = ["Name", "PAN", "GSTIN", "Business Type", "Contact Person", "Phone", "Email", "City", "State", "Status"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill

    for row_num, c in enumerate(clients, 2):
        ws.cell(row=row_num, column=1, value=c.name)
        ws.cell(row=row_num, column=2, value=c.pan)
        ws.cell(row=row_num, column=3, value=c.gstin or "")
        ws.cell(row=row_num, column=4, value=c.business_type or "")
        ws.cell(row=row_num, column=5, value=c.contact_person or "")
        ws.cell(row=row_num, column=6, value=c.phone or "")
        ws.cell(row=row_num, column=7, value=c.email or "")
        ws.cell(row=row_num, column=8, value=c.city or "")
        ws.cell(row=row_num, column=9, value=c.state or "")
        ws.cell(row=row_num, column=10, value=c.status.value if c.status else "")

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"clients_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
