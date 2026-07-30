from database.connection import Database
from database.id_generator import generate_id
from database.blockchain_service import generate_emr_hash
from datetime import datetime


class DiagnosisModel:

    def __init__(self):
        self.collection = Database.get_collection("diagnoses")

    def create(self, data: dict) -> dict:
        diag_id = generate_id("DIAG", "diagnoses")
        patient_id = data.get("patient_id", "")

        bc_result = generate_emr_hash(diag_id, data, patient_id)

        doc = {
            "diagnosis_id": diag_id,
            "consultation_id": data.get("consultation_id", ""),
            "patient_id": patient_id,
            "doctor_id": data.get("doctor_id", ""),
            "possible_conditions": data.get("possible_conditions", []),
            "primary_diagnosis": data.get("primary_diagnosis", ""),
            "supporting_evidence": data.get("supporting_evidence", []),
            "icd_codes": data.get("icd_codes", []),
            "verification_status": "Pending",
            "doctor_final_diagnosis": None,
            "doctor_notes": None,
            "verified_date": None,
            "blockchain": bc_result,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        self.collection.insert_one(doc)
        return {"diagnosis_id": diag_id, "blockchain_hash": bc_result["hash"]}

    def verify_diagnosis(self, diagnosis_id: str, doctor_final: str, notes: str) -> dict:
        self.collection.update_one(
            {"diagnosis_id": diagnosis_id},
            {"$set": {
                "verification_status": "Verified",
                "doctor_final_diagnosis": doctor_final,
                "doctor_notes": notes,
                "verified_date": datetime.utcnow(),
                "updated_at": datetime.utcnow()
            }}
        )
        return {"status": "verified"}

    def save_suggestion(self, diagnosis_id: str, doctor_notes: str, doctor_final_diagnosis: str = "") -> dict:
        """Save doctor's interim suggestion/notes without marking as Verified."""
        update_fields = {
            "doctor_notes": doctor_notes,
            "updated_at": datetime.utcnow()
        }
        if doctor_final_diagnosis.strip():
            update_fields["doctor_final_diagnosis"] = doctor_final_diagnosis
        self.collection.update_one(
            {"diagnosis_id": diagnosis_id},
            {"$set": update_fields}
        )
        return {"status": "suggestion_saved", "diagnosis_id": diagnosis_id}

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}).sort("created_at", -1))

    def get_pending(self, doctor_id: str = None) -> list:
        query = {"verification_status": "Pending"}
        if doctor_id:
            query["doctor_id"] = doctor_id
        return list(self.collection.find(query, {"_id": 0}))


class PrescriptionModel:

    def __init__(self):
        self.collection = Database.get_collection("prescriptions")

    def create(self, data: dict) -> dict:
        presc_id = generate_id("PRESC", "prescriptions")
        patient_id = data.get("patient_id", "")

        bc_result = generate_emr_hash(presc_id, data, patient_id)

        doc = {
            "prescription_id": presc_id,
            "consultation_id": data.get("consultation_id", ""),
            "patient_id": patient_id,
            "doctor_id": data.get("doctor_id", ""),
            "medicines": data.get("medicines", []),
            "blockchain": bc_result,
            "created_at": datetime.utcnow(),
        }

        self.collection.insert_one(doc)
        return {"prescription_id": presc_id, "blockchain_hash": bc_result["hash"]}

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}).sort("created_at", -1))


class RecoveryPlanModel:

    def __init__(self):
        self.collection = Database.get_collection("recovery_plans")

    def create(self, data: dict) -> dict:
        plan_id = generate_id("RCVY", "recovery_plans")
        patient_id = data.get("patient_id", "")

        bc_result = generate_emr_hash(plan_id, data, patient_id)

        doc = {
            "plan_id": plan_id,
            "consultation_id": data.get("consultation_id", ""),
            "patient_id": patient_id,
            "doctor_id": data.get("doctor_id", ""),
            "diagnosis_id": data.get("diagnosis_id", ""),
            "diet": data.get("diet", {}),
            "lifestyle": data.get("lifestyle", {}),
            "dos_and_donts": data.get("dos_and_donts", {}),
            "follow_up_schedule": data.get("follow_up_schedule", []),
            "verification_status": "Pending",
            "blockchain": bc_result,
            "created_at": datetime.utcnow(),
        }

        self.collection.insert_one(doc)
        return {"plan_id": plan_id, "blockchain_hash": bc_result["hash"]}

    def verify(self, plan_id: str) -> dict:
        self.collection.update_one(
            {"plan_id": plan_id},
            {"$set": {"verification_status": "Verified", "updated_at": datetime.utcnow()}}
        )
        return {"status": "verified"}

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}).sort("created_at", -1))

    def get_pending(self) -> list:
        return list(self.collection.find({"verification_status": "Pending"}, {"_id": 0}))


