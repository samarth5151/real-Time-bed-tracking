from database.connection import Database
from database.id_generator import generate_id
from datetime import datetime
import bcrypt


class DoctorModel:

    def __init__(self):
        self.collection = Database.get_collection("doctors")

    def create(self, data: dict) -> dict:
        doctor_id = generate_id("DOC", "doctors")

        password_hash = bcrypt.hashpw(
            data["password"].encode('utf-8'),
            bcrypt.gensalt()
        ).decode('utf-8')

        doctor = {
            "doctor_id": doctor_id,
            "personal": {
                "full_name": data["full_name"],
                "gender": data.get("gender", ""),
                "profile_photo": data.get("profile_photo", ""),
                "contact": data.get("contact", ""),
                "email": data["email"]
            },
            "professional": {
                "registration_number": data.get("registration_number", "MCI-" + doctor_id),
                "qualification": data.get("qualification", ["MBBS"]),
                "specialization": data.get("specialization", "General Physician"),
                "department": data.get("department", "General Medicine"),
                "hospital_name": data.get("hospital_name", "CAVISTA Hospital"),
                "hospital_address": data.get("hospital_address", ""),
                "years_of_experience": data.get("years_of_experience", 0),
            },
            "blockchain": {
                "wallet_address": data.get("wallet_address", "0x" + doctor_id.replace("-", "").lower()[:16] + "f4e2")
            },
            "auth": {
                "password_hash": password_hash,
                "last_login": None,
                "is_active": True
            },
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        self.collection.insert_one(doctor)
        print(f"✅ Doctor created: {doctor_id}")
        return {"doctor_id": doctor_id, "name": data["full_name"]}

    def get_by_id(self, doctor_id: str) -> dict:
        return self.collection.find_one(
            {"doctor_id": doctor_id},
            {"auth.password_hash": 0, "_id": 0}
        )

    def get_by_email(self, email: str) -> dict:
        return self.collection.find_one({"personal.email": email})

    def verify_password(self, email: str, password: str) -> dict:
        doctor = self.get_by_email(email)
        if not doctor:
            return {"success": False, "message": "Doctor not found"}

        is_valid = bcrypt.checkpw(
            password.encode('utf-8'),
            doctor["auth"]["password_hash"].encode('utf-8')
        )

        if is_valid:
            self.collection.update_one(
                {"personal.email": email},
                {"$set": {"auth.last_login": datetime.utcnow()}}
            )
            return {
                "success": True,
                "doctor_id": doctor["doctor_id"],
                "name": doctor["personal"]["full_name"],
                "email": doctor["personal"]["email"],
                "role": "doctor"
            }

        return {"success": False, "message": "Invalid password"}

    def update(self, doctor_id: str, data: dict) -> bool:
        """Update doctor personal and professional details."""
        update_doc = {
            "updated_at": datetime.utcnow()
        }

        # Handle nested updates
        if "personal" in data:
            for k, v in data["personal"].items():
                update_doc[f"personal.{k}"] = v
        if "professional" in data:
            for k, v in data["professional"].items():
                update_doc[f"professional.{k}"] = v

        result = self.collection.update_one({"doctor_id": doctor_id}, {"$set": update_doc})
        return result.modified_count > 0
