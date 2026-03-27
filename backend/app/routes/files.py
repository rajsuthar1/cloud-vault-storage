from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.storage import storage_service 
from app.models.user import User
from app.models.files import Folder, File
from app.schemas.files import (
    FolderCreate, FolderResponse, FolderUpdate, FileResponse, FileUpdate, 
    FileInitUpload, FileCompleteUpload, DriveContentResponse, Breadcrumb, 
    FileUploadResponse
)

router = APIRouter(prefix="/files", tags=["Files & Folders"])

# --- DASHBOARD & LISTING ---

@router.get("/content", response_model=DriveContentResponse)
async def get_drive_content(
    parent_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Main dashboard fetch. Returns active folders, files, and breadcrumbs."""
    
    # 1. Fetch Folders and Files in the current directory
    folders = db.query(Folder).filter(
        Folder.owner_id == current_user.id,
        Folder.parent_id == parent_id,
        Folder.is_deleted == False
    ).order_by(Folder.name).all()

    files = db.query(File).filter(
        File.owner_id == current_user.id,
        File.folder_id == parent_id,
        File.is_deleted == False
    ).order_by(File.created_at.desc()).all()

    # 2. Add temporary download URLs for UI previews
    for file in files:
        file.download_url = await storage_service.get_download_url(file.s3_key)

    # 3. Optimized Breadcrumb Logic
    # For a production app, we fetch all parent names to allow easy UI navigation
    breadcrumbs = [Breadcrumb(id=None, name="My Drive")]
    if parent_id:
        path_folders = []
        curr_id = parent_id
        while curr_id:
            f = db.query(Folder).filter(Folder.id == curr_id, Folder.owner_id == current_user.id).first()
            if not f: break
            path_folders.insert(0, Breadcrumb(id=f.id, name=f.name))
            curr_id = f.parent_id
        breadcrumbs.extend(path_folders)

    return {
        "folders": folders,
        "files": files,
        "breadcrumbs": breadcrumbs
    }

# --- UPLOAD OPERATIONS (Specification 5.2) ---

@router.post("/init-upload", response_model=FileUploadResponse)
async def initialize_upload(
    upload_info: FileInitUpload,
    current_user: User = Depends(get_current_user)
):
    """Step 1: Quota check and signed URL generation."""
    # Check if the user has enough space
    if (current_user.used_storage + upload_info.size) > current_user.storage_quota:
        raise HTTPException(status_code=400, detail="Insufficient storage quota")

    s3_key = storage_service.generate_unique_path(str(current_user.id), upload_info.name)
    upload_data = await storage_service.create_signed_upload_url(s3_key)
    
    if not upload_data:
        raise HTTPException(status_code=500, detail="Could not generate upload slot")

    return {
        "upload_url": upload_data["upload_url"],
        "s3_key": s3_key
    }

@router.post("/complete-upload", response_model=FileResponse)
async def complete_upload(
    file_data: FileCompleteUpload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Step 2: Save metadata to DB after successful storage upload."""
    
    # Verify file actually exists in storage before updating DB
    storage_info = await storage_service.get_file_info(file_data.s3_key)
    if not storage_info:
        raise HTTPException(status_code=400, detail="File upload not verified in cloud")

    new_file = File(
        name=file_data.name,
        s3_key=file_data.s3_key,
        size=storage_info['size'], # Use actual size from storage
        mime_type=file_data.mime_type,
        owner_id=current_user.id,
        folder_id=file_data.folder_id
    )
    
    # Atomic update of user usage
    current_user.used_storage += storage_info['size']
    
    db.add(new_file)
    db.commit()
    db.refresh(new_file)
    
    new_file.download_url = await storage_service.get_download_url(new_file.s3_key)
    return new_file

# --- FOLDER OPERATIONS ---

@router.post("/folders", response_model=FolderResponse)
async def create_folder(
    folder_in: FolderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    new_folder = Folder(
        name=folder_in.name,
        parent_id=folder_in.parent_id,
        owner_id=current_user.id
    )
    db.add(new_folder)
    db.commit()
    db.refresh(new_folder)
    return new_folder

# --- TRASH & STARRED VIEWS (Specification 2.1) ---

@router.get("/starred", response_model=DriveContentResponse)
async def get_starred(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    folders = db.query(Folder).filter(Folder.owner_id == current_user.id, Folder.is_starred == True, Folder.is_deleted == False).all()
    files = db.query(File).filter(File.owner_id == current_user.id, File.is_starred == True, File.is_deleted == False).all()
    return {"folders": folders, "files": files, "breadcrumbs": [Breadcrumb(id=None, name="Starred")]}

@router.get("/trash", response_model=DriveContentResponse)
async def get_trash(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    folders = db.query(Folder).filter(Folder.owner_id == current_user.id, Folder.is_deleted == True).all()
    files = db.query(File).filter(File.owner_id == current_user.id, File.is_deleted == True).all()
    return {"folders": folders, "files": files, "breadcrumbs": [Breadcrumb(id=None, name="Trash")]}