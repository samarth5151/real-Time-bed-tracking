from dotenv import load_dotenv
load_dotenv()  # Load environment variables BEFORE importing agents

import sys
import os

if sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')
if sys.stderr.encoding.lower() != 'utf-8':
    sys.stderr.reconfigure(encoding='utf-8')

import json
import uuid
import shutil
import asyncio
from fastapi import FastAPI, Response, UploadFile, File, HTTPException, Depends, Form, WebSocket, WebSocketDisconnect, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import traceback

# ── AI / Orchestrator ──────────────────────────────────────────────────────────
from backend.orchestrator.orchestrator import build_orchestrator_graph
from backend.utils.pdf_generator import generate_pdf_from_analysis
from backend.agents.report_reader import report_reader_agent
from backend.agents.conversation_extractor import conversation_extractor_agent
from backend.agents.final_diagnosis_agent import final_diagnosis_agent
from backend.agents.conversation_processor import (
    process_multilingual_transcript,
    process_audio_with_diarization,
    process_transcript_with_gemini,
)

# ── MongoDB Database Layer ─────────────────────────────────────────────────────
DB_AVAILABLE = False
try:
    from database.connection import Database
    from database.setup import setup_database
    from database.models.doctor import DoctorModel
    from database.models.patient import PatientModel
    from database.models.emr import EMRModel
    from database.models.medical import (
        DiagnosisModel, PrescriptionModel, RecoveryPlanModel,
        LabReportModel, TestOrderModel, ConsultationModel
    )
    from database.blockchain_service import generate_emr_hash, verify_hash

    # Test connectivity
    if Database.ping():
        setup_database()
        DB_AVAILABLE = True
        print("✅ MongoDB connected and database ready")
    else:
        print("⚠️  MongoDB not reachable — DB routes will return 503")
except Exception as e:
    print(f"⚠️  MongoDB unavailable: {e} — running in AI-only mode")

