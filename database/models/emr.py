from database.connection import Database
from database.id_generator import generate_id
from database.blockchain_service import generate_emr_hash
from datetime import datetime


class EMRModel:

    def __init__(self):
        self.collection = Database.get_collection("emr_records")

    def create(self, consultation_id: str, patient_id: str, doctor_id: str, emr_data: dict) -> dict:
        emr_id = generate_id("EMR", "emr_records")

        # Generate blockchain hash for this EMR
        bc_result = generate_emr_hash(emr_id, emr_data, patient_id)

        doc = {
            "emr_id": emr_id,
            "consultation_id": consultation_id,
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "chief_complaint": emr_data.get("chief_complaint", ""),
            "soap": emr_data.get("soap", {}),
            "extracted_data": emr_data.get("extracted_data", {}),
            "doctor_edited": False,
            "doctor_notes": "",
            "blockchain": bc_result,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }

        self.collection.insert_one(doc)
        return {"emr_id": emr_id, "blockchain_hash": bc_result["hash"], "tx_id": bc_result["tx_id"]}

    def get_by_consultation(self, consultation_id: str) -> dict:
        return self.collection.find_one({"consultation_id": consultation_id}, {"_id": 0})

    def get_by_patient(self, patient_id: str) -> list:
        return list(self.collection.find({"patient_id": patient_id}, {"_id": 0}).sort("created_at", -1))

    def verify(self, emr_id: str) -> dict:
        doc = self.collection.find_one({"emr_id": emr_id})
        if not doc:
            return {"error": "EMR not found"}
        stored_hash = doc.get("blockchain", {}).get("hash", "")
        from database.blockchain_service import verify_hash
        return verify_hash(emr_id, doc.get("soap", {}), doc.get("patient_id", ""), stored_hash)

    def append_extracted_data(self, emr_id: str, new_data: dict) -> dict:
        """
        Intelligently merge new lab data into existing EMR.
        Keeps only unique fields (deduplicates same values) and updates modified ones.
        Regenerates blockchain hash if changes were made.
        """
        emr = self.collection.find_one({"emr_id": emr_id})
        if not emr:
            return {"error": "EMR not found"}

        existing_data = emr.get("extracted_data", {})
        updates_made = False
        changed_fields = []

        for key, val in new_data.items():
            # Only update if the field is new or the value has changed (unique field logic)
            if key not in existing_data or str(existing_data[key]) != str(val):
                existing_data[key] = val
                updates_made = True
                changed_fields.append(key)

        if not updates_made:
            print(f"ℹ️ No unique or new fields to update in EMR {emr_id}")
            return {"success": True, "message": "No new data", "updates_made": False}

        print(f"✅ Updating EMR {emr_id} with unique fields: {', '.join(changed_fields)}")

        # Regenerate blockchain hash for updated EMR
        bc_result = generate_emr_hash(emr_id, {
            "chief_complaint": emr.get("chief_complaint"),
            "soap": emr.get("soap"),
            "extracted_data": existing_data
        }, emr["patient_id"])

        self.collection.update_one(
            {"emr_id": emr_id},
            {"$set": {
                "extracted_data": existing_data,
                "blockchain": bc_result,
                "updated_at": datetime.utcnow()
            }}
        )

        return {
            "success": True, 
            "updates_made": True,
            "blockchain_hash": bc_result["hash"], 
            "tx_id": bc_result["tx_id"],
            "fields_updated": changed_fields
        }
