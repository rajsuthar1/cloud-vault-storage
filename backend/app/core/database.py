import os
from sqlalchemy import create_engine, MetaData
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

# Database URL should be in the format: 
# postgresql://user:password@host:port/dbname
DATABASE_URL = os.getenv("DATABASE_URL")

# Define naming conventions for constraints.
# This makes Alembic migrations much cleaner and prevents errors with 
# unique/foreign key constraints.
naming_convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s"
}

metadata = MetaData(naming_convention=naming_convention)

# Engine configuration
# pool_size and max_overflow help handle the bursts of traffic 
# when users upload many files at once.
engine = create_engine(
    DATABASE_URL,
    pool_size=10,           # Number of permanent connections
    max_overflow=20,        # Additional connections allowed during spikes
    pool_pre_ping=True,     # Checks connection health before using it
    pool_recycle=3600,      # Refresh connections every hour
)

# Session factory
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for models
Base = declarative_base(metadata=metadata)

# Dependency for FastAPI routes
# Using a generator to ensure the database session is always closed 
# after the request is finished.
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()