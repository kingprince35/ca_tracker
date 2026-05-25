"""
Demo seed script — populates the database with realistic sample data for demonstrations.
Run ONCE after create_admin.py. Remove all demo data with: python scripts/clear_demo.py

Usage:
    cd backend
    python scripts/seed_demo.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from dotenv import load_dotenv
load_dotenv()

from datetime import datetime, timedelta
from app.db.session import SessionLocal
from app.models.models import (
    Firm, User, Client, Compliance, Task, Query,
    UserRole, ClientStatus, ComplianceStatus, TaskStatus, TaskPriority, QueryStatus,
)
from app.core.security import hash_password

db = SessionLocal()

# ── Resolve existing firm ──────────────────────────────────────────────────────
firm = db.query(Firm).first()
if not firm:
    print("No firm found. Run python scripts/create_admin.py first.")
    sys.exit(1)

admin = db.query(User).filter(User.firm_id == firm.id, User.role == UserRole.firm_admin).first()
if not admin:
    print("No admin user found.")
    sys.exit(1)

print(f"Seeding demo data for firm: {firm.name}")

# ── Staff members ──────────────────────────────────────────────────────────────
def get_or_create_staff(name, email, role=UserRole.staff):
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(
            firm_id=firm.id, name=name, email=email,
            hashed_password=hash_password("Demo@1234"),
            role=role, phone="9876500000", is_active=True,
        )
        db.add(u)
        db.flush()
        print(f"  Created user: {name} ({email})")
    return u

staff1 = get_or_create_staff("Rahul Sharma",   "rahul.sharma@demo.com")
staff2 = get_or_create_staff("Priya Mehta",    "priya.mehta@demo.com")
staff3 = get_or_create_staff("Amit Desai",     "amit.desai@demo.com")

# ── Client user (linked to Patel Industries) ───────────────────────────────────
client_user = get_or_create_staff("Suresh Patel", "suresh.patel@demo.com", role=UserRole.client)

# ── Clients ────────────────────────────────────────────────────────────────────
CLIENTS_DATA = [
    dict(name="Patel Industries Pvt Ltd",   pan="AABCP1234M", gstin="24AABCP1234M1Z5", business_type="Private Ltd",    contact_person="Suresh Patel",   phone="9876541230", email="neel.desai@cygnet.one", city="Ahmedabad",  state="Gujarat",       assigned_to=staff1),
    dict(name="Sharma Trading Co",          pan="BXMPS5678K", gstin="08BXMPS5678K1ZA", business_type="Partnership",    contact_person="Vijay Sharma",   phone="9812345670", email="sharma.trading@gmail.com",    city="Jaipur",     state="Rajasthan",     assigned_to=staff1),
    dict(name="Mehta & Associates LLP",     pan="CKMPA9012F", gstin="27CKMPA9012F1Z3", business_type="LLP",            contact_person="Rakesh Mehta",   phone="9823456780", email="mehta.llp@outlook.com",       city="Mumbai",     state="Maharashtra",   assigned_to=staff2),
    dict(name="Gupta Constructions Ltd",    pan="DFGPC3456H", gstin="29DFGPC3456H1Z1", business_type="Public Ltd",     contact_person="Anita Gupta",    phone="9834567890", email="anita@guptaconstructions.in", city="Bangalore",  state="Karnataka",     assigned_to=staff2),
    dict(name="Reddy Pharmaceuticals",      pan="EHNPR7890J", gstin="36EHNPR7890J1Z9", business_type="Private Ltd",    contact_person="Srinivas Reddy", phone="9845678901", email="srini@reddypharma.com",       city="Hyderabad",  state="Telangana",     assigned_to=staff3),
    dict(name="Singh Agro Foods HUF",       pan="FJQSA2345L", gstin=None,              business_type="HUF",            contact_person="Gurpreet Singh", phone="9856789012", email="singh.agro@gmail.com",        city="Ludhiana",   state="Other",         assigned_to=staff3),
    dict(name="Kumar IT Solutions",         pan="GKRTK6789N", gstin="33GKRTK6789N1Z7", business_type="Private Ltd",    contact_person="Arun Kumar",     phone="9867890123", email="arun@kumarit.co.in",          city="Chennai",    state="Tamil Nadu",    assigned_to=staff1),
    dict(name="Joshi Textiles",             pan="HLSVJ1234P", gstin="24HLSVJ1234P1Z5", business_type="Proprietorship", contact_person="Kavita Joshi",   phone="9878901234", email="kavita.joshi@yahoo.com",      city="Surat",      state="Gujarat",       assigned_to=staff2),
    dict(name="Verma Exports Pvt Ltd",      pan="IMTWV5678R", gstin="07IMTWV5678R1Z3", business_type="Private Ltd",    contact_person="Rohit Verma",    phone="9889012345", email="rohit@vermaexports.com",      city="Delhi",      state="Delhi",         assigned_to=staff3),
    dict(name="Nair Consulting Services",   pan="JNUXN9012T", gstin="32JNUXN9012T1Z1", business_type="Proprietorship", contact_person="Deepa Nair",     phone="9890123456", email="deepa.nair@naircs.in",        city="Kochi",      state="Kerala",        assigned_to=staff1),
]

now = datetime.utcnow()

client_objs = []
for cd in CLIENTS_DATA:
    existing = db.query(Client).filter(Client.firm_id == firm.id, Client.pan == cd["pan"]).first()
    if existing:
        client_objs.append(existing)
        continue
    c = Client(
        firm_id=firm.id,
        name=cd["name"], pan=cd["pan"], gstin=cd.get("gstin"),
        business_type=cd["business_type"],
        contact_person=cd["contact_person"], phone=cd["phone"], email=cd["email"],
        city=cd["city"], state=cd["state"],
        assigned_to_id=cd["assigned_to"].id,
        status=ClientStatus.active,
    )
    db.add(c)
    db.flush()
    client_objs.append(c)
    print(f"  Created client: {cd['name']}")

# ── Link the demo client user to Patel Industries ─────────────────────────────
patel_client = client_objs[0]
if patel_client.client_user_id != client_user.id:
    patel_client.client_user_id = client_user.id
    db.flush()

# ── Compliance records ─────────────────────────────────────────────────────────
COMPLIANCE_RECORDS = [
    # Overdue
    dict(client=client_objs[0], type="GST Return - GSTR-3B",          period="Mar 2025", due=now - timedelta(days=45), status=ComplianceStatus.overdue,     assigned=staff1, fees=2500),
    dict(client=client_objs[1], type="TDS Return - 26Q (Non-salary)", period="Q4 FY24-25", due=now - timedelta(days=30), status=ComplianceStatus.overdue,   assigned=staff1, fees=1500),
    dict(client=client_objs[4], type="Income Tax Return - ITR-6",     period="FY 2023-24", due=now - timedelta(days=20), status=ComplianceStatus.overdue,    assigned=staff3, fees=8000),

    # Due soon (pending)
    dict(client=client_objs[0], type="GST Return - GSTR-1",           period="Apr 2025", due=now + timedelta(days=3),  status=ComplianceStatus.pending,     assigned=staff1, fees=1500),
    dict(client=client_objs[2], type="GST Return - GSTR-3B",          period="Apr 2025", due=now + timedelta(days=5),  status=ComplianceStatus.pending,     assigned=staff2, fees=2000),
    dict(client=client_objs[3], type="TDS Return - 24Q (Salary)",     period="Q1 FY25-26", due=now + timedelta(days=7), status=ComplianceStatus.pending,    assigned=staff2, fees=3000),
    dict(client=client_objs[6], type="GST Return - GSTR-1",           period="Apr 2025", due=now + timedelta(days=4),  status=ComplianceStatus.pending,     assigned=staff1, fees=1500),

    # In progress
    dict(client=client_objs[1], type="GST Return - GSTR-3B",          period="Apr 2025", due=now + timedelta(days=10), status=ComplianceStatus.in_progress, assigned=staff1, fees=2500),
    dict(client=client_objs[5], type="Income Tax Return - ITR-3",     period="FY 2024-25", due=now + timedelta(days=60), status=ComplianceStatus.in_progress, assigned=staff3, fees=5000),
    dict(client=client_objs[7], type="ROC Filing - Annual Return",     period="FY 2024-25", due=now + timedelta(days=45), status=ComplianceStatus.in_progress, assigned=staff2, fees=4000),

    # Completed
    dict(client=client_objs[0], type="GST Return - GSTR-9 (Annual)",  period="FY 2023-24", due=now - timedelta(days=60), status=ComplianceStatus.completed,  assigned=staff1, fees=6000,  filed=now - timedelta(days=62)),
    dict(client=client_objs[2], type="Statutory Audit",               period="FY 2023-24", due=now - timedelta(days=90), status=ComplianceStatus.completed,  assigned=staff2, fees=15000, filed=now - timedelta(days=95)),
    dict(client=client_objs[3], type="Tax Audit - 44AB",              period="FY 2023-24", due=now - timedelta(days=80), status=ComplianceStatus.completed,  assigned=staff2, fees=12000, filed=now - timedelta(days=82)),
    dict(client=client_objs[8], type="GST Return - GSTR-3B",          period="Mar 2025",   due=now - timedelta(days=10), status=ComplianceStatus.completed,  assigned=staff3, fees=2000,  filed=now - timedelta(days=11)),
    dict(client=client_objs[9], type="TDS Return - 26Q (Non-salary)", period="Q4 FY24-25", due=now - timedelta(days=15), status=ComplianceStatus.completed,  assigned=staff1, fees=1500,  filed=now - timedelta(days=16)),

    # Future filings
    dict(client=client_objs[4], type="GST Return - GSTR-1",           period="Apr 2025", due=now + timedelta(days=15), status=ComplianceStatus.pending,     assigned=staff3, fees=1500),
    dict(client=client_objs[5], type="PF Return - Monthly",           period="Apr 2025", due=now + timedelta(days=20), status=ComplianceStatus.pending,     assigned=staff3, fees=500),
    dict(client=client_objs[6], type="Advance Tax - Q1 (15 Jun)",     period="Q1 FY25-26", due=now + timedelta(days=55), status=ComplianceStatus.pending,   assigned=staff1, fees=0),
    dict(client=client_objs[7], type="GST Return - GSTR-9 (Annual)",  period="FY 2024-25", due=now + timedelta(days=120), status=ComplianceStatus.pending,  assigned=staff2, fees=6000),
    dict(client=client_objs[9], type="Income Tax Return - ITR-4",     period="FY 2024-25", due=now + timedelta(days=90), status=ComplianceStatus.pending,   assigned=staff1, fees=3500),
]

for cr in COMPLIANCE_RECORDS:
    existing = db.query(Compliance).filter(
        Compliance.firm_id == firm.id,
        Compliance.client_id == cr["client"].id,
        Compliance.compliance_type == cr["type"],
        Compliance.period == cr["period"],
    ).first()
    if existing:
        continue
    comp = Compliance(
        firm_id=firm.id,
        client_id=cr["client"].id,
        assigned_to_id=cr["assigned"].id,
        compliance_type=cr["type"],
        period=cr["period"],
        due_date=cr["due"],
        status=cr["status"],
        fees=cr.get("fees", 0),
        filing_date=cr.get("filed"),
        remarks=cr.get("remarks"),
    )
    db.add(comp)

print(f"  Created {len(COMPLIANCE_RECORDS)} compliance records")

# ── Tasks ──────────────────────────────────────────────────────────────────────
TASKS_DATA = [
    dict(title="Collect bank statements from Patel Industries for Q4",   client=client_objs[0], assigned=staff1, priority=TaskPriority.high,   status=TaskStatus.open,        due=now + timedelta(days=2)),
    dict(title="Reconcile GST data for Mehta & Associates April return",  client=client_objs[2], assigned=staff2, priority=TaskPriority.high,   status=TaskStatus.in_progress, due=now + timedelta(days=4)),
    dict(title="Prepare TDS challan for Gupta Constructions Q1",          client=client_objs[3], assigned=staff2, priority=TaskPriority.high,   status=TaskStatus.open,        due=now + timedelta(days=6)),
    dict(title="Send advance tax reminder to Kumar IT Solutions",         client=client_objs[6], assigned=staff1, priority=TaskPriority.medium, status=TaskStatus.open,        due=now + timedelta(days=10)),
    dict(title="Follow up with Reddy Pharma for ITR documents",           client=client_objs[4], assigned=staff3, priority=TaskPriority.high,   status=TaskStatus.in_progress, due=now + timedelta(days=5)),
    dict(title="File ROC annual return for Joshi Textiles",               client=client_objs[7], assigned=staff2, priority=TaskPriority.medium, status=TaskStatus.in_progress, due=now + timedelta(days=45)),
    dict(title="Prepare audit report for Verma Exports",                  client=client_objs[8], assigned=staff3, priority=TaskPriority.medium, status=TaskStatus.open,        due=now + timedelta(days=30)),
    dict(title="Update client master data for all clients",               client=None,           assigned=staff1, priority=TaskPriority.low,    status=TaskStatus.open,        due=now + timedelta(days=15)),
    dict(title="Internal review of compliance pending list",              client=None,           assigned=staff2, priority=TaskPriority.medium, status=TaskStatus.open,        due=now + timedelta(days=7)),
    dict(title="GSTR-9 annual return for Patel Industries — completed",   client=client_objs[0], assigned=staff1, priority=TaskPriority.high,   status=TaskStatus.completed,   due=now - timedelta(days=5), completed=now - timedelta(days=3)),
    dict(title="Statutory audit fieldwork — Mehta & Associates",          client=client_objs[2], assigned=staff2, priority=TaskPriority.high,   status=TaskStatus.completed,   due=now - timedelta(days=30), completed=now - timedelta(days=28)),
    dict(title="Send GST payment reminder to Singh Agro Foods",           client=client_objs[5], assigned=staff3, priority=TaskPriority.low,    status=TaskStatus.open,        due=now + timedelta(days=20)),
]

for td in TASKS_DATA:
    existing = db.query(Task).filter(Task.firm_id == firm.id, Task.title == td["title"]).first()
    if existing:
        continue
    t = Task(
        firm_id=firm.id,
        title=td["title"],
        client_id=td["client"].id if td["client"] else None,
        assigned_to_id=td["assigned"].id,
        created_by_id=admin.id,
        priority=td["priority"],
        status=td["status"],
        due_date=td.get("due"),
        completed_at=td.get("completed"),
    )
    db.add(t)

print(f"  Created {len(TASKS_DATA)} tasks")

# ── Queries ────────────────────────────────────────────────────────────────────
QUERIES_DATA = [
    dict(
        client=client_objs[0], raised_by=admin,
        subject="When is the GSTR-1 filing deadline for April?",
        description="We want to confirm the exact due date for April 2025 GSTR-1 and whether there is any extension.",
        status=QueryStatus.open,
    ),
    dict(
        client=client_objs[2], raised_by=admin,
        subject="TDS deduction rate on professional fees",
        description="What is the applicable TDS rate for payments made to consultants above Rs. 30,000? We have an upcoming payment.",
        reply="The applicable TDS rate under Section 194J for professional fees is 10% if PAN is provided. Please ensure TDS is deducted before making the payment and deposit the challan by 7th of next month.",
        replied_by=staff2, replied_at=now - timedelta(days=2),
        status=QueryStatus.replied,
    ),
    dict(
        client=client_objs[4], raised_by=admin,
        subject="Documents required for ITR filing",
        description="Please provide a list of all documents we need to submit for our Income Tax Return for FY 2024-25.",
        reply="For ITR-6 filing, please arrange: 1) Audited financial statements, 2) Bank statements for all accounts, 3) TDS certificates (Form 16A), 4) Advance tax challans, 5) Details of capital gains if any, 6) Related party transaction details.",
        replied_by=staff3, replied_at=now - timedelta(days=5),
        status=QueryStatus.resolved,
    ),
    dict(
        client=client_objs[1], raised_by=admin,
        subject="GST input credit claim for capital goods",
        description="Can we claim full input tax credit on machinery purchased this month? The invoice value is Rs. 8.5 lakhs including GST.",
        status=QueryStatus.open,
    ),
    dict(
        client=client_objs[6], raised_by=admin,
        subject="Advance tax payment — is it mandatory for us?",
        description="Our projected tax liability for FY 2025-26 is around Rs. 1.2 lakhs. Are we required to pay advance tax in instalments?",
        reply="Yes, advance tax is mandatory if your estimated tax liability exceeds Rs. 10,000. You need to pay in 4 instalments: 15% by June 15, 45% by Sep 15, 75% by Dec 15, and 100% by March 15. I'll send you the exact calculation shortly.",
        replied_by=staff1, replied_at=now - timedelta(days=1),
        status=QueryStatus.replied,
    ),
]

for qd in QUERIES_DATA:
    existing = db.query(Query).filter(Query.firm_id == firm.id, Query.subject == qd["subject"]).first()
    if existing:
        continue
    q = Query(
        firm_id=firm.id,
        client_id=qd["client"].id,
        raised_by_id=qd["raised_by"].id,
        subject=qd["subject"],
        description=qd["description"],
        reply=qd.get("reply"),
        replied_by_id=qd["replied_by"].id if qd.get("replied_by") else None,
        replied_at=qd.get("replied_at"),
        status=qd["status"],
    )
    db.add(q)

print(f"  Created {len(QUERIES_DATA)} queries")

# ── Commit all ─────────────────────────────────────────────────────────────────
db.commit()
admin_email = admin.email  # read before session closes
db.close()

print("\nDemo data seeded successfully!")
print("\nDemo login credentials:")
print(f"  Super Admin : (set during create_super_admin.py)")
print(f"  Firm Admin  : {admin_email}  /  (your existing admin password)")
print(f"  Staff 1     : rahul.sharma@demo.com  /  Demo@1234")
print(f"  Staff 2     : priya.mehta@demo.com   /  Demo@1234")
print(f"  Staff 3     : amit.desai@demo.com    /  Demo@1234")
print(f"  Client      : suresh.patel@demo.com  /  Demo@1234  (sees Patel Industries only)")
print("\nTo remove all demo data: python scripts/clear_demo.py")