# ── FastAPI App ────────────────────────────────────────────────────────────────
app = FastAPI(title="CAVISTA Smart EMR API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

graph = build_orchestrator_graph()

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


# ═══════════════════════════════════════════════════════
# HELPER
# ═══════════════════════════════════════════════════════

def require_db():
    if not DB_AVAILABLE:
        raise HTTPException(status_code=503, detail="MongoDB not available")


# ═══════════════════════════════════════════════════════
# REQUEST/RESPONSE MODELS
# ═══════════════════════════════════════════════════════

class PatientInput(BaseModel):
    symptoms: str
    age: int | None = None
    gender: str | None = None
    medicalHistory: str | None = None
    currentMedications: str | list[str] | None = None
    urgency: str | None = None


class ConversationInput(BaseModel):
    raw_transcript: str


class ConversationProcessInput(BaseModel):
    transcript: str
    language_hint: str | None = None


class ConversationAnalyzeInput(BaseModel):
    raw_transcript: str | None = None
    symptoms: str | None = None
    age: int | None = None
    gender: str | None = None
    medicalHistory: str | None = None
    currentMedications: str | list[str] | None = None
    urgency: str | None = None


class PdfInput(BaseModel):
    patient_info: dict | None = None
    symptom_analysis: dict | None = None
    literature: dict | None = None
    case_matcher: dict | None = None
    treatment: dict | None = None
    summary: dict | None = None
    final_diagnosis: dict | None = None


class FinalDiagnosisInput(BaseModel):
    symptoms: str
    age: int | None = None
    gender: str | None = None
    medicalHistory: str | None = None
    currentMedications: str | list[str] | None = None
    urgency: str | None = None
    first_visit_analysis: dict
    lab_report: dict


# ── Auth Models ────────────────────────────────────────
class RegisterDoctorInput(BaseModel):
    full_name: str
    email: str
    password: str
    specialization: str = "General Physician"
    hospital_name: str = "CAVISTA Hospital"
    qualification: List[str] = ["MBBS"]
    years_of_experience: int = 0
    gender: str = ""
    contact: str = ""
    registration_number: str = ""
    department: str = "General Medicine"


class RegisterPatientInput(BaseModel):
    full_name: str
    email: str
    password: str
    date_of_birth: str = ""
    gender: str = ""
    blood_group: str = ""
    contact: str = ""
    city: str = ""
    state: str = ""
    existing_conditions: List[str] = []
    medicine_allergies: List[str] = []
    emergency_name: str = ""
    emergency_relation: str = ""
    emergency_contact: str = ""


class LoginInput(BaseModel):
    email: str
    password: str
    role: str  # "doctor" or "patient"


# ── EMR Models ─────────────────────────────────────────
class CreateEMRInput(BaseModel):
    consultation_id: str
    patient_id: str
    doctor_id: str
    chief_complaint: str = ""
    soap: dict = {}
    extracted_data: dict = {}


class CreateConsultationInput(BaseModel):
    patient_id: str
    doctor_id: str
    visit_type: str = "OPD"
    chief_complaint: str = ""


class CreateDiagnosisInput(BaseModel):
    consultation_id: str
    patient_id: str
    doctor_id: str
    possible_conditions: List[dict] = []
    primary_diagnosis: str = ""
    supporting_evidence: List[str] = []
    icd_codes: List[str] = []


class VerifyDiagnosisInput(BaseModel):
    doctor_final_diagnosis: str
    doctor_notes: str = ""


class CreatePrescriptionInput(BaseModel):
    consultation_id: str
    patient_id: str
    doctor_id: str
    medicines: List[dict] = []


class CreateRecoveryPlanInput(BaseModel):
    consultation_id: str
    patient_id: str
    doctor_id: str
    diagnosis_id: str = ""
    diet: dict = {}
    lifestyle: dict = {}
    dos_and_donts: dict = {}
    follow_up_schedule: List[str] = []


class MarkReviewedInput(BaseModel):
    doctor_notes: str = ""


class SaveSuggestionInput(BaseModel):
    doctor_notes: str
    doctor_final_diagnosis: str = ""


# ═══════════════════════════════════════════════════════
# ROOT
# ═══════════════════════════════════════════════════════

@app.get("/")
def root():
    return {
        "message": "CAVISTA Smart EMR API v2.0 🚀",
        "db_available": DB_AVAILABLE,
        "endpoints": {
            "auth": ["/auth/register/doctor", "/auth/register/patient", "/auth/login"],
            "emr": ["/emr/create", "/emr/patient/{patient_id}"],
            "diagnosis": ["/diagnosis/create", "/diagnosis/verify/{id}"],
            "ai": ["/analyze", "/analyze-conversation", "/upload-report", "/final-diagnosis"]
        }
    }


@app.get("/health")
def health():
    return {"status": "ok", "db": DB_AVAILABLE, "timestamp": datetime.utcnow().isoformat()}


# ═══════════════════════════════════════════════════════
# AUTH ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/auth/register/doctor")
def register_doctor(data: RegisterDoctorInput):
    require_db()
    try:
        model = DoctorModel()
        existing = model.get_by_email(data.email)
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        result = model.create(data.dict())
        return {"success": True, "doctor_id": result["doctor_id"], "name": result["name"], "role": "doctor"}
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/auth/register/patient")
def register_patient(data: RegisterPatientInput):
    require_db()
    try:
        model = PatientModel()
        existing = model.get_by_email(data.email)
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        result = model.create(data.dict())
        return {"success": True, "patient_id": result["patient_id"], "name": result["name"], "role": "patient"}
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/auth/login")
def login(data: LoginInput):
    require_db()
    try:
        if data.role == "doctor":
            model = DoctorModel()
            result = model.verify_password(data.email, data.password)
            if result["success"]:
                return {
                    "success": True,
                    "user_id": result["doctor_id"],
                    "name": result["name"],
                    "email": result["email"],
                    "role": "doctor"
                }
        elif data.role == "patient":
            model = PatientModel()
            result = model.verify_password(data.email, data.password)
            if result["success"]:
                return {
                    "success": True,
                    "user_id": result["patient_id"],
                    "name": result["name"],
                    "email": result["email"],
                    "role": "patient",
                    "profile_completed": result.get("profile_completed", False)
                }
        else:
            raise HTTPException(status_code=400, detail="Role must be 'doctor' or 'patient'")

        raise HTTPException(status_code=401, detail=result.get("message", "Invalid credentials"))
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/auth/doctor/{doctor_id}")
def get_doctor(doctor_id: str):
    require_db()
    try:
        model = DoctorModel()
        doctor = model.get_by_id(doctor_id)
        if not doctor:
            raise HTTPException(status_code=404, detail="Doctor not found")
        return doctor
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/auth/patient/{patient_id}")
def get_patient(patient_id: str):
    require_db()
    try:
        model = PatientModel()
        patient = model.get_by_id(patient_id)
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        return patient
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/auth/patients")
def get_all_patients():
    require_db()
    try:
        model = PatientModel()
        patients = model.get_all()
        return {"patients": patients}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/auth/patient/update/{patient_id}")
def update_patient(patient_id: str, data: dict):
    require_db()
    try:
        model = PatientModel()
        success = model.update(patient_id, data)
        return {"success": success}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/auth/doctor/update/{doctor_id}")
def update_doctor(doctor_id: str, data: dict):
    require_db()
    try:
        model = DoctorModel()
        success = model.update(doctor_id, data)
        return {"success": success}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# CONSULTATION ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/consultations/create")
def create_consultation(data: CreateConsultationInput):
    require_db()
    try:
        model = ConsultationModel()
        result = model.create(
            patient_id=data.patient_id,
            doctor_id=data.doctor_id,
            visit_type=data.visit_type,
            chief_complaint=data.chief_complaint
        )
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/consultations/patient/{patient_id}")
def get_patient_consultations(patient_id: str):
    require_db()
    try:
        model = ConsultationModel()
        return {"consultations": model.get_by_patient(patient_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/consultations/active")
def get_active_consultations(doctor_id: Optional[str] = None):
    require_db()
    try:
        model = ConsultationModel()
        return {"consultations": model.get_active(doctor_id=doctor_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/consultations/complete/{consultation_id}")
def complete_consultation(consultation_id: str):
    require_db()
    try:
        model = ConsultationModel()
        result = model.complete(consultation_id)
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# EMR ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/emr/create")
def create_emr(data: CreateEMRInput):
    require_db()
    try:
        model = EMRModel()
        result = model.create(
            consultation_id=data.consultation_id,
            patient_id=data.patient_id,
            doctor_id=data.doctor_id,
            emr_data={
                "chief_complaint": data.chief_complaint,
                "soap": data.soap,
                "extracted_data": data.extracted_data
            }
        )
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/emr/patient/{patient_id}")
def get_patient_emrs(patient_id: str):
    require_db()
    try:
        model = EMRModel()
        emrs = model.get_by_patient(patient_id)
        return {"emrs": emrs}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})



@app.get("/emr/verify/{emr_id}")
def verify_emr(emr_id: str):
    require_db()
    try:
        model = EMRModel()
        return model.verify(emr_id)
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/emr/append/{emr_id}")
async def append_emr_data(emr_id: str, request: Request):
    """Append / merge new extracted data into an existing EMR record.
    Used by the patient onboarding flow to continuously update the baseline EMR."""
    require_db()
    try:
        data = await request.json()
        model = EMRModel()
        result = model.append_extracted_data(emr_id, data)
        return result
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# DIAGNOSIS ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/diagnosis/create")
def create_diagnosis(data: CreateDiagnosisInput):
    require_db()
    try:
        model = DiagnosisModel()
        result = model.create(data.dict())
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/diagnosis/verify/{diagnosis_id}")
def verify_diagnosis(diagnosis_id: str, data: VerifyDiagnosisInput):
    require_db()
    try:
        model = DiagnosisModel()
        result = model.verify_diagnosis(diagnosis_id, data.doctor_final_diagnosis, data.doctor_notes)
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/diagnosis/suggest/{diagnosis_id}")
def save_diagnosis_suggestion(diagnosis_id: str, data: SaveSuggestionInput):
    """Save a doctor's interim suggestion/notes on a diagnosis (without full verification)."""
    require_db()
    try:
        model = DiagnosisModel()
        result = model.save_suggestion(diagnosis_id, data.doctor_notes, data.doctor_final_diagnosis)
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/diagnosis/patient/{patient_id}")
def get_patient_diagnoses(patient_id: str):
    require_db()
    try:
        model = DiagnosisModel()
        return {"diagnoses": model.get_by_patient(patient_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/diagnosis/pending")
def get_pending_diagnoses(doctor_id: Optional[str] = None):
    require_db()
    try:
        model = DiagnosisModel()
        return {"diagnoses": model.get_pending(doctor_id=doctor_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# PRESCRIPTION ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/prescriptions/create")
def create_prescription(data: CreatePrescriptionInput):
    require_db()
    try:
        model = PrescriptionModel()
        result = model.create(data.dict())
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/prescriptions/patient/{patient_id}")
def get_patient_prescriptions(patient_id: str):
    require_db()
    try:
        model = PrescriptionModel()
        return {"prescriptions": model.get_by_patient(patient_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# RECOVERY PLAN ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/recovery/create")
def create_recovery_plan(data: CreateRecoveryPlanInput):
    require_db()
    try:
        model = RecoveryPlanModel()
        result = model.create(data.dict())
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/recovery/verify/{plan_id}")
def verify_recovery_plan(plan_id: str):
    require_db()
    try:
        model = RecoveryPlanModel()
        return model.verify(plan_id)
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/recovery/patient/{patient_id}")
def get_patient_recovery_plans(patient_id: str):
    require_db()
    try:
        model = RecoveryPlanModel()
        return {"plans": model.get_by_patient(patient_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/recovery/pending")
def get_pending_recovery_plans(doctor_id: Optional[str] = None):
    require_db()
    try:
        from database.connection import Database
        collection = Database.get_collection("recovery_plans")
        query = {"verification_status": "Pending"}
        if doctor_id:
            query["doctor_id"] = doctor_id
        plans = list(collection.find(query, {"_id": 0}))
        return {"plans": plans}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# LAB REPORTS ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.get("/reports/patient/{patient_id}")
def get_patient_reports(patient_id: str):
    require_db()
    try:
        model = LabReportModel()
        return {"reports": model.get_by_patient(patient_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/reports/unreviewed")
def get_unreviewed_reports(doctor_id: Optional[str] = None):
    require_db()
    try:
        model = LabReportModel()
        return {"reports": model.get_unreviewed(doctor_id=doctor_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/reports/review/{report_id}")
def mark_report_reviewed(report_id: str, data: MarkReviewedInput):
    require_db()
    try:
        model = LabReportModel()
        return model.mark_reviewed(report_id, data.doctor_notes)
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# TEST ORDERS
# ═══════════════════════════════════════════════════════

@app.get("/test-orders/patient/{patient_id}")
def get_patient_test_orders(patient_id: str):
    require_db()
    try:
        model = TestOrderModel()
        return {"orders": model.get_by_patient(patient_id)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# PATIENT FULL RECORD
# ═══════════════════════════════════════════════════════

@app.get("/patient-record/{patient_id}")
def get_full_patient_record(patient_id: str):
    require_db()
    try:
        model = PatientModel()
        return model.get_full_record(patient_id)
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/consultation/create")
@app.post("/consultations/create")  # alias – frontend uses plural
def create_consultation(data: CreateConsultationInput):
    require_db()
    try:
        model = ConsultationModel()
        result = model.create(data.patient_id, data.doctor_id, data.visit_type, data.chief_complaint)
        return {"success": True, **result}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/consultation/complete/{consultation_id}")
@app.post("/consultations/complete/{consultation_id}")  # alias – frontend uses plural
def complete_consultation(consultation_id: str):
    require_db()
    try:
        model = ConsultationModel()
        result = model.complete(consultation_id)
        return result
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.get("/consultation/active")
@app.get("/consultations/active")  # alias – frontend uses plural
def get_active_consultations():
    require_db()
    try:
        model = ConsultationModel()
        return {"consultations": model.get_active()}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/system/seed")
def seed_dummy_data():
    """Seed the database with high-quality, fully-linked dummy data for demonstration.
    Creates realistic consultations with all associated records so every Patient Dashboard tab is populated."""
    require_db()
    try:
        from database.models.medical import (
            PrescriptionModel, RecoveryPlanModel, DiagnosisModel,
            LabReportModel, TestOrderModel, ConsultationModel
        )
        from database.models.patient import PatientModel
        from database.models.emr import EMRModel

        patient_model = PatientModel()
        patients = patient_model.get_all()
        if not patients:
            return {"error": "No patients found to seed for. Please register a patient first."}

        p = patients[0]
        p_id = p["patient_id"]

        # Get a doctor id (if available)
        doc_id = "DOC-SEED-001"
        try:
            from database.connection import Database
            db = Database.connect()
            first_doc = db.doctors.find_one({}, {"doctor_id": 1, "_id": 0})
            if first_doc and first_doc.get("doctor_id"):
                doc_id = first_doc["doctor_id"]
        except Exception:
            pass

        con_model = ConsultationModel()
        emr_model = EMRModel()
        diag_model = DiagnosisModel()
        presc_model = PrescriptionModel()
        recovery_model = RecoveryPlanModel()
        test_model = TestOrderModel()
        lab_model = LabReportModel()
        created = []

        # ─── CONSULTATION 1: Chest Pain + Mild Seasonal Influenza ──────────────
        c1 = con_model.create(p_id, doc_id, "OPD", "Persistent chest pain with mild fever and body ache")
        c1_id = c1["consultation_id"]

        emr_model.create(c1_id, p_id, doc_id, {
            "chief_complaint": "Persistent chest pain with mild fever and body ache",
            "soap": {
                "subjective": "Patient reports sharp chest pain (3 days), low-grade fever (99.8°F), fatigue, nasal congestion, and mild headache. No shortness of breath or cough.",
                "objective": "Temp 99.8°F, BP 128/82, HR 88, SpO2 98%. Lungs clear. No chest wall tenderness.",
                "assessment": "Likely seasonal influenza with atypical chest wall pain; rule out cardiac causes via ECG and bloodwork.",
                "plan": "CBC, CRP, Troponin, ECG. Start antipyretics. Follow-up in 3 days."
            },
            "extracted_data": {
                "temperature": "99.8°F",
                "blood_pressure": "128/82 mmHg",
                "heart_rate": "88 bpm",
                "spo2": "98%"
            }
        })

        # Test orders for consultation 1
        t1 = test_model.create({
            "consultation_id": c1_id, "patient_id": p_id, "doctor_id": doc_id,
            "test_type": "Blood Work", "test_name": "Complete Blood Count (CBC)",
            "instructions": "Fasting for 8 hours. Avoid heavy meals the night before.",
            "lab_center": "CAVISTA Central Lab"
        })
        test_model.update_status(t1["order_id"], "Report Uploaded")

        t2 = test_model.create({
            "consultation_id": c1_id, "patient_id": p_id, "doctor_id": doc_id,
            "test_type": "Blood Work", "test_name": "C-Reactive Protein (CRP)",
            "instructions": "No special preparation. Report same day.",
            "lab_center": "CAVISTA Central Lab"
        })
        test_model.update_status(t2["order_id"], "Report Uploaded")

        t3 = test_model.create({
            "consultation_id": c1_id, "patient_id": p_id, "doctor_id": doc_id,
            "test_type": "Cardiac", "test_name": "Troponin I",
            "instructions": "No fasting required.",
            "lab_center": "CAVISTA Central Lab"
        })
        test_model.update_status(t3["order_id"], "Report Uploaded")

        # Lab reports for consultation 1
        lab_model.create({
            "patient_id": p_id, "consultation_id": c1_id,
            "test_order_id": t1["order_id"],
            "file_name": "cbc_report.pdf", "report_type": "Complete Blood Count",
            "key_values": {
                "Hemoglobin": "13.2 g/dL", "WBC Count": "11,200 /µL ↑",
                "Platelet Count": "245,000 /µL", "RBC Count": "4.8 M/µL",
                "Neutrophils": "72% ↑", "Lymphocytes": "22%",
                "ESR": "28 mm/hr ↑", "MCV": "88 fL"
            }
        })

        lab_model.create({
            "patient_id": p_id, "consultation_id": c1_id,
            "test_order_id": t2["order_id"],
            "file_name": "crp_report.pdf", "report_type": "C-Reactive Protein",
            "key_values": {
                "CRP": "18.5 mg/L ↑", "hs-CRP": "12.3 mg/L ↑",
                "Reference Range": "< 5.0 mg/L"
            }
        })

        lab_model.create({
            "patient_id": p_id, "consultation_id": c1_id,
            "test_order_id": t3["order_id"],
            "file_name": "troponin_report.pdf", "report_type": "Troponin I",
            "key_values": {
                "Troponin I": "0.01 ng/mL", "Status": "NORMAL",
                "Reference Range": "< 0.04 ng/mL"
            }
        })

        # Diagnosis for consultation 1
        d1 = diag_model.create({
            "patient_id": p_id, "doctor_id": doc_id, "consultation_id": c1_id,
            "primary_diagnosis": "Mild Seasonal Influenza with Costochondritis",
            "possible_conditions": [
                {"name": "Seasonal Influenza (H1N1)", "confidence": 78, "reason": "Fever, fatigue, body ache, elevated WBC and CRP consistent with viral infection"},
                {"name": "Costochondritis", "confidence": 72, "reason": "Non-cardiac chest pain, normal Troponin, reproducible on palpation"},
                {"name": "Upper Respiratory Infection", "confidence": 45, "reason": "Nasal congestion, mild headache, low-grade fever"},
                {"name": "Acute Coronary Syndrome", "confidence": 5, "reason": "Ruled out — normal Troponin I and ECG findings"}
            ],
            "supporting_evidence": [
                "Elevated WBC (11,200/µL) — mild leukocytosis indicating infection",
                "CRP 18.5 mg/L — acute inflammatory response",
                "Normal Troponin I (0.01 ng/mL) — excludes cardiac cause",
                "Low-grade fever (99.8°F) with nasal congestion",
                "No cardiac risk factors in patient history"
            ],
            "icd_codes": ["J11.1", "M94.0"]
        })
        diag_model.verify_diagnosis(d1["diagnosis_id"], "Mild Seasonal Influenza with Costochondritis", "Patient presented with atypical chest pain mimicking cardiac origin. Lab work-up confirms viral etiology with associated chest wall inflammation. Cardiac causes excluded. Recommend symptomatic management.")

        # Prescription for consultation 1
        presc_model.create({
            "patient_id": p_id, "doctor_id": doc_id, "consultation_id": c1_id,
            "medicines": [
                {"name": "Oseltamivir (Tamiflu)", "dosage": "75mg", "frequency": "Twice daily", "duration": "5 days", "timing": "After meals", "instructions": "Complete the full course even if symptoms improve"},
                {"name": "Paracetamol", "dosage": "650mg", "frequency": "Every 6 hours (SOS)", "duration": "5 days", "timing": "After meals", "instructions": "Only when fever > 100°F or body ache is severe"},
                {"name": "Ibuprofen", "dosage": "400mg", "frequency": "Twice daily", "duration": "5 days", "timing": "After meals", "instructions": "For chest wall pain relief. Take with food to avoid gastric irritation."},
                {"name": "Cetirizine", "dosage": "10mg", "frequency": "Once daily", "duration": "7 days", "timing": "Bedtime", "instructions": "For nasal congestion and mild allergic symptoms"}
            ]
        })

        # Recovery plan for consultation 1
        rp1 = recovery_model.create({
            "patient_id": p_id, "doctor_id": doc_id, "consultation_id": c1_id,
            "diagnosis_id": d1["diagnosis_id"],
            "diet": {
                "to_eat": [
                    "Warm soups (chicken broth, vegetable soup)",
                    "Vitamin C-rich fruits (oranges, guava, kiwi)",
                    "Lean protein (grilled chicken, eggs, dal)",
                    "Whole grains (oatmeal, brown rice)",
                    "Warm fluids — herbal tea, turmeric milk, ginger water"
                ],
                "to_avoid": [
                    "Cold beverages and ice cream",
                    "Processed/fried foods",
                    "Excessive caffeine and alcohol",
                    "Dairy products (may worsen congestion)",
                    "Spicy foods (may cause acid reflux)"
                ],
                "meal_timing": [
                    "Breakfast at 8:00 AM — light and warm",
                    "Mid-morning snack at 11:00 AM — fruit or juice",
                    "Lunch at 1:00 PM — balanced meal with protein",
                    "Evening snack at 4:30 PM — herbal tea",
                    "Dinner by 7:30 PM — soup-based, easy to digest"
                ]
            },
            "lifestyle": {
                "exercise": ["No strenuous activity for 5 days", "Light walking (10-15 mins) after fever resolves", "Deep breathing exercises 3x daily for chest comfort"],
                "sleep": ["Minimum 8-9 hours of sleep", "Elevate head with extra pillow to ease congestion", "Maintain consistent sleep schedule"],
                "restrictions": ["Avoid AC/cold environments", "No swimming or cold showers", "Avoid crowded places to prevent spread"]
            },
            "dos_and_donts": {
                "dos": [
                    "Stay hydrated (at least 3L warm fluids/day)",
                    "Monitor temperature twice daily",
                    "Steam inhalation 2-3 times a day",
                    "Wash hands frequently",
                    "Rest and avoid physical exertion"
                ],
                "donts": [
                    "Don't skip prescribed antiviral medications",
                    "Avoid self-medicating with antibiotics",
                    "Don't ignore worsening chest pain or breathing difficulty",
                    "Avoid smoking and passive smoke exposure",
                    "Don't consume cold foods/drinks"
                ]
            },
            "follow_up_schedule": [
                "Day 3: Virtual check-in — fever and symptom progress review",
                "Day 5: In-person visit — repeat CRP if symptoms persist",
                "Day 10: Final follow-up — clearance and return-to-activity assessment",
                "Day 30: Preventive health review and flu vaccination discussion"
            ]
        })
        recovery_model.verify(rp1["plan_id"])

        # Complete consultation 1
        con_model.complete(c1_id)
        created.append(f"✅ Consultation 1 ({c1_id}): Chest Pain — full records created")

        # ─── CONSULTATION 2: Routine Check-up (Active / In-Progress) ──────────
        c2 = con_model.create(p_id, doc_id, "OPD", "Routine health check-up and blood sugar monitoring")
        c2_id = c2["consultation_id"]

        emr_model.create(c2_id, p_id, doc_id, {
            "chief_complaint": "Routine health check-up and blood sugar monitoring",
            "soap": {
                "subjective": "Patient reports feeling well. No acute complaints. Wants annual diabetic screening and general metabolic panel.",
                "objective": "Vitals: BP 122/78, HR 72, Temp 98.4°F, BMI 24.8. Exam unremarkable.",
                "assessment": "Routine wellness visit. No acute findings. Order metabolic panel and HbA1c.",
                "plan": "FBS, HbA1c, Lipid Panel, Liver Function Test. Follow-up after reports."
            },
            "extracted_data": {
                "blood_pressure": "122/78 mmHg",
                "heart_rate": "72 bpm",
                "temperature": "98.4°F",
                "bmi": "24.8"
            }
        })

        # Pending tests for consultation 2 (shows as "Pending" in the Tests tab)
        test_model.create({
            "consultation_id": c2_id, "patient_id": p_id, "doctor_id": doc_id,
            "test_type": "Blood Work", "test_name": "Fasting Blood Sugar (FBS)",
            "instructions": "12-hour overnight fasting. No tea/coffee in the morning.",
            "lab_center": "CAVISTA Diagnostics"
        })

        test_model.create({
            "consultation_id": c2_id, "patient_id": p_id, "doctor_id": doc_id,
            "test_type": "Blood Work", "test_name": "HbA1c (Glycated Hemoglobin)",
            "instructions": "No fasting required. Report available in 24 hours.",
            "lab_center": "CAVISTA Diagnostics"
        })

        test_model.create({
            "consultation_id": c2_id, "patient_id": p_id, "doctor_id": doc_id,
            "test_type": "Blood Work", "test_name": "Lipid Profile",
            "instructions": "12-hour fasting. Avoid high-fat meals the day before.",
            "lab_center": "CAVISTA Diagnostics"
        })

        created.append(f"✅ Consultation 2 ({c2_id}): Routine Check-up — with 3 pending tests")

        return {
            "success": True,
            "patient_id": p_id,
            "message": f"Successfully seeded comprehensive demo data for patient {p_id}",
            "details": created
        }
    except Exception as e:
        print(f"Seed Error: {traceback.format_exc()}")
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# BLOCKCHAIN HASH VERIFICATION
# ═══════════════════════════════════════════════════════

@app.get("/blockchain/verify/{record_id}")
def verify_blockchain_hash(record_id: str):
    require_db()
    try:
        db = Database.connect()
        for collection, id_field in [
            ("emr_records", "emr_id"),
            ("diagnoses", "diagnosis_id"),
            ("prescriptions", "prescription_id"),
            ("recovery_plans", "plan_id"),
            ("lab_reports", "report_id"),
        ]:
            doc = db[collection].find_one({id_field: record_id}, {"_id": 0})
            if doc:
                bc = doc.get("blockchain", {})
                return {
                    "record_id": record_id,
                    "collection": collection,
                    "hash": bc.get("hash"),
                    "tx_id": bc.get("tx_id"),
                    "verified": bc.get("verified", False),
                    "timestamp": bc.get("timestamp"),
                    "status": "VERIFIED" if bc.get("verified") else "UNVERIFIED"
                }
        raise HTTPException(status_code=404, detail="Record not found")
    except HTTPException:
        raise
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# UPLOAD REPORT (with AI extraction + MongoDB storage)
# ═══════════════════════════════════════════════════════

@app.post("/upload-report")
async def upload_report(
    file: UploadFile = File(...),
    patient_id: str = "",
    consultation_id: str = "",
    test_order_id: str = ""
):
    valid_exts = [".pdf", ".jpg", ".jpeg", ".png", ".tiff", ".bmp", ".webp"]
    if not any(file.filename.lower().endswith(ext) for ext in valid_exts):
        return JSONResponse(status_code=400, content={"error": f"Unsupported file type. Supported: {', '.join(valid_exts)}"})

    file_path = os.path.join(UPLOAD_DIR, file.filename)
    try:
        with open(file_path, "wb") as buf:
            shutil.copyfileobj(file.file, buf)
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Failed to save file: {e}"})

    try:
        state = {"report_path": file_path}
        # Run the best OCR
        state = report_reader_agent(state)

        extracted = state.get("report_extracted", {})
        file_hash = state.get("report_file_hash", "")
        lab_values = extracted.get("lab_values", [])

        print(f"\n✨ Extraction complete for {file.filename}")
        print(f"📝 Summary: {extracted.get('summary', 'No summary')}")
        print(f"🧪 Lab Values Count: {len(lab_values)}")
        raw_text = extracted.get('raw_text', '')
        if raw_text:
            print(f"📄 OCR Raw Text ({len(raw_text)} chars):")
            print("─" * 60)
            print(raw_text[:2000])
            print("─" * 60)
        else:
            print("⚠️  No OCR text extracted from file")

        # Save to MongoDB if available
        report_id = None
        blockchain_hash = None
        emr_updated = False

        if DB_AVAILABLE and patient_id:
            try:
                # 1. Create the Lab Report Record
                model = LabReportModel()
                lab_kv = {v["name"]: v["value"] for v in lab_values if isinstance(v, dict)}
                result = model.create({
                    "patient_id": patient_id,
                    "consultation_id": consultation_id,
                    "test_order_id": test_order_id,
                    "file_path": file_path,
                    "file_name": file.filename,
                    "report_type": "Lab Report",
                    "key_values": lab_kv,
                    "uploaded_by": patient_id
                })
                report_id = result.get("report_id")
                blockchain_hash = result.get("blockchain_hash")

                # 2. Find latest EMR and append extracted data
                emr_model = EMRModel()
                patient_emrs = emr_model.get_by_patient(patient_id)
                print(f"📂 Found {len(patient_emrs)} EMR records for patient {patient_id}")
                
                if patient_emrs:
                    latest_emr_id = patient_emrs[0]["emr_id"]
                    print(f"🔄 Appending to latest EMR: {latest_emr_id}")
                    
                    # Map lab values to friendly keys for EMR extracted_data
                    new_emr_data = {v["name"].lower().replace(" ", "_"): v["value"] for v in lab_values}
                    
                    # Also include OCR raw text and summary
                    ocr_raw = extracted.get("raw_text", "")
                    if ocr_raw:
                        new_emr_data["ocr_raw_text"] = ocr_raw
                    ocr_summary = extracted.get("summary", "")
                    if ocr_summary:
                        new_emr_data["ocr_summary"] = ocr_summary
                    
                    if new_emr_data:
                        append_res = emr_model.append_extracted_data(latest_emr_id, new_emr_data)
                        print(f"✅ EMR Append Result: {append_res}")
                        emr_updated = append_res.get("updates_made", False)
                        if emr_updated:
                             print(f"📝 Unique fields added: {append_res.get('fields_updated')}")
                    else:
                        print("ℹ️ No new lab data to append to EMR.")
                
                if test_order_id:
                    to_model = TestOrderModel()
                    to_model.update_status(test_order_id, "Report Uploaded")
            except Exception as db_err:
                print(f"⚠️  DB save error: {db_err}")
                import traceback
                traceback.print_exc()

        return {
            "success": True,
            "message": "EMR records stored successfully" if emr_updated else "Report uploaded and extracted",
            "file_name": file.filename,
            "file_hash": file_hash,
            "lab_values": lab_values,
            "summary": extracted.get("summary", ""),
            "raw_text": extracted.get("raw_text", ""),
            "extraction_method": extracted.get("extraction_method", ""),
            "confidence": extracted.get("confidence"),
            "report_id": report_id,
            "blockchain_hash": blockchain_hash,
            "emr_updated": emr_updated
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": f"Report extraction failed: {e}"})


@app.post("/read-report-text")
def read_report_from_text(data: dict):
    report_text = data.get("report_text", "")
    if not report_text:
        return JSONResponse(status_code=400, content={"error": "report_text is required."})

    state = {"report_text": report_text}
    state = report_reader_agent(state)
    extracted = state.get("report_extracted", {})
    return {
        "lab_values": extracted.get("lab_values", []),
        "summary": extracted.get("summary", ""),
    }


# ═══════════════════════════════════════════════════════
# AI ANALYSIS ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/analyze")
def analyze_patient(input_data: PatientInput):
    try:
        input_state = input_data.dict()
        if isinstance(input_state.get("currentMedications"), list):
            input_state["currentMedications"] = ", ".join(input_state["currentMedications"])
        final_state = graph.invoke(input_state)
        return final_state
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/generate-pdf")
async def generate_pdf(analysis_data: PdfInput):
    try:
        payload = {k: v for k, v in analysis_data.dict().items() if v is not None}
        if not payload:
            return JSONResponse(status_code=400, content={"error": "No analysis sections provided."})

        pdf_bytes = generate_pdf_from_analysis(payload)
        if isinstance(pdf_bytes, bytearray):
            pdf_bytes = bytes(pdf_bytes)

        return Response(
            content=pdf_bytes,
            media_type='application/pdf',
            headers={'Content-Disposition': 'attachment; filename="analysis_report.pdf"'}
        )
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/extract-conversation")
def extract_conversation(input_data: ConversationInput):
    try:
        state = {"raw_transcript": input_data.raw_transcript}
        state = conversation_extractor_agent(state)
        return {
            "extracted_info": state.get("extracted_info", {}),
            "symptoms": state.get("symptoms", ""),
            "age": state.get("age"),
            "gender": state.get("gender"),
            "medicalHistory": state.get("medicalHistory"),
            "currentMedications": state.get("currentMedications"),
            "urgency": state.get("urgency"),
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/analyze-conversation")
def analyze_conversation(input_data: ConversationAnalyzeInput):
    try:
        input_state = {}

        if input_data.raw_transcript:
            state = {"raw_transcript": input_data.raw_transcript}
            state = conversation_extractor_agent(state)
            input_state["symptoms"] = state.get("symptoms", "")
            input_state["age"] = state.get("age")
            input_state["gender"] = state.get("gender")
            input_state["medicalHistory"] = state.get("medicalHistory")
            input_state["currentMedications"] = state.get("currentMedications")
            input_state["urgency"] = state.get("urgency")
            input_state["extracted_info"] = state.get("extracted_info", {})

        if input_data.symptoms:
            input_state["symptoms"] = input_data.symptoms
        if input_data.age is not None:
            input_state["age"] = input_data.age
        if input_data.gender:
            input_state["gender"] = input_data.gender
        if input_data.medicalHistory:
            input_state["medicalHistory"] = input_data.medicalHistory
        if input_data.currentMedications:
            meds = input_data.currentMedications
            input_state["currentMedications"] = ", ".join(meds) if isinstance(meds, list) else meds
        if input_data.urgency:
            input_state["urgency"] = input_data.urgency

        if not input_state.get("symptoms"):
            return JSONResponse(
                status_code=400,
                content={"error": "No symptoms found. Provide raw_transcript or symptoms manually."},
            )

        final_state = graph.invoke(input_state)
        return final_state
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/final-diagnosis")
def run_final_diagnosis(input_data: FinalDiagnosisInput):
    try:
        state = input_data.dict()
        if isinstance(state.get("currentMedications"), list):
            state["currentMedications"] = ", ".join(state["currentMedications"])

        state = final_diagnosis_agent(state)
        return {
            "final_diagnosis": state.get("final_diagnosis", {}),
            "patient_context": {
                "symptoms": state.get("symptoms"),
                "age": state.get("age"),
                "gender": state.get("gender"),
                "medicalHistory": state.get("medicalHistory"),
                "currentMedications": state.get("currentMedications"),
                "urgency": state.get("urgency"),
            },
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# INDIVIDUAL AGENT ENDPOINTS
# ═══════════════════════════════════════════════════════

@app.post("/symptom-analyzer")
def run_symptom_agent(input_data: PatientInput):
    final_state = graph.invoke(input_data.dict())
    return final_state.get("symptom_analysis", {})


@app.post("/literature")
def run_literature_agent(input_data: PatientInput):
    final_state = graph.invoke(input_data.dict())
    return final_state.get("literature", {})


@app.post("/case-matcher")
def run_case_matcher(input_data: PatientInput):
    final_state = graph.invoke(input_data.dict())
    return final_state.get("case_matcher", {})


@app.post("/treatment")
def run_treatment_agent(input_data: PatientInput):
    final_state = graph.invoke(input_data.dict())
    return final_state.get("treatment", {})


@app.post("/summary")
def run_summary_agent(input_data: PatientInput):
    final_state = graph.invoke(input_data.dict())
    return final_state.get("summary", {})


# ═══════════════════════════════════════════════════════
# MULTILINGUAL CONVERSATION PROCESSING (Gemini)
# ═══════════════════════════════════════════════════════

# In-memory session store for WebSocket streaming
_active_sessions = {}


@app.post("/process-conversation")
def process_conversation(input_data: ConversationProcessInput):
    """
    Process a multilingual doctor-patient conversation (text mode).
    Uses Gemini API for language detection, translation, and medical extraction.
    """
    try:
        result = process_multilingual_transcript(input_data.transcript)
        return result
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


@app.post("/process-audio")
async def process_audio(
    audio: UploadFile = File(...),
    patient_lang: str = Form(None)
):
    """
    Legacy: Multilingual transcription pipeline (file upload).
    """
    try:
        audio_bytes = await audio.read()
        mime_type = audio.content_type or "audio/webm"
        print(f"📥 Received audio: {len(audio_bytes)} bytes, type: {mime_type}, lang: {patient_lang}")

        if len(audio_bytes) < 1000:
            return JSONResponse(
                status_code=400,
                content={"error": "Audio too short. Please record at least a few seconds."}
            )

        result = process_audio_with_diarization(
            audio_bytes,
            mime_type,
            patient_lang_code=patient_lang
        )
        return result
    except Exception as e:
        print(f"❌ Audio processing error: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})


# ═══════════════════════════════════════════════════════
# NEW: SONIOX WEBSOCKET STREAMING + GEMINI PROCESSING
# ═══════════════════════════════════════════════════════

@app.websocket("/api/stream-audio")
async def stream_audio_ws(websocket: WebSocket):
    """
    WebSocket handler for real-time Soniox transcription.
    Protocol:
      1. Client sends JSON: { "type": "init", "session_id": "...", "language": "multi" }
      2. Client sends binary: raw PCM audio chunks (16kHz, 16-bit, mono)
      3. Server sends JSON: { "type": "token", "text": "...", "is_final": bool }
      4. Client sends JSON: { "type": "stop" }
      5. Server sends JSON: { "type": "done" }
    """
    await websocket.accept()
    session_id = None
    result_tokens = []

    try:
        # Step 1: Wait for init message
        init_raw = await websocket.receive_text()
        init_msg = json.loads(init_raw)

        if init_msg.get("type") != "init":
            await websocket.send_json({"type": "error", "message": "Expected init message first"})
            await websocket.close()
            return

        session_id = init_msg.get("session_id", str(uuid.uuid4()))
        language = init_msg.get("language", "multi")
        print(f"🎙️ WebSocket stream started: session={session_id}, lang={language}")

        # Initialize session
        _active_sessions[session_id] = {
            "session_id": session_id,
            "started_at": datetime.utcnow().isoformat(),
            "raw_tokens": [],
            "raw_transcript": "",
        }

        # Step 2: Try to use Soniox SDK for real-time streaming
        soniox_available = False
        soniox_api_key = os.getenv("SONIOX_API_KEY")

        if soniox_api_key:
            try:
                from soniox.speech_service import Client as SonioxClient
                soniox_available = True
            except ImportError:
                print("⚠️ soniox SDK not installed — using passthrough mode")

        if soniox_available:
            # Full Soniox streaming mode
            await _stream_with_soniox(websocket, session_id, soniox_api_key, result_tokens)
        else:
            # Passthrough mode: just collect audio chunks, no real-time transcription
            await _stream_passthrough(websocket, session_id, result_tokens)

        # Step 3: Store tokens in session
        if session_id in _active_sessions:
            _active_sessions[session_id]["raw_tokens"] = result_tokens
            _active_sessions[session_id]["raw_transcript"] = " ".join(
                t.get("text", "") for t in result_tokens
            )

        await websocket.send_json({"type": "done", "session_id": session_id})
        print(f"✅ WebSocket stream done: session={session_id}, tokens={len(result_tokens)}")

    except WebSocketDisconnect:
        print(f"🔌 WebSocket disconnected: session={session_id}")
    except Exception as e:
        print(f"❌ WebSocket stream error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass


async def _stream_passthrough(websocket: WebSocket, session_id: str, result_tokens: list):
    """
    Passthrough mode when Soniox SDK is not available.
    Collects audio but doesn't do real-time transcription.
    User can still analyze the transcript manually.
    """
    print("📝 Running in passthrough mode (no real-time transcription)")
    await websocket.send_json({
        "type": "token",
        "text": "[Recording... transcription will be done when you click Analyze] ",
        "is_final": True,
        "start_ms": 0,
        "end_ms": 0,
        "language": "en",
    })

    while True:
        message = await websocket.receive()

        if "bytes" in message:
            # Receiving audio but not processing in real-time
            pass
        elif "text" in message:
            msg = json.loads(message["text"])
            if msg.get("type") == "stop":
                break


async def _stream_with_soniox(websocket: WebSocket, session_id: str, api_key: str, result_tokens: list):
    """
    Full Soniox SDK streaming mode.
    Sends audio to Soniox in real-time and forwards tokens to the frontend.
    """
    from soniox.speech_service import Client as SonioxClient, TranscribeStreamConfig
    import threading
    import queue

    audio_queue = queue.Queue()
    stop_event = threading.Event()
    token_queue = queue.Queue()

    def audio_generator():
        """Generator that yields audio chunks from the queue."""
        while not stop_event.is_set():
            try:
                chunk = audio_queue.get(timeout=0.1)
                if chunk is None:  # Sentinel
                    break
                yield chunk
            except queue.Empty:
                continue

    def soniox_worker():
        """Run Soniox transcription in a separate thread."""
        try:
            client = SonioxClient(api_key=api_key)
            config = TranscribeStreamConfig(
                model="en_v2_lowlatency",
                language_hints=["en", "hi", "mr", "gu", "ta", "te", "kn", "bn", "pa"],
                enable_streaming_speaker_diarization=False,
                include_nonfinal=True,
            )

            for result in client.TranscribeStream(audio_generator(), config):
                for token in result.final_tokens:
                    text = token.text
                    if not text.strip():
                        continue
                    token_data = {
                        "text": text,
                        "is_final": True,
                        "start_ms": token.start_ms,
                        "end_ms": token.end_ms,
                        "language": getattr(token, "language", "en"),
                    }
                    result_tokens.append(token_data)
                    token_queue.put({"type": "token", **token_data})

                for token in result.non_final_tokens:
                    token_queue.put({
                        "type": "token",
                        "text": token.text,
                        "is_final": False,
                        "start_ms": getattr(token, "start_ms", 0),
                        "end_ms": getattr(token, "end_ms", 0),
                        "language": getattr(token, "language", "en"),
                    })
        except Exception as e:
            print(f"❌ Soniox worker error: {e}")
            token_queue.put({"type": "error", "message": str(e)})
        finally:
            token_queue.put(None)  # Sentinel

    # Start Soniox worker thread
    worker = threading.Thread(target=soniox_worker, daemon=True)
    worker.start()

    # Forward tokens from Soniox to frontend + receive audio from frontend
    async def forward_tokens():
        while True:
            try:
                token_msg = await asyncio.get_event_loop().run_in_executor(None, lambda: token_queue.get(timeout=0.05))
                if token_msg is None:
                    break
                await websocket.send_json(token_msg)
            except queue.Empty:
                pass
            except Exception:
                break

    async def receive_audio():
        while True:
            message = await websocket.receive()
            if "bytes" in message:
                audio_queue.put(message["bytes"])
            elif "text" in message:
                msg = json.loads(message["text"])
                if msg.get("type") == "stop":
                    audio_queue.put(None)  # Sentinel
                    stop_event.set()
                    break

    # Run both tasks concurrently
    await asyncio.gather(
        forward_tokens(),
        receive_audio(),
    )

    worker.join(timeout=5)


# ── NEW: Process Transcript Endpoint ──────────────────────

class ProcessTranscriptInput(BaseModel):
    session_id: str = ""
    transcript: str = ""
    tokens: list = []


@app.post("/api/process-transcript")
def api_process_transcript(data: ProcessTranscriptInput):
    """
    Takes raw transcript → Gemini AI.
    Returns: speaker roles + language + medical data.
    """
    session_id = data.session_id
    transcript = data.transcript
    tokens = data.tokens

    # If session_id provided, get transcript from session
    if session_id and session_id in _active_sessions:
        session = _active_sessions[session_id]
        transcript = transcript or session.get("raw_transcript", "")
        tokens = tokens or session.get("raw_tokens", [])

    if not transcript:
        return JSONResponse(status_code=400, content={"error": "No transcript provided"})

    print(f"🤖 Processing transcript ({len(transcript)} chars)...")

    try:
        result = process_transcript_with_gemini(transcript, tokens)

        # Store result in session
        if session_id and session_id in _active_sessions:
            _active_sessions[session_id]["analysis"] = result
            _active_sessions[session_id]["processed_at"] = datetime.utcnow().isoformat()

        return result

    except Exception as e:
        print(f"❌ Processing error: {e}")
        return JSONResponse(status_code=500, content={"error": str(e)})


# ── NEW: Process Conversation via /api/ prefix ────────────

@app.post("/api/process-conversation")
def api_process_conversation(data: ProcessTranscriptInput):
    """Alternative endpoint for manual transcript processing."""
    transcript = data.transcript
    if not transcript:
        return JSONResponse(status_code=400, content={"error": "No transcript provided"})
    try:
        result = process_transcript_with_gemini(transcript, [])
        return result
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# ── NEW: Save EMR Endpoint ────────────────────────────────

class SaveEMRInput(BaseModel):
    session_id: str = ""
    patient_id: str = ""
    doctor_id: str = ""
    transcript: str = ""
    analysis: dict = {}


@app.post("/api/save-emr")
def api_save_emr(data: SaveEMRInput):
    """Save consultation session to MongoDB — also appends to patient EMR."""
    session_id = data.session_id
    session = _active_sessions.get(session_id, {})
    analysis = session.get("analysis") or data.analysis
    transcript = data.transcript or session.get("raw_transcript", "")

    emr_record = {
        "session_id": session_id,
        "patient_id": data.patient_id or session.get("patient_id", ""),
        "doctor_id": data.doctor_id or session.get("doctor_id", ""),
        "recorded_at": session.get("started_at", datetime.utcnow().isoformat()),
        "processed_at": session.get("processed_at", datetime.utcnow().isoformat()),
        "raw_transcript": transcript,
        "analysis": analysis,
        "created_at": datetime.utcnow().isoformat(),
    }

    # Print transcript on backend console
    if transcript:
        print(f"\n🎙️ Voice Transcript ({len(transcript)} chars):")
        print("─" * 60)
        print(transcript[:2000])
        print("─" * 60)

    # Print AI analysis summary on backend console
    if analysis:
        mh = analysis.get("medical_highlights", {})
        symptoms = mh.get("symptoms", [])
        medicines = mh.get("medications", []) or mh.get("medicines", [])
        print(f"🧠 AI Analysis — Symptoms: {symptoms}, Medicines: {medicines}")

    # Save to session store
    try:
        from backend.db import save_session as db_save_session
        db_save_session(emr_record)
    except Exception as e:
        print(f"⚠️ Session save error (non-fatal): {e}")

    # Also append transcript + analysis to existing MongoDB EMR
    emr_appended = False
    patient_id = data.patient_id or session.get("patient_id", "")
    if DB_AVAILABLE and patient_id:
        try:
            emr_model = EMRModel()
            patient_emrs = emr_model.get_by_patient(patient_id)
            if patient_emrs:
                latest_emr_id = patient_emrs[0]["emr_id"]
                append_data = {}
                if transcript:
                    append_data["voice_transcript"] = transcript
                if analysis.get("medical_highlights"):
                    mh = analysis["medical_highlights"]
                    if mh.get("symptoms"):
                        append_data["voice_symptoms"] = ", ".join(mh["symptoms"])
                    if mh.get("medications") or mh.get("medicines"):
                        meds = mh.get("medications") or mh.get("medicines", [])
                        append_data["voice_medicines"] = ", ".join(meds)
                    if mh.get("tests"):
                        append_data["voice_tests"] = ", ".join(mh["tests"])
                if analysis.get("patient_summary"):
                    append_data["voice_summary"] = analysis["patient_summary"]
                if append_data:
                    res = emr_model.append_extracted_data(latest_emr_id, append_data)
                    emr_appended = res.get("updates_made", False)
                    print(f"✅ Voice data appended to EMR {latest_emr_id}: {res.get('fields_updated', [])}")
        except Exception as db_err:
            print(f"⚠️ EMR append error (non-fatal): {db_err}")

    return {"success": True, "session_id": session_id, "emr_appended": emr_appended}


# ── NEW: Get Session Endpoint ─────────────────────────────

@app.get("/api/sessions/{session_id}")
def api_get_session(session_id: str):
    """Get session by ID from memory or MongoDB."""
    # Check in-memory first
    if session_id in _active_sessions:
        return _active_sessions[session_id]
    # Then check DB
    try:
        from backend.db import get_session as db_get_session
        session = db_get_session(session_id)
        if session:
            return session
    except Exception as e:
        print(f"⚠️ DB lookup error: {e}")
    return JSONResponse(status_code=404, content={"error": "Session not found"})


@app.get("/api/health")
def api_health():
    return {"status": "ok", "db": DB_AVAILABLE, "timestamp": datetime.utcnow().isoformat()}


# ═══════════════════════════════════════════════════════
# SSE STREAMING ANALYZE — Streams each agent result live
# ═══════════════════════════════════════════════════════

from fastapi.responses import StreamingResponse

@app.post("/api/analyze-stream")
async def analyze_stream(request: Request):
    """
    SSE endpoint: runs 8-agent chain one agent at a time.
    Streams a server-sent event after each agent finishes so the
    frontend can show live progress without waiting for the full chain.

    Request body: same shape as /analyze-conversation
    Response: text/event-stream
      data: {"type":"agent_start","agent":"symptom_analyzer","label":"Symptom Analyzer"}
      data: {"type":"agent_done","agent":"symptom_analyzer","label":"...","result":{...}}
      data: {"type":"complete","full_state":{...}}
      data: {"type":"error","message":"..."}
    """
    try:
        body = await request.json()
    except Exception:
        body = {}

    # Build the initial state from the conversation analysis payload
    input_state: dict = {}
    raw_transcript = body.get("raw_transcript", "")

    if raw_transcript:
        try:
            ex_state = {"raw_transcript": raw_transcript}
            ex_state = conversation_extractor_agent(ex_state)
            input_state.update({
                "symptoms": ex_state.get("symptoms", ""),
                "age": ex_state.get("age"),
                "gender": ex_state.get("gender"),
                "medicalHistory": ex_state.get("medicalHistory"),
                "currentMedications": ex_state.get("currentMedications"),
                "urgency": ex_state.get("urgency"),
            })
        except Exception as ex:
            print(f"⚠️ Conversation extractor failed: {ex}")

    # Override / supplement with explicitly provided fields
    for field in ("symptoms", "age", "gender", "medicalHistory", "currentMedications", "urgency"):
        if body.get(field) is not None:
            input_state[field] = body[field]

    meds = input_state.get("currentMedications")
    if isinstance(meds, list):
        input_state["currentMedications"] = ", ".join(meds)

    if not input_state.get("symptoms"):
        async def no_symptoms():
            yield f'data: {json.dumps({"type": "error", "message": "No symptoms provided."})}\n\n'
        return StreamingResponse(no_symptoms(), media_type="text/event-stream")

    from backend.agents.symptom_analyzer import symptom_analyzer_agent
    from backend.agents.literature_agent import literature_agent
    from backend.agents.case_matcher import case_matcher_agent
    from backend.agents.treatment_agent import treatment_agent
    from backend.agents.summarizer_agent import summarizer_agent
    from backend.agents.final_diagnosis_agent import final_diagnosis_agent

    AGENT_PIPELINE = [
        ("symptom_analyzer",     symptom_analyzer_agent,   "Symptom Analyzer",    "Analyzing symptoms and generating differential diagnoses…"),
        ("literature_agent",     literature_agent,          "Literature Review",   "Scanning medical literature for relevant findings…"),
        ("case_matcher",         case_matcher_agent,        "Case Matcher",        "Matching against similar historical clinical cases…"),
        ("treatment_agent",      treatment_agent,           "Treatment Planner",   "Generating evidence-based treatment recommendations…"),
        ("summarizer_agent",     summarizer_agent,          "Clinical Summarizer", "Summarizing findings into a structured clinical report…"),
        ("final_diagnosis_agent",final_diagnosis_agent,     "Final Diagnosis",     "Generating final diagnosis with confidence scores…"),
    ]

    # Map agent pipeline key → the actual state key each agent writes its result to
    RESULT_KEYS = {
        "symptom_analyzer":     "symptom_analysis",
        "literature_agent":     "literature",
        "case_matcher":         "case_matcher",
        "treatment_agent":      "treatment",
        "summarizer_agent":     "summary",
        "final_diagnosis_agent": "final_diagnosis",
    }

    async def event_generator():
        state = dict(input_state)
        try:
            for agent_key, agent_fn, agent_label, agent_desc in AGENT_PIPELINE:
                # Notify frontend: agent is starting
                yield f'data: {json.dumps({"type": "agent_start", "agent": agent_key, "label": agent_label, "description": agent_desc})}\n\n'
                await asyncio.sleep(0)  # flush

                # Run the agent in a thread so we don't block the event loop
                try:
                    state = await asyncio.get_event_loop().run_in_executor(None, agent_fn, state)
                    # Fetch the result using the correct state key for this agent
                    result_key = RESULT_KEYS.get(agent_key, agent_key)
                    agent_result = state.get(result_key) or {}
                    yield f'data: {json.dumps({"type": "agent_done", "agent": agent_key, "label": agent_label, "result": agent_result, "full_state": state})}\n\n'
                except Exception as agent_err:
                    print(f"❌ Agent {agent_key} error: {agent_err}")
                    yield f'data: {json.dumps({"type": "agent_error", "agent": agent_key, "label": agent_label, "message": str(agent_err)})}\n\n'

                await asyncio.sleep(0)  # flush between agents

            # Send final complete event
            yield f'data: {json.dumps({"type": "complete", "full_state": state})}\n\n'

        except Exception as e:
            yield f'data: {json.dumps({"type": "error", "message": str(e)})}\n\n'

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Access-Control-Allow-Origin": "*",
        }
    )

