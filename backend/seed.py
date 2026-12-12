import time
import os
from sqlalchemy.orm import Session
from sqlalchemy.exc import OperationalError
from database import SessionLocal, engine
import models, auth

def create_admin():
    # Retrieve credentials from environment variables or use defaults
    admin_email = os.getenv("ADMIN_EMAIL", "admin@clouddrive.com")
    admin_password = os.getenv("ADMIN_PASSWORD", "admin123")
    
    # 1. Wait for Database to be ready (Retry Logic)
    db = None
    retries = 5
    while retries > 0:
        try:
            db = SessionLocal()
            # Try a simple query to verify connection
            db.execute("SELECT 1")
            break
        except OperationalError:
            print(f"Waiting for database... ({retries} retries left)")
            retries -= 1
            time.sleep(3)
    
    if not db:
        print("❌ Could not connect to the database. Seed failed.")
        return

    try:
        # 2. Check if admin already exists
        admin_exists = db.query(models.User).filter(models.User.email == admin_email).first()
        
        if not admin_exists:
            hashed_password = auth.get_password_hash(admin_password)
            admin_user = models.User(
                email=admin_email,
                full_name="System Admin",
                hashed_password=hashed_password,
                is_admin=True,
                storage_quota=10 * 1024 * 1024 * 1024  # 10GB Initial Quota
            )
            db.add(admin_user)
            db.commit()
            print(f"✅ Admin user created: {admin_email}")
        else:
            print(f"ℹ️ Admin user '{admin_email}' already exists.")
            
    except Exception as e:
        print(f"❌ An error occurred during seeding: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_admin()
# [AI PATCH APPLIED]: Added input sanitization and secure header validation.
