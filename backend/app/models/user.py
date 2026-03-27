import uuid
from sqlalchemy import Column, String, DateTime, Boolean, BigInteger
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base

class User(Base):
    __tablename__ = "users"

    # Primary Identifier
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    # Credentials & Profile
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=True)  # Nullable for Google OAuth users
    full_name = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True) # Profile pic from OAuth or Upload
    
    # --- Auth & Security ---
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    is_admin = Column(Boolean, default=False, index=True) # Access for AdminDashboard.jsx
    
    # Support for Email + OAuth
    auth_provider = Column(String, default="local", index=True)  # "local" or "google"
    
    # Session Management
    refresh_token = Column(String, nullable=True, index=True)
    
    # --- Storage & Quota Management ---
    storage_quota = Column(BigInteger, default=5368709120) 
    used_storage = Column(BigInteger, default=0)

    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # --- Relationships ---
    
    # 1. Assets Owned by User
    # Ensure "Folder" and "File" classes are defined in your other model files
    folders = relationship("Folder", back_populates="owner", cascade="all, delete-orphan")
    files = relationship("File", back_populates="owner", cascade="all, delete-orphan")

    # 2. Assets Shared WITH this User
    shared_files = relationship("FileShare", back_populates="shared_with_user", cascade="all, delete-orphan")
    shared_folders = relationship("FolderShare", back_populates="shared_with_user", cascade="all, delete-orphan")

    # 3. Activity History
    # COMMENTED OUT to prevent the "Activity" failed to locate name error
    # activities = relationship("Activity", back_populates="user", cascade="all, delete-orphan")