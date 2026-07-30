/**
 * MedicalExtractionsEditor.tsx
 * Phase 2 of the Doctor AI Analysis pipeline.
 * Shows the Gemini-extracted medical entities after Pipeline 1.
 * Doctor can review, edit, add, or remove any entity before running Pipeline 2.
 */

import { useState } from "react";
import {
  CheckCircle, XCircle, Plus, Brain, Pill,
  TestTube2, User, Globe, ChevronDown, ChevronUp, AlertTriangle
} from "lucide-react";


interface SpeakerSegment {
  id: number;
  speaker: "Doctor" | "Patient" | "Attendant";
  original_text: string;
  english_text: string;
  language: string;
  is_code_switched?: boolean;
}

interface MedicalHighlights {
  chief_complaint?: string;
  symptoms?: string[];
  symptom_duration?: string;
  current_medications?: string[];
  tests_ordered?: Array<{ test_name: string; test_type?: string; instructions?: string }>;
  diagnosis_mentioned?: string;
  medications_prescribed?: Array<{ name: string; dosage?: string; frequency?: string }>;
  doctor_instructions?: string[];
  key_highlights?: string[];
  patient_summary?: string;
  vitals_mentioned?: Record<string, string>;
  allergies_mentioned?: string[];
}

interface ProcessingResult {
  session_info?: {
    primary_language?: string;
    all_languages_detected?: string[];
    has_code_switching?: boolean;
  };
  speaker_segments?: SpeakerSegment[];
  transcripts?: { original?: string; english?: string };
  medical_highlights?: MedicalHighlights;
  extracted_info?: {
    symptoms?: string;
    age?: number | null;
    gender?: string | null;
    medicalHistory?: string | null;
    currentMedications?: string | null;
    urgency?: string;
  };
  patient_summary?: { english?: string; hindi?: string; marathi?: string };
}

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

interface Props {
  result: ProcessingResult;
  transcript: string;
  onConfirm: (data: ConfirmedData) => void;
  onReset: () => void;
}

const SPEAKER_COLORS = {
  Doctor: { bg: "rgba(37,99,235,0.08)", border: "rgba(37,99,235,0.2)", dot: "#2563eb", text: "#1e3a8a", label: "#2563eb" },
  Patient: { bg: "rgba(22,163,74,0.08)", border: "rgba(22,163,74,0.2)", dot: "#16a34a", text: "#14532d", label: "#16a34a" },
  Attendant: { bg: "rgba(217,119,6,0.08)", border: "rgba(217,119,6,0.2)", dot: "#d97706", text: "#78350f", label: "#d97706" },
};

