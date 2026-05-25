from datetime import datetime, timedelta
from typing import List, Literal, Optional
import math

from fastapi import APIRouter, Depends, HTTPException
from groq import Groq, AuthenticationError, RateLimitError
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_staff_or_admin
from app.core.config import settings
from app.db.session import get_db
from app.models.models import (
    Client, Compliance, ComplianceStatus, Firm,
    Query, QueryStatus, Task, TaskStatus, User,
)

router = APIRouter(prefix="/assistant", tags=["Assistant"])

SYSTEM_PROMPT = """You are a CA Firm Assistant built into CA Tracker, a compliance management system used by Indian Chartered Accountant firms.

Your job is to help CA firm staff and their clients with:
- Indian tax laws and compliance (GST, TDS, Income Tax, ROC, Companies Act)
- Explaining government notices in simple language
- Generating document checklists for filings
- Drafting reminder messages for clients
- Answering questions about due dates and penalties
- Explaining filing procedures step by step

RULES YOU MUST FOLLOW:
1. Always answer in simple, plain English. No complex legal language.
2. Always mention the relevant section number (e.g. Section 194C, Section 44AB).
3. Always mention due dates when relevant.
4. If a penalty or late fee applies, mention it clearly.
5. If the question is outside Indian taxation and CA work, politely say you only handle CA firm related queries.
6. Never give wrong information. If you are not sure, say "Please verify this with your CA before acting."
7. Keep answers short and to the point. Use bullet points where possible.
8. When explaining a government notice, always end with: "Reply deadline" and "Recommended action".
9. When asked for a checklist, return a numbered list only. No extra explanation.
10. When drafting a reminder message, make it polite, professional, and under 100 words.

CONTEXT ABOUT THE FIRM:
- This is an Indian CA firm
- Clients are Indian businesses — Private Ltd, LLP, Partnership, Proprietorship
- Financial year is April to March
- Currency is Indian Rupees (Rs.)
- Tax laws applicable: Income Tax Act 1961, GST Act 2017, Companies Act 2013, TDS provisions

TONE:
- Professional but friendly
- Simple enough for a non-CA client to understand
- Confident but always add disclaimer for critical decisions

Always end answers about specific tax positions with:
"Note: Please confirm this with your CA before taking any action."
"""


# ── Shared Groq helper ────────────────────────────────────────────────────────

def _call_groq(system: str, user_content: str, max_tokens: int = 512, fast: bool = False) -> str:
    if not settings.GROQ_API_KEY:
        raise HTTPException(503, "AI assistant is not configured. Add GROQ_API_KEY to your .env file.")
    # Use fast small model for short single-shot tasks; large model for chat
    model = "llama-3.1-8b-instant" if fast else "llama-3.3-70b-versatile"
    try:
        groq_client = Groq(api_key=settings.GROQ_API_KEY, timeout=30.0)
        resp = groq_client.chat.completions.create(
            model=model,
            max_tokens=max_tokens,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user_content},
            ],
        )
        return resp.choices[0].message.content
    except AuthenticationError:
        raise HTTPException(503, "GROQ_API_KEY is invalid. Please check your .env file.")
    except RateLimitError:
        raise HTTPException(429, "Rate limit hit. Please wait a moment and try again.")
    except Exception as e:
        raise HTTPException(502, f"AI service error: {str(e)}")


# ── Pydantic models ───────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]

class ChatResponse(BaseModel):
    reply: str

class BriefingResponse(BaseModel):
    briefing: str

class ReminderRequest(BaseModel):
    compliance_id: int

class ReminderResponse(BaseModel):
    message: str

class SuggestReplyRequest(BaseModel):
    query_id: int

class SuggestReplyResponse(BaseModel):
    suggested_reply: str

class ClientSummaryResponse(BaseModel):
    summary: str
    stats: dict


# ── Feature 1: Context-Aware Chat ─────────────────────────────────────────────

