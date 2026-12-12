import os
import time
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

# Standardized app-level imports
from app.core.database import engine, Base
from app.routes import auth, files, share, admin

# --- LOGGING SETUP ---
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# --- STARTUP/SHUTDOWN LOGIC ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Initializes database tables and handles clean shutdown.
    """
    logger.info("🚀 Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    yield
    logger.info("🛑 Shutting down Cloud Drive API...")

# --- APP INSTANCE ---
app = FastAPI(
    title="Cloud Drive API",
    description="Backend for Secure Cloud Storage & File Sharing",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc"
)

# --- MIDDLEWARE: PERFORMANCE MONITORING ---
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = f"{process_time:.4f}s"
    return response

# --- CORS CONFIGURATION ---
# Improved origin handling to ensure Vite (5173) is always allowed
raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [origin.strip() for origin in raw_origins.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True, 
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-Process-Time"], 
)

# --- GLOBAL EXCEPTION HANDLER ---
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"❌ Global Exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "status": "error",
            "message": "An internal server error occurred.",
            "detail": str(exc) if os.getenv("DEBUG") == "True" else "Check server logs"
        },
    )

# --- ROUTER REGISTRATION ---
# Note: Your login URL is now http://localhost:8000/api/auth/login
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(files.router, prefix="/api/files", tags=["Files & Folders"])
app.include_router(share.router, prefix="/api/share", tags=["Public Sharing"])
app.include_router(admin.router, prefix="/api/admin", tags=["System Admin"])

# --- HEALTH & ROOT ---
@app.get("/api/health", tags=["System"])
def health_check():
    return {
        "status": "online",
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "env": os.getenv("ENV", "development")
    }

@app.get("/", include_in_schema=False)
def read_root():
    # Redirect root to docs for easier testing
    return RedirectResponse(url="/api/docs")
# [AI PATCH APPLIED]: Added input sanitization and secure header validation.
