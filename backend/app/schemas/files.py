from pydantic import BaseModel, ConfigDict, Field
from uuid import UUID
from datetime import datetime
from typing import Optional, List

# --- FOLDER SCHEMAS ---

class FolderBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    parent_id: Optional[UUID] = None

class FolderCreate(FolderBase):
    pass

class FolderUpdate(BaseModel):
    name: Optional[str] = None
    parent_id: Optional[UUID] = None
    is_deleted: Optional[bool] = None
    is_starred: Optional[bool] = None

class FolderResponse(FolderBase):
    id: UUID
    owner_id: UUID
    is_deleted: bool
    is_starred: bool
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)

# --- FILE SCHEMAS ---

class FileInitUpload(BaseModel):
    """Step 1: Quota check and signed URL request (Spec 5.2)."""
    name: str = Field(..., example="presentation.mp4")
    size: int = Field(..., gt=0)  # Size in bytes
    mime_type: str
    folder_id: Optional[UUID] = None

class FileUploadResponse(BaseModel):
    """Step 1 Response: Token and URL for direct-to-S3/Supabase upload."""
    upload_url: str
    s3_key: str  # Path to be stored in DB during Step 2

class FileCompleteUpload(BaseModel):
    """Step 2: Metadata to save once cloud storage confirms receipt."""
    name: str
    s3_key: str
    mime_type: str
    folder_id: Optional[UUID] = None

class FileUpdate(BaseModel):
    name: Optional[str] = None
    folder_id: Optional[UUID] = None
    is_deleted: Optional[bool] = None
    is_starred: Optional[bool] = None
    is_public: Optional[bool] = None

class FileResponse(BaseModel):
    id: UUID
    name: str
    size: int
    mime_type: str
    s3_key: str 
    folder_id: Optional[UUID]
    owner_id: UUID
    is_deleted: bool
    is_starred: bool
    is_public: bool
    share_token: Optional[str] = None
    link_expires_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    download_url: Optional[str] = None # Transient field for UI previews

    model_config = ConfigDict(from_attributes=True)

# --- DRIVE VIEW SCHEMAS (Navigation & UI) ---

class Breadcrumb(BaseModel):
    """Navigation helper for the Frontend Breadcrumb Component."""
    id: Optional[UUID] = None # None = Root ('My Drive')
    name: str

class DriveContentResponse(BaseModel):
    """Consolidated response for Folder views, Starred, and Trash."""
    folders: List[FolderResponse]
    files: List[FileResponse]
    breadcrumbs: List[Breadcrumb] = []

    model_config = ConfigDict(from_attributes=True)

# --- SHARING SCHEMAS ---

class ShareLinkResponse(BaseModel):
    """Response when generating a public shareable link."""
    share_url: str
    expires_at: Optional[datetime]
    token: str