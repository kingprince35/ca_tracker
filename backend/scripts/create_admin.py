"""
Run this script once after the first deployment to create the firm and admin user.

Usage:
    cd backend
    python scripts/create_admin.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from dotenv import load_dotenv
load_dotenv()

from app.db.session import SessionLocal
from app.models.models import Firm, User, UserRole
from app.core.security import hash_password
from app.core.config import settings


def create_admin():
    db = SessionLocal()

    # Check if already setup
    if db.query(Firm).first():
        print("Setup already done. A firm already exists.")
        db.close()
        return

    print("=== CA Tracker — First Time Setup ===\n")

    firm_name = input(f"Firm name [{settings.DEFAULT_FIRM_NAME}]: ").strip() or settings.DEFAULT_FIRM_NAME
    membership_no = input("ICAI Membership number (optional): ").strip()
    admin_name = input("Admin full name: ").strip()
    admin_email = input("Admin email: ").strip().lower()
    admin_password = input("Admin password (min 8 characters): ").strip()

    if len(admin_password) < 8:
        print("Password must be at least 8 characters.")
        db.close()
        return

    firm = Firm(
        name=firm_name,
        membership_no=membership_no or None,
    )
    db.add(firm)
    db.flush()

    admin = User(
        firm_id=firm.id,
        name=admin_name,
        email=admin_email,
        hashed_password=hash_password(admin_password),
        role=UserRole.firm_admin,
    )
    db.add(admin)
    db.commit()

    print(f"\nSetup complete!")
    print(f"Firm: {firm_name}")
    print(f"Admin: {admin_name} ({admin_email})")
    print(f"\nYou can now log in at your application URL.")


if __name__ == "__main__":
    create_admin()
