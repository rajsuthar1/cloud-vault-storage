from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict

from app.core.database import get_db
from app.models.user import User
from app.models.files import File
from app.core.security import get_current_admin  # Using the strict admin guard
# Note: In a real project, import your Pydantic schemas here
# from app.schemas.admin import SystemStatsResponse 

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.get("/stats")
async def get_system_stats(
    admin: User = Depends(get_current_admin), 
    db: Session = Depends(get_db)
):
    """
    Admin-only telemetry: Aggregates total system usage and user breakdown.
    Used by AdminDashboard.jsx to monitor storage and user health.
    """
    
    # 1. Global Storage Aggregation (Specification 2.2)
    # Summing all non-deleted files in the system
    total_used_bytes = db.query(func.sum(File.size)).filter(File.is_deleted == False).scalar() or 0
    total_users_count = db.query(func.count(User.id)).scalar()
    
    # 2. User Detail Breakdown
    # Efficiently querying only needed fields
    users_data = db.query(
        User.id, 
        User.email, 
        User.full_name,
        User.used_storage, 
        User.storage_quota,
        User.created_at
    ).all()

    user_list = []
    for user in users_data:
        # Calculate usage percentage to help the frontend UI progress bars
        usage_percent = (user.used_storage / user.storage_quota) * 100 if user.storage_quota > 0 else 0
        
        user_list.append({
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "used_storage": user.used_storage,
            "storage_quota": user.storage_quota,
            "usage_percent": round(usage_percent, 2),
            "joined_at": user.created_at
        })

    # 3. System Constraints (Specification 2.2)
    # Assuming a 100GB total infrastructure cap for this MVP
    SYSTEM_CAP_BYTES = 100 * 1024 * 1024 * 1024 

    return {
        "summary": {
            "total_users": total_users_count,
            "total_used_bytes": total_used_bytes,
            "system_cap_bytes": SYSTEM_CAP_BYTES,
            "system_usage_percent": round((total_used_bytes / SYSTEM_CAP_BYTES) * 100, 2) if SYSTEM_CAP_BYTES > 0 else 0
        },
        "users": user_list
    }

@router.patch("/users/{user_id}/quota")
async def update_user_quota(
    user_id: str,
    new_quota: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Allows admins to increase/decrease individual user storage limits.
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    target_user.storage_quota = new_quota
    db.commit()
    return {"message": f"Quota updated for {target_user.email}"}