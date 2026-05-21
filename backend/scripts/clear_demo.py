"""
Removes all demo data created by seed_demo.py.
Run this before going live with real client data.

Usage:
    cd backend
    python scripts/clear_demo.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from dotenv import load_dotenv
load_dotenv()

from app.db.session import SessionLocal
from app.models.models import User, Client, Compliance, Task, Query, UserRole

DEMO_EMAILS = [
    "rahul.sharma@demo.com",
    "priya.mehta@demo.com",
    "amit.desai@demo.com",
]

DEMO_PANS = [
    "AABCP1234M", "BXMPS5678K", "CKMPA9012F", "DFGPC3456H", "EHNPR7890J",
    "FJQSA2345L", "GKRTK6789N", "HLSVJ1234P", "IMTWV5678R", "JNUXN9012T",
]

db = SessionLocal()

confirm = input("This will permanently delete all demo data. Type YES to confirm: ").strip()
if confirm != "YES":
    print("Cancelled.")
    db.close()
    sys.exit(0)

# Get demo staff IDs
demo_users = db.query(User).filter(User.email.in_(DEMO_EMAILS)).all()
demo_user_ids = [u.id for u in demo_users]

# Get demo client IDs
from app.models.models import Firm
firm = db.query(Firm).first()
demo_clients = db.query(Client).filter(Client.firm_id == firm.id, Client.pan.in_(DEMO_PANS)).all()
demo_client_ids = [c.id for c in demo_clients]

# Delete in dependency order
q_count = db.query(Query).filter(Query.client_id.in_(demo_client_ids)).delete(synchronize_session=False)
t_count = db.query(Task).filter(Task.client_id.in_(demo_client_ids)).delete(synchronize_session=False)
c_count = db.query(Compliance).filter(Compliance.client_id.in_(demo_client_ids)).delete(synchronize_session=False)
cl_count = db.query(Client).filter(Client.id.in_(demo_client_ids)).delete(synchronize_session=False)
u_count = db.query(User).filter(User.id.in_(demo_user_ids)).delete(synchronize_session=False)

# Also remove tasks not linked to demo clients but created by demo staff
db.query(Task).filter(Task.assigned_to_id.in_(demo_user_ids), Task.client_id == None).delete(synchronize_session=False)

db.commit()
db.close()

print(f"Removed: {u_count} staff users, {cl_count} clients, {c_count} compliance records, {t_count} tasks, {q_count} queries.")
print("Demo data cleared. Your database is ready for real data.")
