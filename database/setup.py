"""
Database setup - run once to create all collections and indexes.
Safe to re-run (skips existing).
"""
from database.connection import Database
from pymongo import ASCENDING, DESCENDING


def setup_database():
    db = Database.connect()
    print("\n🏗️  Setting up CAVISTA Smart EMR Database...")
    print("=" * 50)

    collections = [
        "patients", "doctors", "consultations",
        "emr_records", "test_orders", "lab_reports",
        "diagnoses", "prescriptions", "recovery_plans", "audit_logs"
    ]

    existing = db.list_collection_names()

    for col in collections:
        if col not in existing:
            db.create_collection(col)
            print(f"  ✅ Created collection: {col}")
        else:
            print(f"  ⚠️  Already exists: {col}")

    print("\n📇 Creating indexes...")

    # Patients
    db.patients.create_index("patient_id", unique=True)
    db.patients.create_index("personal.email", unique=True)

    # Doctors
    db.doctors.create_index("doctor_id", unique=True)
    db.doctors.create_index("personal.email", unique=True)

    # Consultations
    db.consultations.create_index("consultation_id", unique=True)
    db.consultations.create_index("patient_id")
    db.consultations.create_index("doctor_id")

    # EMR Records
    db.emr_records.create_index("emr_id", unique=True)
    db.emr_records.create_index("consultation_id")
    db.emr_records.create_index("patient_id")

    # Test Orders
    db.test_orders.create_index("order_id", unique=True)
    db.test_orders.create_index("patient_id")

    # Lab Reports
    db.lab_reports.create_index("report_id", unique=True)
    db.lab_reports.create_index("patient_id")

    # Diagnoses
    db.diagnoses.create_index("diagnosis_id", unique=True)
    db.diagnoses.create_index("patient_id")

    # Prescriptions
    db.prescriptions.create_index("prescription_id", unique=True)
    db.prescriptions.create_index("patient_id")

    # Recovery Plans
    db.recovery_plans.create_index("plan_id", unique=True)
    db.recovery_plans.create_index("patient_id")

    print("  ✅ All indexes created")
    print("\n🎉 Database setup complete!")
    return db


if __name__ == "__main__":
    setup_database()
