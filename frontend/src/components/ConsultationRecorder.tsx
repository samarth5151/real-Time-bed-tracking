/**
 * ConsultationRecorder.tsx
 * Phase 1 of the Doctor AI Analysis pipeline.
 * Records audio via browser SpeechRecognition → sends to Gemini for
 * language detection, speaker diarization, and medical extraction.
 */

import { useState, useRef, useCallback, useEffect } from "react";
import {
  Mic, Square, Loader2, AlertTriangle, Volume2,
  Activity, Zap
} from "lucide-react";


const LANGUAGE_OPTIONS = [
  { code: "mr-IN", label: "🇮🇳 Marathi" },
  { code: "hi-IN", label: "🇮🇳 Hindi" },
  { code: "en-IN", label: "🇮🇳 English (India)" },
  { code: "gu-IN", label: "Gujarati" },
  { code: "ta-IN", label: "Tamil" },
  { code: "te-IN", label: "Telugu" },
  { code: "kn-IN", label: "Kannada" },
  { code: "bn-IN", label: "Bengali" },
];

const API_BASE = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" ? "http://localhost:8000" : "");

declare global {
  interface Window { webkitSpeechRecognition: any; SpeechRecognition: any; }
}

interface Props {
  patientName: string;
  patientId: string;
  doctorId: string;
  onTranscriptReady: (transcript: string, liveSymptoms: string[]) => void;
  onProcessingResult: (result: any) => void;
}

