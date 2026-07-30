from database.connection import Database
from datetime import datetime


def generate_id(prefix: str, collection_name: str) -> str:
    """
    Generates sequential IDs like:
    PAT-2026-00001
    DOC-2026-00001
    CON-2026-00001
    """
    try:
        db = Database.connect()
        year = datetime.now().year
        count = db[collection_name].count_documents({}) + 1
        return f"{prefix}-{year}-{count:05d}"
    except Exception:
        import uuid
        return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"
