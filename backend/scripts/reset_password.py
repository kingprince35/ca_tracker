import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from dotenv import load_dotenv
load_dotenv()

from app.db.session import SessionLocal
from app.models.models import User
from app.core.security import hash_password

email = input("Email: ").strip().lower()
new_password = input("New password: ").strip()

if len(new_password) < 8:
    print("Password must be at least 8 characters.")
    sys.exit(1)

db = SessionLocal()
user = db.query(User).filter(User.email == email).first()
if not user:
    print("User not found.")
else:
    user.hashed_password = hash_password(new_password)
    db.commit()
    print(f"Password updated for {user.email}")
db.close()
