/**
 * ConversationPanel.tsx
 * Real-time multilingual consultation recorder.
 * FAST: Symptoms extracted INSTANTLY as words come in from any language.
 * FULL: Gemini AI speaker diarization runs on demand after recording.
 */

import { useState, useRef, useCallback } from "react";
import {
    Mic, Square, Globe, Loader2, CheckCircle, Stethoscope,
    Pill, FileText, ChevronDown, ChevronUp, ClipboardCopy,
    Volume2, Activity, Clock, FlaskConical, Save, Download, Zap, AlertTriangle
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────
interface SpeakerSegment {
    id: number;
    speaker: "Doctor" | "Patient" | "Attendant";
    original_text: string;
    english_text: string;
    language: string;
    language_code: string;
    is_code_switched: boolean;
}

interface ProcessingResult {
    session_info: {
        primary_language: string;
        all_languages_detected: string[];
        has_code_switching: boolean;
        code_switching_examples: string[];
    };
    speaker_segments: SpeakerSegment[];
    transcripts: { original: string; english: string; speaker_labeled: string };
    medical_highlights: {
        chief_complaint: string;
        symptoms: string[];
        symptom_duration: string;
        vitals_mentioned: Record<string, string>;
        allergies_mentioned: string[];
        current_medications: string[];
        tests_ordered: { test_name: string; test_type: string; instructions: string }[];
        diagnosis_mentioned: string;
        medications_prescribed: { name: string; dosage: string; frequency: string; duration: string; timing: string }[];
        doctor_instructions: string[];
        follow_up: { required: boolean; date: string; notes: string };
        key_highlights: string[];
        patient_summary: string;
    };
    extracted_info: {
        symptoms: string; age: number | null; gender: string | null;
        medicalHistory: string | null; currentMedications: string | null; urgency: string;
    };
    patient_summary: { english: string; hindi: string; marathi: string };
    speaker_stats: { doctor_turns: number; patient_turns: number; attendant_turns: number; total_turns: number };
}

// ─────────────────────────────────────────────────────────
// INSTANT SYMPTOM EXTRACTION
// Maps keywords in any language → English symptom name
// Runs on every word — no API needed, instant results
// ─────────────────────────────────────────────────────────
const SYMPTOM_MAP: Record<string, string> = {
    // English
    "fever": "Fever", "temperature": "Fever", "cough": "Cough", "cold": "Cold",
    "headache": "Headache", "head ache": "Headache", "vomiting": "Vomiting", "vomit": "Vomiting",
    "nausea": "Nausea", "diarrhea": "Diarrhea", "diarrhoea": "Diarrhea",
    "loose motion": "Loose motions", "loose motions": "Loose motions",
    "chest pain": "Chest pain", "breathless": "Breathlessness", "shortness of breath": "Breathlessness",
    "fatigue": "Fatigue", "tiredness": "Fatigue", "weakness": "Weakness",
    "dizzy": "Dizziness", "dizziness": "Dizziness", "back pain": "Back pain",
    "joint pain": "Joint pain", "rash": "Rash", "swelling": "Swelling",
    "stomach pain": "Stomach pain", "abdominal pain": "Stomach pain", "belly pain": "Stomach pain",
    "sore throat": "Sore throat", "body ache": "Body ache", "bodyache": "Body ache",
    "chills": "Chills", "sweating": "Sweating", "constipation": "Constipation",
    "bleeding": "Bleeding", "itching": "Itching", "burning": "Burning sensation",
    "insomnia": "Insomnia", "anxiety": "Anxiety", "pain": "Pain",
    "runny nose": "Runny nose", "blocked nose": "Blocked nose",
    "eye pain": "Eye pain", "ear pain": "Ear pain",

    // Hindi
    "bukhar": "Fever", "bukhaar": "Fever",
    "बुखार": "Fever", "ताप": "Fever",
    "khansi": "Cough", "khaansi": "Cough", "khasi": "Cough",
    "खांसी": "Cough", "खाँसी": "Cough",
    "sardi": "Cold", "jukam": "Cold", "zukhaam": "Cold",
    "सर्दी": "Cold", "जुकाम": "Cold",
    "sar dard": "Headache", "sir dard": "Headache", "sardard": "Headache",
    "सर दर्द": "Headache", "सिर दर्द": "Headache",
    "ulti": "Vomiting", "ultee": "Vomiting",
    "उल्टी": "Vomiting", "उलटी": "Vomiting",
    "dast": "Diarrhea", "दस्त": "Diarrhea",
    "pet dard": "Stomach pain", "petdard": "Stomach pain",
    "पेट दर्द": "Stomach pain", "पेट में दर्द": "Stomach pain",
    "badan dard": "Body ache", "badan me dard": "Body ache",
    "बदन दर्द": "Body ache",
    "thakan": "Fatigue", "थकान": "Fatigue",
    "kamzori": "Weakness", "कमज़ोरी": "Weakness", "कमजोरी": "Weakness",
    "chakkar": "Dizziness", "चक्कर": "Dizziness",
    "gale mein dard": "Sore throat", "गले में दर्द": "Sore throat",
    "khujli": "Itching", "खुजली": "Itching",
    "jalan": "Burning sensation", "जलन": "Burning sensation",
    "kabz": "Constipation", "कब्ज़": "Constipation", "कब्ज": "Constipation",
    "sans": "Breathlessness", "सांस": "Breathlessness",
    "neend nahi": "Insomnia", "neend": "Sleep issues",
    "kharash": "Sore throat", "खराश": "Sore throat",
    "pasina": "Sweating", "पसीना": "Sweating",
    "theeth": "Chills", "kaanpna": "Chills",

    // Marathi
    "taap": "Fever", "ताप": "Fever",
    "khokal": "Cough", "खोकला": "Cough",
    "sardi": "Cold", "thandi": "Cold",
    "dokedukhi": "Headache", "डोकेदुखी": "Headache", "doke dukhi": "Headache",
    "ookari": "Vomiting", "ओकारी": "Vomiting",
    "julab": "Diarrhea", "जुलाब": "Diarrhea",
    "potdukhi": "Stomach pain", "पोटदुखी": "Stomach pain", "pot dukhi": "Stomach pain",
    "angdukhi": "Body ache", "अंगदुखी": "Body ache", "ang dukhi": "Body ache",
    "thakva": "Fatigue", "थकवा": "Fatigue",
    "ghabraNe": "Dizziness", "ghavarchapan": "Dizziness",
    "ghasa dukhi": "Sore throat", "ghas dukhi": "Sore throat",
    "khaj": "Itching", "खाज": "Itching",
    "aag": "Burning sensation", "dah": "Burning sensation", "दाह": "Burning sensation",
    "shvas": "Breathlessness", "श्वास": "Breathlessness",
    "tras": "Discomfort", "त्रास": "Discomfort",
    "baddhi": "Constipation",
    "payat jaaate": "Diarrhea",
    "thandi vaaje": "Chills",
    "ghamat": "Sweating",
    "zop nahi": "Insomnia",

    // Gujarati
    "tav": "Fever", "taav": "Fever",
    "ઉધરસ": "Cough", "udhras": "Cough",
    "ubaki": "Vomiting",
    "mathanodard": "Headache", "mathano dard": "Headache",
    "petno dard": "Stomach pain",
    "thakaan": "Fatigue",
    "chakkar aave": "Dizziness",
};

function extractSymptomsRealTime(text: string): string[] {
    // Normalize Unicode so Devanagari from Speech API matches our keywords
    const norm = text.normalize("NFKC");
    const lower = norm.toLowerCase();
    const found = new Set<string>();

    // 1) Full-text substring check (catches multi-word keywords like "chest pain")
    for (const [kw, name] of Object.entries(SYMPTOM_MAP)) {
        const kNorm = kw.normalize("NFKC");
        if (lower.includes(kNorm.toLowerCase()) || norm.includes(kNorm)) {
            found.add(name);
        }
    }

    // 2) Word-by-word token check (catches individual Devanagari words)
    const words = norm.split(/[\s,।\.\?\!]+/).filter(Boolean);
    for (const word of words) {
        const wLow = word.toLowerCase();
        for (const [kw, name] of Object.entries(SYMPTOM_MAP)) {
            const kNorm = kw.normalize("NFKC");
            if (wLow === kNorm.toLowerCase() || word === kNorm) {
                found.add(name);
            }
        }
    }

    return Array.from(found);
}

function detectUrgencyRealTime(text: string): { level: string; color: string; bg: string } {
    const lower = text.toLowerCase();
    const emergency = ["emergency", "critical", "unconscious", "collapse", "heart attack", "stroke", "chest pain", "cannot breathe", "saans nahi", "shvas ghusmato"];
    const high = ["severe", "very bad", "unbearable", "high fever", "breathless", "very painful", "khup dukhtay", "bahut dard", "bohot zyada"];
    if (emergency.some(w => lower.includes(w))) return { level: "EMERGENCY", color: "#dc2626", bg: "#fef2f2" };
    if (high.some(w => lower.includes(w))) return { level: "HIGH", color: "#d97706", bg: "#fffbeb" };
    return { level: "MEDIUM", color: "#2563eb", bg: "#eff6ff" };
}

// ── Constants ─────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" ? "http://localhost:8000" : "");

const SPEAKER_STYLES = {
    Doctor: { bg: "#eff6ff", border: "#bfdbfe", dot: "#2563eb", label: "#1d4ed8", text: "#1e3a5f", badge: "#dbeafe" },
    Patient: { bg: "#f0fdf4", border: "#bbf7d0", dot: "#16a34a", label: "#15803d", text: "#14532d", badge: "#dcfce7" },
    Attendant: { bg: "#fef9ee", border: "#fed7aa", dot: "#d97706", label: "#b45309", text: "#78350f", badge: "#fef3c7" },
};

const LANGUAGE_OPTIONS = [
    { code: "mr-IN", label: "🇮🇳 Marathi" },
    { code: "hi-IN", label: "🇮🇳 Hindi" },
    { code: "en-IN", label: "🇮🇳 English (India)" },
    { code: "gu-IN", label: "Gujarati" },
    { code: "ta-IN", label: "Tamil" },
    { code: "te-IN", label: "Telugu" },
    { code: "kn-IN", label: "Kannada" },
    { code: "bn-IN", label: "Bengali" },
    { code: "pa-IN", label: "Punjabi" },
    { code: "ml-IN", label: "Malayalam" },
    { code: "en-US", label: "English (US)" },
];

const SESSION_KEY = "smart_emr_sessions";

declare global {
    interface Window { webkitSpeechRecognition: any; SpeechRecognition: any; }
}

const saveLocal = (session: object) => {
    try {
        const ex = JSON.parse(localStorage.getItem(SESSION_KEY) || "[]");
        localStorage.setItem(SESSION_KEY, JSON.stringify([session, ...ex].slice(0, 20)));
    } catch { }
};

const genId = () => `SES-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
const fmt = (s: number) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

// ── Sub-components ────────────────────────────────────────
const SpeakerBadge = ({ speaker }: { speaker: keyof typeof SPEAKER_STYLES }) => {
    const s = SPEAKER_STYLES[speaker];
    return <span style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase" as const, letterSpacing: "0.08em", padding: "2px 7px", borderRadius: 20, background: s.badge, color: s.label, border: `1px solid ${s.border}` }}>{speaker}</span>;
};

const SegmentCard = ({ seg }: { seg: SpeakerSegment }) => {
    const s = SPEAKER_STYLES[seg.speaker] || SPEAKER_STYLES.Doctor;
    return (
        <div style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, background: s.bg, border: `1px solid ${s.border}`, marginBottom: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: s.dot, marginTop: 5, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 4 }}>
                    <SpeakerBadge speaker={seg.speaker} />
                    <span style={{ fontSize: 10, color: "#9ca3af" }}>{seg.language}</span>
                    {seg.is_code_switched && <span style={{ fontSize: 9, color: "#d97706", fontWeight: 700 }}>⚡ MIXED</span>}
                </div>
                <p style={{ fontSize: 13, color: s.text, lineHeight: 1.55, margin: 0 }}>{seg.original_text}</p>
                {seg.english_text && seg.english_text !== seg.original_text && (
                    <p style={{ fontSize: 11, color: "#6b7280", fontStyle: "italic", margin: "4px 0 0" }}>→ {seg.english_text}</p>
                )}
            </div>
        </div>
    );
};

const SectionHeader = ({ icon, title, badge, expanded, onToggle }: { icon: React.ReactNode; title: string; badge?: string; expanded: boolean; onToggle: () => void }) => (
    <button onClick={onToggle} style={{ width: "100%", background: "none", border: "none", padding: "13px 16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {icon}
            <span style={{ fontSize: 13, fontWeight: 700, color: "#111827" }}>{title}</span>
            {badge && <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 20, background: "#f3f4f6", color: "#374151", fontWeight: 700 }}>{badge}</span>}
        </div>
        {expanded ? <ChevronUp style={{ width: 14, height: 14, color: "#9ca3af" }} /> : <ChevronDown style={{ width: 14, height: 14, color: "#9ca3af" }} />}
    </button>
);

// ── MAIN COMPONENT ────────────────────────────────────────
const ConversationPanel = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [duration, setDuration] = useState(0);
    const [finalTranscripts, setFinalTranscripts] = useState<string[]>([]);
    const [interimText, setInterimText] = useState("");
    const [mode, setMode] = useState<"record" | "manual">("record");
    const [manualText, setManualText] = useState("");
    const [sessionId, setSessionId] = useState("");
    const [selectedLang, setSelectedLang] = useState("mr-IN");

    // Real-time extraction — no API needed
    const [liveSymptoms, setLiveSymptoms] = useState<string[]>([]);
    const [urgency, setUrgency] = useState<{ level: string; color: string; bg: string }>({ level: "MEDIUM", color: "#2563eb", bg: "#eff6ff" });
    const [flashSymptom, setFlashSymptom] = useState<string | null>(null);

    // Full AI analysis (on demand)
    const [isProcessing, setIsProcessing] = useState(false);
    const [result, setResult] = useState<ProcessingResult | null>(null);
    const [isSaved, setIsSaved] = useState(false);
    const [summaryLang, setSummaryLang] = useState<"english" | "hindi" | "marathi">("english");
    const [sections, setSections] = useState({ speakers: true, highlights: true, medications: false, tests: false, summary: true });

    const recognitionRef = useRef<any>(null);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const startTimeRef = useRef<number>(0);
    const prevSymptomsRef = useRef<Set<string>>(new Set());

    const speechSupported = typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

    const toggle = (k: keyof typeof sections) => setSections(p => ({ ...p, [k]: !p[k] }));
    const copy = (t: string) => navigator.clipboard.writeText(t);
    const fullTranscript = finalTranscripts.join(" ");

    // ── Run instant extraction on any text ──
    const runInstantExtraction = useCallback((text: string) => {
        const symptoms = extractSymptomsRealTime(text);
        const urg = detectUrgencyRealTime(text);

        // Flash animation for newly detected symptom
        const newOne = symptoms.find(s => !prevSymptomsRef.current.has(s));
        if (newOne) {
            setFlashSymptom(newOne);
            setTimeout(() => setFlashSymptom(null), 1200);
            prevSymptomsRef.current = new Set(symptoms);
        }

        setLiveSymptoms(symptoms);
        setUrgency(urg);
    }, []);

    // ── START RECORDING ───────────────────────────────────
    const startRecording = useCallback(() => {
        if (!speechSupported) { alert("Requires Chrome or Edge browser."); return; }

        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        const rec = new SR();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = selectedLang;
        rec.maxAlternatives = 1;

        rec.onresult = (event: any) => {
            let interim = "";
            let newFinal = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const t = event.results[i][0].transcript;
                if (event.results[i].isFinal) { newFinal += t.trim() + " "; setInterimText(""); }
                else { interim += t; }
            }
            if (newFinal) {
                setFinalTranscripts(prev => {
                    const updated = [...prev, newFinal.trim()];
                    runInstantExtraction(updated.join(" "));
                    return updated;
                });
            }
            if (interim) {
                setInterimText(interim);
                setFinalTranscripts(prev => { runInstantExtraction(prev.join(" ") + " " + interim); return prev; });
            }
        };

        rec.onerror = (event: any) => {
            if (event.error === "no-speech") { try { rec.stop(); } catch { } setTimeout(() => { try { rec.start(); } catch { } }, 100); }
            if (event.error === "not-allowed") { alert("Microphone denied."); setIsRecording(false); if (timerRef.current) clearInterval(timerRef.current); }
        };

        rec.onend = () => { if (recognitionRef.current) try { rec.start(); } catch { } };

        try {
            rec.start();
            recognitionRef.current = rec;
            const id = genId();
            setSessionId(id);
            setFinalTranscripts([]);
            setInterimText("");
            setLiveSymptoms([]);
            setResult(null);
            setIsSaved(false);
            prevSymptomsRef.current = new Set();
            startTimeRef.current = Date.now();
            setIsRecording(true);
            setDuration(0);
            timerRef.current = setInterval(() => setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000)), 500);
        } catch (e: any) { alert(`Could not start: ${e.message}`); }
    }, [speechSupported, selectedLang, runInstantExtraction]);

    // ── STOP RECORDING ───────────────────────────────────
    const stopRecording = useCallback(() => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (recognitionRef.current) { const r = recognitionRef.current; recognitionRef.current = null; try { r.stop(); } catch { } }
        setIsRecording(false);
        setInterimText("");
        const t = finalTranscripts.join(" ");
        if (t.trim()) saveLocal({ session_id: sessionId, recorded_at: new Date().toISOString(), duration: Math.floor((Date.now() - startTimeRef.current) / 1000), raw_transcript: t, live_symptoms: liveSymptoms, analysis: null, emr_ready: false });
    }, [sessionId, finalTranscripts, liveSymptoms]);

    // ── FULL AI ANALYSIS ─────────────────────────────────
    const processTranscript = async () => {
        const transcript = mode === "record" ? finalTranscripts.join(" ") : manualText.trim();
        if (!transcript) { alert("No transcript to process."); return; }
        if (mode === "manual") runInstantExtraction(transcript);
        setIsProcessing(true);
        try {
            const res = await fetch(`${API_BASE}/api/process-transcript`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session_id: sessionId, transcript, tokens: [] }),
            });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
            const data: ProcessingResult = await res.json();
            // Merge live-detected symptoms into AI results (no duplicates)
            if (data.medical_highlights && liveSymptoms.length > 0) {
                const aiSymptoms = data.medical_highlights.symptoms || [];
                const merged = new Set([...liveSymptoms, ...aiSymptoms]);
                data.medical_highlights.symptoms = Array.from(merged);
            }
            setResult(data);
            saveLocal({ session_id: sessionId, recorded_at: new Date().toISOString(), raw_transcript: transcript, live_symptoms: liveSymptoms, analysis: data, emr_ready: true });
            await fetch(`${API_BASE}/api/save-emr`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: sessionId, analysis: data }) }).catch(() => { });
            setIsSaved(true);
        } catch (e: any) { alert(`Processing failed: ${e.message}`); }
        finally { setIsProcessing(false); }
    };

    const exportSession = () => {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "[]")[0];
        if (!s) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
        a.download = `emr-${s.session_id}.json`;
        a.click();
    };

    const showSidebar = isRecording || liveSymptoms.length > 0 || (mode === "manual" && manualText.length > 20);

    // ── RENDER ────────────────────────────────────────────
    return (
        <div style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
                @keyframes slideIn { from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)} }
                @keyframes blink { 0%,100%{opacity:1}50%{opacity:0} }
                @keyframes pulseRed { 0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.4;transform:scale(0.8)} }
                @keyframes spin { from{transform:rotate(0)}to{transform:rotate(360deg)} }
                @keyframes popIn { 0%{transform:scale(0.8);background:#fde047}50%{transform:scale(1.08);background:#fef08a}100%{transform:scale(1);background:#fef3c7} }
                .card{background:#fff;border:1px solid #e5e7eb;border-radius:13px;overflow:hidden}
                .symptom-new{animation:popIn 1s ease-out}
            `}</style>

            <div style={{ display: "grid", gridTemplateColumns: showSidebar ? "1fr 250px" : "1fr", gap: 14, alignItems: "start" }}>

                {/* ── LEFT: RECORDING + RESULTS ── */}
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

                    {/* Recording card */}
                    <div className="card">
                        {/* Header */}
                        <div style={{ background: "linear-gradient(135deg,#0f172a,#1e1b4b)", padding: "14px 18px" }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(124,58,237,0.25)", border: "1px solid rgba(124,58,237,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                        <Mic style={{ width: 17, height: 17, color: "#a78bfa" }} />
                                    </div>
                                    <div>
                                        <h2 style={{ fontSize: 14, fontWeight: 700, color: "#fff", margin: 0 }}>Live Consultation Recorder</h2>
                                        <p style={{ fontSize: 10, color: "#94a3b8", margin: 0 }}>Multilingual · Instant symptom detection · Gemini AI analysis</p>
                                    </div>
                                </div>
                                <div style={{ display: "flex", gap: 2, background: "rgba(255,255,255,0.08)", borderRadius: 7, padding: 2 }}>
                                    {(["record", "manual"] as const).map(m => (
                                        <button key={m} onClick={() => setMode(m)} style={{ padding: "4px 12px", borderRadius: 5, fontSize: 11, fontWeight: 600, background: mode === m ? "rgba(124,58,237,0.5)" : "transparent", color: mode === m ? "#fff" : "#94a3b8", border: "none", cursor: "pointer" }}>
                                            {m === "record" ? "🎙 Voice" : "✏️ Manual"}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
                            {mode === "record" ? (
                                <>
                                    {/* Controls */}
                                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" as const }}>
                                        {!isRecording ? (
                                            <>
                                                <select value={selectedLang} onChange={e => setSelectedLang(e.target.value)} style={{ padding: "7px 10px", borderRadius: 7, fontSize: 12, border: "1px solid #e5e7eb", background: "#f9fafb", color: "#374151", cursor: "pointer", fontWeight: 500 }}>
                                                    {LANGUAGE_OPTIONS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                                                </select>
                                                <button onClick={startRecording} style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 20px", borderRadius: 9, background: "linear-gradient(135deg,#7c3aed,#4f46e5)", color: "#fff", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, boxShadow: "0 4px 14px rgba(124,58,237,0.3)" }}>
                                                    <Mic style={{ width: 15, height: 15 }} /> Start Recording
                                                </button>
                                            </>
                                        ) : (
                                            <button onClick={stopRecording} style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 20px", borderRadius: 9, background: "linear-gradient(135deg,#dc2626,#b91c1c)", color: "#fff", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, boxShadow: "0 4px 14px rgba(220,38,38,0.3)" }}>
                                                <Square style={{ width: 13, height: 13 }} /> Stop Recording
                                            </button>
                                        )}
                                        {isRecording && (
                                            <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 12px", background: "#fef2f2", borderRadius: 20, border: "1px solid #fecaca" }}>
                                                <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#dc2626", animation: "pulseRed 1.2s infinite" }} />
                                                <span style={{ fontSize: 13, fontWeight: 700, color: "#dc2626", fontFamily: "'DM Mono', monospace" }}>{fmt(duration)}</span>
                                                <Volume2 style={{ width: 11, height: 11, color: "#dc2626" }} />
                                            </div>
                                        )}
                                        {!speechSupported && <span style={{ fontSize: 11, color: "#dc2626", fontWeight: 600 }}>⚠️ Requires Chrome or Edge</span>}
                                    </div>

                                    {/* Live transcript */}
                                    <div style={{ background: "#fafafa", border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, minHeight: 90, maxHeight: 200, overflowY: "auto" as const, fontFamily: "'DM Mono', monospace", fontSize: 13, lineHeight: 1.6 }}>
                                        {finalTranscripts.length === 0 && !interimText && (
                                            <p style={{ color: "#d1d5db", textAlign: "center" as const, margin: "16px 0", fontSize: 12 }}>
                                                🎙️ Speak in Marathi, Hindi, English or mix freely...
                                            </p>
                                        )}
                                        <span style={{ color: "#374151" }}>{fullTranscript}{fullTranscript && interimText ? " " : ""}</span>
                                        {interimText && (
                                            <span style={{ color: "#7c3aed", fontStyle: "italic" }}>
                                                {interimText}<span style={{ animation: "blink 1s infinite", display: "inline-block", marginLeft: 1 }}>|</span>
                                            </span>
                                        )}
                                    </div>

                                    {(isRecording || finalTranscripts.length > 0) && (
                                        <div style={{ display: "flex", gap: 14, padding: "6px 10px", background: "#f9fafb", borderRadius: 7 }}>
                                            <span style={{ fontSize: 11, color: "#6b7280", display: "flex", alignItems: "center", gap: 3 }}>
                                                <Activity style={{ width: 11, height: 11 }} /> {fullTranscript.split(/\s+/).filter(Boolean).length} words
                                            </span>
                                            <span style={{ fontSize: 11, color: "#6b7280", display: "flex", alignItems: "center", gap: 3 }}>
                                                <Clock style={{ width: 11, height: 11 }} /> {fmt(duration)}
                                            </span>
                                            {liveSymptoms.length > 0 && (
                                                <span style={{ fontSize: 11, color: "#7c3aed", display: "flex", alignItems: "center", gap: 3, fontWeight: 600 }}>
                                                    <Zap style={{ width: 11, height: 11 }} /> {liveSymptoms.length} symptoms detected
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                                    <textarea
                                        value={manualText}
                                        onChange={e => { setManualText(e.target.value); runInstantExtraction(e.target.value); }}
                                        placeholder={"Paste consultation transcript in any language...\n\nExample:\nDoctor: Kasa watato tumhala?\nPatient: Doctor, mala 3 din pasun ताप ahe, डोकेदुखी pan ahe.\nDoctor: Kahi allergy ahe ka?\nPatient: Haan, penicillin la allergy ahe."}
                                        style={{ width: "100%", minHeight: 160, padding: 12, fontSize: 13, background: "#fafafa", border: "1px solid #e5e7eb", borderRadius: 9, lineHeight: 1.6, fontFamily: "'DM Mono', monospace", resize: "vertical" as const, boxSizing: "border-box" as const }}
                                    />
                                    <p style={{ fontSize: 11, color: "#9ca3af", margin: 0, display: "flex", alignItems: "center", gap: 4 }}>
                                        <Globe style={{ width: 11, height: 11 }} /> Symptoms detected as you type · Marathi · Hindi · English · Mixed
                                    </p>
                                </div>
                            )}

                            {/* Analyze button */}
                            <div style={{ display: "flex", gap: 10 }}>
                                <button
                                    onClick={processTranscript}
                                    disabled={isProcessing || isRecording || (mode === "record" ? finalTranscripts.length === 0 : !manualText.trim())}
                                    style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 20px", borderRadius: 9, fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer", background: (isProcessing || (mode === "record" ? finalTranscripts.length === 0 : !manualText.trim())) ? "#e5e7eb" : "linear-gradient(135deg,#7c3aed,#2563eb)", color: (isProcessing || (mode === "record" ? finalTranscripts.length === 0 : !manualText.trim())) ? "#9ca3af" : "#fff", boxShadow: "0 4px 14px rgba(124,58,237,0.15)" }}>
                                    {isProcessing
                                        ? <><Loader2 style={{ width: 15, height: 15, animation: "spin 1s linear infinite" }} /> Running Gemini AI...</>
                                        : <><Stethoscope style={{ width: 15, height: 15 }} /> Full Analysis — Speakers + Medical</>}
                                </button>
                                {isSaved && (
                                    <button onClick={exportSession} style={{ padding: "12px 14px", borderRadius: 9, background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#16a34a", cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600 }}>
                                        <Download style={{ width: 14, height: 14 }} /> Export
                                    </button>
                                )}
                            </div>

                            {isSaved && (
                                <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "7px 12px", borderRadius: 7, background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                                    <Save style={{ width: 13, height: 13, color: "#16a34a" }} />
                                    <span style={{ fontSize: 11, color: "#15803d", fontWeight: 500 }}>Saved to localStorage + MongoDB · EMR ready</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── FULL ANALYSIS RESULTS ── */}
                    {result && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12, animation: "slideIn 300ms ease-out" }}>

                            {/* Speaker stats */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
                                {[
                                    { role: "Doctor", count: result.speaker_stats.doctor_turns, color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
                                    { role: "Patient", count: result.speaker_stats.patient_turns, color: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" },
                                    { role: "Attendant", count: result.speaker_stats.attendant_turns, color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
                                ].map(s => (
                                    <div key={s.role} style={{ padding: "10px 14px", borderRadius: 11, background: s.bg, border: `1px solid ${s.border}`, textAlign: "center" as const }}>
                                        <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.count}</div>
                                        <div style={{ fontSize: 10, color: s.color, fontWeight: 600, opacity: 0.8 }}>{s.role} turns</div>
                                    </div>
                                ))}
                            </div>

                            {/* Speaker segments */}
                            <div className="card">
                                <SectionHeader icon={<Stethoscope style={{ width: 14, height: 14, color: "#7c3aed" }} />} title="Speaker Diarization" badge={`${result.speaker_segments.length} turns`} expanded={sections.speakers} onToggle={() => toggle("speakers")} />
                                {sections.speakers && (
                                    <div style={{ padding: "0 14px 12px", maxHeight: 360, overflowY: "auto" as const }}>
                                        {result.speaker_segments.map(seg => <SegmentCard key={seg.id} seg={seg} />)}
                                    </div>
                                )}
                            </div>

                            {/* Medical highlights */}
                            <div className="card">
                                <SectionHeader icon={<Stethoscope style={{ width: 14, height: 14, color: "#2563eb" }} />} title="Full Medical Highlights (AI)" expanded={sections.highlights} onToggle={() => toggle("highlights")} />
                                {sections.highlights && (
                                    <div style={{ padding: "0 14px 12px", display: "flex", flexDirection: "column", gap: 12 }}>
                                        {result.medical_highlights?.chief_complaint && (
                                            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 9, padding: 11 }}>
                                                <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, color: "#dc2626", margin: "0 0 4px" }}>Chief Complaint</p>
                                                <p style={{ fontSize: 13, fontWeight: 600, color: "#7f1d1d", margin: 0 }}>{result.medical_highlights.chief_complaint}</p>
                                            </div>
                                        )}
                                        {result.medical_highlights?.symptoms?.length > 0 && (
                                            <div>
                                                <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, color: "#6b7280", margin: "0 0 7px" }}>All Symptoms</p>
                                                <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 5 }}>
                                                    {result.medical_highlights.symptoms.map((s, i) => (
                                                        <span key={i} style={{ padding: "4px 10px", borderRadius: 20, background: "#fef3c7", color: "#92400e", fontSize: 11, fontWeight: 600 }}>{s}</span>
                                                    ))}
                                                </div>
                                                {result.medical_highlights.symptom_duration && (
                                                    <p style={{ fontSize: 11, color: "#6b7280", margin: "5px 0 0", display: "flex", alignItems: "center", gap: 3 }}>
                                                        <Clock style={{ width: 10, height: 10 }} /> {result.medical_highlights.symptom_duration}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                        {result.medical_highlights?.allergies_mentioned?.length > 0 && (
                                            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 5 }}>
                                                {result.medical_highlights.allergies_mentioned.map((a, i) => (
                                                    <span key={i} style={{ padding: "4px 10px", borderRadius: 20, background: "#fef2f2", color: "#dc2626", fontSize: 11, fontWeight: 600, border: "1px solid #fecaca" }}>⚠ {a}</span>
                                                ))}
                                            </div>
                                        )}
                                        {result.medical_highlights?.diagnosis_mentioned && (
                                            <div style={{ background: "#f5f3ff", border: "1px solid #e9d5ff", borderRadius: 9, padding: 11 }}>
                                                <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, color: "#7c3aed", margin: "0 0 4px" }}>Diagnosis</p>
                                                <p style={{ fontSize: 13, fontWeight: 600, color: "#4c1d95", margin: 0 }}>{result.medical_highlights.diagnosis_mentioned}</p>
                                            </div>
                                        )}
                                        {result.medical_highlights?.key_highlights?.length > 0 && (
                                            <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 9, padding: 11 }}>
                                                <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, color: "#2563eb", margin: "0 0 7px" }}>Key Points</p>
                                                {result.medical_highlights.key_highlights.map((h, i) => (
                                                    <div key={i} style={{ display: "flex", gap: 7, marginBottom: 4 }}>
                                                        <CheckCircle style={{ width: 12, height: 12, color: "#2563eb", flexShrink: 0, marginTop: 1 }} />
                                                        <span style={{ fontSize: 12, color: "#1e3a5f" }}>{h}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Medications + Tests */}
                            {(result.medical_highlights?.medications_prescribed?.length > 0 || result.medical_highlights?.tests_ordered?.length > 0) && (
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                    <div className="card">
                                        <SectionHeader icon={<Pill style={{ width: 13, height: 13, color: "#16a34a" }} />} title="Medications" expanded={sections.medications} onToggle={() => toggle("medications")} />
                                        {sections.medications && (
                                            <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                                                {result.medical_highlights.medications_prescribed?.map((med, i) => (
                                                    <div key={i} style={{ padding: 9, borderRadius: 7, background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
                                                        <p style={{ fontWeight: 700, fontSize: 12, color: "#15803d", margin: "0 0 2px" }}>{med.name}</p>
                                                        <p style={{ fontSize: 11, color: "#6b7280", margin: 0 }}>{[med.dosage, med.frequency, med.duration].filter(Boolean).join(" · ")}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="card">
                                        <SectionHeader icon={<FlaskConical style={{ width: 13, height: 13, color: "#d97706" }} />} title="Tests" badge={String(result.medical_highlights.tests_ordered?.length || 0)} expanded={sections.tests} onToggle={() => toggle("tests")} />
                                        {sections.tests && (
                                            <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                                                {result.medical_highlights.tests_ordered?.map((t, i) => (
                                                    <div key={i} style={{ padding: 9, borderRadius: 7, background: "#fffbeb", border: "1px solid #fef3c7" }}>
                                                        <p style={{ fontWeight: 700, fontSize: 12, color: "#92400e", margin: "0 0 2px" }}>{t.test_name}</p>
                                                        {t.instructions && <p style={{ fontSize: 11, color: "#6b7280", margin: 0 }}>{t.instructions}</p>}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Patient Summary */}
                            <div className="card">
                                <SectionHeader icon={<FileText style={{ width: 14, height: 14, color: "#d97706" }} />} title="Patient Summary" expanded={sections.summary} onToggle={() => toggle("summary")} />
                                {sections.summary && (
                                    <div style={{ padding: "0 14px 12px", display: "flex", flexDirection: "column", gap: 10 }}>
                                        <div style={{ display: "flex", gap: 3, background: "#f3f4f6", borderRadius: 7, padding: 3 }}>
                                            {(["english", "hindi", "marathi"] as const).map(lang => (
                                                <button key={lang} onClick={() => setSummaryLang(lang)} style={{ flex: 1, padding: "5px 8px", borderRadius: 5, fontSize: 10, fontWeight: 600, background: summaryLang === lang ? "#fff" : "transparent", color: summaryLang === lang ? "#7c3aed" : "#6b7280", border: summaryLang === lang ? "1px solid #e5e7eb" : "1px solid transparent", cursor: "pointer" }}>
                                                    {lang === "english" ? "🇬🇧 EN" : lang === "hindi" ? "🇮🇳 HI" : "🏳️ MR"}
                                                </button>
                                            ))}
                                        </div>
                                        <div style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 9, padding: 12 }}>
                                            <p style={{ fontSize: 13, color: "#374151", lineHeight: 1.7, margin: 0 }}>{result.patient_summary[summaryLang] || "Not available."}</p>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 9, background: "linear-gradient(135deg,#f0fdf4,#eff6ff)", border: "1px solid #bbf7d0" }}>
                                            <CheckCircle style={{ width: 15, height: 15, color: "#16a34a", flexShrink: 0 }} />
                                            <p style={{ fontSize: 11, fontWeight: 600, color: "#15803d", margin: 0 }}>EMR-ready · Saved to localStorage + MongoDB</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── RIGHT: LIVE SYMPTOM SIDEBAR ── */}
                {showSidebar && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, position: "sticky" as const, top: 16 }}>

                        {/* Urgency */}
                        <div style={{ padding: "11px 14px", borderRadius: 11, background: urgency.bg, border: `2px solid ${urgency.color}40`, display: "flex", alignItems: "center", gap: 9 }}>
                            <AlertTriangle style={{ width: 17, height: 17, color: urgency.color, flexShrink: 0 }} />
                            <div>
                                <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, color: "#9ca3af", margin: 0 }}>Urgency Level</p>
                                <p style={{ fontSize: 15, fontWeight: 800, color: urgency.color, margin: 0 }}>{urgency.level}</p>
                            </div>
                        </div>

                        {/* Live symptoms */}
                        <div className="card">
                            <div style={{ padding: "10px 14px", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: 7 }}>
                                <Zap style={{ width: 13, height: 13, color: "#7c3aed" }} />
                                <span style={{ fontSize: 12, fontWeight: 700, color: "#111827" }}>Live Symptoms</span>
                                <span style={{ marginLeft: "auto", fontSize: 10, padding: "1px 7px", borderRadius: 20, background: "#f5f3ff", color: "#7c3aed", fontWeight: 700 }}>{liveSymptoms.length}</span>
                            </div>
                            <div style={{ padding: 12, minHeight: 70 }}>
                                {liveSymptoms.length === 0 ? (
                                    <p style={{ fontSize: 11, color: "#d1d5db", textAlign: "center" as const, margin: "10px 0" }}>
                                        Symptoms appear instantly as patient speaks...
                                    </p>
                                ) : (
                                    <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6 }}>
                                        {liveSymptoms.map(s => (
                                            <span key={s} className={flashSymptom === s ? "symptom-new" : ""} style={{ padding: "5px 10px", borderRadius: 20, background: "#fef3c7", color: "#92400e", fontSize: 11, fontWeight: 700, border: "1px solid #fde68a" }}>
                                                {s}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Copy symptoms button */}
                        {liveSymptoms.length > 0 && (
                            <button onClick={() => copy(liveSymptoms.join(", "))} style={{ padding: "8px 12px", borderRadius: 8, background: "#fff", border: "1px solid #e5e7eb", color: "#374151", cursor: "pointer", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
                                <ClipboardCopy style={{ width: 12, height: 12 }} /> Copy symptoms list
                            </button>
                        )}

                        {/* Hint box */}
                        <div style={{ padding: "9px 12px", borderRadius: 9, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                            <p style={{ fontSize: 10, color: "#64748b", margin: 0, lineHeight: 1.6 }}>
                                ⚡ <strong>Instant</strong> — detects from any language, no API call needed<br /><br />
                                🤖 <strong>Full Analysis</strong> — runs Gemini AI for speaker roles, complete medical report
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ConversationPanel;