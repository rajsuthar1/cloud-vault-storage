from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import timedelta

from app.core.database import get_db
from app.core import security
from app.models.user import User
from app.schemas.auth import UserCreate, UserOut, Token

# Note: The prefix here is /auth. 
# Combined with main.py's /api/auth prefix, the full path is /api/auth/login
router = APIRouter(tags=["Authentication"])

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """Registers a new user and initializes their storage state."""
    # Check if user already exists
    if db.query(User).filter(User.email == user_in.email).first():
        raise HTTPException(
            status_code=400, 
            detail="A user with this email already exists."
        )
    
    new_user = User(
        email=user_in.email,
        password_hash=security.hash_password(user_in.password),
        full_name=user_in.full_name,
        auth_provider="local",
        is_active=True,
        is_admin=False, # Default to regular user
        storage_quota=10737418240, # 10GB default
        used_storage=0
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.post("/login", response_model=Token)
async def login(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(), 
    db: Session = Depends(get_db)
):
    """Authenticates user via OAuth2 Form, sets HttpOnly cookie."""
    # OAuth2PasswordRequestForm uses 'username' field for the email
    user = db.query(User).filter(User.email == form_data.username).first()
    
    if not user or not security.verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Generate tokens
    access_token = security.create_access_token(data={"sub": str(user.id)})
    refresh_token = security.create_refresh_token(data={"sub": str(user.id)})

    # Store refresh token in DB for session tracking
    user.refresh_token = refresh_token
    db.commit()

    # Set Refresh Token in HttpOnly Cookie (Security Best Practice)
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        max_age=7 * 24 * 60 * 60, # 7 days
        samesite="lax",
        secure=False  # Set to True if using HTTPS/Production
    )

    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/refresh", response_model=Token)
async def refresh_access_token(request: Request, db: Session = Depends(get_db)):
    """Rotates the access token using the HttpOnly refresh cookie."""
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token missing")

    user = db.query(User).filter(User.refresh_token == refresh_token).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    new_access_token = security.create_access_token(data={"sub": str(user.id)})
    return {"access_token": new_access_token, "token_type": "bearer"}

@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(security.get_current_user)):
    """Returns profile for Dashboard user state."""
    return current_user

@router.post("/logout")
async def logout(
    response: Response, 
    current_user: User = Depends(security.get_current_user),
    db: Session = Depends(get_db)
):
    """Clears cookie and invalidates token in DB."""
    current_user.refresh_token = None
    db.commit()
    response.delete_cookie("refresh_token")
    return {"detail": "Successfully logged out"}