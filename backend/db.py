"""
db.py - MongoDB connection and helpers for consultation sessions
"""
import os
from datetime import datetime
from pathlib import Path
from pymongo import MongoClient
from dotenv import load_dotenv

# Resolve .env from the project root regardless of CWD
_env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=_env_path, override=True)

_client = None
_db = None


def get_db():
    global _client, _db
    if _db is None:
        uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017/")
        _client = MongoClient(uri)
        _db = _client[os.getenv("DB_NAME", "smart_emr_db")]
        print(f"✅ MongoDB connected: {os.getenv('DB_NAME', 'smart_emr_db')}")
    return _db


def save_session(session: dict) -> str:
    db = get_db()
    session["saved_at"] = datetime.utcnow().isoformat()
    result = db.consultation_sessions.insert_one(session)
    return str(result.inserted_id)


def get_session(session_id: str) -> dict:
    db = get_db()
    session = db.consultation_sessions.find_one({"session_id": session_id})
    if session:
        session["_id"] = str(session["_id"])
    return session