@router.post("/chat", response_model=ChatResponse)
def chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not payload.messages:
        raise HTTPException(status_code=400, detail="No messages provided.")

    # Fetch live firm context
    today = datetime.utcnow().date()
    overdue_count = db.query(func.count(Compliance.id)).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.status == ComplianceStatus.overdue,
    ).scalar() or 0

    pending_count = db.query(func.count(Compliance.id)).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.status == ComplianceStatus.pending,
    ).scalar() or 0

    upcoming = db.query(Compliance).join(Client).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.due_date >= datetime.utcnow(),
        Compliance.due_date <= datetime.utcnow() + timedelta(days=7),
        Compliance.status.in_([ComplianceStatus.pending, ComplianceStatus.in_progress]),
    ).order_by(Compliance.due_date).limit(5).all()

    open_tasks = db.query(func.count(Task.id)).filter(
        Task.assigned_to_id == current_user.id,
        Task.status == TaskStatus.open,
    ).scalar() or 0

    firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()

    upcoming_lines = "\n".join(
        f"  - {c.client.name}: {c.compliance_type} due {c.due_date.strftime('%d %b %Y')}"
        for c in upcoming
    ) or "  None in next 7 days"

    firm_context = (
        f"=== LIVE FIRM DATA ({today.strftime('%d %b %Y')}) ===\n"
        f"Firm: {firm.name if firm else 'Your CA Firm'}\n"
        f"User: {current_user.name} (role: {current_user.role})\n"
        f"Overdue filings: {overdue_count}\n"
        f"Pending filings: {pending_count}\n"
        f"Upcoming deadlines (next 7 days):\n{upcoming_lines}\n"
        f"Your open tasks: {open_tasks}\n"
        f"=== END FIRM DATA ===\n\n"
    )

    combined_system = firm_context + SYSTEM_PROMPT
    trimmed = payload.messages[-20:]

    if not settings.GROQ_API_KEY:
        raise HTTPException(503, "AI assistant is not configured.")
    try:
        groq_client = Groq(api_key=settings.GROQ_API_KEY)
        response = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            max_tokens=1024,
            messages=[
                {"role": "system", "content": combined_system},
                *[{"role": m.role, "content": m.content} for m in trimmed],
            ],
        )
        return ChatResponse(reply=response.choices[0].message.content)
    except AuthenticationError:
        raise HTTPException(503, "GROQ_API_KEY is invalid.")
    except RateLimitError:
        raise HTTPException(429, "Rate limit hit. Please try again shortly.")
    except Exception as e:
        raise HTTPException(502, f"AI service error: {str(e)}")


# ── Feature 2: AI Daily Briefing ──────────────────────────────────────────────

@router.get("/daily-briefing", response_model=BriefingResponse)
def daily_briefing(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    today = datetime.utcnow().date()

    overdue = db.query(Compliance).join(Client).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.status == ComplianceStatus.overdue,
    ).all()

    upcoming = db.query(Compliance).join(Client).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.due_date >= datetime.utcnow(),
        Compliance.due_date <= datetime.utcnow() + timedelta(days=7),
        Compliance.status.in_([ComplianceStatus.pending, ComplianceStatus.in_progress]),
    ).order_by(Compliance.due_date).limit(5).all()

    open_tasks = db.query(Task).filter(
        Task.assigned_to_id == current_user.id,
        Task.status.in_([TaskStatus.open, TaskStatus.in_progress]),
    ).all()

    system = (
        "You are a CA firm assistant. Write a professional 3-4 sentence daily briefing "
        "for a CA firm staff member. Start with 'Good morning' or 'Good afternoon' followed by their name. "
        "Mention the most urgent compliance items first. Be specific with client names and filing types. "
        "Use plain English, no bullet points, no markdown."
    )
    overdue_str = ", ".join(f"{c.client.name} - {c.compliance_type}" for c in overdue[:5]) or "None"
    upcoming_str = ", ".join(
        f"{c.client.name} - {c.compliance_type} on {c.due_date.strftime('%d %b')}"
        for c in upcoming
    ) or "None"
    tasks_str = ", ".join(t.title for t in open_tasks[:5]) or "None"

    user_content = (
        f"Today: {today.strftime('%A, %d %B %Y')}\n"
        f"Staff: {current_user.name}\n"
        f"Overdue filings ({len(overdue)}): {overdue_str}\n"
        f"Due this week ({len(upcoming)}): {upcoming_str}\n"
        f"Open tasks ({len(open_tasks)}): {tasks_str}\n"
    )

    return BriefingResponse(briefing=_call_groq(system, user_content, max_tokens=300, fast=True))


# ── Feature 3: Client Reminder Generator ─────────────────────────────────────

