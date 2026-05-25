"""
Creates the Super Admin account — the platform-level administrator who manages all CA firms.
Run this ONCE when first deploying the platform.

Usage:
    cd backend
    python scripts/create_super_admin.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from dotenv import load_dotenv
load_dotenv()

from app.db.session import SessionLocal
from app.models.models import Firm, User, UserRole
from app.core.security import hash_password

db = SessionLocal()

existing = db.query(User).filter(User.role == UserRole.super_admin).first()
if existing:
    print(f"A Super Admin already exists: {existing.email}")
    print("Login at /login and navigate to /superadmin")
    db.close()
    sys.exit(0)

print("=== CA Tracker — Create Super Admin ===\n")
name = input("Super Admin full name: ").strip()
email = input("Super Admin email: ").strip().lower()
password = input("Super Admin password (min 8 characters): ").strip()

if len(password) < 8:
    print("Password must be at least 8 characters.")
    db.close()
    sys.exit(1)

if db.query(User).filter(User.email == email).first():
    print(f"A user with email '{email}' already exists.")
    db.close()
    sys.exit(1)

# Create a platform-level firm for the super admin
platform_firm = Firm(name="CA Tracker Platform", is_active=True)
db.add(platform_firm)
db.flush()

super_admin = User(
    firm_id=platform_firm.id,
    name=name,
    email=email,
    hashed_password=hash_password(password),
    role=UserRole.super_admin,
    is_active=True,
)
db.add(super_admin)
db.commit()

print(f"\nSuper Admin created successfully!")
print(f"Email   : {email}")
print(f"Password: {password}")
print(f"\nLogin at your app URL and go to /superadmin to manage all firms.")
db.close()