function EditableBadgeList({ label, icon, items, accentColor, onUpdate }: {
  label: string; icon: React.ReactNode; items: string[];
  accentColor: string; onUpdate: (items: string[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState("");

  return (
    <div style={{
      background: "#f8fafc", borderRadius: 12, padding: 16,
      border: `1px solid rgba(${accentColor},0.2)`,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {icon}
          <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {label}
          </span>
          <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 10, background: `rgba(${accentColor},0.15)`, color: `rgb(${accentColor})`, fontWeight: 700 }}>
            {items.length}
          </span>
        </div>
        <button
          onClick={() => setAdding(true)}
          style={{
            display: "flex", alignItems: "center", gap: 4, padding: "3px 8px",
            borderRadius: 8, border: `1px solid rgba(${accentColor},0.3)`,
            background: `rgba(${accentColor},0.1)`, color: `rgb(${accentColor})`,
            fontSize: 11, fontWeight: 600, cursor: "pointer",
          }}
        >
          <Plus style={{ width: 10, height: 10 }} /> Add
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {items.map((item, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", gap: 5, padding: "4px 10px",
            borderRadius: 20, border: `1px solid rgba(${accentColor},0.25)`,
            background: `rgba(${accentColor},0.08)`,
          }}>
            <span style={{ fontSize: 12, color: "#1e293b", fontWeight: 500 }}>{item}</span>
            <button
              onClick={() => onUpdate(items.filter((_, j) => j !== i))}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}
            >
              <XCircle style={{ width: 12, height: 12, color: "#64748b" }} />
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <span style={{ fontSize: 12, color: "#94a3b8", fontStyle: "italic" }}>None detected — add manually</span>
        )}
      </div>
      {adding && (
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          <input
            autoFocus
            value={newItem}
            onChange={e => setNewItem(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && newItem.trim()) {
                onUpdate([...items, newItem.trim()]);
                setNewItem(""); setAdding(false);
              }
              if (e.key === "Escape") { setAdding(false); setNewItem(""); }
            }}
            placeholder={`Add ${label.toLowerCase()}...`}
            style={{
              flex: 1, padding: "6px 10px", borderRadius: 8, fontSize: 12,
              background: "#ffffff", border: `1px solid rgba(${accentColor},0.35)`,
              color: "#0f172a", outline: "none",
            }}
          />
          <button
            onClick={() => { if (newItem.trim()) { onUpdate([...items, newItem.trim()]); setNewItem(""); } setAdding(false); }}
            style={{ padding: "6px 12px", borderRadius: 8, background: `rgba(${accentColor},0.2)`, border: `1px solid rgba(${accentColor},0.4)`, color: `rgb(${accentColor})`, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
          >Add</button>
        </div>
      )}
    </div>
  );
}

export default function MedicalExtractionsEditor({ result, transcript, onConfirm, onReset }: Props) {
  const mh = result.medical_highlights || {};
  const ei = result.extracted_info || {};
  const si = result.session_info || {};

  const [symptoms, setSymptoms] = useState<string[]>(mh.symptoms || []);
  const [medications, setMedications] = useState<string[]>(
    (mh.current_medications || []).concat(
      (mh.medications_prescribed || []).map(m => m.name || "")
    ).filter(Boolean)
  );
  const [tests, setTests] = useState<string[]>(
    (mh.tests_ordered || []).map(t => t.test_name || "")
  );
  const [diagnosisMentioned, setDiagnosisMentioned] = useState(mh.diagnosis_mentioned || "");
  const [chiefComplaint, setChiefComplaint] = useState(mh.chief_complaint || ei.symptoms || "");
  const [medHistory, setMedHistory] = useState(ei.medicalHistory || "");
  const [urgency, setUrgency] = useState(ei.urgency || "moderate");
  const [doctorNotes, setDoctorNotes] = useState((mh.doctor_instructions || []).join("; "));
  const [showTranscript, setShowTranscript] = useState(false);
  const [showSegments, setShowSegments] = useState(true);

  const segments = result.speaker_segments || [];
  const allLangs = si.all_languages_detected || [];

  const handleConfirm = () => {
    onConfirm({
      symptoms,
      medications,
      diagnosis_mentioned: diagnosisMentioned,
      tests,
      age: ei.age ?? null,
      gender: ei.gender ?? null,
      medicalHistory: medHistory,
      currentMedications: medications.join(", "),
      urgency,
      chiefComplaint,
      doctorInstructions: doctorNotes ? doctorNotes.split(";").map(s => s.trim()).filter(Boolean) : [],
      transcript,
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header Banner */}
      <div style={{
        background: "linear-gradient(135deg, rgba(16,185,129,0.05), rgba(37,99,235,0.05))",
        borderRadius: 16, padding: "16px 20px",
        border: "1px solid rgba(16,185,129,0.2)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: "50%",
            background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <CheckCircle style={{ width: 20, height: 20, color: "#10b981" }} />
          </div>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: 0 }}>
              Pipeline 1 Complete
            </h3>
            <p style={{ fontSize: 11, color: "#475569", margin: "2px 0 0" }}>
              Gemini AI extracted the entities below. Review & correct before running diagnosis.
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {allLangs.length > 0 && (
            <div style={{ display: "flex", gap: 4 }}>
              {allLangs.slice(0, 3).map(lang => (
                <span key={lang} style={{
                  fontSize: 10, padding: "2px 8px", borderRadius: 10, fontWeight: 700,
                  background: "rgba(99,179,237,0.15)", color: "#93c5fd", border: "1px solid rgba(99,179,237,0.25)"
                }}>{lang}</span>
              ))}
            </div>
          )}
          {si.has_code_switching && (
            <span style={{
              fontSize: 10, padding: "2px 8px", borderRadius: 10, fontWeight: 700,
              background: "rgba(251,191,36,0.15)", color: "#fbbf24", border: "1px solid rgba(251,191,36,0.3)"
            }}>⚡ Mixed Language</span>
          )}
        </div>
      </div>

      {/* Speaker Segments Transcript */}
      {segments.length > 0 && (
        <div style={{ background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", overflow: "hidden" }}>
          <button
            onClick={() => setShowSegments(s => !s)}
            style={{
              width: "100%", background: "none", border: "none", cursor: "pointer",
              padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Globe style={{ width: 14, height: 14, color: "#60a5fa" }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: "#475569" }}>Speaker Transcript</span>
              <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 10, background: "rgba(99,179,237,0.15)", color: "#93c5fd", fontWeight: 700 }}>{segments.length} turns</span>
            </div>
            {showSegments ? <ChevronUp style={{ width: 14, height: 14, color: "#475569" }} /> : <ChevronDown style={{ width: 14, height: 14, color: "#475569" }} />}
          </button>
          {showSegments && (
            <div style={{ padding: "0 16px 16px", maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
              {segments.map(seg => {
                const colors = SPEAKER_COLORS[seg.speaker] || SPEAKER_COLORS.Doctor;
                return (
                  <div key={seg.id} style={{
                    padding: "8px 12px", borderRadius: 10,
                    background: colors.bg, border: `1px solid ${colors.border}`,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <div style={{ width: 7, height: 7, borderRadius: "50%", background: colors.dot, flexShrink: 0 }} />
                      <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: colors.label }}>{seg.speaker}</span>
                      <span style={{ fontSize: 10, color: "#475569" }}>{seg.language}</span>
                      {seg.is_code_switched && <span style={{ fontSize: 9, color: "#f59e0b", fontWeight: 700 }}>⚡ MIXED</span>}
                    </div>
                    <p style={{ fontSize: 12, color: colors.text, margin: 0, lineHeight: 1.6 }}>{seg.original_text}</p>
                    {seg.english_text && seg.english_text !== seg.original_text && (
                      <p style={{ fontSize: 11, color: "#475569", fontStyle: "italic", margin: "3px 0 0" }}>→ {seg.english_text}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2-column edit grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <EditableBadgeList
          label="Symptoms"
          icon={<AlertTriangle style={{ width: 14, height: 14, color: "#f59e0b" }} />}
          items={symptoms}
          accentColor="251,191,36"
          onUpdate={setSymptoms}
        />
        <EditableBadgeList
          label="Medications"
          icon={<Pill style={{ width: 14, height: 14, color: "#a78bfa" }} />}
          items={medications}
          accentColor="167,139,250"
          onUpdate={setMedications}
        />
        <EditableBadgeList
          label="Tests Ordered"
          icon={<TestTube2 style={{ width: 14, height: 14, color: "#34d399" }} />}
          items={tests}
          accentColor="52,211,153"
          onUpdate={setTests}
        />
        {/* Single-value editable field: Diagnosis mentioned */}
        <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16, border: "1px solid rgba(239,68,68,0.2)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Brain style={{ width: 14, height: 14, color: "#f87171" }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Diagnosis Mentioned
            </span>
          </div>
          <input
            value={diagnosisMentioned}
            onChange={e => setDiagnosisMentioned(e.target.value)}
            placeholder="e.g. Dengue fever, Hypertension…"
            style={{
              width: "100%", padding: "7px 10px", borderRadius: 8, fontSize: 12,
              background: "#ffffff", border: "1px solid rgba(239,68,68,0.25)",
              color: "#0f172a", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>
      </div>

      {/* Chief Complaint + Medical History */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16, border: "1px solid rgba(99,179,237,0.15)" }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", display: "block", marginBottom: 8 }}>
            Chief Complaint
          </label>
          <textarea
            value={chiefComplaint}
            onChange={e => setChiefComplaint(e.target.value)}
            rows={3}
            style={{
              width: "100%", padding: "8px 10px", borderRadius: 8, fontSize: 12, resize: "none",
              background: "#ffffff", border: "1px solid rgba(99,179,237,0.2)",
              color: "#0f172a", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>
        <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16, border: "1px solid rgba(99,179,237,0.15)" }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", display: "block", marginBottom: 8 }}>
            Medical History
          </label>
          <textarea
            value={medHistory}
            onChange={e => setMedHistory(e.target.value)}
            rows={3}
            style={{
              width: "100%", padding: "8px 10px", borderRadius: 8, fontSize: 12, resize: "none",
              background: "#ffffff", border: "1px solid rgba(99,179,237,0.2)",
              color: "#0f172a", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>
      </div>

      {/* Urgency selector */}
      <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16, border: "1px solid #e2e8f0" }}>
        <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", display: "block", marginBottom: 10 }}>
          Urgency Level
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { val: "low", label: "Low", color: "34,197,94", desc: "Routine" },
            { val: "moderate", label: "Moderate", color: "251,191,36", desc: "Monitor" },
            { val: "high", label: "High", color: "249,115,22", desc: "Priority" },
            { val: "emergency", label: "Emergency", color: "239,68,68", desc: "Immediate" },
          ].map(u => (
            <button
              key={u.val}
              onClick={() => setUrgency(u.val)}
              style={{
                flex: 1, padding: "8px 4px", borderRadius: 10, cursor: "pointer", border: "none",
                background: urgency === u.val ? `rgba(${u.color},0.1)` : "#ffffff",
                borderWidth: 1, borderStyle: "solid",
                borderColor: urgency === u.val ? `rgba(${u.color},0.5)` : "#e2e8f0",
                transition: "all 0.2s",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: urgency === u.val ? `rgb(${u.color})` : "#475569" }}>{u.label}</div>
              <div style={{ fontSize: 10, color: "#334155" }}>{u.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Patient summary if available */}
      {result.patient_summary?.english && (
        <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16, border: "1px solid rgba(34,197,94,0.2)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
            <User style={{ width: 12, height: 12, color: "#4ade80" }} />
            Patient Summary (AI Generated)
          </div>
          <p style={{ fontSize: 12, color: "#334155", lineHeight: 1.7, margin: 0 }}>{result.patient_summary.english}</p>
        </div>
      )}

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
        <button
          onClick={onReset}
          style={{
            flex: "0 0 auto", padding: "12px 20px", borderRadius: 12, cursor: "pointer",
            border: "1px solid #cbd5e1", background: "#f8fafc",
            fontSize: 13, fontWeight: 600, color: "#64748b", transition: "all 0.2s",
          }}
        >
          ← Record Again
        </button>
        <button
          onClick={handleConfirm}
          disabled={symptoms.length === 0}
          style={{
            flex: 1, padding: "14px 24px", borderRadius: 12, border: "none", cursor: "pointer",
            background: symptoms.length === 0
              ? "rgba(99,179,237,0.1)"
              : "linear-gradient(135deg, #7c3aed, #2563eb)",
            boxShadow: symptoms.length === 0 ? "none" : "0 8px 24px rgba(124,58,237,0.4)",
            fontSize: 14, fontWeight: 700, color: symptoms.length === 0 ? "#334155" : "#fff",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            transition: "all 0.2s",
          }}
        >
          <Brain style={{ width: 16, height: 16 }} />
          Run AI Diagnosis Pipeline
          <span style={{ fontSize: 11, padding: "2px 8px", background: "rgba(255,255,255,0.2)", borderRadius: 20 }}>
            Pipeline 2
          </span>
        </button>
      </div>
      {symptoms.length === 0 && (
        <p style={{ fontSize: 11, color: "#475569", textAlign: "center", marginTop: -4 }}>
          Add at least one symptom to run the diagnosis pipeline
        </p>
      )}
    </div>
  );
}
