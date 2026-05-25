"""Email service for sending compliance reminders and notifications."""
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional

from app.core.config import settings

logger = logging.getLogger(__name__)


def _is_email_configured() -> bool:
    return bool(
        settings.SMTP_HOST
        and settings.SMTP_USERNAME
        and settings.SMTP_PASSWORD
        and settings.EMAIL_FROM
    )


def send_email(to_email: str, subject: str, body_html: str, body_text: str = "") -> tuple[bool, str]:
    """Send an email. Returns (True, "") on success, (False, error_message) on failure."""
    if not _is_email_configured():
        return False, "SMTP not configured"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
    msg["To"] = to_email

    if body_text:
        msg.attach(MIMEText(body_text, "plain"))
    msg.attach(MIMEText(body_html, "html"))

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.ehlo()
            smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.sendmail(settings.EMAIL_FROM, to_email, msg.as_string())
        return True, ""
    except smtplib.SMTPAuthenticationError as e:
        msg = f"Authentication failed: wrong username/password. Use full email as username. ({e})"
        logger.error(msg)
        return False, msg
    except smtplib.SMTPConnectError as e:
        msg = f"Cannot connect to {settings.SMTP_HOST}:{settings.SMTP_PORT} — {e}"
        logger.error(msg)
        return False, msg
    except Exception as e:
        logger.error(f"Email send error: {e}")
        return False, str(e)


def send_compliance_reminder(
    client_name: str,
    contact_email: str,
    filing_type: str,
    period: str,
    due_date_str: str,
    days_left: int,
    firm_name: str,
) -> bool:
    urgency = "OVERDUE" if days_left < 0 else (f"Due in {days_left} day(s)" if days_left <= 7 else f"Due on {due_date_str}")
    color = "#dc2626" if days_left < 0 else ("#d97706" if days_left <= 7 else "#2563eb")

    subject = f"[{urgency}] {filing_type} — {period} | {firm_name}"

    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px;">
        <h2 style="color: #1e293b; margin: 0 0 4px 0;">Compliance Reminder</h2>
        <p style="color: #64748b; margin: 0 0 20px 0; font-size: 14px;">{firm_name}</p>

        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin-bottom: 20px;">
          <p style="margin: 0 0 8px 0;">Dear <strong>{client_name}</strong>,</p>
          <p style="margin: 0 0 16px 0; color: #475569;">
            This is a reminder for the following compliance filing:
          </p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #64748b; width: 140px;">Filing Type:</td>
                <td style="padding: 6px 0; font-weight: 600;">{filing_type}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Period:</td>
                <td style="padding: 6px 0;">{period}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Due Date:</td>
                <td style="padding: 6px 0; font-weight: 600; color: {color};">{due_date_str}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Status:</td>
                <td style="padding: 6px 0; font-weight: 600; color: {color};">{urgency}</td></tr>
          </table>
        </div>

        <p style="color: #dc2626; font-size: 13px; margin: 0 0 16px 0;">
          ⚠️ Please ensure this filing is completed to avoid late fees and penalties.
        </p>
        <p style="color: #64748b; font-size: 12px; margin: 0;">
          If you have already filed or need assistance, please contact us immediately.<br/>
          <strong>{firm_name}</strong>
        </p>
      </div>
    </div>
    """

    text = (
        f"Compliance Reminder — {firm_name}\n\n"
        f"Dear {client_name},\n\n"
        f"Filing: {filing_type}\nPeriod: {period}\nDue: {due_date_str}\nStatus: {urgency}\n\n"
        f"Please complete this filing immediately to avoid penalties.\n\n"
        f"Regards,\n{firm_name}"
    )

    ok, err = send_email(contact_email, subject, html, text)
    return ok, err
