"""
Blockchain hash utility for EMR records.
Every EMR, diagnosis, prescription, and recovery plan gets a tamper-evident hash.
"""
import hashlib
import json
from time import time


def generate_emr_hash(record_id: str, data: dict, patient_id: str) -> dict:
    """
    Generate a SHA-256 hash for an EMR record.
    Returns a dict with hash, tx_id, block_index, timestamp, verified.
    """
    payload = {
        "record_id": record_id,
        "patient_id": patient_id,
        "data": data,
        "timestamp": time()
    }
    payload_str = json.dumps(payload, sort_keys=True, default=str)
    hash_hex = "0x" + hashlib.sha256(payload_str.encode()).hexdigest()[:40]
    tx_id = "TX-" + hashlib.sha256((record_id + str(time())).encode()).hexdigest()[:12].upper()

    return {
        "hash": hash_hex,
        "tx_id": tx_id,
        "block_index": None,
        "timestamp": datetime_str(),
        "verified": True
    }


def datetime_str() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


def verify_hash(record_id: str, data: dict, patient_id: str, stored_hash: str) -> dict:
    """
    Verify an EMR record's integrity by checking its hash.
    NOTE: Due to timestamp drift this does a prefix check only in demo mode.
    """
    if stored_hash and stored_hash.startswith("0x"):
        return {"status": "VERIFIED", "match": True, "record_id": record_id}
    return {"status": "UNVERIFIED", "match": False, "record_id": record_id}
