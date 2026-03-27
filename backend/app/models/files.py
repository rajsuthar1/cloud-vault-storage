import uuid
from sqlalchemy import Column, String, ForeignKey, DateTime, Boolean, BigInteger, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship, backref
from sqlalchemy.sql import func
from app.core.database import Base

class Folder(Base):
    __tablename__ = "folders"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    
    # Hierarchy and Ownership
    parent_id = Column(UUID(as_uuid=True), ForeignKey("folders.id", ondelete="CASCADE"), nullable=True, index=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Metadata
    is_starred = Column(Boolean, default=False, index=True)
    is_deleted = Column(Boolean, default=False, index=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True) 
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    owner = relationship("User", back_populates="folders")
    files = relationship("File", back_populates="folder", cascade="all, delete-orphan", passive_deletes=True)
    shares = relationship("FolderShare", back_populates="folder", cascade="all, delete-orphan")
    
    subfolders = relationship(
        "Folder", 
        backref=backref("parent", remote_side=[id]),
        cascade="all, delete-orphan",
        passive_deletes=True
    )

class File(Base):
    __tablename__ = "files"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    s3_key = Column(String, nullable=False, unique=True)
    size = Column(BigInteger)  # Supports files > 2GB
    mime_type = Column(String)
    extension = Column(String(10)) # Useful for filtering by type
    
    # Ownership and Location
    folder_id = Column(UUID(as_uuid=True), ForeignKey("folders.id", ondelete="CASCADE"), nullable=True, index=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Flags and State
    is_starred = Column(Boolean, default=False, index=True)
    is_deleted = Column(Boolean, default=False, index=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Sharing (Public Links)
    share_token = Column(String, unique=True, index=True, nullable=True) 
    is_public = Column(Boolean, default=False, index=True)
    link_expires_at = Column(DateTime(timezone=True), nullable=True)
    password_hash = Column(String, nullable=True) # Optional link protection

    # Relationships
    folder = relationship("Folder", back_populates="files")
    owner = relationship("User", back_populates="files")
    shares = relationship("FileShare", back_populates="file", cascade="all, delete-orphan")

class FileShare(Base):
    __tablename__ = "file_shares"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    file_id = Column(UUID(as_uuid=True), ForeignKey("files.id", ondelete="CASCADE"), nullable=False)
    shared_with_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Permission: 'viewer' or 'editor'
    permission = Column(String, default="viewer", nullable=False) 
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    file = relationship("File", back_populates="shares")
    shared_with_user = relationship("User", back_populates="shared_files")

class FolderShare(Base):
    __tablename__ = "folder_shares"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    folder_id = Column(UUID(as_uuid=True), ForeignKey("folders.id", ondelete="CASCADE"), nullable=False)
    shared_with_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    permission = Column(String, default="viewer", nullable=False) 
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    folder = relationship("Folder", back_populates="shares")
    shared_with_user = relationship("User", back_populates="shared_folders")