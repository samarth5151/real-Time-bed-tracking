import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
    Activity, Users, Stethoscope, FileText, Brain, Mic, TestTube2, Upload,
    CheckCircle, Clock, Pill, Heart, LogOut, ChevronRight, AlertTriangle,
    TrendingUp, Search, Hash, Clipboard, User, Download,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import {
    dbGetDoctor, dbGetAllPatients, dbGetFullPatientRecord, dbUploadReport,
    dbGetUnreviewedReports, dbGetPendingDiagnoses, dbGetActiveConsultations,
    dbCreateConsultation, dbCreatePrescription, dbCreateRecoveryPlan,
    dbGetPendingRecoveryPlans, dbCompleteConsultation, dbMarkReportReviewed,
    dbVerifyDiagnosis, dbVerifyRecoveryPlan, dbSaveDoctorSuggestion, dbGetPatientEMRs,
    dbRegisterPatient
} from "@/services/api";
import Logo from "@/components/shared/Logo";
import ConsultationRecorder from "@/components/ConsultationRecorder";
import MedicalExtractionsEditor from "@/components/MedicalExtractionsEditor";
import AgentProgressTracker from "@/components/AgentProgressTracker";
import {
    demoPatients, demoVisits, demoEMRs, demoTestOrders, demoLabReports,
    demoDiagnoses, demoPrescriptions, demoRecoveryPlans, demoTimelines, demoDoctor,
} from "@/data/mockData";

// ── AI Analysis Phase types ──────────────────────────────
type AIPhase = "select-patient" | "recording" | "review" | "diagnosis" | "done";
interface ConfirmedData {
    symptoms: string[];
    medications: string[];
    diagnosis_mentioned: string;
    tests: string[];
    age: number | null;
    gender: string | null;
    medicalHistory: string;
    currentMedications: string;
    urgency: string;
    chiefComplaint: string;
    doctorInstructions: string[];
    transcript: string;
}

// AIAnalysisWorkflow — self-contained 3-phase pipeline component
// ────────────────────────────────────────────────────────────
interface Patient { id: string; name: string; age: number; gender: string; bloodGroup: string; }