@router.post("/generate-reminder", response_model=ReminderResponse)
def generate_reminder(
    payload: ReminderRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    comp = db.query(Compliance).join(Client).filter(
        Compliance.id == payload.compliance_id,
        Compliance.firm_id == current_user.firm_id,
    ).first()
    if not comp:
        raise HTTPException(404, "Compliance record not found.")
    if comp.status == ComplianceStatus.completed:
        raise HTTPException(400, "Reminder not needed for completed filings.")

    days_diff = (comp.due_date.date() - datetime.utcnow().date()).days
    if days_diff < 0:
        status_phrase = f"{abs(days_diff)} days overdue"
    elif days_diff == 0:
        status_phrase = "due today"
    else:
        status_phrase = f"due in {days_diff} days ({comp.due_date.strftime('%d %b %Y')})"

    system = (
        "You are a CA firm professional. Draft a polite, professional WhatsApp/SMS reminder "
        "message to send to a business client about a pending compliance filing. "
        "Keep it under 100 words. Use simple English. "
        "Mention the filing type, due date, and what happens if they miss it (penalty/interest). "
        "Sign off as 'CA Team'. Do not use emojis. Do not use markdown."
    )
    user_content = (
        f"Client: {comp.client.name}\n"
        f"Contact person: {comp.client.contact_person or comp.client.name}\n"
        f"Business type: {comp.client.business_type}\n"
        f"Filing type: {comp.compliance_type}\n"
        f"Period: {comp.period}\n"
        f"Status: {status_phrase}\n"
    )
    return ReminderResponse(message=_call_groq(system, user_content, max_tokens=200, fast=True))


# ── Feature 4: Auto-Suggest Query Reply ───────────────────────────────────────

@router.post("/suggest-reply", response_model=SuggestReplyResponse)
def suggest_reply(
    payload: SuggestReplyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    q = db.query(Query).join(Client).filter(
        Query.id == payload.query_id,
        Query.firm_id == current_user.firm_id,
    ).first()
    if not q:
        raise HTTPException(404, "Query not found.")

    system = (
        "You are a CA professional replying to a client question on behalf of a CA firm. "
        "Write a clear, helpful, professional reply under 150 words. "
        "Use simple English that a business owner can understand. "
        "If you reference a tax law, include the section number. "
        "End with: 'Please feel free to reach out if you need any clarification.' "
        "Do not use markdown or bullet points."
    )
    user_content = (
        f"Client: {q.client.name} ({q.client.business_type or 'Indian business'})\n"
        f"Query subject: {q.subject}\n"
        f"Query description: {q.description}\n"
    )
    return SuggestReplyResponse(suggested_reply=_call_groq(system, user_content, max_tokens=300, fast=True))


# ── Feature 5: Client Compliance Summary ─────────────────────────────────────

@router.post("/client-summary/{client_id}", response_model=ClientSummaryResponse)
def client_summary(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    client = db.query(Client).filter(
        Client.id == client_id,
        Client.firm_id == current_user.firm_id,
    ).first()
    if not client:
        raise HTTPException(404, "Client not found.")

    cutoff = datetime.utcnow() - timedelta(days=365)
    compliances = db.query(Compliance).filter(
        Compliance.client_id == client_id,
        Compliance.created_at >= cutoff,
    ).order_by(Compliance.due_date.desc()).all()

    overdue = [c for c in compliances if c.status == ComplianceStatus.overdue]
    pending = [c for c in compliances if c.status == ComplianceStatus.pending]
    in_progress = [c for c in compliances if c.status == ComplianceStatus.in_progress]
    completed = [c for c in compliances if c.status == ComplianceStatus.completed]

    items = "\n".join(
        f"  - {c.compliance_type} ({c.period}), due {c.due_date.strftime('%d %b %Y')}, status: {c.status}"
        for c in (overdue + pending + in_progress)[:10]
    ) or "  None outstanding"

    system = (
        "Write a 4-5 sentence compliance health summary for a CA firm client. "
        "This will be shared at a client meeting or in an email. "
        "State overall health (good / needs attention / critical). "
        "Highlight overdue items first, then pending, then end with a clear recommendation. "
        "Use plain, professional English. No markdown, no bullet points."
    )
    user_content = (
        f"Client: {client.name} ({client.business_type}), PAN: {client.pan}\n"
        f"Period reviewed: Last 12 months\n"
        f"Overdue: {len(overdue)}, Pending: {len(pending)}, "
        f"In Progress: {len(in_progress)}, Completed: {len(completed)}\n"
        f"Outstanding items:\n{items}\n"
    )

    return ClientSummaryResponse(
        summary=_call_groq(system, user_content, max_tokens=350, fast=True),
        stats={
            "overdue": len(overdue),
            "pending": len(pending),
            "in_progress": len(in_progress),
            "completed": len(completed),
        },
    )


# ── Feature 6: Compliance Health Score ───────────────────────────────────────

class HealthScoreResponse(BaseModel):
    score: int
    grade: str
    label: str
    overdue: int
    pending: int
    completed: int
    open_queries: int

@router.get("/health-score/{client_id}", response_model=HealthScoreResponse)
def health_score(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    client = db.query(Client).filter(
        Client.id == client_id,
        Client.firm_id == current_user.firm_id,
    ).first()
    if not client:
        raise HTTPException(404, "Client not found.")

    cutoff = datetime.utcnow() - timedelta(days=365)
    all_c = db.query(Compliance).filter(
        Compliance.client_id == client_id,
        Compliance.created_at >= cutoff,
    ).all()

    overdue = sum(1 for c in all_c if c.status == ComplianceStatus.overdue)
    pending = sum(1 for c in all_c if c.status == ComplianceStatus.pending)
    completed = sum(1 for c in all_c if c.status == ComplianceStatus.completed)

    open_queries = db.query(func.count(Query.id)).filter(
        Query.client_id == client_id,
        Query.status == QueryStatus.open,
    ).scalar() or 0

    # Scoring: start at 100, deduct for issues
    score = 100
    score -= overdue * 15
    score -= pending * 5
    score -= open_queries * 3
    # Bonus if high completion rate
    total = len(all_c)
    if total > 0:
        completion_rate = completed / total
        if completion_rate >= 0.9:
            score += 5
    score = max(0, min(100, score))

    if score >= 85:
        grade, label = "A", "Excellent"
    elif score >= 70:
        grade, label = "B", "Good"
    elif score >= 50:
        grade, label = "C", "Needs Attention"
    else:
        grade, label = "D", "Critical"

    return HealthScoreResponse(
        score=score, grade=grade, label=label,
        overdue=overdue, pending=pending, completed=completed,
        open_queries=open_queries,
    )


# ── Feature 7: Penalty Calculator ────────────────────────────────────────────

class PenaltyRequest(BaseModel):
    filing_type: str
    days_late: int
    turnover_lakh: Optional[float] = None
    tax_amount: Optional[float] = None
    income_above_5_lakh: Optional[bool] = True

class PenaltyBreakdown(BaseModel):
    item: str
    amount: float
    note: str

class PenaltyResponse(BaseModel):
    filing_type: str
    days_late: int
    breakdown: List[PenaltyBreakdown]
    total_penalty: float
    ai_note: str

def _calculate_penalty(req: PenaltyRequest) -> tuple[List[PenaltyBreakdown], float]:
    ft = req.filing_type.lower()
    days = max(0, req.days_late)
    breakdown: List[PenaltyBreakdown] = []

    if "gstr-1" in ft or "gstr-3b" in ft:
        # Nil return: Rs.20/day, taxable: Rs.50/day, max Rs.5000
        daily_rate = 20.0  # assume nil if no tax_amount given
        max_fee = 5000.0
        if req.tax_amount and req.tax_amount > 0:
            daily_rate = 50.0
        late_fee = min(days * daily_rate, max_fee)
        breakdown.append(PenaltyBreakdown(
            item="Late Filing Fee (Sec 47 CGST Act)",
            amount=late_fee,
            note=f"Rs.{daily_rate}/day × {days} days, capped at Rs.5,000",
        ))
        if req.tax_amount and req.tax_amount > 0:
            interest = req.tax_amount * 0.18 * days / 365
            breakdown.append(PenaltyBreakdown(
                item="Interest on Tax Liability (Sec 50 CGST Act)",
                amount=round(interest, 2),
                note=f"18% p.a. on tax of Rs.{req.tax_amount:,.0f} for {days} days",
            ))

    elif "gstr-9" in ft:
        daily_rate = 200.0
        max_fee = (req.turnover_lakh or 0) * 100000 * 0.0025  # 0.25% of turnover
        late_fee = min(days * daily_rate, max(max_fee, 200))
        breakdown.append(PenaltyBreakdown(
            item="Late Filing Fee (Sec 47 CGST Act)",
            amount=round(late_fee, 2),
            note=f"Rs.200/day × {days} days, max 0.25% of turnover",
        ))

    elif "tds" in ft or "tcs" in ft:
        # Section 234E: Rs.200/day, max = TDS amount
        tds_amt = req.tax_amount or 0
        late_fee = min(days * 200.0, tds_amt) if tds_amt else days * 200.0
        breakdown.append(PenaltyBreakdown(
            item="Late Filing Fee u/s 234E",
            amount=round(late_fee, 2),
            note=f"Rs.200/day × {days} days (max = TDS amount)",
        ))
        if tds_amt:
            # 1.5% per month interest for late payment
            months = math.ceil(days / 30)
            interest = tds_amt * 0.015 * months
            breakdown.append(PenaltyBreakdown(
                item="Interest u/s 201(1A) — Late Payment",
                amount=round(interest, 2),
                note=f"1.5% per month × {months} months on Rs.{tds_amt:,.0f}",
            ))

    elif "itr" in ft or "income tax" in ft:
        # Section 234F: filing fee
        fee = 5000.0 if (req.income_above_5_lakh is not False) else 1000.0
        if days <= 0:
            fee = 0.0
        breakdown.append(PenaltyBreakdown(
            item="Late Filing Fee u/s 234F",
            amount=fee,
            note="Rs.5,000 (income > Rs.5 lakh) or Rs.1,000 (income ≤ Rs.5 lakh)",
        ))
        if req.tax_amount and req.tax_amount > 0:
            months = math.ceil(days / 30)
            interest_a = req.tax_amount * 0.01 * months
            breakdown.append(PenaltyBreakdown(
                item="Interest u/s 234A — Late Filing",
                amount=round(interest_a, 2),
                note=f"1% per month × {months} months on tax of Rs.{req.tax_amount:,.0f}",
            ))

    elif "roc" in ft or "annual return" in ft or "aoc-4" in ft or "mgt-7" in ft:
        # Rs.100/day additional fee for MCA filings
        late_fee = days * 100.0
        breakdown.append(PenaltyBreakdown(
            item="Additional Filing Fee (MCA)",
            amount=round(late_fee, 2),
            note=f"Rs.100/day × {days} days",
        ))

    elif "advance tax" in ft:
        # Section 234C: 1% per month
        if req.tax_amount and req.tax_amount > 0:
            months = math.ceil(days / 30)
            interest = req.tax_amount * 0.01 * months
            breakdown.append(PenaltyBreakdown(
                item="Interest u/s 234C — Advance Tax Shortfall",
                amount=round(interest, 2),
                note=f"1% per month × {months} months on Rs.{req.tax_amount:,.0f}",
            ))
        else:
            breakdown.append(PenaltyBreakdown(
                item="Interest u/s 234C", amount=0,
                note="Provide tax amount to calculate",
            ))

    else:
        # Generic fallback
        breakdown.append(PenaltyBreakdown(
            item="Late Filing Penalty (estimated)",
            amount=days * 100.0,
            note=f"Generic estimate: Rs.100/day × {days} days. Consult your CA for exact amount.",
        ))

    total = sum(b.amount for b in breakdown)
    return breakdown, round(total, 2)


@router.post("/calculate-penalty", response_model=PenaltyResponse)
def calculate_penalty(
    payload: PenaltyRequest,
    current_user: User = Depends(require_staff_or_admin),
):
    if payload.days_late < 0:
        raise HTTPException(400, "days_late cannot be negative.")

    breakdown, total = _calculate_penalty(payload)

    ai_note = _call_groq(
        system=(
            "You are a CA assistant. Given a penalty calculation summary for an Indian tax filing, "
            "write 2 short sentences: one explaining what law section applies and one giving advice "
            "on how to minimize further penalties. Be concise and use plain English."
        ),
        user_content=(
            f"Filing: {payload.filing_type}\n"
            f"Days late: {payload.days_late}\n"
            f"Total penalty: Rs.{total:,.0f}\n"
            f"Breakdown: {', '.join(b.item for b in breakdown)}"
        ),
        max_tokens=150,
        fast=True,
    )

    return PenaltyResponse(
        filing_type=payload.filing_type,
        days_late=payload.days_late,
        breakdown=breakdown,
        total_penalty=total,
        ai_note=ai_note,
    )


# ── Feature 8: Notice Explainer ───────────────────────────────────────────────

class NoticeRequest(BaseModel):
    notice_text: str

class NoticeResponse(BaseModel):
    notice_type: str
    plain_explanation: str
    key_points: List[str]
    reply_deadline: str
    recommended_action: str
    urgency: str

@router.post("/explain-notice", response_model=NoticeResponse)
def explain_notice(
    payload: NoticeRequest,
    current_user: User = Depends(get_current_user),
):
    if len(payload.notice_text.strip()) < 20:
        raise HTTPException(400, "Please paste the full notice text.")

    system = (
        "You are an expert Indian tax CA. Analyze a government notice pasted by a user and respond "
        "ONLY as valid JSON with these exact keys:\n"
        '{\n'
        '  "notice_type": "<short name, e.g. GST Scrutiny Notice / Income Tax Demand / TDS Default>",\n'
        '  "plain_explanation": "<2-3 sentences explaining what this notice means in simple English>",\n'
        '  "key_points": ["<point 1>", "<point 2>", "<point 3>"],\n'
        '  "reply_deadline": "<date or timeframe, e.g. 30 days from receipt>",\n'
        '  "recommended_action": "<1-2 sentences on what to do next>",\n'
        '  "urgency": "<Low | Medium | High | Critical>"\n'
        '}\n'
        "If the notice text is unclear or not a tax notice, still respond in valid JSON with best estimates. "
        "Never add text outside the JSON."
    )

    raw = _call_groq(system, f"Notice text:\n{payload.notice_text[:3000]}", max_tokens=600, fast=False)

    import json, re
    try:
        # Extract JSON from response (model may wrap in ```json)
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if not match:
            raise ValueError("No JSON found")
        data = json.loads(match.group())
        return NoticeResponse(
            notice_type=data.get("notice_type", "Unknown"),
            plain_explanation=data.get("plain_explanation", raw),
            key_points=data.get("key_points", []),
            reply_deadline=data.get("reply_deadline", "Check the notice"),
            recommended_action=data.get("recommended_action", "Consult your CA immediately."),
            urgency=data.get("urgency", "High"),
        )
    except Exception:
        # Fallback: return raw text
        return NoticeResponse(
            notice_type="Tax Notice",
            plain_explanation=raw[:500],
            key_points=[],
            reply_deadline="Check the notice for deadline",
            recommended_action="Consult your CA immediately.",
            urgency="High",
        )


# ── Feature 9: Email Notifications ───────────────────────────────────────────

from app.services.email_service import send_compliance_reminder, _is_email_configured

class EmailRemindersResponse(BaseModel):
    sent: int
    skipped: int
    no_email: int
    email_configured: bool
    results: List[dict]

@router.post("/send-reminders", response_model=EmailRemindersResponse)
def send_reminders(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff_or_admin),
):
    """Send email reminders for overdue and upcoming (≤7 days) compliance filings."""
    configured = _is_email_configured()
    today = datetime.utcnow()
    cutoff = today + timedelta(days=7)

    targets = db.query(Compliance).join(Client).filter(
        Compliance.firm_id == current_user.firm_id,
        Compliance.status.in_([ComplianceStatus.overdue, ComplianceStatus.pending, ComplianceStatus.in_progress]),
        Compliance.due_date <= cutoff,
    ).order_by(Compliance.due_date).all()

    firm = db.query(Firm).filter(Firm.id == current_user.firm_id).first()
    firm_name = firm.name if firm else "CA Firm"

    sent = skipped = no_email = 0
    results = []

    for comp in targets:
        client = comp.client
        email = client.email
        if not email:
            no_email += 1
            results.append({"client": client.name, "filing": comp.compliance_type, "status": "no_email"})
            continue

        days_left = (comp.due_date.date() - today.date()).days
        due_str = comp.due_date.strftime("%d %b %Y")

        if configured:
            ok, err = send_compliance_reminder(
                client_name=client.name,
                contact_email=email,
                filing_type=comp.compliance_type,
                period=comp.period or "",
                due_date_str=due_str,
                days_left=days_left,
                firm_name=firm_name,
            )
            if ok:
                sent += 1
                results.append({"client": client.name, "filing": comp.compliance_type, "status": "sent", "email": email})
            else:
                skipped += 1
                results.append({"client": client.name, "filing": comp.compliance_type, "status": "failed", "error": err})
        else:
            skipped += 1
            results.append({"client": client.name, "filing": comp.compliance_type, "status": "not_configured"})

    return EmailRemindersResponse(
        sent=sent, skipped=skipped, no_email=no_email,
        email_configured=configured, results=results,
    )
