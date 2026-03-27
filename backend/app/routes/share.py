import secrets
import os
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Dict, Optional

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.storage import storage_service 
from app.models.files import File
from app.models.user import User

router = APIRouter(prefix="/share", tags=["Public Sharing"])

# --- PUBLIC LINK GENERATION ---

@router.post("/{file_id}/generate", response_model=Dict)
async def generate_public_link(
    file_id: UUID, 
    expires_days: Optional[int] = 7, # Default expiration
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Generates a secure, non-guessable URL with an optional expiration date.
    """
    file = db.query(File).filter(
        File.id == file_id, 
        File.owner_id == current_user.id,
        File.is_deleted == False
    ).first()
    
    if not file:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="File not found or access denied"
        )
    
    # 1. Generate/Refresh Token
    file.share_token = secrets.token_urlsafe(32)
    file.is_public = True
    
    # 2. Set Expiration (Specification 8)
    if expires_days:
        file.link_expires_at = datetime.now(timezone.utc) + timedelta(days=expires_days)
    
    db.commit()
    db.refresh(file)
    
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
    
    return {
        "status": "success",
        "share_url": f"{frontend_url}/share/{file.share_token}",
        "expires_at": file.link_expires_at,
        "token": file.share_token
    }

# --- PUBLIC VIEWING ---

@router.get("/view/{token}")
async def access_shared_file(token: str, db: Session = Depends(get_db)):
    """
    Public endpoint: Validates token and expiration before granting storage access.
    """
    file = db.query(File).filter(
        File.share_token == token, 
        File.is_public == True,
        File.is_deleted == False
    ).first()
    
    # 1. Validation Logic
    if not file:
        raise HTTPException(status_code=404, detail="Invalid share link")

    # 2. Check Expiration
    if file.link_expires_at and datetime.now(timezone.utc) > file.link_expires_at.replace(tzinfo=timezone.utc):
        file.is_public = False # Auto-disable on first access attempt after expiry
        db.commit()
        raise HTTPException(status_code=410, detail="This link has expired")
    
    # 3. Fetch temporary signed URL (valid for 1 hour)
    download_url = await storage_service.get_download_url(file.s3_key, expires_in=3600)
    
    if not download_url:
        raise HTTPException(status_code=500, detail="Storage service unavailable")
    
    return {
        "name": file.name,
        "size": file.size,
        "mime_type": file.mime_type,
        "download_url": download_url,
        "owner_name": file.owner.full_name, # Shows 'Shared by User' in UI
        "expires_at": file.link_expires_at
    }

# --- REVOCATION ---

@router.post("/{file_id}/revoke")
async def revoke_public_link(
    file_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Disables the link and wipes the token."""
    file = db.query(File).filter(
        File.id == file_id, 
        File.owner_id == current_user.id
    ).first()
    
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
        
    file.is_public = False
    file.share_token = None # Clear token so link becomes permanently dead
    file.link_expires_at = None
    
    db.commit()
    return {"status": "success", "message": "Public access revoked"}