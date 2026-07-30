/**
 * AgentProgressTracker.tsx
 * Phase 3 of the Doctor AI Analysis pipeline.
 * Connects to /api/analyze-stream (SSE) and shows each agent
 * lighting up in real time as it completes, then expands to
 * show its full result card.
 */

import { useState, useEffect, useRef } from "react";
import {
  Brain, BookOpen, GitMerge, Stethoscope, FileText, CheckCircle,
  Loader2, AlertCircle, ChevronDown, ChevronUp,
  Download, RefreshCw, Pill
} from "lucide-react";


const API_BASE = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" ? "http://localhost:8000" : "");

type AgentStatus = "pending" | "running" | "done" | "error";

interface AgentState {
  key: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  status: AgentStatus;
  result: any;
  expanded: boolean;
  startTime?: number;
  duration?: number;
}

const AGENT_DEFS = [
  {
    key: "symptom_analyzer",
    label: "Symptom Analyzer",
    description: "Analyzes symptoms and generates differential diagnoses with ICD-10 codes",
    icon: <Brain style={{ width: 16, height: 16 }} />,
    color: "99,179,237",
  },
  {
    key: "literature_agent",
    label: "Literature Review",
    description: "Scans medical literature for relevant clinical findings",
    icon: <BookOpen style={{ width: 16, height: 16 }} />,
    color: "167,139,250",
  },
  {
    key: "case_matcher",
    label: "Case Matcher",
    description: "Matches against similar historical clinical cases",
    icon: <GitMerge style={{ width: 16, height: 16 }} />,
    color: "52,211,153",
  },
  {
    key: "treatment_agent",
    label: "Treatment Planner",
    description: "Generates evidence-based treatment recommendations",
    icon: <Stethoscope style={{ width: 16, height: 16 }} />,
    color: "251,191,36",
  },
  {
    key: "summarizer_agent",
    label: "Clinical Summarizer",
    description: "Summarizes findings into a structured clinical report",
    icon: <FileText style={{ width: 16, height: 16 }} />,
    color: "249,115,22",
  },
  {
    key: "final_diagnosis_agent",
    label: "Final Diagnosis",
    description: "Generates final diagnosis with confidence scores",
    icon: <CheckCircle style={{ width: 16, height: 16 }} />,
    color: "239,68,68",
  },
];

interface Props {
  payload: Record<string, any>;
  onComplete: (fullState: any) => void;
  onReset: () => void;
  patientName: string;
  doctorId: string;
}

