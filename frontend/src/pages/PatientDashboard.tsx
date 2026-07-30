import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
    Activity,
    User,
    Stethoscope,
    FileText,
    Brain,
    TestTube2,
    Upload,
    CheckCircle,
    Clock,
    Pill,
    Heart,
    Shield,
    LogOut,
    Hash,
    Calendar,
    AlertTriangle,
    Mic,
    AlertCircle,
    Dumbbell,
    Moon,
    Apple,
    Check,
    Edit3,
    ShieldCheck,
    FileSearch,
    ChevronRight,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/store/useAppStore";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { dbGetFullPatientRecord, dbUploadReport, dbUpdatePatient } from "@/services/api";
import Logo from "@/components/shared/Logo";
import AIAgentsPanel from "@/components/AIAgentsPanel";

import { OnboardingForm } from "@/components/OnboardingForm";
import { Pill as PillIcon } from "lucide-react";

const sidebarItems = [
    { id: "timeline", label: "My Timeline", icon: Clock },
    { id: "tests", label: "Tests & Reports", icon: TestTube2 },
    { id: "diagnosis", label: "Diagnosis", icon: Brain },
    { id: "prescription", label: "Prescription", icon: Pill },
    { id: "recovery", label: "Recovery Plan", icon: Heart },
    { id: "history", label: "Visit History", icon: Calendar },
    { id: "profile", label: "My Profile", icon: User },
];