function AIAnalysisWorkflow({ patients, doctorId, doctorName, onRefreshPatients }: { patients: Patient[]; doctorId: string; doctorName: string; onRefreshPatients?: () => void }) {
    const [phase, setPhase] = useState<AIPhase>("select-patient");
    const [selectedPatientId, setSelectedPatientId] = useState<string>("");
    const [patientSearch, setPatientSearch] = useState("");
    const [transcript, setTranscript] = useState("");
    const [liveSymptoms, setLiveSymptoms] = useState<string[]>([]);
    const [p1Result, setP1Result] = useState<any>(null);         // Gemini extraction
    const [confirmedData, setConfirmedData] = useState<ConfirmedData | null>(null);
    const [finalDiagnosis, setFinalDiagnosis] = useState<any>(null);
    const { toast } = useToast();

    const selectedPatient = patients.find(p => p.id === selectedPatientId);

    const filteredPatients = patients.filter(p =>
        p.name.toLowerCase().includes(patientSearch.toLowerCase()) ||
        p.id.toLowerCase().includes(patientSearch.toLowerCase())
    );

    // Phase step indicator
    const STEPS = [
        { id: "select-patient", label: "Select Patient", icon: "👤" },
        { id: "recording",      label: "Record",          icon: "🎙️" },
        { id: "review",         label: "Review & Edit",   icon: "✏️" },
        { id: "diagnosis",      label: "AI Diagnosis",    icon: "🤖" },
    ];
    const currentStepIdx = STEPS.findIndex(s => s.id === phase);

    const handlePatientSelect = (pid: string) => {
        setSelectedPatientId(pid);
        setPatientSearch("");
        setPhase("recording");
    };

    const handleReset = () => {
        setPhase("select-patient");
        setSelectedPatientId("");
        setTranscript("");
        setLiveSymptoms([]);
        setP1Result(null);
        setConfirmedData(null);
        setFinalDiagnosis(null);
    };

    const handleTranscriptReady = (t: string, syms: string[]) => {
        setTranscript(t);
        setLiveSymptoms(syms);
    };

    const handleProcessingResult = (result: any) => {
        setP1Result(result);
        setPhase("review");
    };

    const handleConfirm = (data: ConfirmedData) => {
        setConfirmedData(data);
        setPhase("diagnosis");
    };

    const handleDiagnosisComplete = (fullState: any) => {
        setFinalDiagnosis(fullState);
        setPhase("done");
    };



    const diagnosisPayload = confirmedData ? {
        symptoms: confirmedData.symptoms.join(", "),
        age: confirmedData.age,
        gender: confirmedData.gender,
        medicalHistory: confirmedData.medicalHistory,
        currentMedications: confirmedData.currentMedications,
        urgency: confirmedData.urgency,
        raw_transcript: confirmedData.transcript,
    } : {};

    return (
        <div style={{ minHeight: "60vh" }}>
            {/* Step Breadcrumb */}
            <div style={{
                display: "flex", alignItems: "center", gap: 0, marginBottom: 28,
                background: "#ffffff",
                borderRadius: 16, padding: "14px 20px",
                border: "1px solid #cbd5e1",
                boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
            }}>
                {STEPS.map((step, idx) => {
                    const isDone = idx < currentStepIdx;
                    const isActive = idx === currentStepIdx;
                    return (
                        <div key={step.id} style={{ display: "flex", alignItems: "center", flex: idx < STEPS.length - 1 ? 1 : "none" }}>
                            <div style={{
                                display: "flex", alignItems: "center", gap: 8,
                                padding: "6px 14px", borderRadius: 20,
                                background: isActive ? "#eff6ff" : isDone ? "#f0fdf4" : "transparent",
                                border: isActive ? "1px solid #bfdbfe" : isDone ? "1px solid #bbf7d0" : "1px solid transparent",
                            }}>
                                <span style={{ fontSize: 14 }}>{isDone ? "✅" : step.icon}</span>
                                <span style={{
                                    fontSize: 12, fontWeight: isActive ? 700 : 500,
                                    color: isActive ? "#2563eb" : isDone ? "#16a34a" : "#64748b",
                                }}>
                                    {step.label}
                                </span>
                            </div>
                            {idx < STEPS.length - 1 && (
                                <div style={{ flex: 1, height: 1, background: isDone ? "#22c55e" : "#e2e8f0", margin: "0 4px" }} />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* ── Phase 0: Patient Selection ── */}
            {phase === "select-patient" && (
                <div style={{
                    background: "#ffffff",
                    borderRadius: 20, padding: 32, border: "1px solid #e2e8f0",
                    maxWidth: 640, margin: "0 auto",
                    boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)",
                }}>
                    <div style={{ textAlign: "center", marginBottom: 28 }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>👤</div>
                        <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", margin: 0 }}>Select Patient</h2>
                        <p style={{ fontSize: 13, color: "#64748b", margin: "6px 0 0" }}>
                            Choose the patient for this consultation session
                        </p>
                    </div>
                    <div style={{ position: "relative", marginBottom: 16 }}>
                        <Search style={{ width: 14, height: 14, position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#64748b" }} />
                        <input
                            value={patientSearch}
                            onChange={e => setPatientSearch(e.target.value)}
                            placeholder="Search by name or patient ID…"
                            style={{
                                width: "100%", padding: "10px 12px 10px 36px", borderRadius: 12,
                                background: "#f8fafc", border: "1px solid #cbd5e1",
                                color: "#0f172a", fontSize: 13, outline: "none", boxSizing: "border-box",
                            }}
                        />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 320, overflowY: "auto" }}>
                        {(patientSearch ? filteredPatients : patients).slice(0, 20).map(p => (
                            <button
                                key={p.id}
                                onClick={() => handlePatientSelect(p.id)}
                                style={{
                                    display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
                                    borderRadius: 12, border: "1px solid #e2e8f0",
                                    background: "#ffffff", cursor: "pointer",
                                    textAlign: "left", transition: "all 0.2s",
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = "#f1f5f9"; e.currentTarget.style.borderColor = "#cbd5e1"; }}
                                onMouseLeave={e => { e.currentTarget.style.background = "#ffffff"; e.currentTarget.style.borderColor = "#e2e8f0"; }}
                            >
                                <div style={{
                                    width: 40, height: 40, borderRadius: "50%", flexShrink: 0,
                                    background: "#eff6ff", border: "1px solid #bfdbfe",
                                    display: "flex", alignItems: "center", justify_content: "center",
                                    fontSize: 16, fontWeight: 700, color: "#2563eb",
                                    display: "flex", justifyContent: "center", alignItems: "center"
                                }}>
                                    {p.name.charAt(0)}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: 14, fontWeight: 600, color: "#0f172a" }}>{p.name}</div>
                                    <div style={{ fontSize: 11, color: "#64748b" }}>
                                        {p.id} {p.age > 0 ? `· ${p.age}y` : ""} {p.gender ? `· ${p.gender}` : ""} {p.bloodGroup ? `· ${p.bloodGroup}` : ""}
                                    </div>
                                </div>
                                <ChevronRight style={{ width: 14, height: 14, color: "#64748b" }} />
                            </button>
                        ))}
                        {patients.length === 0 && (
                            <div style={{ textAlign: "center", padding: "32px 16px" }}>
                                <p style={{ fontSize: 13, color: "#64748b" }}>
                                    No patients found in your database. Please register a patient to start an AI analysis session.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── Phase 1: Recording ── */}
            {phase === "recording" && selectedPatient && (
                <div style={{ maxWidth: 680, margin: "0 auto" }}>
                    <ConsultationRecorder
                        patientName={selectedPatient.name}
                        patientId={selectedPatient.id}
                        doctorId={doctorId}
                        onTranscriptReady={handleTranscriptReady}
                        onProcessingResult={handleProcessingResult}
                    />
                </div>
            )}

            {/* ── Phase 2: Review & Edit Extractions ── */}
            {phase === "review" && p1Result && selectedPatient && (
                <div style={{ maxWidth: 800, margin: "0 auto" }}>
                    <div style={{
                        background: "#ffffff",
                        borderRadius: 20, padding: 28, border: "1px solid #cbd5e1",
                        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)",
                    }}>
                        <MedicalExtractionsEditor
                            result={p1Result}
                            transcript={transcript}
                            onConfirm={handleConfirm}
                            onReset={() => setPhase("recording")}
                        />
                    </div>
                </div>
            )}

            {/* ── Phase 3: Diagnosis Pipeline ── */}
            {(phase === "diagnosis" || phase === "done") && selectedPatient && confirmedData && (
                <div style={{ maxWidth: 800, margin: "0 auto" }}>
                    <div style={{
                        background: "#ffffff",
                        borderRadius: 20, padding: 28, border: "1px solid #cbd5e1",
                        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)",
                    }}>
                        <AgentProgressTracker
                            payload={diagnosisPayload}
                            onComplete={handleDiagnosisComplete}
                            onReset={handleReset}
                            patientName={selectedPatient.name}
                            doctorId={doctorId}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

const sidebarItems = [
    { id: "overview", label: "Overview", icon: Activity },
    { id: "patients", label: "Patients", icon: Users },
    { id: "consultations", label: "Consultations", icon: Stethoscope },
    { id: "ai-analysis", label: "AI Analysis", icon: Brain },
    { id: "reports", label: "Lab Reports", icon: FileText },
    { id: "diagnosis", label: "Diagnosis Review", icon: CheckCircle },
    { id: "prescriptions", label: "Prescriptions", icon: Pill },
    { id: "recovery", label: "Recovery Plans", icon: Heart },

    { id: "profile", label: "My Profile", icon: User },
];

const DoctorDashboard = () => {
    const { user, clearAuth, analysisInProgress } = useAppStore();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [activeSection, setActiveSection] = useState("overview");
    const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleLogout = () => { clearAuth(); navigate("/"); };

    const [showConsultModal, setShowConsultModal] = useState(false);
    const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
    const [showRecoveryPlanModal, setShowRecoveryPlanModal] = useState(false);

    // consultation modal has its own patient picker (independent of the page selection)
    const [consultModalPatientId, setConsultModalPatientId] = useState<string>("");
    const [consultPatientSearch, setConsultPatientSearch] = useState("");
    // prescription/recovery modals also carry a target patient id
    const [prescriptionPatientId, setPrescriptionPatientId] = useState<string>("");

    const [consultForm, setConsultForm] = useState({ chief_complaint: "", visit_type: "OPD" });
    const [prescForm, setPrescForm] = useState({ medicines: [{ name: "", dosage: "", frequency: "", duration: "", timing: "" }] });
    const [recoveryForm, setRecoveryForm] = useState({
        diet: { to_eat: [""], to_avoid: [""], meal_timing: [""] },
        lifestyle: { exercise: "", meditation: "", sleep: "" }
    });

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !selectedPatientId) return;
        setUploading(true);
        try {
            await dbUploadReport(file, selectedPatientId);
            toast({ title: "Upload Successful", description: `Report uploaded for patient.` });
        } catch (err) {
            toast({ title: "Upload Failed", description: String(err), variant: "destructive" });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const [realStats, setRealStats] = useState<any>(null);
    const [realPatients, setRealPatients] = useState<any[]>([]);
    const [doctorInfo, setDoctorInfo] = useState<any>(null);
    const [realReports, setRealReports] = useState<any[]>([]);
    const [realDiagnoses, setRealDiagnoses] = useState<any[]>([]);
    const [realConsultations, setRealConsultations] = useState<any[]>([]);
    const [pendingPlans, setPendingPlans] = useState<any[]>([]);
    const [selectedPatientRealData, setSelectedPatientRealData] = useState<any>(null);

    // Per-diagnosis suggestion form state (keyed by diagnosis_id)
    const [diagSuggState, setDiagSuggState] = useState<Record<string, [boolean, any]>>({});
    const [diagNotesState, setDiagNotesState] = useState<Record<string, [string, any]>>({});
    const [diagFinalState, setDiagFinalState] = useState<Record<string, [string, any]>>({});
    const [diagSavingState, setDiagSavingState] = useState<Record<string, [boolean, any]>>({});

    const doctorName = doctorInfo?.full_name || user?.name || "Doctor";
    const doctorEmail = doctorInfo?.email || user?.email || "N/A";

    const fetchData = async () => {
        try {
            const doctorId = user?.id;
            const [reportsRes, diagnosesRes, consultationsRes, patientsRes, recoveryRes] = await Promise.all([
                dbGetUnreviewedReports(doctorId),
                dbGetPendingDiagnoses(doctorId),
                dbGetActiveConsultations(doctorId),
                dbGetAllPatients(),
                dbGetPendingRecoveryPlans(doctorId)
            ]);
            setRealStats({
                reports: reportsRes.reports.length,
                diagnoses: diagnosesRes.diagnoses.length,
                activeConsultations: consultationsRes.consultations.length
            });
            setRealPatients(patientsRes.patients);
            setRealReports(reportsRes.reports);
            setRealDiagnoses(diagnosesRes.diagnoses);
            setRealConsultations(consultationsRes.consultations);
            setPendingPlans(recoveryRes.plans);
        } catch (err) {
            console.warn("Could not fetch real-time stats", err);
        }
    };

    const fetchDoctor = async () => {
        if (user?.id) {
            try {
                const doc = await dbGetDoctor(user.id);
                setDoctorInfo(doc);
            } catch (err) {
                console.warn("Could not fetch doctor info", err);
            }
        }
    };

    useEffect(() => {
        fetchData();
        fetchDoctor();
        const interval = setInterval(fetchData, 10000); // 10s
        return () => clearInterval(interval);
    }, [user?.id]);

    useEffect(() => {
        if (selectedPatientId) {
            dbGetFullPatientRecord(selectedPatientId).then(setSelectedPatientRealData).catch(console.error);
        } else {
            setSelectedPatientRealData(null);
        }
    }, [selectedPatientId]);

    const pendingReports = realStats?.reports ?? 0;
    const pendingDiagnoses = realStats?.diagnoses ?? 0;
    const activeConsultations = realStats?.activeConsultations ?? 0;

    // Only use real patients
    const patients = realPatients.map(rp => {
        let age = rp.personal.age;
        if ((!age || age === 0) && rp.personal.date_of_birth) {
            try {
                const dob = new Date(rp.personal.date_of_birth);
                const today = new Date();
                age = today.getFullYear() - dob.getFullYear();
                const m = today.getMonth() - dob.getMonth();
                if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
            } catch (e) { console.error(e); }
        }
        return {
            id: rp.patient_id,
            name: rp.personal.full_name,
            age: age || 0,
            gender: rp.personal.gender,
            bloodGroup: rp.personal.blood_group,
            dob: rp.personal.date_of_birth,
            phone: rp.personal.contact,
            email: rp.personal.email,
            emergencyContact: rp.emergency_contact,
            medicalBackground: {
                existingConditions: rp.medical_background?.existing_conditions || [],
                allergies: rp.medical_background?.allergies?.medicines || [],
                lifestyle: rp.medical_background?.lifestyle || {}
            }
        }
    });

    const totalPatients = patients.length;
    const selectedPatient = selectedPatientId ? patients.find((p) => p.id === selectedPatientId) : null;
    const handleStartConsultation = async () => {
        // use modal's own patient picker, fall back to the page-level selected patient
        const pid = consultModalPatientId || selectedPatientId;
        if (!pid || !user?.id) {
            toast({ title: "Select a Patient", description: "Please choose a patient before starting a session.", variant: "destructive" });
            return;
        }
        try {
            await dbCreateConsultation({
                patient_id: pid,
                doctor_id: user.id,
                visit_type: consultForm.visit_type,
                chief_complaint: consultForm.chief_complaint
            });
            toast({ title: "Consultation Started", description: "Session created and visible in the Consultations tab." });
            setShowConsultModal(false);
            setConsultModalPatientId("");
            setConsultPatientSearch("");
            setConsultForm({ chief_complaint: "", visit_type: "OPD" });
            fetchData();
        } catch (err) {
            toast({ title: "Error", description: String(err), variant: "destructive" });
        }
    };

    const handleCreatePrescription = async () => {
        const pid = prescriptionPatientId || selectedPatientId;
        if (!pid || !user?.id) {
            toast({ title: "Select a Patient", description: "No patient selected for this prescription.", variant: "destructive" });
            return;
        }
        try {
            await dbCreatePrescription({
                patient_id: pid,
                doctor_id: user.id,
                consultation_id: "CON-" + Date.now().toString().slice(-6),
                medicines: prescForm.medicines.filter(m => m.name.trim())
            });
            toast({ title: "Prescription Saved", description: "Medicines added to patient record and visible on their dashboard." });
            setShowPrescriptionModal(false);
            setPrescriptionPatientId("");
            setPrescForm({ medicines: [{ name: "", dosage: "", frequency: "", duration: "", timing: "" }] });
            fetchData();
        } catch (err) {
            toast({ title: "Error", description: String(err), variant: "destructive" });
        }
    };

    const handleCreateRecoveryPlan = async () => {
        if (!selectedPatientId || !user?.id) return;
        try {
            await dbCreateRecoveryPlan({
                patient_id: selectedPatientId,
                doctor_id: user.id,
                consultation_id: "CON-" + Date.now().toString().slice(-6),
                diet: recoveryForm.diet,
                lifestyle: recoveryForm.lifestyle
            });
            toast({ title: "Recovery Plan Saved", description: "Plan published to patient dashboard." });
            setShowRecoveryPlanModal(false);
        } catch (err) {
            toast({ title: "Error", description: String(err), variant: "destructive" });
        }
    };


    const handleCompleteConsultation = async (conId: string) => {
        try {
            await dbCompleteConsultation(conId);
            toast({ title: "Consultation Completed", description: "The session has been finalized." });
            fetchData();
        } catch (err) {
            toast({ title: "Error", description: String(err), variant: "destructive" });
        }
    };

    const handleDownloadReport = async (pId: string) => {
        try {
            // Fetch patient info + EMR records directly
            const [patientData, emrData]: any[] = await Promise.all([
                dbGetFullPatientRecord(pId),
                dbGetPatientEMRs(pId),
            ]);
            const p = patientData?.patient || {};
            const emrs: any[] = emrData?.emrs || [];

            const clean = (v: any) => (v === null || v === undefined || v === '' || v === 'null') ? null : v;
            const fmt = (v: any) => clean(v) ?? '';
            const fmtDate = (v: any) => { try { return v ? new Date(v).toLocaleDateString('en-IN') : ''; } catch { return ''; } };
            const esc = (s: string) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;');

            const row = (label: string, value: any) =>
                clean(value) ? `<tr><td style="color:#6b7280;padding:6px 12px 6px 0;font-size:12px;white-space:nowrap;vertical-align:top;font-weight:600;">${label}</td><td style="padding:6px 0;font-size:13px;color:#111827;">${value}</td></tr>` : '';

            const section = (title: string, content: string) =>
                `<div style="margin-bottom:28px;"><h3 style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#2563eb;border-bottom:2px solid #dbeafe;padding-bottom:6px;margin-bottom:12px;">${title}</h3>${content}</div>`;

            // Build EMR cards
            const emrCards = emrs.map((emr: any) => {
                const soap = emr.soap || {};
                const ed = emr.extracted_data || {};
                const bc = emr.blockchain || {};
                const lifestyle = ed.lifestyle || {};
                const allergies = ed.allergies || {};
                const ec = ed.emergency_contact || {};

                // SOAP block
                const soapBlock = `
                    <div style="margin-bottom:12px;">
                        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#2563eb;margin-bottom:3px;">Subjective</div>
                        <div style="font-size:13px;color:#374151;line-height:1.6;">${fmt(soap.subjective)}</div>
                        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#16a34a;margin-top:8px;margin-bottom:3px;">Objective</div>
                        <div style="font-size:13px;color:#374151;line-height:1.6;">${fmt(soap.objective)}</div>
                        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#d97706;margin-top:8px;margin-bottom:3px;">Assessment</div>
                        <div style="font-size:13px;color:#374151;line-height:1.6;">${fmt(soap.assessment)}</div>
                        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#7c3aed;margin-top:8px;margin-bottom:3px;">Plan</div>
                        <div style="font-size:13px;color:#374151;line-height:1.6;">${fmt(soap.plan)}</div>
                    </div>`;

                // Extracted data block
                const edRows: string[] = [];
                if (ed.blood_group) edRows.push(row('Blood Group', ed.blood_group));
                if (ed.date_of_birth) edRows.push(row('Date of Birth', fmtDate(ed.date_of_birth)));
                if (ed.gender) edRows.push(row('Gender', ed.gender));
                if ((ed.existing_conditions || []).length) edRows.push(row('Existing Conditions', ed.existing_conditions.join(', ')));
                if ((ed.current_medications || []).length) edRows.push(row('Current Medications', ed.current_medications.join(', ')));
                if ((ed.past_surgeries || []).length) edRows.push(row('Past Surgeries', ed.past_surgeries.join(', ')));
                if ((allergies.medicines || []).length) edRows.push(row('Medicine Allergies', allergies.medicines.join(', ')));
                if ((allergies.food || []).length) edRows.push(row('Food Allergies', allergies.food.join(', ')));
                if (lifestyle.smoking) edRows.push(row('Smoking', lifestyle.smoking));
                if (lifestyle.alcohol) edRows.push(row('Alcohol', lifestyle.alcohol));
                if (lifestyle.activity_level) edRows.push(row('Activity Level', lifestyle.activity_level));
                if (ec.name) edRows.push(row('Emergency Contact', `${ec.name} (${ec.relation || ''}) — ${ec.contact || ''}`));

                const extractedBlock = edRows.length ? `
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 14px;margin-bottom:12px;">
                        <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:6px;">EXTRACTED PATIENT DATA</div>
                        <table style="width:100%;border-collapse:collapse;">${edRows.join('')}</table>
                    </div>` : '';

                // OCR raw text
                const ocrBlock = ed.ocr_raw_text ? `
                    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:10px 14px;margin-bottom:12px;">
                        <div style="font-size:11px;font-weight:700;color:#92400e;margin-bottom:4px;">📄 OCR RAW TEXT</div>
                        <pre style="font-size:11px;color:#78350f;white-space:pre-wrap;word-break:break-word;margin:0;font-family:'Consolas','Courier New',monospace;line-height:1.5;">${esc(ed.ocr_raw_text)}</pre>
                        ${ed.ocr_summary ? `<div style="margin-top:8px;font-size:11px;color:#92400e;font-style:italic;">Summary: ${esc(ed.ocr_summary)}</div>` : ''}
                    </div>` : '';

                // Blockchain
                const bcBlock = bc.hash ? `
                    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:8px 14px;margin-bottom:4px;">
                        <div style="font-size:10px;font-weight:700;color:#166534;">🔗 BLOCKCHAIN VERIFICATION</div>
                        <div style="font-size:10px;color:#15803d;margin-top:2px;">Hash: <code style="background:#dcfce7;padding:1px 4px;border-radius:3px;">${bc.hash}</code></div>
                        ${bc.tx_id ? `<div style="font-size:10px;color:#15803d;">TX: ${bc.tx_id}</div>` : ''}
                        ${bc.verified ? `<div style="font-size:10px;color:#15803d;font-weight:700;">✅ Verified</div>` : ''}
                    </div>` : '';

                return `<div style="border:1px solid #e5e7eb;border-radius:10px;padding:16px;margin-bottom:14px;break-inside:avoid;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <div>
                            <div style="font-size:13px;font-weight:700;color:#1e3a8a;">${emr.emr_id || 'EMR Record'}</div>
                            <div style="font-size:11px;color:#6b7280;">Consultation: ${emr.consultation_id || '—'} · Doctor: ${emr.doctor_id || '—'}</div>
                        </div>
                        <div style="font-size:11px;color:#9ca3af;">${fmtDate(emr.created_at?.$date || emr.created_at)}</div>
                    </div>
                    ${emr.chief_complaint ? `<div style="font-size:12px;color:#374151;margin-bottom:10px;padding:6px 10px;background:#eff6ff;border-radius:6px;"><strong>Chief Complaint:</strong> ${emr.chief_complaint}</div>` : ''}
                    ${soapBlock}
                    ${extractedBlock}
                    ${ocrBlock}
                    ${bcBlock}
                </div>`;
            }).join('');

            const html = `<!DOCTYPE html><html><head><title>EMR – ${fmt(p.personal?.full_name)}</title>
<style>
  body{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:32px;color:#111827;background:#fff;}
  h1{font-size:22px;font-weight:800;color:#1e3a8a;margin-bottom:4px;}
  .subtitle{color:#6b7280;font-size:12px;margin-bottom:24px;}
  table{border-collapse:collapse;width:100%;}
  code{font-family:'Consolas','Courier New',monospace;}
  @media print{body{padding:16px;} div{break-inside:avoid;}}
</style></head><body>
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
  <div><h1>Electronic Medical Record</h1><div class="subtitle">CAVISTA Health System · Generated ${new Date().toLocaleString('en-IN')}</div></div>
  <div style="text-align:right;font-size:11px;color:#9ca3af;">Patient ID: ${fmt(p.patient_id)}</div>
</div>
<hr style="border:none;border-top:2px solid #2563eb;margin-bottom:24px;">

${section('Patient Demographics', `<table>
  ${row('Full Name', fmt(p.personal?.full_name))}
  ${row('Date of Birth', fmtDate(p.personal?.date_of_birth))}
  ${row('Age', fmt(p.personal?.age))}
  ${row('Gender', fmt(p.personal?.gender))}
  ${row('Blood Group', fmt(p.personal?.blood_group))}
  ${row('Contact', fmt(p.personal?.contact))}
  ${row('Email', fmt(p.personal?.email))}
  ${row('City / State', [p.personal?.city, p.personal?.state].filter(Boolean).join(', '))}
</table>`)}

${section(`EMR Records (${emrs.length})`, emrCards || '<div style="color:#9ca3af;font-size:13px;">No EMR records found.</div>')}

<div style="margin-top:32px;border-top:1px solid #e5e7eb;padding-top:12px;font-size:10px;color:#9ca3af;text-align:center;">This document is a blockchain-secured electronic medical record generated by CAVISTA Health System. Confidential – Authorized Access Only.</div>
</body></html>`;

            const win = window.open('', '_blank');
            if (!win) throw new Error('Popup blocked — please allow popups for this site.');
            win.document.write(html);
            win.document.close();
            setTimeout(() => win.print(), 600);
            toast({ title: "EMR PDF Ready", description: "Use 'Save as PDF' in the print dialog to download." });
        } catch (err) {
            toast({ title: "Export Failed", description: String(err), variant: "destructive" });
        }
    };

    return (
        <div className="min-h-screen flex" style={{ background: "#FAFAFA" }}>
            {/* SIDEBAR */}
            <aside className="w-60 flex flex-col fixed h-full z-20" style={{ background: "#ffffff", borderRight: "1px solid #e5e7eb" }}>
                <div style={{ padding: "16px", borderBottom: "1px solid #f0f0f0" }}>
                    <Logo size="sm" className="cursor-pointer" />
                    <div style={{ marginTop: "12px" }}>
                        <div style={{ fontSize: "14px", fontWeight: 600, color: "#111827" }}>{doctorName}</div>
                        <div style={{ fontSize: "11px", color: "#6b7280" }}>{doctorInfo?.specialization || "Medical Specialist"}</div>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto" style={{ padding: "12px 8px" }}>
                    <nav className="space-y-1">
                        {sidebarItems.map((item) => {
                            const isActive = activeSection === item.id;
                            return (
                                <button key={item.id} onClick={() => { setActiveSection(item.id); if (item.id !== "patients") setSelectedPatientId(null); }}
                                    className="w-full flex items-center gap-3 transition-all duration-150"
                                    style={{ padding: "10px 12px", borderRadius: 8, fontSize: 13, fontWeight: isActive ? 600 : 500, color: isActive ? "#2563eb" : "#6b7280", background: isActive ? "rgba(37,99,235,0.08)" : "transparent", borderLeft: isActive ? "3px solid #2563eb" : "3px solid transparent" }}>
                                    <item.icon style={{ width: 16, height: 16, flexShrink: 0 }} />
                                    <span>{item.label}</span>
                                    {item.id === "reports" && pendingReports > 0 && (
                                        <span className="ml-auto" style={{ fontSize: 10, padding: "2px 6px", borderRadius: 10, background: "#fef3c7", color: "#d97706", fontWeight: 600 }}>{pendingReports}</span>
                                    )}
                                    {item.id === "diagnosis" && pendingDiagnoses > 0 && (
                                        <span className="ml-auto" style={{ fontSize: 10, padding: "2px 6px", borderRadius: 10, background: "#dbeafe", color: "#2563eb", fontWeight: 600 }}>{pendingDiagnoses}</span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>
                <div style={{ padding: 16, borderTop: "1px solid #f0f0f0" }}>
                    <div className="flex items-center gap-2.5 mb-3">
                        <div className="flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontSize: 12, fontWeight: 700 }}>{doctorName.charAt(0)}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, fontWeight: 500, color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{doctorName}</div>
                            <div style={{ fontSize: 10, color: "#9ca3af" }}>{doctorInfo?.specialization || "Medical Specialist"}</div>
                        </div>
                    </div>
                    <button onClick={handleLogout} className="w-full flex items-center justify-center gap-1.5 transition-colors"
                        style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12, color: "#6b7280", background: "#fff" }}>
                        <LogOut style={{ width: 12, height: 12 }} /> Sign Out
                    </button>
                </div>
            </aside>

            {/* MAIN */}
            <main className="flex-1" style={{ marginLeft: 240 }}>
                <header className="sticky top-0 z-10" style={{ background: "rgba(255,255,255,0.92)", backdropFilter: "blur(8px)", borderBottom: "1px solid #f0f0f0", padding: "16px 32px" }}>
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 style={{ fontSize: 18, fontWeight: 700, color: "#111827", textTransform: "capitalize" }}>
                                {activeSection === "ai-analysis" ? "AI Analysis Engine" : activeSection === "profile" ? "My Profile" : activeSection.replace("-", " ")}
                            </h1>
                            <p style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>
                                {new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                            </p>
                        </div>
                        {analysisInProgress && (
                            <Badge variant="outline" style={{ color: "#2563eb", borderColor: "#bfdbfe", background: "#eff6ff" }}>
                                <Clock className="w-3 h-3 mr-1 animate-spin" /> AI Processing
                            </Badge>
                        )}
                    </div>
                </header>

                <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".pdf,.jpg,.jpeg,.png,.tiff,.bmp,.webp" />

                <div style={{ padding: 32 }}>
                    {/* OVERVIEW */}
                    {activeSection === "overview" && (
                        <div className="space-y-6 animate-fade-in">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                    { label: "Total Patients", value: totalPatients, icon: Users, color: "#2563eb", bg: "#eff6ff" },
                                    { label: "Active Consultations", value: activeConsultations, icon: Stethoscope, color: "#16a34a", bg: "#f0fdf4" },
                                    { label: "Pending Reports", value: pendingReports, icon: FileText, color: "#d97706", bg: "#fefce8" },
                                    { label: "Pending Diagnoses", value: pendingDiagnoses, icon: Brain, color: "#7c3aed", bg: "#f5f3ff" },
                                ].map((stat, i) => (
                                    <div key={i} className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <p style={{ fontSize: 12, color: "#6b7280", fontWeight: 500, marginBottom: 4 }}>{stat.label}</p>
                                                <p style={{ fontSize: 28, fontWeight: 700, color: "#111827" }}>{stat.value}</p>
                                            </div>
                                            <div className="flex items-center justify-center" style={{ width: 40, height: 40, borderRadius: 12, background: stat.bg }}>
                                                <stat.icon style={{ width: 20, height: 20, color: stat.color }} />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="grid lg:grid-cols-3 gap-5">
                                <div className="lg:col-span-2 rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                    <h3 className="flex items-center gap-2 mb-4" style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>
                                        <Users style={{ width: 16, height: 16, color: "#2563eb" }} /> Recent Patients
                                    </h3>
                                    <div className="space-y-1">
                                        {patients.slice(0, 5).map((p) => {
                                            const latestVisit = realConsultations.find((v) => v.patient_id === p.id);
                                            return (
                                                <button key={p.id} onClick={() => { setSelectedPatientId(p.id); setActiveSection("patients"); }}
                                                    className="w-full flex items-center gap-3 p-3 rounded-lg transition-colors"
                                                    onMouseEnter={(e) => (e.currentTarget.style.background = "#f9fafb")}
                                                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                                                    style={{ background: "transparent" }}>
                                                    <div className="flex items-center justify-center" style={{ width: 36, height: 36, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontWeight: 600, fontSize: 14 }}>{p.name.charAt(0)}</div>
                                                    <div className="flex-1 text-left">
                                                        <div style={{ fontSize: 13, fontWeight: 500, color: "#111827" }}>{p.name}</div>
                                                        <div style={{ fontSize: 11, color: "#9ca3af" }}>{p.id} · {p.age > 0 ? `${p.age}y` : p.dob ? new Date(p.dob).getFullYear() + ' DOB' : ''} {p.gender && `· ${p.gender}`} {p.bloodGroup && `· ${p.bloodGroup}`}</div>
                                                    </div>
                                                    {latestVisit && (
                                                        <span className={`status-badge ${latestVisit.status === "in-progress" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"} px-2 py-0.5 rounded font-bold text-[10px]`}>
                                                            {latestVisit.status === "in-progress" ? "Active" : "Completed"}
                                                        </span>
                                                    )}
                                                    <ChevronRight style={{ width: 16, height: 16, color: "#d1d5db" }} />
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                    <h3 className="flex items-center gap-2 mb-4" style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>
                                        <TrendingUp style={{ width: 16, height: 16, color: "#2563eb" }} /> Quick Actions
                                    </h3>
                                    <div className="space-y-1">
                                        {[
                                            { label: "Start Consultation", icon: Mic, action: () => { if (selectedPatientId) setShowConsultModal(true); else setActiveSection("consultations"); } },
                                            { label: "Review Reports", icon: FileText, action: () => setActiveSection("reports") },
                                            { label: "Verify Diagnoses", icon: CheckCircle, action: () => setActiveSection("diagnosis") },
                                        ].map((a, i) => (
                                            <button key={i} onClick={a.action} className="w-full flex items-center gap-3 p-2.5 rounded-lg transition-colors"
                                                onMouseEnter={(e) => (e.currentTarget.style.background = "#f9fafb")}
                                                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                                                style={{ background: "transparent" }}>
                                                <a.icon style={{ width: 16, height: 16, color: "#2563eb" }} />
                                                <span style={{ fontSize: 13, color: "#374151" }}>{a.label}</span>
                                                <ChevronRight style={{ width: 12, height: 12, marginLeft: "auto", color: "#d1d5db" }} />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* PATIENTS */}
                    {activeSection === "patients" && (
                        <div className="animate-fade-in">
                            {!selectedPatient ? (
                                <div className="space-y-4">
                                    <div className="grid md:grid-cols-2 gap-4">
                                        {patients.map((p) => {
                                            const visitsCount = realConsultations.filter((v) => v.patient_id === p.id).length;
                                            return (
                                                <div key={p.id} onClick={() => setSelectedPatientId(p.id)}
                                                    className="rounded-xl p-5 cursor-pointer transition-all"
                                                    style={{ background: "#fff", border: "1px solid #e5e7eb" }}
                                                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#93c5fd"; e.currentTarget.style.boxShadow = "0 2px 8px rgba(37,99,235,0.08)"; }}
                                                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e5e7eb"; e.currentTarget.style.boxShadow = "none"; }}>
                                                    <div className="flex items-start gap-3">
                                                        <div className="flex items-center justify-center" style={{ width: 44, height: 44, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontWeight: 700, fontSize: 16 }}>{p.name.charAt(0)}</div>
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2">
                                                                <h3 style={{ fontWeight: 600, color: "#111827" }}>{p.name}</h3>
                                                                <span style={{ fontSize: 11, color: "#9ca3af" }}>{p.id}</span>
                                                            </div>
                                                            <p style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{p.age > 0 ? `${p.age}y` : p.dob ? `b. ${new Date(p.dob).toLocaleDateString('en-IN', { year: 'numeric', month: 'short' })}` : ''} {p.gender && `· ${p.gender}`} {p.bloodGroup && `· ${p.bloodGroup}`}</p>
                                                            <div className="flex items-center gap-3 mt-2" style={{ fontSize: 11, color: "#9ca3af" }}>
                                                                <span>{visitsCount} consultations found</span>
                                                            </div>
                                                        </div>
                                                        <ChevronRight style={{ width: 16, height: 16, color: "#d1d5db", marginTop: 4 }} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    <div className="flex items-center justify-between mb-2">
                                        <button onClick={() => setSelectedPatientId(null)} style={{ fontSize: 13, color: "#9ca3af" }}>← All Patients</button>
                                        {selectedPatient && (
                                            <Button size="sm" variant="outline" className="h-8 text-xs font-bold border-slate-200" onClick={() => handleDownloadReport(selectedPatient.id)}>
                                                <Download className="w-3.5 h-3.5 mr-2 text-blue-600" /> Export Full EMR
                                            </Button>
                                        )}
                                    </div>
                                    <div className="rounded-xl p-6" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-start gap-4">
                                            <div className="flex items-center justify-center" style={{ width: 56, height: 56, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontWeight: 700, fontSize: 22 }}>{selectedPatient.name.charAt(0)}</div>
                                            <div>
                                                <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827" }}>{selectedPatient.name}</h2>
                                                <p style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>{selectedPatient.id} {selectedPatient.age > 0 ? `· ${selectedPatient.age}y` : selectedPatient.dob ? `· b. ${new Date(selectedPatient.dob).toLocaleDateString('en-IN', { year: 'numeric', month: 'short' })}` : ''} {selectedPatient.gender && `· ${selectedPatient.gender}`} {selectedPatient.bloodGroup && `· ${selectedPatient.bloodGroup}`}</p>
                                                <div className="flex flex-wrap gap-1.5 mt-2">
                                                    {selectedPatient.medicalBackground.existingConditions.map((c, i) => (
                                                        <span key={i} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 6, background: "#fef3c7", color: "#92400e", fontWeight: 500 }}>{c}</span>
                                                    ))}
                                                    {selectedPatient.medicalBackground.allergies.map((a, i) => (
                                                        <span key={i} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 6, background: "#fef2f2", color: "#dc2626", fontWeight: 500 }}>⚠ {a}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <Tabs defaultValue="timeline" className="w-full">
                                        <TabsList style={{ background: "#fff", border: "1px solid #e5e7eb", padding: 4 }}>
                                            <TabsTrigger value="timeline" style={{ fontSize: 12 }}>Timeline</TabsTrigger>
                                            <TabsTrigger value="emr" style={{ fontSize: 12 }}>EMR</TabsTrigger>
                                            <TabsTrigger value="tests" style={{ fontSize: 12 }}>Tests & Reports</TabsTrigger>
                                            <TabsTrigger value="info" style={{ fontSize: 12 }}>Medical Info</TabsTrigger>
                                        </TabsList>
                                        <TabsContent value="timeline" className="mt-4">
                                            <div className="rounded-xl p-6" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                                <div className="relative">
                                                    <div className="timeline-line" />
                                                    {(selectedPatientRealData?.timeline || []).map((t: any) => {
                                                        const evt = {
                                                            id: t.consultation?.consultation_id || String(Math.random()),
                                                            timestamp: t.consultation?.created_at || new Date().toISOString(),
                                                            title: t.consultation?.visit?.chief_complaint || t.consultation?.chief_complaint || "Medical Consultation",
                                                            description: t.emr?.soap?.assessment || t.consultation?.visit_type || "Medical Consultation",
                                                            eventType: "visit_started" as const,
                                                            performedBy: t.consultation?.doctor_id || "system",
                                                            blockchainTxId: t.emr?.blockchain?.hash || undefined
                                                        };
                                                        return (
                                                            <div key={evt.id} className="timeline-event">
                                                                <div className={`timeline-dot ${evt.eventType.includes("verified") ? "verified" : evt.performedBy === "system" ? "ai" : ""}`} />
                                                                <div className="rounded-lg p-4" style={{ background: "#fff", border: "1px solid #f0f0f0" }}>
                                                                    <div className="flex items-start justify-between">
                                                                        <div>
                                                                            <h4 style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>{evt.title}</h4>
                                                                            <p style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{evt.description}</p>
                                                                        </div>
                                                                        <span style={{ fontSize: 10, color: "#9ca3af", whiteSpace: "nowrap", marginLeft: 16 }}>
                                                                            {new Date(evt.timestamp).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                                                        </span>
                                                                    </div>
                                                                    {evt.blockchainTxId && (
                                                                        <div className="mt-2"><span className="hash-display"><Hash className="w-3 h-3 inline mr-1" />{evt.blockchainTxId}</span></div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                    {(selectedPatientRealData?.timeline || []).length === 0 && (
                                                        <div className="text-center py-8 text-slate-400">No medical timeline found for this patient.</div>
                                                    )}
                                                </div>
                                            </div>
                                        </TabsContent>
                                        <TabsContent value="emr" className="mt-4">
                                            {(selectedPatientRealData?.timeline || []).filter((t: any) => t.emr).map((t: any) => {
                                                const emr = t.emr;
                                                return (
                                                    <div key={t.consultation?.consultation_id || Math.random()} className="rounded-xl mb-4" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                                        <div style={{ padding: "16px 20px", borderBottom: "1px solid #f0f0f0" }}>
                                                            <div className="flex items-center justify-between">
                                                                <h3 className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>
                                                                    <Clipboard style={{ width: 16, height: 16, color: "#2563eb" }} /> SOAP Note — {t.consultation?.consultation_id}
                                                                </h3>
                                                                <span className="hash-display" style={{ fontSize: 10 }}><Hash className="w-3 h-3 inline mr-1" />{emr.blockchain?.hash || "Pending Hash"}</span>
                                                            </div>
                                                        </div>
                                                        <div style={{ padding: 20 }} className="space-y-4">
                                                            {[
                                                                { label: "Subjective", content: emr.soap?.subjective || "N/A", color: "#2563eb" },
                                                                { label: "Objective", content: `BP: ${emr.soap?.objective?.bp || "N/A"} | Temp: ${emr.soap?.objective?.temp || "N/A"} | Pulse: ${emr.soap?.objective?.pulse || "N/A"} | SpO2: ${emr.soap?.objective?.spo2 || "N/A"}`, color: "#16a34a" },
                                                                { label: "Assessment", content: emr.soap?.assessment || "N/A", color: "#d97706" },
                                                                { label: "Plan", content: emr.soap?.plan || "N/A", color: "#7c3aed" },
                                                            ].map((s, i) => (
                                                                <div key={i}>
                                                                    <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: s.color, marginBottom: 4 }}>{s.label}</h4>
                                                                    <p style={{ fontSize: 13, color: "#374151", lineHeight: 1.6 }}>{s.content}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {(selectedPatientRealData?.timeline || []).filter((t: any) => t.emr).length === 0 && (
                                                <div className="text-center py-8 text-slate-400">No EMR records found.</div>
                                            )}
                                        </TabsContent>
                                        <TabsContent value="tests" className="mt-4 space-y-3">
                                            <div className="flex gap-2 justify-end mb-4">
                                                <Button size="sm" onClick={() => setShowConsultModal(true)} className="bg-blue-600 text-white">
                                                    <Stethoscope className="w-4 h-4 mr-2" /> Start Consultation
                                                </Button>
                                                <Button size="sm" onClick={() => setShowPrescriptionModal(true)} variant="outline">
                                                    <Pill className="w-4 h-4 mr-2" /> Write Prescription
                                                </Button>
                                                <Button size="sm" onClick={() => setShowRecoveryPlanModal(true)} variant="outline">
                                                    <Heart className="w-4 h-4 mr-2" /> Suggest Recovery Plan
                                                </Button>
                                            </div>
                                            <div className="flex justify-between items-center mb-2">
                                                <h3 style={{ fontSize: 13, fontWeight: 600 }}>Test Orders & Reports</h3>
                                                <Button onClick={() => fileInputRef.current?.click()} disabled={uploading || !selectedPatientId} style={{ background: "#2563eb", color: "#fff", fontSize: 12 }}>
                                                    <Upload style={{ width: 14, height: 14, marginRight: 6 }} />
                                                    {uploading ? "Uploading..." : "Upload New Report"}
                                                </Button>
                                            </div>
                                            {(selectedPatientRealData?.timeline || []).flatMap((t: any) => (t.test_orders || []).map((test: any) => ({ ...test, visit_id: t.consultation?.consultation_id }))).map((test: any) => {
                                                const report = selectedPatientRealData?.timeline?.find((t: any) => t.lab_reports?.some((r: any) => r.test_order_id === test.test_id))?.lab_reports?.find((r: any) => r.test_order_id === test.test_id);
                                                return (
                                                    <div key={test.test_id} className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                                        <div className="flex items-start justify-between">
                                                            <div className="flex items-start gap-2">
                                                                <TestTube2 style={{ width: 16, height: 16, color: "#2563eb", marginTop: 2 }} />
                                                                <div>
                                                                    <h4 style={{ fontWeight: 600, fontSize: 13, color: "#111827" }}>{test.test_name || test.testName}</h4>
                                                                    <p style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>{test.test_type || test.testType} · {test.lab_center || test.labCenter}</p>
                                                                </div>
                                                            </div>
                                                            <span className={`status-badge ${test.status === "Pending" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"} px-2 py-0.5 rounded font-bold text-[10px]`}>{test.status}</span>
                                                        </div>
                                                        {report && (
                                                            <div className="mt-3 p-3 rounded-lg" style={{ background: "#f9fafb", border: "1px solid #f0f0f0" }}>
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    {Object.entries(report.key_values || report.keyValues || {}).map(([k, v]) => (
                                                                        <div key={k} style={{ fontSize: 12 }}>
                                                                            <span style={{ color: "#6b7280" }}>{k}: </span>
                                                                            <span style={{ fontWeight: 500, color: String(v).includes("↓") || String(v).includes("↑") ? "#d97706" : "#111827" }}>{String(v)}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                                <div className="mt-2"><span className="hash-display"><Hash className="w-2 h-2 inline mr-1" />{report.blockchain?.hash || "Pending Hash"}</span></div>
                                                            </div>
                                                        )}
                                                        {!report && test.status === "Pending" && (
                                                            <div className="mt-3">
                                                                <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading} style={{ background: "#2563eb", color: "#fff", fontSize: 11 }}>
                                                                    <Upload style={{ width: 12, height: 12, marginRight: 4 }} />
                                                                    {uploading ? "Uploading..." : "Upload Report"}
                                                                </Button>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {(selectedPatientRealData?.timeline || []).filter((t: any) => (t.test_orders || []).length > 0).length === 0 && (
                                                <div className="text-center py-8 text-slate-400">No test orders found.</div>
                                            )}
                                        </TabsContent>
                                        <TabsContent value="info" className="mt-4">
                                            <div className="rounded-xl p-5" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                                <div className="grid md:grid-cols-2 gap-5">
                                                    <div>
                                                        <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#2563eb", marginBottom: 8 }}>Personal Info</h4>
                                                        <div className="space-y-1.5" style={{ fontSize: 12 }}>
                                                            <p><span style={{ color: "#6b7280" }}>DOB: </span>{selectedPatient.dob}</p>
                                                            <p><span style={{ color: "#6b7280" }}>Phone: </span>{selectedPatient.phone}</p>
                                                            <p><span style={{ color: "#6b7280" }}>Email: </span>{selectedPatient.email}</p>
                                                            <p><span style={{ color: "#6b7280" }}>Emergency: </span>{selectedPatient.emergencyContact.name} ({selectedPatient.emergencyContact.relation}) {selectedPatient.emergencyContact.phone}</p>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#2563eb", marginBottom: 8 }}>Lifestyle</h4>
                                                        <div className="space-y-1.5" style={{ fontSize: 12 }}>
                                                            <p><span style={{ color: "#6b7280" }}>Smoking: </span>{selectedPatient.medicalBackground.lifestyle.smoking}</p>
                                                            <p><span style={{ color: "#6b7280" }}>Alcohol: </span>{selectedPatient.medicalBackground.lifestyle.alcohol}</p>
                                                            <p><span style={{ color: "#6b7280" }}>Activity: </span>{selectedPatient.medicalBackground.lifestyle.activityLevel}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </TabsContent>
                                    </Tabs>
                                </div>
                            )}
                        </div>
                    )}

                    {/* CONSULTATIONS */}
                    {activeSection === "consultations" && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="flex justify-between items-center mb-4">
                                <h3 style={{ fontSize: 16, fontWeight: 700 }}>Consultation Queue</h3>
                                <Button onClick={() => setShowConsultModal(true)} className="bg-blue-600 text-white shadow-md">
                                    <Stethoscope className="w-4 h-4 mr-2" /> New Consultation
                                </Button>
                            </div>
                            {(realConsultations).map((visit) => {
                                const patient = patients.find((p) => p.id === visit.patient_id || p.id === visit.patientId);
                                return (
                                    <div key={visit.consultation_id || visit.id} className="rounded-xl p-5 mb-3 shadow-sm hover:shadow-md transition-all" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className="flex items-center justify-center" style={{ width: 44, height: 44, borderRadius: "50%", background: "#eff6ff", color: "#2563eb", fontWeight: 700, fontSize: 16 }}>{(patient?.name || "P").charAt(0)}</div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h3 style={{ fontWeight: 700, color: "#1e293b", fontSize: 15 }}>{patient?.name}</h3>
                                                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono">{visit.consultation_id || visit.id}</span>
                                                    </div>
                                                    <p style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                                                        {visit.visit_type || visit.visit?.type || "OPD"} · Scheduled {new Date(visit.created_at || visit.dateTime).toLocaleString("en-IN")}
                                                    </p>
                                                    <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-100">
                                                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Chief Complaint</h4>
                                                        <p style={{ fontSize: 13, color: "#334155" }}>{visit.visit?.chief_complaint || visit.chiefComplaint || "No complaint recorded."}</p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-2">
                                                <span className={`status-badge ${visit.status === "in-progress" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"} px-3 py-1 font-bold text-[11px]`}>
                                                    {visit.status === "in-progress" ? "Active" : "Completed"}
                                                </span>
                                                <div className="flex gap-2 mt-2">
                                                    {visit.status === "in-progress" && (
                                                        <>
                                                            <Button size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50 h-8 text-xs font-bold" onClick={() => { setActiveSection("ai-analysis"); }}>
                                                                Run AI
                                                            </Button>
                                                            <Button size="sm" variant="outline" className="text-purple-600 border-purple-200 hover:bg-purple-50 h-8 text-xs font-bold"
                                                                onClick={() => { setPrescriptionPatientId(visit.patient_id); setShowPrescriptionModal(true); }}>
                                                                <Pill className="w-3.5 h-3.5 mr-1" /> Prescribe
                                                            </Button>
                                                            <Button size="sm" className="bg-emerald-600 text-white h-8 text-xs font-bold" onClick={() => handleCompleteConsultation(visit.consultation_id)}>
                                                                Complete
                                                            </Button>
                                                        </>
                                                    )}
                                                    <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => handleDownloadReport(visit.patient_id)}>
                                                        <FileText className="w-3.5 h-3.5 mr-1" /> Export EMR
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {realConsultations.length === 0 && (
                                <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
                                    <p className="text-slate-400">No active consultations found.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* AI ANALYSIS — 3-Phase Pipeline */}
                    {activeSection === "ai-analysis" && (
                        <AIAnalysisWorkflow
                            patients={patients}
                            doctorId={user?.id || ""}
                            doctorName={doctorName}
                            onRefreshPatients={fetchData}
                        />
                    )}

                    {/* LAB REPORTS */}
                    {activeSection === "reports" && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="flex justify-between items-center mb-2 bg-white p-4 rounded-xl border border-slate-200">
                                <div>
                                    <h3 style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>Lab Reports Queue</h3>
                                    <p className="text-[11px] text-slate-500">Review and approve patient uploaded test results</p>
                                </div>
                                <div className="flex gap-2">
                                    <Button onClick={() => fileInputRef.current?.click()} disabled={uploading} variant="outline" size="sm" className="h-9">
                                        <Upload className="w-3.5 h-3.5 mr-2" /> Upload for Patient
                                    </Button>
                                    <Button onClick={fetchData} variant="ghost" size="sm" className="h-9">
                                        <Clock className="w-3.5 h-3.5 mr-2" /> Refresh
                                    </Button>
                                </div>
                            </div>
                            {realReports.map((r: any) => {
                                const patient = patients.find(p => p.id === r.patient_id);
                                return (
                                    <div key={r.report_id || r.id} className="rounded-xl p-5 shadow-sm transition-all hover:shadow-md" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-start justify-between mb-4 pb-3 border-bottom border-slate-100" style={{ borderBottom: "1px solid #f8fafc" }}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-sm">
                                                    {(patient?.name || "P").charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 style={{ fontWeight: 700, fontSize: 14, color: "#1e293b" }}>{patient?.name}</h4>
                                                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono">{r.report_id || r.id}</span>
                                                    </div>
                                                    <p style={{ fontSize: 11, color: "#64748b", marginTop: 1 }}>{r.report_type || "Lab Report"} · Uploaded {new Date(r.upload_date || r.uploadDate).toLocaleDateString("en-IN")}</p>
                                                </div>
                                            </div>
                                            <span className={`status-badge ${r.doctor_reviewed || r.doctorReviewed ? "status-verified text-emerald-600 bg-emerald-50" : "status-pending text-amber-600 bg-amber-50"}`}>
                                                {r.doctor_reviewed || r.doctorReviewed ? "Reviewed" : "Pending Review"}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                            {Object.entries(r.key_values || r.keyValues || {}).map(([k, v]) => (
                                                <div key={k} className="p-2 space-y-1">
                                                    <span style={{ color: "#94a3b8", fontSize: "10px", fontWeight: 600, textTransform: "uppercase" }}>{k.replace(/_/g, ' ')}</span><br />
                                                    <span style={{ fontWeight: 700, fontSize: "14px", color: String(v).includes("↓") || String(v).includes("↑") || String(v).includes("POSITIVE") ? "#ef4444" : "#0f172a" }}>{String(v)}</span>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="mt-4 flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <span className="hash-display text-[11px]"><Hash className="w-3 h-3 inline mr-1 text-blue-400" />{r.blockchain?.hash || r.blockchainHash || "Pending Hash..."}</span>
                                                {r.file_path && (
                                                    <Button variant="link" className="h-auto p-0 text-blue-600 text-[11px] font-semibold">View Original Scan</Button>
                                                )}
                                            </div>
                                            {!(r.doctor_reviewed || r.doctorReviewed) && (
                                                <div className="flex gap-2">
                                                    <Button
                                                        size="sm"
                                                        className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm font-semibold"
                                                        onClick={async () => {
                                                            try {
                                                                await dbMarkReportReviewed(r.report_id || r.id, "Validated by specialist review.");
                                                                toast({ title: "Report Approved", description: "The patient can now see the verified results." });
                                                                fetchData();
                                                            } catch (err) {
                                                                toast({ title: "Error", description: String(err), variant: "destructive" });
                                                            }
                                                        }}
                                                    >
                                                        <CheckCircle style={{ width: 14, height: 14, marginRight: 6 }} />Approve Results
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* DIAGNOSIS */}
                    {activeSection === "diagnosis" && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="bg-white p-4 rounded-xl border border-slate-200 mb-2 flex items-center justify-between">
                                <div>
                                    <h3 style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>Diagnosis Verification Queue</h3>
                                    <p className="text-[11px] text-slate-500">Review AI-generated insights, add your suggestion, and finalize patient diagnoses</p>
                                </div>
                                <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none px-3 py-1 font-bold">
                                    {(realDiagnoses).length} PENDING
                                </Badge>
                            </div>
                            {realDiagnoses.map((d: any) => {
                                const patient = patients.find(p => p.id === d.patient_id);
                                const diagId = d.diagnosis_id || d.id;
                                const [suggOpen, setSuggOpen] = diagSuggState[diagId] || [false, () => { }];
                                const [suggNotes, setSuggNotes] = diagNotesState[diagId] || ["", () => { }];
                                const [suggFinal, setSuggFinal] = diagFinalState[diagId] || [d.primary_diagnosis || d.primaryDiagnosis || "", () => { }];
                                const [savingDiag, setSavingDiag] = diagSavingState[diagId] || [false, () => { }];
                                return (
                                    <div key={diagId} className="rounded-xl overflow-hidden shadow-sm" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-center justify-between bg-slate-50/80 px-5 py-3 border-bottom" style={{ borderBottom: "1px solid #f1f5f9" }}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                                                    <Brain className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>AI Analysis — {patient?.name || d.patient_id}</h3>
                                                    <p className="text-[10px] text-slate-400 font-mono">{diagId}</p>
                                                </div>
                                            </div>
                                            <span className={`status-badge text-[11px] font-bold ${d.verification_status === "Verified" || d.verificationStatus === "Verified" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                                                {d.verification_status || d.verificationStatus}
                                            </span>
                                        </div>
                                        <div style={{ padding: 20 }} className="space-y-5">
                                            <div>
                                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Confidence Breakdown</h4>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                                                    {(d.possible_conditions || d.possibleConditions || []).map((c: any, i: number) => (
                                                        <div key={i} className="space-y-1.5">
                                                            <div className="flex items-center justify-between text-xs">
                                                                <span style={{ color: "#334155", fontWeight: 600 }}>{c.name}</span>
                                                                <span style={{ color: c.confidence > 75 ? "#059669" : "#475569", fontWeight: 700 }}>{c.confidence}%</span>
                                                            </div>
                                                            <Progress value={c.confidence} className="h-1.5 bg-slate-100" />
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                                                <h4 className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mb-2">AI Generated Primary Diagnosis</h4>
                                                <p style={{ fontSize: 15, color: "#1e1b4b", fontWeight: 700 }}>{d.primary_diagnosis || d.primaryDiagnosis}</p>
                                            </div>

                                            {/* Doctor's saved suggestion (if any) */}
                                            {(d.doctor_notes || d.doctorNotes) && (
                                                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                                                    <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest mb-1">🩺 Doctor's Saved Suggestion</p>
                                                    {(d.doctor_final_diagnosis || d.doctorFinalDiagnosis) && (
                                                        <p className="text-sm font-semibold text-slate-800 mb-1">Final: {d.doctor_final_diagnosis || d.doctorFinalDiagnosis}</p>
                                                    )}
                                                    <p className="text-sm text-slate-700 leading-relaxed">{d.doctor_notes || d.doctorNotes}</p>
                                                </div>
                                            )}

                                            {/* Inline suggestion form */}
                                            {(d.verification_status === "Pending" || d.verificationStatus === "Pending") && (
                                                <div className="border border-dashed border-blue-200 rounded-xl overflow-hidden">
                                                    <button
                                                        className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors"
                                                        style={{ background: suggOpen ? "#eff6ff" : "#f8faff" }}
                                                        onClick={() => {
                                                            setDiagSuggState(prev => ({ ...prev, [diagId]: [!suggOpen, () => { }] }));
                                                        }}
                                                    >
                                                        <span style={{ fontSize: 12, fontWeight: 600, color: "#2563eb" }}>
                                                            📝 {suggOpen ? "Close" : "Add / Edit Doctor Suggestion"}
                                                        </span>
                                                        <ChevronRight style={{ width: 14, height: 14, color: "#93c5fd", transform: suggOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s" }} />
                                                    </button>
                                                    {suggOpen && (
                                                        <div className="p-4 space-y-3 border-t border-blue-100" style={{ background: "#fff" }}>
                                                            <div>
                                                                <label style={{ fontSize: 11, fontWeight: 600, color: "#6b7280", marginBottom: 4, display: "block" }}>DOCTOR'S FINAL DIAGNOSIS (optional override)</label>
                                                                <input
                                                                    type="text"
                                                                    value={suggFinal}
                                                                    onChange={e => setDiagFinalState(prev => ({ ...prev, [diagId]: [e.target.value, () => { }] }))}
                                                                    placeholder={d.primary_diagnosis || d.primaryDiagnosis || "Enter final diagnosis..."}
                                                                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label style={{ fontSize: 11, fontWeight: 600, color: "#6b7280", marginBottom: 4, display: "block" }}>CLINICAL NOTES / SUGGESTION *</label>
                                                                <textarea
                                                                    value={suggNotes}
                                                                    onChange={e => setDiagNotesState(prev => ({ ...prev, [diagId]: [e.target.value, () => { }] }))}
                                                                    placeholder="Add your clinical notes, medication suggestions, follow-up instructions, or any modifications to the AI diagnosis..."
                                                                    rows={4}
                                                                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 resize-none"
                                                                />
                                                            </div>
                                                            <div className="flex gap-2 justify-end">
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-8 text-xs font-bold border-blue-200 text-blue-600"
                                                                    disabled={savingDiag || !suggNotes.trim()}
                                                                    onClick={async () => {
                                                                        if (!suggNotes.trim()) return;
                                                                        setSavingDiag(true);
                                                                        setDiagSavingState(prev => ({ ...prev, [diagId]: [true, () => { }] }));
                                                                        try {
                                                                            await dbSaveDoctorSuggestion(diagId, suggNotes, suggFinal);
                                                                            toast({ title: "✅ Suggestion Saved", description: "Your notes are now visible on the patient's dashboard." });
                                                                            fetchData();
                                                                            setDiagSuggState(prev => ({ ...prev, [diagId]: [false, () => { }] }));
                                                                        } catch (err) {
                                                                            toast({ title: "Save Failed", description: String(err), variant: "destructive" });
                                                                        } finally {
                                                                            setDiagSavingState(prev => ({ ...prev, [diagId]: [false, () => { }] }));
                                                                        }
                                                                    }}
                                                                >
                                                                    {savingDiag ? "Saving..." : "💾 Save as Draft"}
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    className="h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                                                                    onClick={async () => {
                                                                        const finalDx = suggFinal.trim() || d.primary_diagnosis || d.primaryDiagnosis || "";
                                                                        const notes = suggNotes.trim() || "Verified through EMR cross-reference.";
                                                                        try {
                                                                            await dbVerifyDiagnosis(diagId, finalDx, notes);
                                                                            toast({ title: "✅ Diagnosis Verified & Published", description: "Results are now visible on the patient dashboard." });
                                                                            fetchData();
                                                                        } catch (err) {
                                                                            toast({ title: "Error", description: String(err), variant: "destructive" });
                                                                        }
                                                                    }}
                                                                >
                                                                    <CheckCircle style={{ width: 14, height: 14, marginRight: 6 }} />Verify & Publish
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            <div className="flex items-center justify-between pt-2">
                                                <span className="hash-display text-[10px] bg-slate-50 px-2 py-1 rounded border border-slate-100"><Hash className="w-3 h-3 inline mr-1 text-slate-400" />{d.blockchain?.hash || d.blockchainHash}</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {realDiagnoses.length === 0 && (
                                <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
                                    <CheckCircle className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                                    <p className="text-slate-400 font-medium">No pending diagnoses — all caught up!</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* PRESCRIPTIONS */}
                    {activeSection === "prescriptions" && (
                        <div className="space-y-4 animate-fade-in">
                            {realConsultations.filter(c => c.prescription).map((visit: any) => {
                                const p = visit.prescription;
                                const patient = patients.find((pt) => pt.id === visit.patient_id);
                                return (
                                    <div key={p.prescription_id || p.id} className="rounded-xl" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-center justify-between" style={{ padding: "16px 20px", borderBottom: "1px solid #f0f0f0" }}>
                                            <h3 className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>
                                                <Pill style={{ width: 16, height: 16, color: "#2563eb" }} /> Prescription — {patient?.name}
                                            </h3>
                                            <span style={{ fontSize: 11, color: "#9ca3af" }}>{new Date(p.created_at || p.date).toLocaleDateString("en-IN")}</span>
                                        </div>
                                        <div style={{ padding: 20 }}>
                                            <div className="space-y-2">
                                                {p.medicines.map((m: any, i: number) => (
                                                    <div key={i} className="p-3 rounded-lg" style={{ background: "#f9fafb", border: "1px solid #f0f0f0" }}>
                                                        <h4 style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>{m.name}</h4>
                                                        <p style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>{m.dosage} · {m.frequency} · {m.duration}</p>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-3"><span className="hash-display" style={{ fontSize: 10 }}><Hash className="w-3 h-3 inline mr-1" />{p.blockchain?.hash || p.blockchainHash}</span></div>
                                        </div>
                                    </div>
                                );
                            })}
                            {realConsultations.filter(c => c.prescription).length === 0 && (
                                <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
                                    <p className="text-slate-400">No prescriptions found.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* RECOVERY PLANS */}
                    {activeSection === "recovery" && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="bg-white p-4 rounded-xl border border-slate-200 mb-2 flex items-center justify-between">
                                <div>
                                    <h3 style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>Recovery & Diet Plans</h3>
                                    <p className="text-[11px] text-slate-500">Approve personalized nutrition and lifestyle guidance for patients</p>
                                </div>
                                <Button onClick={fetchData} variant="outline" size="sm" className="h-8 text-xs">
                                    <Clock className="w-3.5 h-3.5 mr-2" /> Sync Queue
                                </Button>
                            </div>
                            {pendingPlans.map((rp: any) => {
                                const patient = patients.find(p => p.id === rp.patient_id);
                                return (
                                    <div key={rp.plan_id || rp.id} className="rounded-xl overflow-hidden shadow-sm" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                        <div className="flex items-center justify-between px-5 py-3 border-bottom bg-slate-50/50" style={{ borderBottom: "1px solid #f1f5f9" }}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                                                    <Heart className="w-5 h-5 fill-rose-50" />
                                                </div>
                                                <div>
                                                    <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1e293b" }}>{patient?.name}</h3>
                                                    <p className="text-[10px] text-slate-400 font-mono tracking-tighter">{rp.plan_id || rp.id}</p>
                                                </div>
                                            </div>
                                            <span className={`status-badge text-[10px] uppercase font-bold tracking-wider ${rp.verification_status === "Verified" || rp.verificationStatus === "Verified" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                                                {rp.verification_status || rp.verificationStatus}
                                            </span>
                                        </div>
                                        <div style={{ padding: 20 }} className="space-y-6">
                                            <div className="grid md:grid-cols-2 gap-4">
                                                <div className="p-4 rounded-xl space-y-3" style={{ background: "#f0fdf4", border: "1px solid #dcfce7" }}>
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded bg-emerald-100 flex items-center justify-center text-emerald-600"><CheckCircle className="w-3.5 h-3.5" /></div>
                                                        <h4 className="text-[11px] font-bold text-emerald-800 uppercase tracking-widest">Recommended Diet</h4>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        {(rp.diet?.toEat || rp.diet?.to_eat || []).map((f: string, i: number) => (
                                                            <Badge key={i} variant="secondary" className="bg-white/80 text-emerald-700 border-emerald-100 text-[10px]">{f}</Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="p-4 rounded-xl space-y-3" style={{ background: "#fef2f2", border: "1px solid #fee2e2" }}>
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded bg-rose-100 flex items-center justify-center text-rose-600"><Activity className="w-3.5 h-3.5" /></div>
                                                        <h4 className="text-[11px] font-bold text-rose-800 uppercase tracking-widest">Foods to Restrict</h4>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        {(rp.diet?.toAvoid || rp.diet?.to_avoid || []).map((f: string, i: number) => (
                                                            <Badge key={i} variant="secondary" className="bg-white/80 text-rose-700 border-rose-100 text-[10px]">{f}</Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                                    <Stethoscope className="w-3 h-3" /> Lifestyle & Recovery Guidance
                                                </h4>
                                                <p className="text-xs text-slate-600 leading-relaxed italic">"{(rp.lifestyle?.exercise || rp.lifestyle?.guidance || "Daily 30 min light walking and proper hydration recommended.")}"</p>
                                            </div>

                                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-2">
                                                <span className="hash-display text-[10px]"><Hash className="w-2.5 h-2.5 inline mr-1" />{rp.blockchain?.hash || rp.blockchainHash}</span>
                                                {(rp.verification_status === "Pending" || rp.verificationStatus === "Pending") && (
                                                    <div className="flex gap-2">
                                                        <Button size="sm" variant="ghost" className="h-8 text-xs text-slate-500 hover:text-slate-800">
                                                            Modify Plan
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            className="h-8 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-4 shadow-sm"
                                                            onClick={async () => {
                                                                try {
                                                                    await dbVerifyRecoveryPlan(rp.plan_id || rp.id);
                                                                    toast({ title: "Plan Verified", description: "The patient can now access their personalized recovery guide." });
                                                                    fetchData();
                                                                } catch (err) {
                                                                    toast({ title: "Error", description: String(err), variant: "destructive" });
                                                                }
                                                            }}
                                                        >
                                                            <CheckCircle className="w-3.5 h-3.5 mr-2" />Verify & Publish
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* PROFILE */}
                    {activeSection === "profile" && (
                        <div className="animate-fade-in space-y-5">
                            <div className="rounded-xl p-6" style={{ background: "#fff", border: "1px solid #e5e7eb" }}>
                                <div className="flex items-start gap-4 mb-6">
                                    <div className="flex items-center justify-center" style={{ width: 64, height: 64, borderRadius: "50%", background: "#dbeafe", color: "#2563eb", fontWeight: 700, fontSize: 24 }}>{doctorName.charAt(0)}</div>
                                    <div>
                                        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827" }}>{doctorName}</h2>
                                        <p style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>{doctorInfo?.qualification?.join(", ") || "Medical Professional"}</p>
                                        <p style={{ fontSize: 13, color: "#6b7280" }}>{doctorInfo?.specialization || "Specialist"}</p>
                                        <p style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>📧 {doctorEmail} · 📞 {doctorInfo?.contact || "N/A"}</p>
                                    </div>
                                </div>
                                <div className="grid md:grid-cols-2 gap-5">
                                    <div>
                                        <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#2563eb", marginBottom: 8 }}>Professional Info</h4>
                                        <div className="space-y-1.5" style={{ fontSize: 12 }}>
                                            <p><span style={{ color: "#6b7280" }}>Specialization: </span>{doctorInfo?.specialization || "N/A"}</p>
                                            <p><span style={{ color: "#6b7280" }}>Hospital: </span>{doctorInfo?.hospital_name || "N/A"}</p>
                                            <p><span style={{ color: "#6b7280" }}>Qualification: </span>{(doctorInfo?.qualification || []).join(", ") || "N/A"}</p>
                                        </div>
                                    </div>
                                    <div>
                                        <h4 style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "#2563eb", marginBottom: 8 }}>Basic Contact</h4>
                                        <div className="space-y-1.5" style={{ fontSize: 12 }}>
                                            <p><span style={{ color: "#6b7280" }}>Email: </span>{doctorEmail}</p>
                                            <p><span style={{ color: "#6b7280" }}>Contact: </span>{doctorInfo?.contact || "N/A"}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* MODALS */}
                {showConsultModal && (() => {
                    const filteredPatients = patients.filter(p =>
                        p.name.toLowerCase().includes(consultPatientSearch.toLowerCase()) ||
                        p.id.toLowerCase().includes(consultPatientSearch.toLowerCase())
                    );
                    const chosenPatient = patients.find(p => p.id === consultModalPatientId) ||
                        (selectedPatientId ? patients.find(p => p.id === selectedPatientId) : null);
                    return (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 border border-slate-200 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
                                <h3 className="text-xl font-bold text-slate-900 mb-1 flex items-center gap-2">
                                    <Stethoscope className="w-5 h-5 text-blue-600" /> Start Consultation
                                </h3>
                                <p className="text-sm text-slate-500 mb-5">Create a new consultation session for a patient.</p>

                                {/* Patient Selector */}
                                <div className="mb-4">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Select Patient *</label>
                                    <div className="relative mb-2">
                                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                                            placeholder="Search by name or ID..."
                                            value={consultPatientSearch}
                                            onChange={(e) => setConsultPatientSearch(e.target.value)}
                                        />
                                    </div>
                                    {chosenPatient && (
                                        <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50 border border-blue-200 mb-2">
                                            <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">{chosenPatient.name[0]}</div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-800">{chosenPatient.name}</p>
                                                <p className="text-[10px] text-slate-400 font-mono">{chosenPatient.id}</p>
                                            </div>
                                            <CheckCircle className="w-4 h-4 text-blue-600 ml-auto" />
                                        </div>
                                    )}
                                    {consultPatientSearch && (
                                        <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                                            {filteredPatients.length === 0 && (
                                                <p className="text-center text-slate-400 py-4 text-sm">No patients found</p>
                                            )}
                                            {filteredPatients.map(p => (
                                                <button key={p.id} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0 text-left"
                                                    onClick={() => { setConsultModalPatientId(p.id); setConsultPatientSearch(""); }}
                                                >
                                                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm">{p.name[0]}</div>
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">{p.id} · {p.age}y · {p.gender}</p>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Visit Type */}
                                <div className="mb-4">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Visit Type</label>
                                    <div className="flex gap-2">
                                        {['OPD', 'IPD', 'Emergency', 'Follow-up'].map(vt => (
                                            <button key={vt} onClick={() => setConsultForm({ ...consultForm, visit_type: vt })}
                                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-colors ${consultForm.visit_type === vt ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                    }`}>{vt}</button>
                                        ))}
                                    </div>
                                </div>

                                {/* Chief Complaint */}
                                <div className="mb-5">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Chief Complaint</label>
                                    <textarea
                                        className="w-full h-28 p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
                                        placeholder="Describe the patient's presenting symptoms and complaints..."
                                        value={consultForm.chief_complaint}
                                        onChange={(e) => setConsultForm({ ...consultForm, chief_complaint: e.target.value })}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <button onClick={handleStartConsultation}
                                        disabled={!consultModalPatientId && !selectedPatientId}
                                        className="py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                                        Begin Session
                                    </button>
                                    <button onClick={() => { setShowConsultModal(false); setConsultModalPatientId(""); setConsultPatientSearch(""); }}
                                        className="py-2.5 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {showPrescriptionModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[80vh] overflow-y-auto">
                            <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                <Pill className="w-5 h-5 text-blue-600" /> Write Prescription
                            </h3>

                            <div className="space-y-6">
                                {prescForm.medicines.map((m, i) => (
                                    <div key={i} className="p-4 rounded-xl border border-slate-100 bg-slate-50 space-y-3 relative">
                                        <div className="grid grid-cols-2 gap-3">
                                            <input placeholder="Medicine Name" className="p-2 text-sm rounded border border-slate-200" value={m.name} onChange={(e) => {
                                                const meds = [...prescForm.medicines]; meds[i].name = e.target.value; setPrescForm({ ...prescForm, medicines: meds });
                                            }} />
                                            <input placeholder="Dosage (e.g. 500mg)" className="p-2 text-sm rounded border border-slate-200" value={m.dosage} onChange={(e) => {
                                                const meds = [...prescForm.medicines]; meds[i].dosage = e.target.value; setPrescForm({ ...prescForm, medicines: meds });
                                            }} />
                                        </div>
                                        <div className="grid grid-cols-3 gap-3 text-xs">
                                            <input placeholder="Freq (TID)" className="p-2 rounded border border-slate-200" value={m.frequency} onChange={(e) => {
                                                const meds = [...prescForm.medicines]; meds[i].frequency = e.target.value; setPrescForm({ ...prescForm, medicines: meds });
                                            }} />
                                            <input placeholder="Duration" className="p-2 rounded border border-slate-200" value={m.duration} onChange={(e) => {
                                                const meds = [...prescForm.medicines]; meds[i].duration = e.target.value; setPrescForm({ ...prescForm, medicines: meds });
                                            }} />
                                            <input placeholder="Timing" className="p-2 rounded border border-slate-200" value={m.timing} onChange={(e) => {
                                                const meds = [...prescForm.medicines]; meds[i].timing = e.target.value; setPrescForm({ ...prescForm, medicines: meds });
                                            }} />
                                        </div>
                                    </div>
                                ))}
                                <Button variant="outline" size="sm" onClick={() => setPrescForm({ ...prescForm, medicines: [...prescForm.medicines, { name: "", dosage: "", frequency: "", duration: "", timing: "" }] })}>
                                    + Add Another Medicine
                                </Button>

                                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                                    <button onClick={handleCreatePrescription} className="py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-200">
                                        Save & Transmit
                                    </button>
                                    <button onClick={() => setShowPrescriptionModal(false)} className="py-2.5 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm">
                                        Discard
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showRecoveryPlanModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 max-h-[85vh] overflow-y-auto">
                            <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                <Heart className="w-5 h-5 text-blue-600" /> Suggest Recovery Plan
                            </h3>

                            <div className="space-y-6">
                                <div>
                                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 px-1">Dietary Recommendations</h4>
                                    <div className="grid grid-cols-2 gap-4">
                                        <textarea placeholder="Foods to eat..." className="p-3 text-sm rounded-xl border border-slate-200 h-24" onChange={(e) => setRecoveryForm({ ...recoveryForm, diet: { ...recoveryForm.diet, to_eat: e.target.value.split(",") } })} />
                                        <textarea placeholder="Foods to avoid..." className="p-3 text-sm rounded-xl border border-slate-200 h-24" onChange={(e) => setRecoveryForm({ ...recoveryForm, diet: { ...recoveryForm.diet, to_avoid: e.target.value.split(",") } })} />
                                    </div>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 px-1">Lifestyle Adjustments</h4>
                                    <div className="space-y-3">
                                        <input placeholder="Exercise regimen..." className="w-full p-2.5 text-sm rounded-xl border border-slate-200" value={recoveryForm.lifestyle.exercise} onChange={(e) => setRecoveryForm({ ...recoveryForm, lifestyle: { ...recoveryForm.lifestyle, exercise: e.target.value } })} />
                                        <input placeholder="Sleep hygiene..." className="w-full p-2.5 text-sm rounded-xl border border-slate-200" value={recoveryForm.lifestyle.sleep} onChange={(e) => setRecoveryForm({ ...recoveryForm, lifestyle: { ...recoveryForm.lifestyle, sleep: e.target.value } })} />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                                    <button onClick={handleCreateRecoveryPlan} className="py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-200">
                                        Publish Plan
                                    </button>
                                    <button onClick={() => setShowRecoveryPlanModal(false)} className="py-2.5 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

export default DoctorDashboard;