// ── Render individual agent result ──
function AgentResultCard({ agentKey, result }: { agentKey: string; result: any }) {
  if (!result || typeof result !== "object") return null;

  // Symptom Analyzer
  if (agentKey === "symptom_analyzer") {
    const diffs = result.top_differentials || result.differentials || [];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {diffs.slice(0, 4).map((d: any, i: number) => {
          const conf = d.confidence || d.probability || (4 - i) * 22;
          const color = conf >= 70 ? "34,197,94" : conf >= 45 ? "251,191,36" : "239,68,68";
          return (
            <div key={i} style={{
              padding: "10px 12px", borderRadius: 10,
              background: "#f8fafc", border: "1px solid #e2e8f0",
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{d.name || d.diagnosis}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {d.icd10cm_code && (
                    <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 6, background: "rgba(99,179,237,0.15)", color: "#2563eb", fontWeight: 700 }}>
                      {d.icd10cm_code}
                    </span>
                  )}
                  <span style={{ fontSize: 12, fontWeight: 800, color: `rgb(${color})` }}>
                    {conf ? `${conf}%` : ""}
                  </span>
                </div>
              </div>
              {conf > 0 && (
                <div style={{ height: 3, borderRadius: 2, background: "#e2e8f0" }}>
                  <div style={{ height: "100%", width: `${Math.min(100, conf)}%`, borderRadius: 2, background: `rgb(${color})`, transition: "width 1s ease" }} />
                </div>
              )}
              {d.rationale && <p style={{ fontSize: 11, color: "#64748b", margin: "6px 0 0", lineHeight: 1.5 }}>{d.rationale}</p>}
            </div>
          );
        })}
        {result.risk_level && (
          <span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 8, display: "inline-flex", width: "fit-content",
            background: result.risk_level === "high" ? "rgba(239,68,68,0.15)" : result.risk_level === "moderate" ? "rgba(251,191,36,0.15)" : "rgba(34,197,94,0.15)",
            color: result.risk_level === "high" ? "#f87171" : result.risk_level === "moderate" ? "#fbbf24" : "#4ade80",
            fontWeight: 700 }}
          >Risk: {result.risk_level?.toUpperCase()}</span>
        )}
      </div>
    );
  }

  // Literature
  if (agentKey === "literature_agent") {
    const articlesRaw = result.articles || {};
    const summaries: any[] = Array.isArray(articlesRaw)
      ? articlesRaw
      : (articlesRaw.summaries || result.sources || result.references || []);
    const query = result.query || "";
    return (
      <div>
        {query && <p style={{ fontSize: 11, color: "#475569", marginBottom: 8, fontStyle: "italic" }}>Query: {query}</p>}
        {summaries.length === 0 && (
          <p style={{ fontSize: 12, color: "#475569" }}>No articles found for this query.</p>
        )}
        {summaries.slice(0, 4).map((s: any, i: number) => (
          <div key={i} style={{ padding: "8px 12px", borderRadius: 8, marginBottom: 6, background: "#faf5ff", border: "1px solid #e9d5ff" }}>
            <p style={{ fontSize: 12, fontWeight: 600, color: "#7c3aed", margin: 0 }}>
              {s.title || s.source || s.citation || `Finding ${i + 1}`}
              {s.pmid && <span style={{ fontSize: 10, color: "#6b7280", marginLeft: 6 }}>PMID: {s.pmid}</span>}
            </p>
            {(s.summary || s.finding) && (
              <p style={{ fontSize: 11, color: "#64748b", margin: "3px 0 0" }}>
                {(s.summary || s.finding || "").slice(0, 200)}{(s.summary || s.finding || "").length > 200 ? "…" : ""}
              </p>
            )}
          </div>
        ))}
      </div>
    );
  }


  // Case Matcher
  if (agentKey === "case_matcher") {
    const cases = result.matched_cases || result.similar_cases || result.cases || [];
    const query = result.query || "";
    return (
      <div>
        {query && <p style={{ fontSize: 11, color: "#475569", marginBottom: 8, fontStyle: "italic" }}>Query: {query}</p>}
        {cases.length === 0 && (
          <p style={{ fontSize: 12, color: "#475569" }}>{result.disclaimer || "No matches found."}</p>
        )}
        {cases.slice(0, 4).map((c: any, i: number) => (
          <div key={i} style={{ padding: "8px 12px", borderRadius: 8, marginBottom: 6, background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <p style={{ fontSize: 12, color: "#059669", fontWeight: 600, margin: 0 }}>{c.name || c.diagnosis || c.case_id || `Match ${i + 1}`}</p>
              <div style={{ display: "flex", gap: 6 }}>
                {c.icd_code && c.icd_code !== "N/A" && (
                  <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 6, background: "rgba(52,211,153,0.2)", color: "#059669", fontWeight: 700 }}>{c.icd_code}</span>
                )}
                {c.match_score != null && (
                  <span style={{ fontSize: 10, color: "#4ade80", fontWeight: 700 }}>{Math.round(c.match_score * 100)}%</span>
                )}
              </div>
            </div>
            {c.description && <p style={{ fontSize: 11, color: "#64748b", margin: "3px 0 0" }}>{c.description.slice(0, 150)}{c.description.length > 150 ? "…" : ""}</p>}
          </div>
        ))}
      </div>
    );
  }

  // Treatment
  if (agentKey === "treatment_agent") {
    const treatments = result.treatments || [];
    const followUp = result.follow_up || result.followup || "";
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {treatments.length === 0 && (
          <p style={{ fontSize: 12, color: "#475569" }}>{result.disclaimer || "No treatment data."}</p>
        )}
        {treatments.length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6, display: "flex", alignItems: "center", gap: 5 }}>
              <Pill style={{ width: 12, height: 12, color: "#a78bfa" }} /> Recommended Treatments
            </div>
            {treatments.slice(0, 5).map((t: any, i: number) => (
              <div key={i} style={{ padding: "6px 10px", borderRadius: 8, marginBottom: 4, background: "#faf5ff", border: "1px solid #e9d5ff" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#7c3aed" }}>{t.name || t.drug || t.treatment || t}</span>
                {t.dosage && <span style={{ fontSize: 11, color: "#64748b" }}> — {t.dosage}</span>}
                {t.frequency && <span style={{ fontSize: 11, color: "#475569" }}> · {t.frequency}</span>}
                {t.source && <span style={{ fontSize: 10, color: "#334155" }}> · {t.source}</span>}
              </div>
            ))}
          </div>
        )}
        {followUp && <p style={{ fontSize: 12, color: "#94a3b8" }}><strong style={{ color: "#60a5fa" }}>Follow-up:</strong> {followUp}</p>}
      </div>
    );
  }

  // Summarizer
  if (agentKey === "summarizer_agent") {
    const summary = result.summary || result.clinical_summary || result.soap_summary || "";
    const keyPoints = result.key_points || result.highlights || result.key_findings || [];
    return (
      <div>
        {summary && (
          <p style={{ fontSize: 12, color: "#334155", lineHeight: 1.7, marginBottom: 10 }}>
            {typeof summary === "string" ? summary : JSON.stringify(summary)}
          </p>
        )}
        {keyPoints.length > 0 && (
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {keyPoints.slice(0, 5).map((kp: any, i: number) => (
              <li key={i} style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>{typeof kp === "string" ? kp : JSON.stringify(kp)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // Final Diagnosis
  if (agentKey === "final_diagnosis_agent") {
    const fd = result.final_diagnosis || result;
    const primary = fd.primary_diagnosis || fd.diagnosis || fd.primary || "";
    const conditions = fd.possible_conditions || fd.differentials || fd.top_differentials || [];
    const evidence = fd.supporting_evidence || fd.evidence || [];
    const icd = fd.icd_codes || fd.icd10_codes || [];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {primary && (
          <div style={{
            padding: 14, borderRadius: 12,
            background: "#fff7f7",
            border: "1px solid #fca5a5",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Primary Diagnosis</div>
            <p style={{ fontSize: 15, fontWeight: 800, color: "#dc2626", margin: 0 }}>{primary}</p>
            {icd.length > 0 && (
              <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
                {icd.map((code: string, i: number) => (
                  <span key={i} style={{ fontSize: 10, padding: "2px 7px", borderRadius: 6, background: "rgba(239,68,68,0.15)", color: "#dc2626", fontWeight: 700, border: "1px solid rgba(239,68,68,0.25)" }}>{code}</span>
                ))}
              </div>
            )}
          </div>
        )}
        {conditions.length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Differential Conditions</div>
            {conditions.slice(0, 3).map((c: any, i: number) => {
              const conf = c.confidence || (3 - i) * 28;
              const color = conf >= 70 ? "34,197,94" : conf >= 45 ? "251,191,36" : "239,68,68";
              return (
                <div key={i} style={{ padding: "7px 10px", borderRadius: 8, marginBottom: 5, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 12, color: "#334155" }}>{c.name || c.condition || c}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: `rgb(${color})` }}>{conf ? `${conf}%` : ""}</span>
                  </div>
                  {c.reason && <p style={{ fontSize: 10, color: "#475569", margin: "3px 0 0" }}>{c.reason}</p>}
                </div>
              );
            })}
          </div>
        )}
        {evidence.length > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Supporting Evidence</div>
            {evidence.slice(0, 4).map((ev: any, i: number) => (
              <div key={i} style={{ display: "flex", gap: 8, marginBottom: 4 }}>
                <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#4ade80", marginTop: 5, flexShrink: 0 }} />
                <p style={{ fontSize: 11, color: "#64748b", margin: 0, lineHeight: 1.5 }}>{typeof ev === "string" ? ev : JSON.stringify(ev)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Generic fallback
  const str = JSON.stringify(result, null, 2);
  return (
    <pre style={{ fontSize: 10, color: "#475569", margin: 0, overflowX: "auto", maxHeight: 120, overflowY: "auto" }}>
      {str.length > 1000 ? str.slice(0, 1000) + "…" : str}
    </pre>
  );
}

export default function AgentProgressTracker({ payload, onComplete, onReset, patientName, doctorId }: Props) {
  const [agents, setAgents] = useState<AgentState[]>(
    AGENT_DEFS.map(def => ({ ...def, status: "pending" as AgentStatus, result: null, expanded: false }))
  );
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [fullState, setFullState] = useState<any>(null);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  const updateAgent = (key: string, patch: Partial<AgentState>) => {
    setAgents(prev => prev.map(a => a.key === key ? { ...a, ...patch } : a));
  };

  const agentStartTimesRef = useRef<Record<string, number>>({});

  const handleSSEEvent = (event: any) => {
    if (event.type === "agent_start") {
      agentStartTimesRef.current[event.agent] = Date.now();
      updateAgent(event.agent, { status: "running", startTime: Date.now() });
    } else if (event.type === "agent_done") {
      const started = agentStartTimesRef.current[event.agent] || Date.now();
      updateAgent(event.agent, {
        status: "done",
        result: event.result,
        expanded: true,
        duration: Date.now() - started,
      });
    } else if (event.type === "agent_error") {
      updateAgent(event.agent, { status: "error", result: { error: event.message } });
    } else if (event.type === "complete") {
      setFullState(event.full_state);
      setIsDone(true);
      onComplete(event.full_state);
    } else if (event.type === "error") {
      setGlobalError(event.message);
    }
  };

  const startStream = async () => {
    setGlobalError(null);
    setIsDone(false);
    setIsRunning(true);
    setFullState(null);
    agentStartTimesRef.current = {};
    startTimeRef.current = Date.now();
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000)), 500);

    // Reset all agents
    setAgents(AGENT_DEFS.map(def => ({ ...def, status: "pending" as AgentStatus, result: null, expanded: false })));

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(`${API_BASE}/api/analyze-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({})) as any;
        throw new Error(errData.error || `Server error ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;
          try {
            const event = JSON.parse(dataStr);
            handleSSEEvent(event);
          } catch { /* skip malformed */ }
        }
      }
    } catch (e: any) {
      if (e.name !== "AbortError") {
        setGlobalError(e.message || "Connection failed");
      }
    } finally {
      setIsRunning(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  // Auto-start on mount
  useEffect(() => {
    startStream();
    return () => {
      abortRef.current?.abort();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);


  const completedCount = agents.filter(a => a.status === "done").length;
  const totalAgents = agents.length;
  const progressPct = (completedCount / totalAgents) * 100;

  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Header + progress */}
      <div style={{
        background: "#ffffff",
        borderRadius: 16, padding: "20px 24px",
        border: isDone ? "1px solid #86efac" : isRunning ? "1px solid #93c5fd" : "1px solid #cbd5e1",
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", margin: 0 }}>
              {isDone ? "✅ Diagnosis Complete" : isRunning ? "🤖 AI Agents Running…" : globalError ? "❌ Error" : "Starting…"}
            </h3>
            <p style={{ fontSize: 11, color: "#64748b", margin: "3px 0 0" }}>
              Patient: <span style={{ color: "#2563eb", fontWeight: 600 }}>{patientName}</span> · {completedCount}/{totalAgents} agents done
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {(isRunning || isDone) && (
              <span style={{ fontSize: 14, fontFamily: "monospace", color: isRunning ? "#2563eb" : "#16a34a", fontWeight: 800 }}>
                {fmt(elapsed)}
              </span>
            )}
            {!isRunning && !isDone && (
              <button
                onClick={startStream}
                style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "6px 14px",
                  borderRadius: 10, border: "1px solid #bfdbfe",
                  background: "#eff6ff", color: "#2563eb",
                  fontSize: 12, fontWeight: 600, cursor: "pointer",
                }}
              >
                <RefreshCw style={{ width: 12, height: 12 }} /> Retry
              </button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ height: 6, borderRadius: 3, background: "#f1f5f9", overflow: "hidden" }}>
          <div style={{
            height: "100%", borderRadius: 3, transition: "width 0.8s ease",
            width: `${progressPct}%`,
            background: isDone
              ? "linear-gradient(90deg, #10b981, #34d399)"
              : "linear-gradient(90deg, #2563eb, #7c3aed)",
            boxShadow: isRunning ? "0 0 8px rgba(37,99,235,0.2)" : "none",
          }} />
        </div>
      </div>

      {/* Error banner */}
      {globalError && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 16px", borderRadius: 12, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
          <AlertCircle style={{ width: 16, height: 16, color: "#ef4444", flexShrink: 0, marginTop: 1 }} />
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#b91c1c", margin: 0 }}>Agent Chain Error</p>
            <p style={{ fontSize: 11, color: "#ef4444", margin: "2px 0 0" }}>{globalError}</p>
          </div>
        </div>
      )}

      {/* Agent pipeline cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {agents.map((agent, idx) => {
          const def = AGENT_DEFS[idx];
          const statusColor = agent.status === "done" ? "34,197,94"
            : agent.status === "running" ? "99,179,237"
            : agent.status === "error" ? "239,68,68"
            : "71,85,105";

          return (
            <div key={agent.key} style={{
              background: "#ffffff", borderRadius: 14, overflow: "hidden",
              border: `1px solid ${agent.status === "pending" ? "#e2e8f0" : agent.status === "running" ? "#93c5fd" : agent.status === "done" ? "#86efac" : "#fca5a5"}`,
              transition: "all 0.3s",
              boxShadow: agent.status === "running" ? `0 0 16px rgba(${statusColor},0.08)` : "none",
            }}>
              {/* Agent header */}
              <button
                onClick={() => agent.status === "done" && updateAgent(agent.key, { expanded: !agent.expanded })}
                style={{
                  width: "100%", background: "none", border: "none",
                  padding: "12px 16px", cursor: agent.status === "done" ? "pointer" : "default",
                  display: "flex", alignItems: "center", gap: 12,
                }}
              >
                {/* Status icon */}
                <div style={{
                  width: 32, height: 32, borderRadius: "50%", flexShrink: 0,
                  background: `rgba(${statusColor},${agent.status === "pending" ? 0.05 : 0.12})`, 
                  border: `1px solid rgba(${statusColor},0.25)`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: `rgb(${statusColor})`,
                }}>
                  {agent.status === "running"
                    ? <Loader2 style={{ width: 14, height: 14, animation: "spin 1s linear infinite" }} />
                    : agent.status === "done"
                    ? <CheckCircle style={{ width: 14, height: 14 }} />
                    : agent.status === "error"
                    ? <AlertCircle style={{ width: 14, height: 14 }} />
                    : <span style={{ fontSize: 11, fontWeight: 800, color: "#64748b" }}>{idx + 1}</span>
                  }
                </div>

                {/* Label + description */}
                <div style={{ flex: 1, textAlign: "left" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: agent.status === "pending" ? "#94a3b8" : `rgb(${statusColor})` }}>
                      {agent.label}
                    </span>
                    {agent.status === "running" && (
                      <span style={{
                        fontSize: 10, padding: "1px 7px", borderRadius: 10, fontWeight: 700,
                        background: `rgba(${statusColor},0.15)`, color: `rgb(${statusColor})`,
                        animation: "pulse-text 1.5s ease-in-out infinite",
                      }}>RUNNING</span>
                    )}
                    {agent.status === "done" && agent.duration && (
                      <span style={{ fontSize: 10, color: "#64748b" }}>{(agent.duration / 1000).toFixed(1)}s</span>
                    )}
                  </div>
                  <p style={{ fontSize: 11, color: "#475569", margin: "1px 0 0", textAlign: "left" }}>{agent.description}</p>
                </div>

                {/* Expand arrow if done */}
                {agent.status === "done" && (
                  agent.expanded
                    ? <ChevronUp style={{ width: 14, height: 14, color: "#64748b" }} />
                    : <ChevronDown style={{ width: 14, height: 14, color: "#64748b" }} />
                )}
              </button>
              {agent.status === "done" && agent.expanded && agent.result && (
                <div style={{
                  padding: "0 16px 16px",
                  borderTop: `1px solid rgba(${statusColor},0.12)`,
                  marginTop: 0, paddingTop: 14,
                }}>
                  <AgentResultCard agentKey={agent.key} result={agent.result} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Final action buttons when done */}
      {isDone && fullState && (
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onReset}
            style={{
              flex: "0 0 auto", padding: "11px 18px", borderRadius: 12, cursor: "pointer",
              border: "1px solid #cbd5e1", background: "#f8fafc",
              fontSize: 13, fontWeight: 600, color: "#475569",
            }}
          >
            ← New Consultation
          </button>
          <button
            onClick={() => {
              const blob = new Blob([JSON.stringify(fullState, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url; a.download = `diagnosis-${Date.now()}.json`; a.click();
              URL.revokeObjectURL(url);
            }}
            style={{
              flex: 1, padding: "11px 18px", borderRadius: 12, cursor: "pointer",
              border: "1px solid #86efac", background: "#f0fdf4",
              fontSize: 13, fontWeight: 700, color: "#16a34a",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}
          >
            <Download style={{ width: 14, height: 14 }} /> Export Diagnosis Report
          </button>
        </div>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse-text { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>
    </div>
  );
}