class LabReportModel:

    def __init__(self):
        self.collection = Database.get_collection("lab_reports")

    def create(self, data: dict) -> dict:
        report_id = generate_id("RPT", "lab_reports")
        patient_id = data.get("patient_id", "")

        bc_result = generate_emr_hash(report_id, data, patient_id)

        doc = {
            "report_id": report_id,
            "test_order_id": data.get("test_order_id", ""),
            "consultation_id": data.get("consultation_id", ""),
            "patient_id": patient_id,
            "uploaded_by": data.get("uploaded_by", patient_id),
            "upload_date": datetime.utcnow(),
            "file_path": data.get("file_path", ""),
            "file_name": data.get("file_name", ""),
            "report_type": data.get("report_type", ""),
            "key_values": data.get("key_values", {}),
            "doctor_reviewed": False,
            "doctor_notes": None,
            "blockchain": bc_result,
            "created_at": datetime.utcnow(),
        }

        self.collection.insert_one(doc)
        return {"report_id": report_id, "blockchain_hash": bc_result["hash"]}

    def mark_reviewed(self, report_id: str, notes: str = "") -> dict:
        self.collection.update_one(
            {"report_id": report_id},
            {"$set": {"doctor_reviewed": True, "doctor_notes": notes, "updated_at": datetime.utcnow()}}
        )
        return {"status": "reviewed"}

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}).sort("created_at", -1))

    def get_unreviewed(self, doctor_id: str = None) -> list:
        query = {"doctor_reviewed": False}
        if doctor_id:
            # Filter by reports associated with consultations by this doctor
            # Lab reports link to patients, not directly to doctors.
            # We use consultation_id to find reports for this doctor's patients.
            # Simplest approach: filter by doctor_id stored on test orders,
            # but lab_reports don't store doctor_id directly.
            # We'll leave this as all-unreviewed if no doctor_id match field exists.
            pass
        return list(self.collection.find(query, {"_id": 0}))


class TestOrderModel:

    def __init__(self):
        self.collection = Database.get_collection("test_orders")

    def create(self, data: dict) -> dict:
        order_id = generate_id("TEST", "test_orders")

        doc = {
            "order_id": order_id,
            "consultation_id": data.get("consultation_id", ""),
            "patient_id": data.get("patient_id", ""),
            "doctor_id": data.get("doctor_id", ""),
            "test_type": data.get("test_type", ""),
            "test_name": data.get("test_name", ""),
            "instructions": data.get("instructions", ""),
            "lab_center": data.get("lab_center", ""),
            "status": "Pending",
            "created_at": datetime.utcnow(),
        }

        self.collection.insert_one(doc)
        return {"order_id": order_id}

    def update_status(self, order_id: str, status: str) -> dict:
        self.collection.update_one(
            {"order_id": order_id},
            {"$set": {"status": status, "updated_at": datetime.utcnow()}}
        )
        return {"status": status}

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}))


class ConsultationModel:

    def __init__(self):
        self.collection = Database.get_collection("consultations")

    def create(self, patient_id: str, doctor_id: str, visit_type: str = "OPD", chief_complaint: str = "") -> dict:
        con_id = generate_id("CON", "consultations")

        doc = {
            "consultation_id": con_id,
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "status": "in-progress",
            "visit": {
                "type": visit_type,
                "date": datetime.utcnow(),
                "chief_complaint": chief_complaint,
            },
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        self.collection.insert_one(doc)
        return {"consultation_id": con_id}

    def complete(self, consultation_id: str) -> dict:
        self.collection.update_one(
            {"consultation_id": consultation_id},
            {"$set": {"status": "completed", "updated_at": datetime.utcnow()}}
        )
        return {"status": "completed"}

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}).sort("created_at", -1))

    def get_active(self, doctor_id: str = None) -> list:
        query = {"status": "in-progress"}
        if doctor_id:
            query["doctor_id"] = doctor_id
        return list(self.collection.find(query, {"_id": 0}))