const fmt = (s: number) =>
  `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

// ── Instant Symptom Map (same as ConversationPanel) ──
const QUICK_SYMPTOMS: Record<string, string> = {
  "fever": "Fever", "bukhar": "Fever", "taap": "Fever", "बुखार": "Fever", "ताप": "Fever",
  "cough": "Cough", "khansi": "Cough", "khokal": "Cough", "खांसी": "Cough",
  "headache": "Headache", "sar dard": "Headache", "dokedukhi": "Headache",
  "vomiting": "Vomiting", "ulti": "Vomiting", "ookari": "Vomiting",
  "diarrhea": "Diarrhea", "dast": "Diarrhea", "julab": "Diarrhea",
  "chest pain": "Chest pain", "breathless": "Breathlessness",
  "fatigue": "Fatigue", "thakan": "Fatigue", "thakva": "Fatigue",
  "weakness": "Weakness", "kamzori": "Weakness",
  "dizziness": "Dizziness", "chakkar": "Dizziness",
  "stomach pain": "Stomach pain", "pet dard": "Stomach pain", "potdukhi": "Stomach pain",
  "body ache": "Body ache", "badan dard": "Body ache", "angdukhi": "Body ache",
  "cold": "Cold", "sardi": "Cold",
  "rash": "Rash", "swelling": "Swelling",
  "nausea": "Nausea", "itching": "Itching",
  "pain": "Pain", "dard": "Pain",
};

function extractQuickSymptoms(text: string): string[] {
  const lower = text.toLowerCase().normalize("NFKC");
  const found = new Set<string>();
  for (const [kw, sym] of Object.entries(QUICK_SYMPTOMS)) {
    if (lower.includes(kw.normalize("NFKC").toLowerCase())) found.add(sym);
  }
  return Array.from(found);
}

// ── Animated Waveform ──
function Waveform({ active }: { active: boolean }) {
  return (
    <div className="flex items-end gap-[3px]" style={{ height: 28 }}>
      {Array.from({ length: 20 }).map((_, i) => (
        <div
          key={i}
          style={{
            width: 3,
            borderRadius: 2,
            background: active ? `hsl(${213 + i * 2}, 90%, ${55 + (i % 3) * 10}%)` : "#e2e8f0",
            height: active ? `${8 + Math.sin(i * 0.8) * 10 + 4}px` : "4px",
            animation: active ? `wave ${0.5 + (i % 5) * 0.1}s ease-in-out infinite alternate` : "none",
            animationDelay: `${i * 0.04}s`,
            transition: "height 0.3s ease",
          }}
        />
      ))}
      <style>{`
        @keyframes wave {
          from { transform: scaleY(0.5); }
          to { transform: scaleY(1.8); }
        }
      `}</style>
    </div>
  );
}

export default function ConsultationRecorder({
  patientName, patientId, doctorId, onTranscriptReady, onProcessingResult
}: Props) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [finalTranscripts, setFinalTranscripts] = useState<string[]>([]);
  const [interimText, setInterimText] = useState("");
  const [selectedLang, setSelectedLang] = useState("mr-IN");
  const [liveSymptoms, setLiveSymptoms] = useState<string[]>([]);
  const [newSymFlash, setNewSymFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processingStep, setProcessingStep] = useState("");
  const [detectedLang, setDetectedLang] = useState<string>("");

  const recRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef<number>(0);
  const prevSymsRef = useRef<Set<string>>(new Set());

  const speechSupported = typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const fullTranscript = finalTranscripts.join(" ");

  const runLiveExtraction = useCallback((text: string) => {
    const syms = extractQuickSymptoms(text);
    const newOne = syms.find(s => !prevSymsRef.current.has(s));
    if (newOne) {
      setNewSymFlash(newOne);
      setTimeout(() => setNewSymFlash(null), 1500);
      prevSymsRef.current = new Set(syms);
    }
    setLiveSymptoms(syms);
  }, []);

  const startRecording = useCallback(() => {
    if (!speechSupported) {
      setError("Speech recognition requires Chrome or Edge browser.");
      return;
    }
    setError(null);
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
          runLiveExtraction(updated.join(" "));
          return updated;
        });
      }
      if (interim) {
        setInterimText(interim);
        setFinalTranscripts(prev => { runLiveExtraction(prev.join(" ") + " " + interim); return prev; });
      }
    };

    rec.onerror = (event: any) => {
      if (event.error === "not-allowed") {
        setError("Microphone access denied. Please allow microphone in browser settings.");
        setIsRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
      }
      if (event.error === "no-speech") {
        try { rec.stop(); } catch { }
        setTimeout(() => { if (recRef.current) try { rec.start(); } catch { } }, 100);
      }
    };

    rec.onend = () => { if (recRef.current) try { rec.start(); } catch { } };

    try {
      rec.start();
      recRef.current = rec;
      setFinalTranscripts([]);
      setInterimText("");
      setLiveSymptoms([]);
      prevSymsRef.current = new Set();
      startRef.current = Date.now();
      setIsRecording(true);
      setDuration(0);
      timerRef.current = setInterval(
        () => setDuration(Math.floor((Date.now() - startRef.current) / 1000)), 500
      );
    } catch (e: any) {
      setError(`Could not start recording: ${e.message}`);
    }
  }, [speechSupported, selectedLang, runLiveExtraction]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (recRef.current) {
      const r = recRef.current;
      recRef.current = null;
      try { r.stop(); } catch { }
    }
    setIsRecording(false);
    setInterimText("");
  }, []);

  const processTranscript = async () => {
    const transcript = fullTranscript.trim();
    if (!transcript) { setError("No transcript to analyze. Please record something first."); return; }

    setIsProcessing(true);
    setError(null);
    onTranscriptReady(transcript, liveSymptoms);

    try {
      setProcessingStep("Detecting language and dialect…");
      await new Promise(r => setTimeout(r, 300));

      setProcessingStep("Analyzing speaker segments with Gemini AI…");
      const res = await fetch(`${API_BASE}/api/process-transcript`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, tokens: [] }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({})) as any;
        throw new Error(errData.error || `Server error ${res.status}`);
      }

      setProcessingStep("Extracting medical entities…");
      const data = await res.json();

      // Merge live symptoms into AI result
      if (data.medical_highlights && liveSymptoms.length > 0) {
        const aiSyms = data.medical_highlights.symptoms || [];
        const merged = Array.from(new Set([...liveSymptoms, ...aiSyms]));
        data.medical_highlights.symptoms = merged;
      }

      // Auto-detect language from response
      const lang = data.session_info?.primary_language;
      if (lang) setDetectedLang(lang);

      setProcessingStep("Done!");
      onProcessingResult(data);
    } catch (e: any) {
      setError(`Processing failed: ${e.message}`);
    } finally {
      setIsProcessing(false);
      setProcessingStep("");
    }
  };

  // Cleanup on unmount
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (recRef.current) try { recRef.current.stop(); } catch { }
  }, []);

  const canProcess = fullTranscript.trim().length > 0 && !isRecording && !isProcessing;

  return (
    <div style={{
      background: "#ffffff",
      borderRadius: 20,
      padding: 28,
      border: "1px solid #cbd5e1",
      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)",
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", letterSpacing: "-0.3px" }}>
            🎙️ Consultation Recorder
          </h2>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
            Patient: <span style={{ color: "#2563eb", fontWeight: 600 }}>{patientName}</span>
          </p>
        </div>
        {detectedLang && (
          <div style={{
            display: "flex", alignItems: "center", gap: 6, padding: "5px 12px",
            background: "#eff6ff", borderRadius: 20, border: "1px solid #bfdbfe"
          }}>
            <Globe style={{ width: 12, height: 12, color: "#2563eb" }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: "#2563eb" }}>{detectedLang}</span>
          </div>
        )}
      </div>

      {/* Language Selector */}
      {!isRecording && !fullTranscript && (
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", display: "block", marginBottom: 8 }}>
            Patient Language
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {LANGUAGE_OPTIONS.map(l => (
              <button
                key={l.code}
                onClick={() => setSelectedLang(l.code)}
                style={{
                  padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer",
                  border: selectedLang === l.code ? "1px solid #63b3ed" : "1px solid #e2e8f0",
                  background: selectedLang === l.code ? "rgba(99,179,237,0.15)" : "#f8fafc",
                  color: selectedLang === l.code ? "#0284c7" : "#64748b",
                  transition: "all 0.2s",
                }}
              >{l.label}</button>
            ))}
          </div>
        </div>
      )}

      {/* Main Record Button */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, marginBottom: 24 }}>
        <div style={{ position: "relative" }}>
          {/* Pulse rings when recording */}
          {isRecording && (
            <>
              {[1, 2, 3].map(i => (
                <div key={i} style={{
                  position: "absolute", inset: `-${i * 16}px`, borderRadius: "50%",
                  border: `2px solid rgba(239,68,68,${0.3 - i * 0.08})`,
                  animation: `pulse-ring ${0.8 + i * 0.3}s ease-out infinite`,
                  animationDelay: `${i * 0.15}s`,
                }} />
              ))}
            </>
          )}
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
            style={{
              width: 80, height: 80, borderRadius: "50%", cursor: "pointer", border: "none",
              background: isRecording
                ? "linear-gradient(135deg, #ef4444, #b91c1c)"
                : "linear-gradient(135deg, #2563eb, #1d4ed8)",
              boxShadow: isRecording
                ? "0 0 30px rgba(239,68,68,0.5), 0 8px 20px rgba(239,68,68,0.3)"
                : "0 0 20px rgba(37,99,235,0.4), 0 8px 20px rgba(37,99,235,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center",
              transition: "all 0.3s cubic-bezier(0.34,1.56,0.64,1)",
              transform: isRecording ? "scale(1.05)" : "scale(1)",
            }}
          >
            {isRecording
              ? <Square style={{ width: 28, height: 28, color: "#fff", fill: "#fff" }} />
              : <Mic style={{ width: 28, height: 28, color: "#fff" }} />
            }
          </button>
        </div>

        {/* Timer */}
        {isRecording && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444", animation: "blink 1s ease-in-out infinite" }} />
            <span style={{ fontSize: 24, fontWeight: 800, color: "#ef4444", fontFamily: "monospace", letterSpacing: "0.1em" }}>
              {fmt(duration)}
            </span>
          </div>
        )}

        {!isRecording && !fullTranscript && (
          <span style={{ fontSize: 13, color: "#475569" }}>
            {speechSupported ? "Tap to start recording" : "⚠️ Chrome/Edge required for recording"}
          </span>
        )}

        {/* Waveform */}
        {isRecording && <Waveform active={true} />}
      </div>

      {/* Live Transcript Display */}
      {(fullTranscript || interimText) && (
        <div style={{
          background: "#f8fafc", borderRadius: 12, padding: 16, marginBottom: 20,
          border: "1px solid rgba(99,179,237,0.2)", maxHeight: 160, overflowY: "auto",
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
            Live Transcript
          </div>
          <p style={{ fontSize: 13, color: "#334155", lineHeight: 1.7, margin: 0 }}>
            {fullTranscript}
            {interimText && <span style={{ color: "#94a3b8" }}> {interimText}</span>}
          </p>
        </div>
      )}

      {/* Live Symptoms */}
      {liveSymptoms.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
            <Zap style={{ width: 12, height: 12, color: "#f59e0b" }} />
            Detected Instantly
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {liveSymptoms.map(sym => (
              <span
                key={sym}
                style={{
                  fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20,
                  background: sym === newSymFlash ? "rgba(56,189,248,0.2)" : "rgba(56,189,248,0.1)",
                  border: `1px solid rgba(56,189,248,${sym === newSymFlash ? 0.6 : 0.3})`,
                  color: sym === newSymFlash ? "#0369a1" : "#0284c7",
                  transition: "all 0.3s",
                  transform: sym === newSymFlash ? "scale(1.08)" : "scale(1)",
                }}
              >{sym}</span>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 10, background: "#fef2f2", border: "1px solid #fecaca", marginBottom: 16 }}>
          <AlertTriangle style={{ width: 14, height: 14, color: "#ef4444", flexShrink: 0 }} />
          <span style={{ fontSize: 12, color: "#b91c1c" }}>{error}</span>
        </div>
      )}

      {/* Processing state */}
      {isProcessing && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderRadius: 12, background: "#eff6ff", border: "1px solid #bfdbfe", marginBottom: 16 }}>
          <Loader2 style={{ width: 16, height: 16, color: "#3b82f6", animation: "spin 1s linear infinite", flexShrink: 0 }} />
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#1d4ed8", margin: 0 }}>Gemini AI Processing…</p>
            <p style={{ fontSize: 11, color: "#64748b", margin: "2px 0 0" }}>{processingStep}</p>
          </div>
        </div>
      )}

      {/* Analyze Button */}
      {canProcess && (
        <button
          onClick={processTranscript}
          style={{
            width: "100%", padding: "14px 24px", borderRadius: 12, border: "none", cursor: "pointer",
            background: "linear-gradient(135deg, #2563eb, #7c3aed)",
            boxShadow: "0 8px 24px rgba(124,58,237,0.35)",
            fontSize: 14, fontWeight: 700, color: "#fff", letterSpacing: "0.02em",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            transition: "all 0.2s",
          }}
          onMouseEnter={e => (e.currentTarget.style.transform = "translateY(-1px)")}
          onMouseLeave={e => (e.currentTarget.style.transform = "translateY(0)")}
        >
          <Activity style={{ width: 16, height: 16 }} />
          Analyze with Gemini AI
          <span style={{ fontSize: 11, padding: "2px 8px", background: "rgba(255,255,255,0.2)", borderRadius: 20 }}>
            Pipeline 1
          </span>
        </button>
      )}

      {/* Done state */}
      {!isRecording && !isProcessing && !error && !fullTranscript && !canProcess && (
        <div style={{ textAlign: "center", color: "#334155", fontSize: 13, paddingTop: 8 }}>
          <Volume2 style={{ width: 20, height: 20, margin: "0 auto 6px", color: "#475569" }} />
          <p>Supports Marathi, Hindi, English, Gujarati + mixed-language conversations</p>
        </div>
      )}

      <style>{`
        @keyframes pulse-ring {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