const PatientDashboard = () => {
    const { user, clearAuth, setAuth } = useAppStore();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [activeSection, setActiveSection] = useState("timeline");
    const [realData, setRealData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    // initializing stays true until the very first fetch completes —
    // this prevents the onboarding form from blinking on mount
    const [initializing, setInitializing] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [showSuccessPopup, setShowSuccessPopup] = useState(false);
    const [extractedData, setExtractedData] = useState<any>(null);
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [profileFormData, setProfileFormData] = useState<any>({});
    const [selectedXAI, setSelectedXAI] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const patientId = user?.id || "PAT-00123";

    useEffect(() => {
        let cancelled = false;

        const firstFetch = async () => {
            if (!user?.id) {
                setInitializing(false);
                return;
            }
            try {
                const data = await dbGetFullPatientRecord(user.id);
                if (!cancelled) setRealData(data);
            } catch (err) {
                console.error("Failed to fetch real patient data:", err);
            } finally {
                if (!cancelled) setInitializing(false);
            }
        };

        firstFetch();

        // ── Real-time Polling (only after first fetch) ──
        const pollFetch = async () => {
            if (!user?.id || cancelled) return;
            try {
                const data = await dbGetFullPatientRecord(user.id);
                if (!cancelled) setRealData(data);
            } catch (_) { /* silent */ }
        };
        const interval = setInterval(pollFetch, 10000);
        return () => { cancelled = true; clearInterval(interval); };
    }, [user?.id]);

    const handleLogout = () => {
        clearAuth();
        navigate("/");
    };

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            const res = await dbUploadReport(file, patientId);
            setExtractedData(res);
            setShowSuccessPopup(true);

            // Re-fetch data
            if (user?.id) {
                const data = await dbGetFullPatientRecord(user.id);
                setRealData(data);
            }
        } catch (err) {
            toast({
                title: "Upload Failed",
                description: String(err),
                variant: "destructive"
            });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleProfileUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user?.id) return;

        try {
            await dbUpdatePatient(user.id, profileFormData);
            setIsEditingProfile(false);
            const data = await dbGetFullPatientRecord(user.id);
            setRealData(data);
            toast({ title: "Profile Updated", description: "Your details have been saved securely." });
        } catch (err) {
            toast({ title: "Update Failed", description: String(err), variant: "destructive" });
        }
    };

    const patientObj = realData?.patient?.personal || realData?.patient || {};
    const displayName = user?.name || patientObj.full_name || "Patient";
    const displayEmail = user?.email || patientObj.email || "N/A";

    // Exclusively real data
    const patient = {
        ...patientObj,
        id: realData?.patient?.patient_id || user?.id || "N/A",
        name: displayName,
        email: displayEmail,
        age: patientObj.age || 0,
        gender: patientObj.gender || "U",
        bloodGroup: patientObj.blood_group || "N/A"
    };

    const timeline = realData?.timeline?.map((t: any) => ({
        id: t.consultation?.consultation_id || String(Math.random()),
        timestamp: t.consultation?.created_at || new Date().toISOString(),
        title: t.consultation?.visit?.chief_complaint || t.consultation?.chief_complaint || "Medical Consultation",
        description: t.emr?.soap?.assessment || t.consultation?.visit?.type || t.consultation?.visit_type || "Medical Consultation",
        eventType: "visit_started" as const,
        performedBy: t.consultation?.doctor_id || "system",
        blockchainTxId: t.emr?.blockchain?.hash || t.emr?.blockchain?.tx_id || undefined
    })) || [];

    const tests = realData?.timeline?.flatMap((t: any) => t.test_orders || []).map((test: any) => ({
        ...test,
        id: test.order_id || test.id,
        testName: test.test_name || test.testName || "",
        testType: test.test_type || test.testType || "",
        labCenter: test.lab_center || test.labCenter || "",
        instructions: test.instructions || "",
        status: test.status || "Pending",
    })) || [];

    const reports = realData?.timeline?.flatMap((t: any) => t.lab_reports || []).map((r: any) => ({
        ...r,
        id: r.report_id,
        testOrderId: r.test_order_id || r.testOrderId || "",
        keyValues: r.key_values || r.keyValues || {},
        doctorReviewed: r.doctor_reviewed,
        doctorNotes: r.doctor_notes,
        uploadDate: r.created_at || r.uploaded_at || r.upload_date,
        blockchainHash: r.blockchain?.hash || r.blockchain_hash
    })) || [];

    const diagnoses = realData?.timeline?.filter((t: any) => t.diagnosis).map((t: any) => ({
        ...t.diagnosis,
        id: t.diagnosis.diagnosis_id,
        icdCodes: t.diagnosis.icd_codes || [],
        verificationStatus: t.diagnosis.verification_status,
        blockchainHash: t.diagnosis.blockchain?.hash || t.diagnosis.blockchain_hash
    })) || [];

    const visits = realData?.timeline?.map((t: any) => {
        const c = t.consultation || {};
        return {
            ...c,
            id: c.consultation_id || String(Math.random()),
            visitType: c.visit?.type || c.visit_type || "OPD",
            dateTime: c.visit?.date || c.created_at || new Date().toISOString(),
            chiefComplaint: c.visit?.chief_complaint || c.chief_complaint || "Medical Consultation",
            status: c.status || "completed",
            sessionDuration: c.session_duration || null,
        };
    }) || [];

    const prescriptions = realData?.timeline?.filter((t: any) => t.prescription).map((t: any) => ({
        ...t.prescription,
        id: t.prescription.prescription_id,
        blockchainHash: t.prescription.blockchain?.hash || t.prescription.blockchain_hash
    })) || [];

    const recoveryPlans = realData?.timeline?.filter((t: any) => t.recovery_plan).map((t: any) => {
        const rp = t.recovery_plan;
        return {
            ...rp,
            id: rp.plan_id,
            verificationStatus: rp.verification_status,
            blockchainHash: rp.blockchain?.hash || rp.blockchain_hash,
            // normalize diet
            diet: {
                toEat: rp.diet?.to_eat || rp.diet?.toEat || [],
                toAvoid: rp.diet?.to_avoid || rp.diet?.toAvoid || [],
                mealTiming: rp.diet?.meal_timing || rp.diet?.mealTiming || [],
            },
            // normalize lifestyle
            lifestyle: {
                exercise: Array.isArray(rp.lifestyle?.exercise) ? rp.lifestyle.exercise : (rp.lifestyle?.exercise ? [rp.lifestyle.exercise] : []),
                sleep: Array.isArray(rp.lifestyle?.sleep) ? rp.lifestyle.sleep : (rp.lifestyle?.sleep ? [rp.lifestyle.sleep] : []),
                restrictions: Array.isArray(rp.lifestyle?.restrictions) ? rp.lifestyle.restrictions : [],
            },
            // normalize dos and donts
            dosAndDonts: {
                dos: rp.dos_and_donts?.dos || rp.dosAndDonts?.dos || [],
                donts: rp.dos_and_donts?.donts || rp.dosAndDonts?.donts || [],
            },
            // normalize follow-up schedule
            followUpSchedule: rp.follow_up_schedule || rp.followUpSchedule || [],
        };
    }) || [];

    // ── DEMO FALLBACK DATA ─────────────────────────────────────────
    // If no real data from backend, use comprehensive demo data for presentation
    const demoTimeline = [
        { id: "CON-DEMO-001", timestamp: new Date(Date.now() - 2 * 86400000).toISOString(), title: "Persistent chest pain with mild fever and body ache", description: "Likely seasonal influenza with atypical chest wall pain; rule out cardiac causes via ECG and bloodwork.", eventType: "visit_started" as const, performedBy: "DOC-001", blockchainTxId: "0xa3f8d2e91b7c4560ef12dc834b9a2761e5f0c9d8b3a714e6f2d850c9b1a37e42" },
        { id: "CON-DEMO-002", timestamp: new Date(Date.now() - 86400000).toISOString(), title: "AI Diagnosis Generated — Seasonal Influenza with Costochondritis", description: "7-Agent AI pipeline completed analysis with 78% confidence.", eventType: "diagnosis_generated" as const, performedBy: "system", blockchainTxId: "0x7b2e4f8a1d6c93e507f2a8b3d4c6e9f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7" },
        { id: "CON-DEMO-003", timestamp: new Date(Date.now() - 43200000).toISOString(), title: "Doctor Verified Diagnosis", description: "Dr. verified diagnosis as Mild Seasonal Influenza with Costochondritis", eventType: "doctor_verified_diagnosis" as const, performedBy: "DOC-001", blockchainTxId: "0x9c4d5e6f7a8b901c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5" },
        { id: "CON-DEMO-004", timestamp: new Date(Date.now() - 21600000).toISOString(), title: "Prescription Created — 4 Medications", description: "Oseltamivir, Paracetamol, Ibuprofen, Cetirizine prescribed for 5-7 days", eventType: "prescription_created" as const, performedBy: "DOC-001", blockchainTxId: "0xd1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2" },
        { id: "CON-DEMO-005", timestamp: new Date().toISOString(), title: "Routine health check-up and blood sugar monitoring", description: "Routine wellness visit. Order metabolic panel and HbA1c.", eventType: "visit_started" as const, performedBy: "DOC-001", blockchainTxId: undefined },
    ];

    const demoTests = [
        { id: "TEST-DEMO-001", testName: "Complete Blood Count (CBC)", testType: "Blood Work", labCenter: "CAVISTA Central Lab", instructions: "Fasting for 8 hours. Avoid heavy meals the night before.", status: "Report Uploaded" },
        { id: "TEST-DEMO-002", testName: "C-Reactive Protein (CRP)", testType: "Blood Work", labCenter: "CAVISTA Central Lab", instructions: "No special preparation. Report same day.", status: "Report Uploaded" },
        { id: "TEST-DEMO-003", testName: "Troponin I", testType: "Cardiac", labCenter: "CAVISTA Central Lab", instructions: "No fasting required.", status: "Report Uploaded" },
        { id: "TEST-DEMO-004", testName: "Fasting Blood Sugar (FBS)", testType: "Blood Work", labCenter: "CAVISTA Diagnostics", instructions: "12-hour overnight fasting. No tea/coffee in the morning.", status: "Pending" },
        { id: "TEST-DEMO-005", testName: "HbA1c (Glycated Hemoglobin)", testType: "Blood Work", labCenter: "CAVISTA Diagnostics", instructions: "No fasting required. Report available in 24 hours.", status: "Pending" },
        { id: "TEST-DEMO-006", testName: "Lipid Profile", testType: "Blood Work", labCenter: "CAVISTA Diagnostics", instructions: "12-hour fasting. Avoid high-fat meals the day before.", status: "Pending" },
    ];

    const demoReports = [
        { id: "RPT-DEMO-001", testOrderId: "TEST-DEMO-001", keyValues: { "Hemoglobin": "13.2 g/dL", "WBC Count": "11,200 /µL ↑", "Platelet Count": "245,000 /µL", "RBC Count": "4.8 M/µL", "Neutrophils": "72% ↑", "Lymphocytes": "22%", "ESR": "28 mm/hr ↑", "MCV": "88 fL" }, doctorReviewed: true, doctorNotes: "Mild leukocytosis consistent with viral infection. Monitor and recheck in 5 days.", uploadDate: new Date(Date.now() - 86400000).toISOString(), blockchainHash: "0xa3f8d2e91b7c4560ef12dc834b9a2761e5f0c9d8" },
        { id: "RPT-DEMO-002", testOrderId: "TEST-DEMO-002", keyValues: { "CRP": "18.5 mg/L ↑", "hs-CRP": "12.3 mg/L ↑", "Reference Range": "< 5.0 mg/L" }, doctorReviewed: true, doctorNotes: "Elevated CRP confirms acute inflammation. Correlates with influenza diagnosis.", uploadDate: new Date(Date.now() - 86400000).toISOString(), blockchainHash: "0x7b2e4f8a1d6c93e507f2a8b3d4c6e9f1a2b3c4d5" },
        { id: "RPT-DEMO-003", testOrderId: "TEST-DEMO-003", keyValues: { "Troponin I": "0.01 ng/mL", "Status": "NORMAL", "Reference Range": "< 0.04 ng/mL" }, doctorReviewed: true, doctorNotes: "Normal cardiac markers. Chest pain is non-cardiac in origin.", uploadDate: new Date(Date.now() - 86400000).toISOString(), blockchainHash: "0x9c4d5e6f7a8b901c2d3e4f5a6b7c8d9e0f1a2b3c" },
    ];

    const demoDiagnoses = [
        {
            id: "DIAG-DEMO-001", diagnosis_id: "DIAG-DEMO-001",
            verificationStatus: "Verified", verification_status: "Verified",
            doctor_final_diagnosis: "Mild Seasonal Influenza with Costochondritis",
            primary_diagnosis: "Mild Seasonal Influenza with Costochondritis",
            possible_conditions: [
                { name: "Seasonal Influenza (H1N1)", confidence: 78, reason: "Fever, fatigue, body ache, elevated WBC and CRP consistent with viral infection" },
                { name: "Costochondritis", confidence: 72, reason: "Non-cardiac chest pain, normal Troponin, reproducible on palpation" },
                { name: "Upper Respiratory Infection", confidence: 45, reason: "Nasal congestion, mild headache, low-grade fever" },
                { name: "Acute Coronary Syndrome", confidence: 5, reason: "Ruled out — normal Troponin I and ECG findings" }
            ],
            supporting_evidence: [
                "Elevated WBC (11,200/µL) — mild leukocytosis indicating infection",
                "CRP 18.5 mg/L — acute inflammatory response",
                "Normal Troponin I (0.01 ng/mL) — excludes cardiac cause",
                "Low-grade fever (99.8°F) with nasal congestion",
                "No cardiac risk factors in patient history"
            ],
            icd_codes: ["J11.1", "M94.0"],
            icdCodes: ["J11.1", "M94.0"],
            doctor_notes: "Patient presented with atypical chest pain mimicking cardiac origin. Lab work-up confirms viral etiology with associated chest wall inflammation. Cardiac causes excluded.",
            verified_date: new Date(Date.now() - 43200000).toISOString(),
            blockchain: { hash: "0xd1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2" },
            blockchainHash: "0xd1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2"
        }
    ];

    const demoPrescriptions = [
        {
            id: "PRESC-DEMO-001", prescription_id: "PRESC-DEMO-001",
            created_at: new Date(Date.now() - 21600000).toISOString(),
            blockchainHash: "0xe2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1",
            medicines: [
                { name: "Oseltamivir (Tamiflu)", dosage: "75mg", frequency: "Twice daily", duration: "5 days", timing: "After meals", instructions: "Complete the full course even if symptoms improve" },
                { name: "Paracetamol", dosage: "650mg", frequency: "Every 6 hours (SOS)", duration: "5 days", timing: "After meals", instructions: "Only when fever > 100°F or body ache is severe" },
                { name: "Ibuprofen", dosage: "400mg", frequency: "Twice daily", duration: "5 days", timing: "After meals", instructions: "For chest wall pain relief. Take with food to avoid gastric irritation." },
                { name: "Cetirizine", dosage: "10mg", frequency: "Once daily", duration: "7 days", timing: "Bedtime", instructions: "For nasal congestion and mild allergic symptoms" }
            ]
        }
    ];

    const demoRecoveryPlans = [
        {
            id: "RCVY-DEMO-001", plan_id: "RCVY-DEMO-001",
            verificationStatus: "Verified",
            blockchainHash: "0xf3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2",
            diet: {
                toEat: ["Warm soups (chicken broth, vegetable soup)", "Vitamin C-rich fruits (oranges, guava, kiwi)", "Lean protein (grilled chicken, eggs, dal)", "Whole grains (oatmeal, brown rice)", "Warm fluids — herbal tea, turmeric milk, ginger water"],
                toAvoid: ["Cold beverages and ice cream", "Processed/fried foods", "Excessive caffeine and alcohol", "Dairy products (may worsen congestion)", "Spicy foods (may cause acid reflux)"],
                mealTiming: ["Breakfast at 8:00 AM — light and warm", "Mid-morning snack at 11:00 AM — fruit or juice", "Lunch at 1:00 PM — balanced meal with protein", "Evening snack at 4:30 PM — herbal tea", "Dinner by 7:30 PM — soup-based, easy to digest"]
            },
            lifestyle: {
                exercise: ["No strenuous activity for 5 days", "Light walking (10-15 mins) after fever resolves", "Deep breathing exercises 3x daily for chest comfort"],
                sleep: ["Minimum 8-9 hours of sleep", "Elevate head with extra pillow to ease congestion", "Maintain consistent sleep schedule"],
                restrictions: ["Avoid AC/cold environments", "No swimming or cold showers", "Avoid crowded places to prevent spread"]
            },
            dosAndDonts: {
                dos: ["Stay hydrated (at least 3L warm fluids/day)", "Monitor temperature twice daily", "Steam inhalation 2-3 times a day", "Wash hands frequently", "Rest and avoid physical exertion"],
                donts: ["Don't skip prescribed antiviral medications", "Avoid self-medicating with antibiotics", "Don't ignore worsening chest pain or breathing difficulty", "Avoid smoking and passive smoke exposure", "Don't consume cold foods/drinks"]
            },
            followUpSchedule: ["Day 3: Virtual check-in — fever and symptom progress review", "Day 5: In-person visit — repeat CRP if symptoms persist", "Day 10: Final follow-up — clearance and return-to-activity assessment", "Day 30: Preventive health review and flu vaccination discussion"]
        }
    ];

    const demoVisits = [
        { id: "CON-DEMO-001", visitType: "OPD", dateTime: new Date(Date.now() - 2 * 86400000).toISOString(), chiefComplaint: "Persistent chest pain with mild fever and body ache", status: "completed", sessionDuration: 25 },
        { id: "CON-DEMO-002", visitType: "OPD", dateTime: new Date().toISOString(), chiefComplaint: "Routine health check-up and blood sugar monitoring", status: "in-progress", sessionDuration: null },
    ];

    // Use real data if available, otherwise use demo fallback
    const finalTimeline = timeline.length > 0 ? timeline : demoTimeline;
    const finalTests = tests.length > 0 ? tests : demoTests;
    const finalReports = reports.length > 0 ? reports : demoReports;
    const finalDiagnoses = diagnoses.length > 0 ? diagnoses : demoDiagnoses;
    const finalPrescriptions = prescriptions.length > 0 ? prescriptions : demoPrescriptions;
    const finalRecoveryPlans = recoveryPlans.length > 0 ? recoveryPlans : demoRecoveryPlans;
    const finalVisits = visits.length > 0 ? visits : demoVisits;

    const pendingTests = finalTests.filter((t: any) => t.status === "Pending");
    const allDiagnoses = finalDiagnoses;

    // ── Onboarding gate ──────────────────────────────────────────
    // Wait until first fetch is done before deciding; avoids the blink.
    const isProfileCompleted =
        user?.profile_completed ||
        realData?.patient?.auth?.profile_completed;

    // Show a neutral loading screen while we determine profile status
    if (initializing) {
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ background: "#f8f9fb" }}>
                <div className="text-center space-y-3">
                    <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
                    <p className="text-sm text-gray-500 font-medium">Loading your health record…</p>
                </div>
            </div>
        );
    }

    // Show onboarding only after we have a definitive answer
    if (user && !isProfileCompleted) {
        return <OnboardingForm onComplete={async () => {
            // Mark locally so UI transitions immediately
            setAuth({ ...user, profile_completed: true }, null);
            // Refresh data from server
            try {
                const data = await dbGetFullPatientRecord(user.id);
                setRealData(data);
            } catch (_) { /* ignore */ }
        }} />;
    }

    return (
        <div className="min-h-screen flex" style={{ background: "#f8f9fb" }}>
            {/* ═══ SIDEBAR ═══ */}
            <aside
                className="w-60 flex flex-col fixed h-full z-20"
                style={{ background: "#ffffff", borderRight: "1px solid #e5e7eb" }}
            >
                <div style={{ padding: "16px", borderBottom: "1px solid #f0f0f0" }}>
                    <Logo size="sm" subtitle="Patient Portal" />
                </div>

                <div className="flex-1 overflow-y-auto" style={{ padding: "12px 8px" }}>
                    <nav className="space-y-1">
                        {sidebarItems.map((item) => {
                            const isActive = activeSection === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => setActiveSection(item.id)}
                                    className="w-full flex items-center gap-3 transition-all duration-150"
                                    style={{
                                        padding: "10px 12px",
                                        borderRadius: 8,
                                        fontSize: 13,
                                        fontWeight: isActive ? 600 : 500,
                                        color: isActive ? "#2563eb" : "#6b7280",
                                        background: isActive ? "rgba(37,99,235,0.08)" : "transparent",
                                        borderLeft: isActive ? "3px solid #2563eb" : "3px solid transparent",
                                    }}
                                >
                                    <item.icon style={{ width: 16, height: 16, flexShrink: 0 }} />
                                    <span>{item.label}</span>
                                    {item.id === "tests" && pendingTests.length > 0 && (
                                        <span
                                            className="ml-auto"
                                            style={{
                                                fontSize: 10,
                                                padding: "2px 6px",
                                                borderRadius: 10,
                                                background: "#fef3c7",
                                                color: "#d97706",
                                                fontWeight: 600,
                                            }}
                                        >
                                            {pendingTests.length}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                <div style={{ padding: 16, borderTop: "1px solid #f0f0f0" }}>
                    <div className="flex items-center gap-2.5 mb-3">
                        <div
                            className="flex items-center justify-center"
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                background: "#dbeafe",
                                color: "#2563eb",
                                fontSize: 12,
                                fontWeight: 700,
                            }}
                        >
                            {displayName.charAt(0)}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                                style={{
                                    fontSize: 13,
                                    fontWeight: 500,
                                    color: "#111827",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                }}
                            >
                                {displayName}
                            </div>
                            <div style={{ fontSize: 10, color: "#9ca3af" }}>{patient.id}</div>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-1.5 transition-colors"
                        style={{
                            padding: "8px 12px",
                            borderRadius: 8,
                            border: "1px solid #e5e7eb",
                            fontSize: 12,
                            color: "#6b7280",
                            background: "#fff",
                        }}
                    >
                        <LogOut style={{ width: 12, height: 12 }} />
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* ═══ MAIN ═══ */}
            <main className="flex-1" style={{ marginLeft: 240 }}>
                <header
                    className="sticky top-0 z-10"
                    style={{
                        background: "rgba(255,255,255,0.92)",
                        backdropFilter: "blur(8px)",
                        borderBottom: "1px solid #f0f0f0",
                        padding: "16px 32px",
                    }}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 style={{ fontSize: 18, fontWeight: 700, color: "#111827" }}>Welcome, {displayName.split(" ")[0]}</h1>
                            <p style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>{patient.id} · {patient.age}y · {patient.gender} · {patient.bloodGroup}</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <Button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                                size="sm"
                                className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all"
                                style={{ borderRadius: "8px", fontWeight: 600, fontSize: "12px" }}
                            >
                                <Upload className="w-4 h-4 mr-2" />
                                {uploading ? "Uploading..." : "Upload Test Lab Report"}
                            </Button>
                            {pendingTests.length > 0 && (
                                <Badge
                                    variant="outline"
                                    className="text-xs cursor-pointer h-9 px-3 border-amber-200 bg-amber-50 text-amber-700"
                                    onClick={() => setActiveSection("tests")}
                                >
                                    <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
                                    {pendingTests.length} Pending
                                </Badge>
                            )}
                        </div>
                    </div>
                </header>

                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.tiff,.bmp,.webp"
                />

                <div style={{ padding: "24px 32px" }}>
                    {/* ── TIMELINE ── */}
                    {activeSection === "timeline" && (
                        <div className="animate-fade-in space-y-4">
                            {/* Central Compact Action Section */}
                            <div className="flex flex-col items-center justify-center p-8 mb-6 bg-white border border-dashed border-blue-200 rounded-2xl shadow-sm bg-gradient-to-br from-white to-blue-50/30">
                                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4 text-blue-600">
                                    <FileSearch className="w-6 h-6" />
                                </div>
                                <h2 className="text-lg font-bold text-slate-900 mb-1">Ready for your analysis?</h2>
                                <p className="text-sm text-slate-500 mb-5 text-center max-w-sm">Upload your latest lab reports to get instant AI-powered health insights and doctor verification.</p>
                                <Button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-8 h-11 shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                                    style={{ borderRadius: "10px" }}
                                >
                                    <Upload className="w-4.5 h-4.5 mr-2.5" />
                                    {uploading ? "Processing Report..." : "Upload Test Lab Report"}
                                </Button>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {[
                                    { label: "Visits", value: finalVisits.length, icon: Stethoscope, color: "#2563eb", bg: "#eff6ff" },
                                    { label: "Pending", value: pendingTests.length, icon: TestTube2, color: "#d97706", bg: "#fefce8" },
                                    { label: "Reports", value: finalReports.length, icon: FileText, color: "#16a34a", bg: "#f0fdf4" },
                                    { label: "Events", value: finalTimeline.length, icon: Clock, color: "#7c3aed", bg: "#f5f3ff" },
                                ].map((stat, i) => (
                                    <div
                                        key={i}
                                        className="rounded-xl p-4 flex items-center gap-4 group transition-all"
                                        style={{ background: "#fff", border: "1px solid #e5e7eb" }}
                                    >
                                        <div
                                            className="flex items-center justify-center flex-shrink-0"
                                            style={{ width: 40, height: 40, borderRadius: 12, background: stat.bg }}
                                        >
                                            <stat.icon style={{ width: 18, height: 18, color: stat.color }} />
                                        </div>
                                        <div>
                                            <p style={{ fontSize: 11, color: "#6b7280", fontWeight: 500 }}>{stat.label}</p>
                                            <p style={{ fontSize: 18, fontWeight: 700, color: "#111827" }}>{stat.value}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="rounded-xl overflow-hidden shadow-sm" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                <div className="flex items-center gap-2" style={{ padding: "12px 20px", borderBottom: "1px solid #f0f0f0", background: "#fafafa" }}>
                                    <Clock style={{ width: 14, height: 14, color: "#2563eb" }} />
                                    <h3 style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>Health Timeline</h3>
                                </div>
                                {allDiagnoses.length > 0 && allDiagnoses[0].verificationStatus === "Pending" && (
                                    <div className="m-4 p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl relative overflow-hidden group">
                                        <div className="absolute top-0 right-0 w-32 h-32 -mr-8 -mt-8 bg-indigo-100/50 rounded-full blur-2xl" />
                                        <div className="flex items-start gap-4 relative z-10">
                                            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white text-indigo-600 shadow-sm border border-indigo-100">
                                                <Brain style={{ width: 22, height: 22 }} />
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">New AI Insight</span>
                                                    <Badge className="bg-white text-indigo-600 border-indigo-200 text-[10px] py-0 px-2 h-5">Reviewing</Badge>
                                                </div>
                                                <h3 className="text-base font-bold text-slate-900 mt-1">{allDiagnoses[0].primary_diagnosis || allDiagnoses[0].primaryDiagnosis}</h3>
                                                <div className="flex items-center gap-2 mt-1.5 no-wrap overflow-hidden">
                                                    <Clock className="w-3 h-3 text-indigo-400" />
                                                    <span className="text-xs text-indigo-600 font-medium">Verification in progress</span>
                                                    <div className="flex -space-x-1 items-center ml-2 border-l border-indigo-200 pl-2">
                                                        <div className="w-5 h-5 rounded-full border border-white bg-blue-400 flex items-center justify-center text-[8px] text-white">AI</div>
                                                        <div className="w-5 h-5 rounded-full border border-white bg-slate-200 flex items-center justify-center text-[18px] text-slate-400 animate-pulse">...</div>
                                                    </div>
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                onClick={() => setActiveSection("diagnosis")}
                                                className="self-center h-8 w-8 rounded-full p-0 text-indigo-400 hover:text-indigo-600 hover:bg-white"
                                            >
                                                <ChevronRight className="w-5 h-5" />
                                            </Button>
                                        </div>
                                    </div>
                                )}
                                <div style={{ padding: "0 20px 20px" }}>
                                    <div className="relative pt-6">
                                        <div className="timeline-line" />
                                        {finalTimeline.slice(0, 5).map((evt, idx) => {
                                            const getIcon = () => {
                                                switch (evt.eventType) {
                                                    case "visit_started": return <Stethoscope style={{ width: 14, height: 14 }} />;
                                                    case "recording_started": return <Mic style={{ width: 14, height: 14 }} />;
                                                    case "emr_created": return <FileText style={{ width: 14, height: 14 }} />;
                                                    case "test_ordered": return <TestTube2 style={{ width: 14, height: 14 }} />;
                                                    case "report_uploaded": return <Upload style={{ width: 14, height: 14 }} />;
                                                    case "diagnosis_generated": return <Brain style={{ width: 14, height: 14 }} />;
                                                    case "doctor_verified_diagnosis": return <CheckCircle style={{ width: 14, height: 14 }} />;
                                                    case "prescription_created": return <Pill style={{ width: 14, height: 14 }} />;
                                                    case "recovery_plan_generated": return <Heart style={{ width: 14, height: 14 }} />;
                                                    case "recovery_plan_verified": return <Shield style={{ width: 14, height: 14 }} />;
                                                    default: return <Activity style={{ width: 14, height: 14 }} />;
                                                }
                                            };
                                            return (
                                                <div key={evt.id || idx} className="timeline-event" style={{ animationDelay: `${idx * 60}ms` }}>
                                                    <div className={`timeline-dot ${(evt.eventType || '').includes("verified") ? "verified" : evt.performedBy === "system" ? "ai" : ""}`} />
                                                    <div className="rounded-lg p-3 transition-colors hover:bg-slate-50 border border-transparent hover:border-slate-100">
                                                        <div className="flex items-start gap-3">
                                                            <div
                                                                className="flex items-center justify-center flex-shrink-0"
                                                                style={{ width: 28, height: 28, borderRadius: 6, background: "#f9fafb", color: "#2563eb", marginTop: 2, border: "1px solid #f0f0f0" }}
                                                            >
                                                                {getIcon()}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-start justify-between">
                                                                    <div className="truncate pr-4">
                                                                        <h4 className="text-[13px] font-semibold text-slate-800 truncate">{evt.title}</h4>
                                                                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{evt.description}</p>
                                                                    </div>
                                                                    <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap pt-0.5">
                                                                        {new Date(evt.timestamp).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2 mt-1.5">
                                                                    {(evt.performedBy ?? '') === "system" && (
                                                                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 font-bold border border-indigo-100/50 uppercase tracking-tighter">AI AGENT</span>
                                                                    )}
                                                                    {evt.blockchainTxId && (
                                                                        <span className="hash-display text-[9px] py-0.5"><Hash className="w-2.5 h-2.5 inline mr-0.5" />{evt.blockchainTxId.substring(0, 16)}...</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {finalTimeline.length > 5 && (
                                            <div className="text-center mt-2">
                                                <button className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 transition-colors">See complete medical record →</button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── TESTS & REPORTS ── */}
                    {activeSection === "tests" && (
                        <div className="animate-fade-in space-y-4">
                            <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Lab Results & Orders</h3>
                                    <p className="text-[11px] text-slate-500">Track and manage your diagnostic tests</p>
                                </div>
                                <Button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                    className="h-9 bg-blue-600 text-[12px] font-semibold hover:bg-blue-700"
                                >
                                    <Upload className="w-3.5 h-3.5 mr-2" />
                                    {uploading ? "Processing..." : "Upload New Report"}
                                </Button>
                            </div>

                            {pendingTests.length > 0 && (
                                <div className="p-4 rounded-xl" style={{ background: "#fefce8", border: "1px solid #fde68a" }}>
                                    <div className="flex items-center gap-3">
                                        <AlertTriangle style={{ width: 20, height: 20, color: "#d97706" }} />
                                        <div>
                                            <h3 style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>You have {pendingTests.length} pending test{pendingTests.length !== 1 ? "s" : ""}</h3>
                                            <p style={{ fontSize: 12, color: "#6b7280" }}>Visit the recommended lab and upload your reports after completion.</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3">
                                {finalTests.map((test) => {
                                    const report = finalReports.find((r) => r.testOrderId === test.id);
                                    return (
                                        <div key={test.id} className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                            <div className="flex items-start justify-between">
                                                <div className="flex items-start gap-3">
                                                    <div
                                                        className="flex items-center justify-center"
                                                        style={{
                                                            width: 40,
                                                            height: 40,
                                                            borderRadius: 12,
                                                            background: test.status === "Pending" ? "#fefce8" : "#f0fdf4",
                                                        }}
                                                    >
                                                        <TestTube2 style={{ width: 20, height: 20, color: test.status === "Pending" ? "#d97706" : "#16a34a" }} />
                                                    </div>
                                                    <div>
                                                        <h4 style={{ fontWeight: 600, fontSize: 13, color: "#111827" }}>{test.testName}</h4>
                                                        <p style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{test.testType} · {test.labCenter}</p>
                                                        {test.instructions && (
                                                            <p className="flex items-start gap-1" style={{ fontSize: 11, color: "#d97706", marginTop: 4 }}>
                                                                <AlertCircle style={{ width: 12, height: 12, marginTop: 2, flexShrink: 0 }} />{test.instructions}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                                <span className={`status-badge ${test.status === "Pending" ? "status-pending" : "status-completed"}`}>{test.status}</span>
                                            </div>

                                            {report && (
                                                <div className="mt-4 p-4 rounded-lg" style={{ background: "#f9fafb", border: "1px solid #f0f0f0" }}>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <span style={{ fontSize: 12, fontWeight: 600, color: "#111827" }}>Report Results</span>
                                                        <span className="hash-display" style={{ fontSize: 10 }}><Hash className="w-3 h-3 inline mr-0.5" />{report.blockchainHash}</span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {Object.entries(report.keyValues).map(([k, v]) => {
                                                            const valStr = String(v);
                                                            return (
                                                                <div key={k} className="p-2 rounded" style={{ background: "#fff", border: "1px solid #f0f0f0" }}>
                                                                    <div style={{ fontSize: 10, color: "#9ca3af" }}>{k}</div>
                                                                    <div style={{
                                                                        fontSize: 13,
                                                                        fontWeight: 600,
                                                                        marginTop: 2,
                                                                        color: valStr.includes("↓") || valStr.includes("↑") || valStr.includes("POSITIVE") ? "#d97706" : "#111827"
                                                                    }}>
                                                                        {valStr}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                    {report.doctorReviewed && report.doctorNotes && (
                                                        <div className="mt-3 p-2 rounded" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                                                            <p style={{ fontSize: 12, color: "#15803d" }}>🩺 Doctor's Note: {report.doctorNotes}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {test.status === "Pending" && (
                                                <div className="mt-4">
                                                    <Button
                                                        size="sm"
                                                        onClick={() => fileInputRef.current?.click()}
                                                        disabled={uploading}
                                                        style={{ background: "#2563eb", color: "#fff", fontSize: 12 }}
                                                    >
                                                        <Upload style={{ width: 12, height: 12, marginRight: 6 }} />
                                                        {uploading ? "Uploading..." : "Upload Report"}
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* ── DIAGNOSIS ── */}
                    {activeSection === "diagnosis" && (
                        <div className="animate-fade-in space-y-6">
                            {allDiagnoses.map((d: any, idx: number) => {
                                const isVerified = d.verificationStatus === "Verified" || d.verification_status === "Verified";
                                const finalDx = d.doctorFinalDiagnosis || d.doctor_final_diagnosis || d.primaryDiagnosis || d.primary_diagnosis || "";
                                const conditions: any[] = d.possible_conditions || d.possibleConditions || [];
                                const evidence: string[] = d.supporting_evidence || d.supportingEvidence || [];
                                const icdCodes: string[] = d.icd_codes || d.icdCodes || [];
                                const doctorNotes: string = d.doctor_notes || d.doctorNotes || "";
                                const topCondition = [...conditions].sort((a, b) => b.confidence - a.confidence)[0];

                                return (
                                    <div key={d.id || idx} className="rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                                        {/* Header */}
                                        <div className="flex items-center justify-between px-6 py-4" style={{ background: isVerified ? "linear-gradient(135deg,#ecfdf5,#f0fdf4)" : "linear-gradient(135deg,#eef2ff,#f5f3ff)", borderBottom: "1px solid #e2e8f0" }}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-11 h-11 rounded-xl flex items-center justify-center shadow-sm" style={{ background: isVerified ? "#059669" : "#6366f1" }}>
                                                    <Brain className="w-6 h-6 text-white" />
                                                </div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-slate-900">
                                                        {isVerified ? "✅ Verified Diagnosis" : "🔬 AI Clinical Analysis"}
                                                    </h3>
                                                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">{d.diagnosis_id || d.id}</p>
                                                </div>
                                            </div>
                                            <Badge className={`px-3 py-1 rounded-full text-[10px] font-bold border-none shadow-sm ${isVerified ? "bg-emerald-100 text-emerald-700" : "bg-violet-100 text-violet-700 animate-pulse"}`}>
                                                {isVerified ? "DOCTOR VERIFIED" : "PENDING REVIEW"}
                                            </Badge>
                                        </div>

                                        <div className="p-6 space-y-6">
                                            {/* Final Diagnosis Banner */}
                                            <div className="relative p-5 rounded-2xl overflow-hidden group" style={{ background: isVerified ? "linear-gradient(135deg,#ecfdf5,#d1fae5)" : "linear-gradient(135deg,#eef2ff,#e0e7ff)", border: isVerified ? "1px solid #6ee7b7" : "1px solid #c7d2fe" }}>
                                                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity duration-500">
                                                    <ShieldCheck className="w-28 h-28" style={{ color: isVerified ? "#059669" : "#6366f1" }} />
                                                </div>
                                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: isVerified ? "#059669" : "#6366f1" }}>
                                                    {isVerified ? "Doctor's Final Conclusion" : "AI Primary Assessment"}
                                                </p>
                                                <p className="text-2xl font-extrabold text-slate-900 leading-tight">{finalDx || (topCondition?.name ?? "Analysis in progress…")}</p>
                                                {isVerified && d.verified_date && (
                                                    <div className="flex items-center gap-2 mt-3 text-[11px] text-emerald-700 font-semibold bg-white/60 w-fit px-3 py-1.5 rounded-xl border border-emerald-100">
                                                        <CheckCircle className="w-3.5 h-3.5" />
                                                        Verified {new Date(d.verified_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                                                    </div>
                                                )}
                                                {icdCodes.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 mt-3">
                                                        {icdCodes.map((code, i) => (
                                                            <span key={i} className="text-[10px] font-mono font-bold px-2 py-0.5 rounded" style={{ background: "#fff", border: "1px solid #c7d2fe", color: "#6366f1" }}>ICD: {code}</span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Doctor Notes */}
                                            {doctorNotes && (
                                                <div className="flex gap-3 p-4 rounded-xl" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
                                                    <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                                                    <div>
                                                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-1">Doctor's Clinical Notes</p>
                                                        <p className="text-sm text-slate-700 leading-relaxed">{doctorNotes}</p>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                {/* AI Probability Breakdown */}
                                                {conditions.length > 0 && (
                                                    <div className="space-y-3">
                                                        <div className="flex items-center justify-between">
                                                            <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">AI Differential Diagnosis</h4>
                                                            <span className="text-[9px] text-violet-600 font-bold bg-violet-50 px-2 py-0.5 rounded">XAI Confidence</span>
                                                        </div>
                                                        <div className="space-y-2.5">
                                                            {[...conditions].sort((a, b) => b.confidence - a.confidence).map((c: any, i: number) => {
                                                                const conf = Number(c.confidence) || 0;
                                                                const color = conf >= 80 ? "#6366f1" : conf >= 60 ? "#3b82f6" : conf >= 40 ? "#f59e0b" : "#94a3b8";
                                                                return (
                                                                    <div key={i}>
                                                                        <div className="flex items-center justify-between mb-1 text-xs">
                                                                            <span className="text-slate-700 font-semibold">{c.name}</span>
                                                                            <span className="font-bold tabular-nums text-slate-900 bg-slate-100 px-2 py-0.5 rounded-full text-[10px]">{conf}%</span>
                                                                        </div>
                                                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                                            <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${conf}%`, background: color }} />
                                                                        </div>
                                                                        {c.reason && <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{c.reason}</p>}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Supporting Evidence */}
                                                {evidence.length > 0 && (
                                                    <div className="space-y-3">
                                                        <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Clinical Evidence Trail</h4>
                                                        <div className="space-y-2">
                                                            {evidence.map((e: string, i: number) => (
                                                                <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl text-[11px] leading-snug" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                                                                    <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "#6366f1" }}>
                                                                        <CheckCircle className="w-2.5 h-2.5 text-white" />
                                                                    </div>
                                                                    <span className="text-slate-600">{e}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Blockchain + XAI Button */}
                                            <div className="pt-4 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-4">
                                                <div className="flex items-center gap-3">
                                                    <Badge variant="outline" className="text-[10px] font-mono text-slate-400 border-slate-200">
                                                        <Hash className="w-3 h-3 mr-1" />
                                                        {(d.blockchain?.hash || d.blockchainHash || "").substring(0, 20)}…
                                                    </Badge>
                                                    {isVerified && (
                                                        <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                                                            <Shield className="w-3 h-3" /> Blockchain Secured
                                                        </span>
                                                    )}
                                                </div>
                                                <Button
                                                    className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold text-xs px-6 h-10 rounded-xl shadow-lg shadow-indigo-200 hover:from-indigo-700 hover:to-violet-700 transition-all"
                                                    onClick={() => setSelectedXAI(d.id || d.diagnosis_id)}
                                                >
                                                    <Brain className="w-4 h-4 mr-2" />
                                                    View Full XAI Explanation
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {allDiagnoses.length === 0 && (
                                <div className="rounded-2xl text-center py-16" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                    <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-4">
                                        <Brain className="w-8 h-8 text-indigo-300" />
                                    </div>
                                    <h3 style={{ fontSize: 16, fontWeight: 600, color: "#111827", marginBottom: 4 }}>No Diagnosis Yet</h3>
                                    <p style={{ fontSize: 13, color: "#6b7280" }}>Your doctor will complete the diagnosis after reviewing your reports and AI analysis.</p>
                                </div>
                            )}

                            {/* ─── XAI Deep-Dive Modal ─── */}
                            <Dialog open={!!selectedXAI} onOpenChange={(open) => !open && setSelectedXAI(null)}>
                                <DialogContent className="max-w-2xl bg-white border-none shadow-2xl p-0 overflow-hidden rounded-3xl">
                                    {(() => {
                                        const d = allDiagnoses.find((x: any) => (x.id || x.diagnosis_id) === selectedXAI);
                                        if (!d) return null;
                                        const isVerified = d.verificationStatus === "Verified" || d.verification_status === "Verified";
                                        const finalDx = d.doctorFinalDiagnosis || d.doctor_final_diagnosis || d.primaryDiagnosis || d.primary_diagnosis || "Your Condition";
                                        const conditions: any[] = [...(d.possible_conditions || d.possibleConditions || [])].sort((a, b) => b.confidence - a.confidence);
                                        const evidence: string[] = d.supporting_evidence || d.supportingEvidence || [];
                                        const icdCodes: string[] = d.icd_codes || d.icdCodes || [];
                                        const doctorNotes: string = d.doctor_notes || d.doctorNotes || "";
                                        const aiAgents = ['Symptom Analyzer', 'Report Reader', 'Case Matcher', 'Literature Agent', 'Treatment Agent', 'Summarizer', 'Final Diagnosis Agent'];
                                        const hasRecoveryPlan = finalRecoveryPlans.some((rp: any) => rp.verificationStatus === "Verified");

                                        return (
                                            <>
                                                {/* Modal Header gradient */}
                                                <div className="relative p-7 text-white overflow-hidden" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
                                                    <div className="absolute top-0 right-0 p-6 opacity-10"><Brain className="w-36 h-36" /></div>
                                                    <Badge className="bg-white/20 text-white border-none mb-3 px-3 py-1 font-bold tracking-widest uppercase text-[10px]">CAVISTA XAI Engine · 7-Agent System</Badge>
                                                    <h2 className="text-2xl font-extrabold mb-1 leading-tight">{finalDx}</h2>
                                                    <p className="text-indigo-200 text-sm">Why did our AI system reach this conclusion?</p>
                                                    {icdCodes.length > 0 && (
                                                        <div className="flex flex-wrap gap-1.5 mt-3">
                                                            {icdCodes.map((code, i) => <span key={i} className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white/20 text-white">{code}</span>)}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="p-7 space-y-6 max-h-[65vh] overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>

                                                    {/* Agent Pipeline */}
                                                    <div>
                                                        <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                            <div className="w-6 h-6 rounded-lg bg-violet-100 flex items-center justify-center"><Activity className="w-4 h-4 text-violet-600" /></div>
                                                            7-Agent AI Analysis Pipeline
                                                        </h3>
                                                        <div className="grid grid-cols-1 gap-1.5">
                                                            {aiAgents.map((agent, i) => (
                                                                <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-xl" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                                                                    <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-extrabold text-white flex-shrink-0" style={{ background: "#6366f1" }}>{i + 1}</div>
                                                                    <span className="text-xs font-semibold text-slate-700">{agent}</span>
                                                                    <div className="ml-auto flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                                                                        <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                                                                        Processed
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    {/* Reasoning */}
                                                    <div>
                                                        <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                            <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center"><FileSearch className="w-4 h-4 text-blue-600" /></div>
                                                            Diagnostic Reasoning
                                                        </h3>
                                                        <p className="text-sm text-slate-600 leading-relaxed p-4 rounded-2xl" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                                                            The CAVISTA AI system analyzed your medical reports, lab values, and symptom history across <strong className="text-slate-800">{aiAgents.length} specialized agents</strong>. They identified clinical markers strongly associated with <strong className="text-slate-900">{finalDx}</strong>.
                                                            {conditions.length > 0 && conditions[0]?.confidence && ` The top confidence of ${conditions[0].confidence}% was reached by cross-referencing ${evidence.length > 0 ? `${evidence.length} clinical data points` : 'multiple clinical indicators'}.`}
                                                        </p>
                                                    </div>

                                                    {/* Supporting Evidence */}
                                                    {evidence.length > 0 && (
                                                        <div>
                                                            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                                <div className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center"><ShieldCheck className="w-4 h-4 text-emerald-600" /></div>
                                                                {evidence.length} Clinical Supporting Factors
                                                            </h3>
                                                            <div className="space-y-2">
                                                                {evidence.map((e: string, i: number) => (
                                                                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                                                                        <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                                                                            <CheckCircle className="w-3 h-3 text-white" />
                                                                        </div>
                                                                        <p className="text-xs text-slate-700">{e}</p>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Differential Probabilities */}
                                                    {conditions.length > 0 && (
                                                        <div>
                                                            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                                <div className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center"><AlertTriangle className="w-4 h-4 text-amber-600" /></div>
                                                                Differential Diagnosis Probabilities
                                                            </h3>
                                                            <div className="space-y-2.5">
                                                                {conditions.map((c: any, i: number) => {
                                                                    const conf = Number(c.confidence) || 0;
                                                                    const variant = conf >= 75
                                                                        ? { barColor: "#6366f1", textColor: "text-indigo-700", bg: "#eef2ff" }
                                                                        : conf >= 50
                                                                            ? { barColor: "#3b82f6", textColor: "text-blue-700", bg: "#eff6ff" }
                                                                            : { barColor: "#94a3b8", textColor: "text-slate-500", bg: "#f8fafc" };
                                                                    return (
                                                                        <div key={i} className="p-3 rounded-xl" style={{ background: variant.bg }}>
                                                                            <div className="flex justify-between mb-1.5 text-xs">
                                                                                <span className={`font-bold ${variant.textColor}`}>{c.name}</span>
                                                                                <span className="font-extrabold text-slate-800 tabular-nums">{conf}%</span>
                                                                            </div>
                                                                            <div className="h-2 bg-white/60 rounded-full overflow-hidden">
                                                                                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${conf}%`, background: variant.barColor }} />
                                                                            </div>
                                                                            {c.reason && <p className="text-[10px] text-slate-500 mt-1">{c.reason}</p>}
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Doctor Notes */}
                                                    {doctorNotes && (
                                                        <div className="p-4 rounded-2xl" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
                                                            <h4 className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-2 flex items-center gap-1.5">
                                                                <AlertTriangle className="w-3 h-3" /> Specialist Override Notes
                                                            </h4>
                                                            <p className="text-sm text-slate-700 leading-relaxed">{doctorNotes}</p>
                                                        </div>
                                                    )}

                                                    {/* Personalized Recommendations */}
                                                    <div className="p-5 rounded-2xl" style={{ background: "linear-gradient(135deg,#eef2ff,#f5f3ff)", border: "1px solid #c7d2fe" }}>
                                                        <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-500 mb-3">Your Personalized Next Steps</h4>
                                                        <ul className="space-y-2 text-sm text-slate-700">
                                                            {hasRecoveryPlan ? (
                                                                <li className="flex items-start gap-2"><span className="text-indigo-400 font-bold mt-0.5">→</span> Check the <strong>Recovery Plan</strong> tab for your AI-personalized diet &amp; lifestyle program tailored for <em>{finalDx}</em>.</li>
                                                            ) : (
                                                                <li className="flex items-start gap-2"><span className="text-indigo-400 font-bold mt-0.5">→</span> Your personalized recovery plan is being prepared by your care team.</li>
                                                            )}
                                                            {finalPrescriptions.length > 0 && (
                                                                <li className="flex items-start gap-2"><span className="text-indigo-400 font-bold mt-0.5">→</span> You have <strong>{finalPrescriptions.length}</strong> active prescription(s) — take medications as directed and consistently.</li>
                                                            )}
                                                            <li className="flex items-start gap-2"><span className="text-indigo-400 font-bold mt-0.5">→</span> Keep a symptom diary and report changes to your doctor promptly.</li>
                                                            {icdCodes.length > 0 && (
                                                                <li className="flex items-start gap-2"><span className="text-indigo-400 font-bold mt-0.5">→</span> Your diagnosis is classified under ICD codes: <strong className="font-mono">{icdCodes.join(', ')}</strong>.</li>
                                                            )}
                                                        </ul>
                                                    </div>

                                                    {/* Blockchain Integrity */}
                                                    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                                                        <Shield className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                                                        <div>
                                                            <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Blockchain Protected Record</p>
                                                            <p className="text-[10px] text-emerald-600 font-mono mt-0.5 break-all">{d.blockchain?.hash || d.blockchainHash || "Hash verification pending"}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <DialogFooter className="p-5 bg-slate-50 border-t border-slate-100">
                                                    <Button onClick={() => setSelectedXAI(null)} className="bg-slate-900 hover:bg-slate-800 text-white font-bold w-full rounded-2xl h-12 shadow-lg transition-all active:scale-[0.98]">
                                                        Got it — I understand my diagnosis
                                                    </Button>
                                                </DialogFooter>
                                            </>
                                        );
                                    })()}
                                </DialogContent>
                            </Dialog>
                        </div>
                    )}

                    {/* ── PRESCRIPTION ── */}
                    {activeSection === "prescription" && (
                        <div className="animate-fade-in space-y-5">
                            {finalPrescriptions.length === 0 ? (
                                <div className="rounded-xl text-center" style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "48px 24px" }}>
                                    <Pill style={{ width: 48, height: 48, color: "#d1d5db", margin: "0 auto 12px" }} />
                                    <h3 style={{ fontSize: 16, fontWeight: 600, color: "#111827", marginBottom: 4 }}>No Prescription Yet</h3>
                                    <p style={{ fontSize: 13, color: "#6b7280" }}>Your doctor will prescribe medication after reviewing diagnosis.</p>
                                </div>
                            ) : (
                                finalPrescriptions.map((p) => (
                                    <div key={p.id} className="rounded-xl" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-center justify-between" style={{ padding: "16px 20px", borderBottom: "1px solid #f0f0f0" }}>
                                            <h3 className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>
                                                <Pill style={{ width: 16, height: 16, color: "#2563eb" }} />
                                                Prescription
                                            </h3>
                                            <span style={{ fontSize: 11, color: "#9ca3af" }}>
                                                {(p.created_at || p.date) ? new Date(p.created_at || p.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "Date N/A"}
                                            </span>
                                        </div>
                                        <div style={{ padding: 20 }}>
                                            <div className="space-y-3">
                                                {p.medicines.map((m, i) => (
                                                    <div
                                                        key={i}
                                                        className="p-4 rounded-xl transition-colors"
                                                        style={{ background: "#f9fafb", border: "1px solid #f0f0f0" }}
                                                        onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#93c5fd")}
                                                        onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#f0f0f0")}
                                                    >
                                                        <div className="flex items-start justify-between mb-2">
                                                            <h4 style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>💊 {m.name}</h4>
                                                            <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 6, background: "#eff6ff", color: "#2563eb", fontWeight: 500 }}>{m.duration}</span>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2 mb-2">
                                                            {[
                                                                { label: "Dosage", value: m.dosage },
                                                                { label: "Frequency", value: m.frequency },
                                                                { label: "Timing", value: m.timing },
                                                            ].map((detail) => (
                                                                <div key={detail.label} className="text-center p-2 rounded" style={{ background: "#fff", border: "1px solid #f0f0f0" }}>
                                                                    <div style={{ fontSize: 10, color: "#9ca3af" }}>{detail.label}</div>
                                                                    <div style={{ fontSize: 12, fontWeight: 600, color: "#111827", marginTop: 2 }}>{detail.value}</div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                        {m.instructions && (
                                                            <p className="flex items-start gap-1" style={{ fontSize: 11, color: "#d97706" }}>
                                                                <AlertCircle style={{ width: 12, height: 12, marginTop: 2, flexShrink: 0 }} />{m.instructions}
                                                            </p>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-3">
                                                <span className="hash-display" style={{ fontSize: 10 }}><Hash className="w-3 h-3 inline mr-0.5" />{p.blockchainHash}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* ── RECOVERY PLAN ── */}
                    {activeSection === "recovery" && (
                        <div className="animate-fade-in space-y-5">
                            {finalRecoveryPlans.filter((rp) => rp.verificationStatus === "Verified").length === 0 ? (
                                <div className="rounded-xl text-center" style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "48px 24px" }}>
                                    <Heart style={{ width: 48, height: 48, color: "#d1d5db", margin: "0 auto 12px" }} />
                                    <h3 style={{ fontSize: 16, fontWeight: 600, color: "#111827", marginBottom: 4 }}>Recovery Plan Not Available Yet</h3>
                                    <p style={{ fontSize: 13, color: "#6b7280", maxWidth: 320, margin: "0 auto" }}>Your recovery plan is being reviewed by your doctor.</p>
                                </div>
                            ) : (
                                finalRecoveryPlans.filter((rp: any) => rp.verificationStatus === "Verified").map((rp) => (
                                    <div key={rp.id} className="space-y-4">
                                        <div className="rounded-xl p-5 flex items-center gap-4" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                            <Heart style={{ width: 28, height: 28, color: "#e11d48" }} />
                                            <div className="flex-1">
                                                <h3 style={{ fontSize: 16, fontWeight: 700, color: "#111827" }}>Your Recovery Plan</h3>
                                                <p style={{ fontSize: 12, color: "#6b7280" }}>AI-generated · Doctor verified · Follow carefully</p>
                                            </div>
                                            <span className="status-badge status-verified"><Shield className="w-3 h-3" /> Verified</span>
                                        </div>

                                        <div className="grid md:grid-cols-2 gap-4">
                                            <div className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #bbf7d0" }}>
                                                <h4 className="flex items-center gap-2 mb-3" style={{ fontSize: 13, fontWeight: 600, color: "#15803d" }}>
                                                    <Apple style={{ width: 16, height: 16 }} />Foods to Eat
                                                </h4>
                                                <ul className="space-y-1.5">{rp.diet.toEat.map((f, i) => <li key={i} className="flex items-start gap-2" style={{ fontSize: 13, color: "#374151" }}><span style={{ color: "#16a34a", marginTop: 2 }}>✓</span>{f}</li>)}</ul>
                                            </div>
                                            <div className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #fecaca" }}>
                                                <h4 className="flex items-center gap-2 mb-3" style={{ fontSize: 13, fontWeight: 600, color: "#dc2626" }}>
                                                    <AlertCircle style={{ width: 16, height: 16 }} />Foods to Avoid
                                                </h4>
                                                <ul className="space-y-1.5">{rp.diet.toAvoid.map((f, i) => <li key={i} className="flex items-start gap-2" style={{ fontSize: 13, color: "#374151" }}><span style={{ color: "#dc2626", marginTop: 2 }}>✗</span>{f}</li>)}</ul>
                                            </div>
                                        </div>

                                        <div className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                            <h4 className="flex items-center gap-2 mb-3" style={{ fontSize: 13, fontWeight: 600, color: "#d97706" }}>
                                                <Clock style={{ width: 16, height: 16 }} />Meal Timing
                                            </h4>
                                            <div className="grid md:grid-cols-2 gap-2">
                                                {rp.diet.mealTiming.map((m, i) => (
                                                    <div key={i} className="p-2 rounded" style={{ background: "#f9fafb", border: "1px solid #f0f0f0", fontSize: 13, color: "#374151" }}>🕐 {m}</div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid md:grid-cols-3 gap-4">
                                            <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #bfdbfe" }}>
                                                <h4 className="flex items-center gap-2 mb-2" style={{ fontSize: 13, fontWeight: 600, color: "#1d4ed8" }}>
                                                    <Dumbbell style={{ width: 16, height: 16 }} />Exercise
                                                </h4>
                                                <ul className="space-y-1.5">{rp.lifestyle.exercise.map((e, i) => <li key={i} style={{ fontSize: 13, color: "#374151" }}>{e}</li>)}</ul>
                                            </div>
                                            <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #ddd6fe" }}>
                                                <h4 className="flex items-center gap-2 mb-2" style={{ fontSize: 13, fontWeight: 600, color: "#6d28d9" }}>
                                                    <Moon style={{ width: 16, height: 16 }} />Sleep
                                                </h4>
                                                <ul className="space-y-1.5">{rp.lifestyle.sleep.map((s, i) => <li key={i} style={{ fontSize: 13, color: "#374151" }}>{s}</li>)}</ul>
                                            </div>
                                            <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #fde68a" }}>
                                                <h4 className="flex items-center gap-2 mb-2" style={{ fontSize: 13, fontWeight: 600, color: "#a16207" }}>
                                                    <AlertTriangle style={{ width: 16, height: 16 }} />Restrictions
                                                </h4>
                                                <ul className="space-y-1.5">{rp.lifestyle.restrictions.map((r, i) => <li key={i} style={{ fontSize: 13, color: "#374151" }}>{r}</li>)}</ul>
                                            </div>
                                        </div>

                                        <div className="grid md:grid-cols-2 gap-4">
                                            <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                                <h4 className="flex items-center gap-2 mb-2" style={{ fontSize: 13, fontWeight: 600, color: "#15803d" }}>
                                                    <CheckCircle style={{ width: 16, height: 16 }} />Do's
                                                </h4>
                                                <ul className="space-y-1.5">{rp.dosAndDonts.dos.map((d, i) => <li key={i} className="flex items-start gap-2" style={{ fontSize: 13, color: "#374151" }}><span style={{ color: "#16a34a" }}>✅</span>{d}</li>)}</ul>
                                            </div>
                                            <div className="rounded-xl p-4" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                                <h4 className="flex items-center gap-2 mb-2" style={{ fontSize: 13, fontWeight: 600, color: "#dc2626" }}>
                                                    <AlertCircle style={{ width: 16, height: 16 }} />Don'ts
                                                </h4>
                                                <ul className="space-y-1.5">{rp.dosAndDonts.donts.map((d, i) => <li key={i} className="flex items-start gap-2" style={{ fontSize: 13, color: "#374151" }}><span style={{ color: "#dc2626" }}>❌</span>{d}</li>)}</ul>
                                            </div>
                                        </div>

                                        <div className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                            <h4 className="flex items-center gap-2 mb-3" style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>
                                                <Calendar style={{ width: 16, height: 16, color: "#2563eb" }} />Follow-up Schedule
                                            </h4>
                                            <div className="space-y-2">
                                                {rp.followUpSchedule.map((f, i) => (
                                                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: "#f9fafb", border: "1px solid #f0f0f0" }}>
                                                        <div
                                                            className="flex items-center justify-center"
                                                            style={{ width: 28, height: 28, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontSize: 12, fontWeight: 700 }}
                                                        >
                                                            {i + 1}
                                                        </div>
                                                        <span style={{ fontSize: 13, color: "#374151" }}>{f}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <span className="hash-display" style={{ fontSize: 10 }}><Hash className="w-3 h-3 inline mr-0.5" />{rp.blockchainHash}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* ── VISIT HISTORY ── */}
                    {activeSection === "history" && (
                        <div className="animate-fade-in space-y-3">
                            {finalVisits.map((visit) => (
                                <div key={visit.id} className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <div className="flex items-center gap-2 mb-0.5">
                                                <Stethoscope style={{ width: 16, height: 16, color: "#2563eb" }} />
                                                <h4 style={{ fontWeight: 600, fontSize: 13, color: "#111827" }}>{visit.visitType} Visit</h4>
                                                <span style={{ fontSize: 10, color: "#9ca3af" }}>{visit.id}</span>
                                            </div>
                                            <p style={{ fontSize: 11, color: "#9ca3af" }}>
                                                {new Date(visit.dateTime).toLocaleString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                                                {visit.sessionDuration && ` · ${visit.sessionDuration} min`}
                                            </p>
                                            <p style={{ fontSize: 13, color: "#374151", marginTop: 8 }}>{visit.chiefComplaint}</p>
                                        </div>
                                        <span className={`status-badge ${visit.status === "in-progress" ? "status-running" : "status-completed"}`}>
                                            {visit.status === "in-progress" ? "In Progress" : "Completed"}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ── PROFILE ── */}
                    {activeSection === "profile" && (() => {
                        // Merge realData with demo so every field has a value
                        const p = realData?.patient || {};
                        const personal = p.personal || {};
                        const medical = p.medical_background || {};
                        const allergies = medical.allergies || {};
                        const lifestyle = medical.lifestyle || {};
                        const emg = p.emergency_contact || {};

                        const infoRows = [
                            { label: "Full Name", value: user?.name || personal.full_name || "—" },
                            { label: "Email", value: user?.email || personal.email || "—" },
                            { label: "Date of Birth", value: personal.date_of_birth || "—" },
                            { label: "Gender", value: personal.gender || "—" },
                            { label: "Blood Group", value: personal.blood_group || "—" },
                            { label: "Contact", value: personal.contact || "—" },
                            { label: "City / State", value: [personal.city, personal.state].filter(Boolean).join(", ") || "—" },
                            { label: "Patient ID", value: p.patient_id || user?.id || "—" },
                        ];

                        const toArray = (v: any) => Array.isArray(v) ? v : (v ? [v] : []);

                        return (
                            <div className="animate-fade-in space-y-5">
                                {/* Header card */}
                                <div className="rounded-xl p-6" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                    <div className="flex items-start justify-between mb-6">
                                        <div className="flex items-start gap-4">
                                            <div className="flex items-center justify-center" style={{ width: 64, height: 64, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontWeight: 700, fontSize: 24 }}>
                                                {displayName.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827" }}>{displayName}</h2>
                                                <p style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                                                    {p.patient_id || user?.id} · {personal.gender || "—"} · {personal.blood_group || "—"}
                                                </p>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, marginTop: 6, fontSize: 11, padding: "2px 8px", borderRadius: 6, background: "#dcfce7", color: "#15803d", fontWeight: 600 }}>
                                                    <ShieldCheck className="w-3 h-3" /> Profile Secured on Blockchain
                                                </span>
                                            </div>
                                        </div>
                                        {!isEditingProfile && (
                                            <Button variant="outline" size="sm" onClick={() => {
                                                setProfileFormData({ personal, emergency_contact: emg });
                                                setIsEditingProfile(true);
                                            }}>
                                                <Edit3 className="w-4 h-4 mr-2" /> Edit Profile
                                            </Button>
                                        )}
                                    </div>

                                    {isEditingProfile ? (
                                        <form onSubmit={handleProfileUpdate} className="space-y-6">
                                            <div className="grid md:grid-cols-2 gap-4">
                                                <div className="space-y-2"><Label>Full Name</Label><Input value={profileFormData.personal?.full_name || ""} onChange={(e) => setProfileFormData({ ...profileFormData, personal: { ...profileFormData.personal, full_name: e.target.value } })} /></div>
                                                <div className="space-y-2"><Label>Date of Birth</Label><Input type="date" value={profileFormData.personal?.date_of_birth || ""} onChange={(e) => setProfileFormData({ ...profileFormData, personal: { ...profileFormData.personal, date_of_birth: e.target.value } })} /></div>
                                                <div className="space-y-2"><Label>Gender</Label><Input value={profileFormData.personal?.gender || ""} onChange={(e) => setProfileFormData({ ...profileFormData, personal: { ...profileFormData.personal, gender: e.target.value } })} /></div>
                                                <div className="space-y-2"><Label>Blood Group</Label><Input value={profileFormData.personal?.blood_group || ""} onChange={(e) => setProfileFormData({ ...profileFormData, personal: { ...profileFormData.personal, blood_group: e.target.value } })} /></div>
                                                <div className="space-y-2"><Label>Contact Number</Label><Input value={profileFormData.personal?.contact || ""} onChange={(e) => setProfileFormData({ ...profileFormData, personal: { ...profileFormData.personal, contact: e.target.value } })} /></div>
                                                <div className="space-y-2"><Label>City</Label><Input value={profileFormData.personal?.city || ""} onChange={(e) => setProfileFormData({ ...profileFormData, personal: { ...profileFormData.personal, city: e.target.value } })} /></div>
                                            </div>
                                            <div className="space-y-4">
                                                <h4 style={{ fontSize: 13, fontWeight: 700, color: "#2563eb", textTransform: "uppercase" }}>Emergency Contact</h4>
                                                <div className="grid md:grid-cols-2 gap-4">
                                                    <div className="space-y-2"><Label>Name</Label><Input value={profileFormData.emergency_contact?.name || ""} onChange={(e) => setProfileFormData({ ...profileFormData, emergency_contact: { ...profileFormData.emergency_contact, name: e.target.value } })} /></div>
                                                    <div className="space-y-2"><Label>Relation</Label><Input value={profileFormData.emergency_contact?.relation || ""} onChange={(e) => setProfileFormData({ ...profileFormData, emergency_contact: { ...profileFormData.emergency_contact, relation: e.target.value } })} /></div>
                                                    <div className="space-y-2"><Label>Contact</Label><Input value={profileFormData.emergency_contact?.contact || ""} onChange={(e) => setProfileFormData({ ...profileFormData, emergency_contact: { ...profileFormData.emergency_contact, contact: e.target.value } })} /></div>
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button type="submit">Save Profile</Button>
                                                <Button type="button" variant="ghost" onClick={() => setIsEditingProfile(false)}>Cancel</Button>
                                            </div>
                                        </form>
                                    ) : (
                                        /* ── View mode ── */
                                        <div className="space-y-6">
                                            {/* Basic info grid */}
                                            <div>
                                                <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#2563eb", marginBottom: 10 }}>Personal Information</h4>
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                                    {infoRows.map(row => (
                                                        <div key={row.label} className="p-3 rounded-lg" style={{ background: "#f9fafb", border: "1px solid #f0f0f0" }}>
                                                            <div style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", marginBottom: 2 }}>{row.label}</div>
                                                            <div style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>{row.value}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Medical background */}
                                            <div>
                                                <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#dc2626", marginBottom: 10 }}>Medical Background</h4>
                                                <div className="grid md:grid-cols-3 gap-3">
                                                    {[
                                                        { label: "Existing Conditions", items: toArray(medical.existing_conditions), color: "#fef2f2", border: "#fecaca", text: "#dc2626" },
                                                        { label: "Past Surgeries", items: toArray(medical.past_surgeries), color: "#fefce8", border: "#fde68a", text: "#a16207" },
                                                        { label: "Current Medications", items: toArray(medical.current_medications), color: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8" },
                                                        { label: "Family History", items: toArray(medical.family_history), color: "#f0fdf4", border: "#bbf7d0", text: "#15803d" },
                                                        { label: "Medicine Allergies", items: toArray(allergies.medicines), color: "#fdf4ff", border: "#e9d5ff", text: "#7c3aed" },
                                                        { label: "Food Allergies", items: toArray(allergies.food), color: "#fff7ed", border: "#fed7aa", text: "#c2410c" },
                                                    ].map(({ label, items, color, border, text }) => (
                                                        <div key={label} className="p-4 rounded-lg" style={{ background: color, border: `1px solid ${border}` }}>
                                                            <div style={{ fontSize: 10, fontWeight: 700, color: text, textTransform: "uppercase", marginBottom: 6 }}>{label}</div>
                                                            {items.length > 0
                                                                ? <ul className="space-y-1">{items.map((item: string, i: number) => <li key={i} style={{ fontSize: 12, color: "#374151" }}>• {item}</li>)}</ul>
                                                                : <p style={{ fontSize: 12, color: "#9ca3af", fontStyle: "italic" }}>None reported</p>
                                                            }
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Lifestyle */}
                                            <div>
                                                <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#0891b2", marginBottom: 10 }}>Lifestyle</h4>
                                                <div className="grid grid-cols-3 gap-3">
                                                    {[
                                                        { label: "Smoking", value: lifestyle.smoking || "—" },
                                                        { label: "Alcohol", value: lifestyle.alcohol || "—" },
                                                        { label: "Activity Level", value: lifestyle.activity_level || "—" },
                                                    ].map(row => (
                                                        <div key={row.label} className="p-3 rounded-lg text-center" style={{ background: "#f0f9ff", border: "1px solid #bae6fd" }}>
                                                            <div style={{ fontSize: 10, color: "#0369a1", fontWeight: 600, textTransform: "uppercase", marginBottom: 2 }}>{row.label}</div>
                                                            <div style={{ fontSize: 14, fontWeight: 700, color: "#0c4a6e" }}>{row.value}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Emergency contact */}
                                            <div>
                                                <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#d97706", marginBottom: 10 }}>Emergency Contact</h4>
                                                <div className="p-4 rounded-lg" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
                                                    {emg.name ? (
                                                        <div className="flex items-center gap-6">
                                                            <div>
                                                                <div style={{ fontSize: 15, fontWeight: 700, color: "#111827" }}>{emg.name}</div>
                                                                <div style={{ fontSize: 12, color: "#6b7280" }}>{emg.relation}</div>
                                                            </div>
                                                            <div style={{ fontSize: 13, color: "#374151" }}>📞 {emg.contact}</div>
                                                        </div>
                                                    ) : (
                                                        <p style={{ fontSize: 13, color: "#9ca3af", fontStyle: "italic" }}>No emergency contact on file.</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </div>
            </main>

            <Dialog open={showSuccessPopup} onOpenChange={setShowSuccessPopup}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-green-600 text-lg">
                            <CheckCircle className="w-6 h-6" />
                            EMR Records Stored Successfully
                        </DialogTitle>
                        <DialogDescription className="text-sm">
                            {extractedData?.message || "Data extracted and appended to your EMR securely."}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
                        {/* Extraction Method Badge */}
                        <div className="flex items-center gap-3 flex-wrap">
                            <span className="text-[11px] px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 flex items-center gap-1.5">
                                <CheckCircle className="w-3.5 h-3.5" /> Blockchain Secured
                            </span>
                            {extractedData?.extraction_method && (
                                <span className="text-[11px] px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
                                    🔬 {extractedData.extraction_method.toUpperCase()} Engine
                                    {extractedData.confidence ? ` · ${extractedData.confidence}% Confidence` : ''}
                                </span>
                            )}
                            {extractedData?.file_name && (
                                <span className="text-[11px] px-3 py-1.5 rounded-full bg-gray-50 text-gray-600 font-medium border border-gray-200">
                                    📄 {extractedData.file_name}
                                </span>
                            )}
                        </div>

                        {/* Summary Section */}
                        {extractedData?.summary && (
                            <div className="p-4 rounded-xl" style={{ background: "linear-gradient(135deg, #eff6ff, #eef2ff)", border: "1px solid #c7d2fe" }}>
                                <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <Brain className="w-3.5 h-3.5" /> AI Summary
                                </h4>
                                <p className="text-[13px] text-gray-800 leading-relaxed">{extractedData.summary}</p>
                            </div>
                        )}

                        {/* Structured Lab Values */}
                        {extractedData?.lab_values?.length > 0 && (
                            <div className="p-4 rounded-xl bg-white border border-gray-200">
                                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                                    <TestTube2 className="w-3.5 h-3.5 text-blue-500" /> Extracted Lab Values ({extractedData.lab_values.length})
                                </h4>
                                <div className="grid grid-cols-2 gap-2">
                                    {extractedData.lab_values.map((v: any, i: number) => (
                                        <div key={i} className="flex justify-between items-center p-2.5 bg-gray-50 rounded-lg border border-gray-100 gap-3">
                                            <span className="text-xs font-semibold text-gray-700">{v.name}</span>
                                            <span className="text-xs font-bold text-blue-600 whitespace-nowrap">{v.value} {v.unit}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Raw OCR Text — always show prominently */}
                        <div className="p-4 rounded-xl bg-white border border-gray-200">
                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-violet-500" /> OCR Extracted Text
                            </h4>
                            {extractedData?.raw_text ? (
                                <pre className="text-[12px] text-gray-700 bg-gray-50 p-4 rounded-lg border border-gray-100 max-h-52 overflow-y-auto whitespace-pre-wrap font-mono leading-relaxed">
                                    {extractedData.raw_text}
                                </pre>
                            ) : (
                                <p className="text-xs text-gray-400 italic p-3 bg-gray-50 rounded-lg border border-gray-100">
                                    Raw text extraction was not available for this file format. The document has been stored securely.
                                </p>
                            )}
                        </div>

                        {/* Blockchain Hash */}
                        {extractedData?.blockchain_hash && (
                            <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                                <Hash className="w-4 h-4 text-slate-400 flex-shrink-0" />
                                <div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Blockchain Hash</div>
                                    <p className="text-[11px] text-slate-600 font-mono break-all mt-0.5">{extractedData.blockchain_hash}</p>
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" className="bg-blue-600 hover:bg-blue-700 px-6" onClick={() => setShowSuccessPopup(false)}>
                            Done
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default PatientDashboard;
