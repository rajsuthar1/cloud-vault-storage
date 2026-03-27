from pydantic import BaseModel, EmailStr, ConfigDict, HttpUrl
from typing import Optional
from uuid import UUID
from datetime import datetime

# --- Request Schemas (Data coming IN) ---

class UserCreate(BaseModel):
    """Schema for user registration (Specification 2.1)."""
    email: EmailStr
    password: str
    full_name: Optional[str] = None

class UserLogin(BaseModel):
    """Schema for user login."""
    email: EmailStr
    password: str

# --- Response Schemas (Data going OUT) ---

class UserOut(BaseModel):
    """
    User profile response.
    Includes role-based flags and storage metrics for Dashboard.jsx.
    """
    id: UUID
    email: EmailStr
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    
    # Auth State
    is_active: bool
    is_verified: bool
    is_admin: bool  # Required for frontend conditional rendering of Admin Link
    auth_provider: str
    
    # Storage Metrics (Specification 2.2)
    used_storage: int
    storage_quota: int
    
    created_at: datetime
    updated_at: datetime
    
    # Enable compatibility with SQLAlchemy models
    model_config = ConfigDict(from_attributes=True)

class Token(BaseModel):
    """Standard JWT response for local & OAuth login."""
    access_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    """Schema for parsing the JWT payload during dependency injection."""
    sub: Optional[str] = None # This is the User ID in string format
    type: Optional[str] = None # 'access' or 'refresh'