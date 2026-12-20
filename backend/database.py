import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

# Local dev ke liye default SQLite; production mein .env se PostgreSQL URL lega
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./leadflow.db")

# SQLite ko check_same_thread=False chahiye, PostgreSQL ko nahi
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
