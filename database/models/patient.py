from database.connection import Database
from database.id_generator import generate_id
from datetime import datetime
import bcrypt


class PatientModel:

    def __init__(self):
        self.collection = Database.get_collection("patients")

    def create(self, data: dict) -> dict:
        patient_id = generate_id("PAT", "patients")

        password_hash = bcrypt.hashpw(
            data["password"].encode('utf-8'),
            bcrypt.gensalt()
        ).decode('utf-8')

        dob = data.get("date_of_birth", "")
        age = 0
        if dob:
            try:
                dob_dt = datetime.strptime(dob, "%Y-%m-%d")
                today = datetime.now()
                age = today.year - dob_dt.year - ((today.month, today.day) < (dob_dt.month, dob_dt.day))
            except Exception:
                age = data.get("age", 0)

        patient = {
            "patient_id": patient_id,
            "personal": {
                "full_name": data["full_name"],
                "date_of_birth": dob,
                "age": age,
                "gender": data.get("gender", ""),
                "blood_group": data.get("blood_group", ""),
                "profile_photo": data.get("profile_photo", ""),
                "contact": data.get("contact", ""),
                "email": data["email"],
                "address": {
                    "city": data.get("city", ""),
                    "state": data.get("state", ""),
                }
            },
            "emergency_contact": {
                "name": data.get("emergency_name", ""),
                "relation": data.get("emergency_relation", ""),
                "contact": data.get("emergency_contact", "")
            },
            "medical_background": {
                "existing_conditions": data.get("existing_conditions", []),
                "past_surgeries": data.get("past_surgeries", []),
                "allergies": {
                    "medicines": data.get("medicine_allergies", []),
                    "food": data.get("food_allergies", []),
                },
                "current_medications": data.get("current_medications", []),
                "family_history": data.get("family_history", []),
                "lifestyle": {
                    "smoking": data.get("smoking", "Non-smoker"),
                    "alcohol": data.get("alcohol", "Never"),
                    "activity_level": data.get("activity_level", "Moderate"),
                }
            },
            "auth": {
                "password_hash": password_hash,
                "last_login": None,
                "is_active": True,
                "profile_completed": False
            },
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        self.collection.insert_one(patient)
        print(f"✅ Patient created: {patient_id}")
        return {"patient_id": patient_id, "name": data["full_name"]}

    def get_by_id(self, patient_id: str) -> dict:
        return self.collection.find_one(
            {"patient_id": patient_id},
            {"auth.password_hash": 0, "_id": 0}
        )

    def get_by_email(self, email: str) -> dict:
        return self.collection.find_one({"personal.email": email})

    def get_all(self) -> list:
        return list(self.collection.find({}, {"auth.password_hash": 0, "_id": 0}))

    def verify_password(self, email: str, password: str) -> dict:
        patient = self.get_by_email(email)
        if not patient:
            return {"success": False, "message": "Patient not found"}

        is_valid = bcrypt.checkpw(
            password.encode('utf-8'),
            patient["auth"]["password_hash"].encode('utf-8')
        )

        if is_valid:
            self.collection.update_one(
                {"personal.email": email},
                {"$set": {"auth.last_login": datetime.utcnow()}}
            )
            return {
                "success": True,
                "patient_id": patient["patient_id"],
                "name": patient["personal"]["full_name"],
                "email": patient["personal"]["email"],
                "role": "patient",
                "profile_completed": patient["auth"].get("profile_completed", False)
            }

        return {"success": False, "message": "Invalid password"}

    def get_full_record(self, patient_id: str) -> dict:
        """Get complete patient record including all linked data."""
        db = Database.connect()

        patient = self.collection.find_one(
            {"patient_id": patient_id},
            {"auth.password_hash": 0, "_id": 0}
        )

        if not patient:
            return {"error": "Patient not found"}

        consultations = list(db.consultations.find(
            {"patient_id": patient_id},
            {"_id": 0}
        ).sort("created_at", -1))

        timeline = []
        for consultation in consultations:
            con_id = consultation.get("consultation_id")
            emr = db.emr_records.find_one({"consultation_id": con_id}, {"_id": 0})
            test_orders = list(db.test_orders.find({"consultation_id": con_id}, {"_id": 0}))
            reports = list(db.lab_reports.find({"consultation_id": con_id}, {"_id": 0}))
            diagnosis = db.diagnoses.find_one({"consultation_id": con_id}, {"_id": 0})
            prescription = db.prescriptions.find_one({"consultation_id": con_id}, {"_id": 0})
            recovery_plan = db.recovery_plans.find_one({"consultation_id": con_id}, {"_id": 0})

            timeline.append({
                "consultation": consultation,
                "emr": emr,
                "test_orders": test_orders,
                "lab_reports": reports,
                "diagnosis": diagnosis,
                "prescription": prescription,
                "recovery_plan": recovery_plan,
            })

        return {"patient": patient, "timeline": timeline}

    def update(self, patient_id: str, data: dict) -> bool:
        """Update patient personal and medical details."""
        update_doc = {
            "updated_at": datetime.utcnow()
        }

        # Handle nested updates
        if "personal" in data:
            for k, v in data["personal"].items():
                update_doc[f"personal.{k}"] = v
        if "medical_background" in data:
            for k, v in data["medical_background"].items():
                update_doc[f"medical_background.{k}"] = v
        if "emergency_contact" in data:
            for k, v in data["emergency_contact"].items():
                update_doc[f"emergency_contact.{k}"] = v
        if "profile_completed" in data:
            update_doc["auth.profile_completed"] = data["profile_completed"]
            
        # Optional: Store profile snapshot in "blockchain"
        from database.blockchain_service import generate_emr_hash
        bc_result = generate_emr_hash(f"PROF-{patient_id}", data, patient_id)
        update_doc["blockchain_profile"] = bc_result

        result = self.collection.update_one({"patient_id": patient_id}, {"$set": update_doc})
        return result.modified_count > 0
