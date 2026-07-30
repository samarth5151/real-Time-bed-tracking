import { useState, useEffect } from "react";
import {
  ArrowRight,
  Shield,
  Brain,
  Mic,
  FileText,
  Heart,
  Lock,
  ChevronRight,
  Stethoscope,
  Activity,
  Menu,
  X,
  Check,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const Landing = () => {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const features = [
    {
      icon: Mic,
      title: "Voice-First EMR",
      description: "Record consultations and let AI transcribe them into structured SOAP notes automatically.",
    },
    {
      icon: Brain,
      title: "AI Diagnosis Engine",
      description: "Multi-agent AI analyzes symptoms, lab results, and history to surface confident diagnoses.",
    },
    {
      icon: Shield,
      title: "Blockchain Verified",
      description: "Every record, report, and prescription is cryptographically hashed and tamper-proof.",
    },
    {
      icon: FileText,
      title: "Timeline Storage",
      description: "Chronological patient data. Every clinical event is traceable from first visit to recovery.",
    },
    {
      icon: Heart,
      title: "AI Recovery Plans",
      description: "Personalized diet, lifestyle, and follow-up schedules generated from diagnosis history.",
    },
    {
      icon: Lock,
      title: "Role-Based Access",
      description: "Doctors verify AI suggestions. Patients see only approved data. Clean separation of concerns.",
    },
  ];

  const flowSteps = [
    { num: "01", title: "Voice Recording", desc: "Consultation captured", icon: Mic },
    { num: "02", title: "AI Transcription", desc: "Speech → Structured EMR", icon: FileText },
    { num: "03", title: "Tests Ordered", desc: "Visible on patient portal", icon: Activity },
    { num: "04", title: "Reports Uploaded", desc: "Appended to EMR", icon: Shield },
    { num: "05", title: "AI Diagnosis", desc: "Multi-factor analysis", icon: Brain },
    { num: "06", title: "Doctor Verifies", desc: "Human review and seal", icon: Stethoscope },
    { num: "07", title: "Recovery Plan", desc: "Diet and follow-up generated", icon: Heart },
  ];

  const stats = [
    { value: "7+", label: "AI Agents" },
    { value: "< 2s", label: "Transcription" },
    { value: "100%", label: "Blockchain Verified" },
    { value: "99.9%", label: "Uptime SLA" },
  ];

  const trust = [
    "SOAP note generation",
    "ICD-10 coding",
    "Lab report analysis",
    "Multilingual support",
    "Prescription management",
    "Recovery plan generation",
  ];

  return (
    <div style={{
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
      background: "#ffffff",
      color: "#111827",
      minHeight: "100vh",
      WebkitFontSmoothing: "antialiased",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }

        .anim-1 { animation: fadeUp 0.6s ease both; }
        .anim-2 { animation: fadeUp 0.6s 0.1s ease both; }
        .anim-3 { animation: fadeUp 0.6s 0.2s ease both; }
        .anim-4 { animation: fadeUp 0.6s 0.3s ease both; }

        .nav-link {
          color: #6B7280;
          font-size: 14px;
          font-weight: 500;
          text-decoration: none;
          transition: color 0.15s;
          cursor: pointer;
          background: none;
          border: none;
          padding: 0;
        }
        .nav-link:hover { color: #111827; }

        .btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: #111827;
          color: #ffffff;
          border: none;
          padding: 11px 22px;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s, transform 0.15s;
          text-decoration: none;
        }
        .btn-primary:hover {
          background: #1f2937;
          transform: translateY(-1px);
        }

        .btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: #ffffff;
          color: #374151;
          border: 1.5px solid #E5E7EB;
          padding: 11px 22px;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: border-color 0.15s, background 0.15s, transform 0.15s;
        }
        .btn-secondary:hover {
          border-color: #D1D5DB;
          background: #F9FAFB;
          transform: translateY(-1px);
        }

        .btn-hero-primary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #111827;
          color: #ffffff;
          border: none;
          padding: 14px 28px;
          border-radius: 12px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s, transform 0.15s, box-shadow 0.15s;
        }
        .btn-hero-primary:hover {
          background: #1f2937;
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0,0,0,0.15);
        }

        .btn-hero-secondary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #ffffff;
          color: #374151;
          border: 1.5px solid #E5E7EB;
          padding: 14px 28px;
          border-radius: 12px;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s;
        }
        .btn-hero-secondary:hover {
          border-color: #9CA3AF;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.06);
        }

        .feature-card {
          padding: 28px;
          border: 1.5px solid #F3F4F6;
          border-radius: 16px;
          background: #ffffff;
          transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
        }
        .feature-card:hover {
          border-color: #E5E7EB;
          box-shadow: 0 8px 32px rgba(0,0,0,0.06);
          transform: translateY(-3px);
        }

        .step-card {
          padding: 24px;
          border: 1.5px solid #F3F4F6;
          border-radius: 14px;
          background: #ffffff;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .step-card:hover {
          border-color: #E5E7EB;
          box-shadow: 0 4px 16px rgba(0,0,0,0.05);
        }

        .mobile-only { display: none; }
        .desktop-only { display: flex; }

        @media (max-width: 640px) {
          .mobile-only { display: flex; }
          .desktop-only { display: none !important; }
        }
      `}</style>

      {/* ── NAVBAR ── */}
      <header style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        background: scrolled ? "rgba(255,255,255,0.92)" : "#ffffff",
        backdropFilter: scrolled ? "blur(12px)" : "none",
        borderBottom: `1px solid ${scrolled ? "#F3F4F6" : "transparent"}`,
        transition: "all 0.25s",
      }}>
        <div style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "0 24px",
          height: 60,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}>
          {/* Logo */}
          <div
            onClick={() => navigate("/")}
            style={{ display: "flex", alignItems: "center", gap: 9, cursor: "pointer" }}
          >
            <div style={{
              width: 32, height: 32,
              background: "#111827",
              borderRadius: 9,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg viewBox="0 0 100 100" fill="none" width="18" height="18">
                <path d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z" fill="white" />
              </svg>
            </div>
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em", color: "#111827" }}>
              CAVISTA
            </span>
          </div>

          {/* Desktop nav */}
          <nav className="desktop-only" style={{ alignItems: "center", gap: 32 }}>
            <a href="#features" className="nav-link">Features</a>
            <a href="#flow" className="nav-link">How It Works</a>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button className="btn-secondary" onClick={() => navigate("/login?role=patient")}>
                Patient Portal
              </button>
              <button className="btn-primary" onClick={() => navigate("/login?role=doctor")}>
                Doctor Portal
                <ArrowRight size={14} />
              </button>
            </div>
          </nav>

          {/* Mobile hamburger */}
          <button
            className="mobile-only"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{ background: "none", border: "none", cursor: "pointer", padding: 6, color: "#374151" }}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div style={{
            background: "#ffffff",
            borderTop: "1px solid #F3F4F6",
            padding: "16px 24px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}>
            <a href="#features" className="nav-link" style={{ fontSize: 15, color: "#374151" }} onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#flow" className="nav-link" style={{ fontSize: 15, color: "#374151" }} onClick={() => setMobileMenuOpen(false)}>How It Works</a>
            <button className="btn-hero-secondary" style={{ width: "100%", justifyContent: "center" }} onClick={() => navigate("/login?role=patient")}>Patient Portal</button>
            <button className="btn-hero-primary" style={{ width: "100%", justifyContent: "center" }} onClick={() => navigate("/login?role=doctor")}>Doctor Portal <ArrowRight size={15} /></button>
          </div>
        )}
      </header>

      {/* ── HERO ── */}
      <section style={{ padding: "80px 24px 72px", textAlign: "center" }}>
        <div style={{ maxWidth: 760, margin: "0 auto" }}>

          {/* Badge */}
          <div className="anim-1" style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "#F3F4F6", borderRadius: 100,
            padding: "5px 14px", marginBottom: 32,
            fontSize: 12, fontWeight: 600, color: "#374151",
            letterSpacing: "0.02em",
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10B981", display: "inline-block" }} />
            AI-Powered · Blockchain-Secured
          </div>

          {/* Headline */}
          <h1 className="anim-2" style={{
            fontSize: "clamp(44px, 7vw, 76px)",
            fontWeight: 900,
            letterSpacing: "-0.04em",
            lineHeight: 1.06,
            color: "#111827",
            marginBottom: 24,
          }}>
            The Clinical Intelligence<br />
            <span style={{ color: "#2563EB" }}>Platform for Doctors</span>
          </h1>

          {/* Subtitle */}
          <p className="anim-3" style={{
            fontSize: "clamp(16px, 2.5vw, 19px)",
            color: "#6B7280",
            lineHeight: 1.7,
            maxWidth: 540,
            margin: "0 auto 40px",
            fontWeight: 400,
          }}>
            Transform doctor-patient conversations into verified, structured medical records — 
            powered by AI and secured on the blockchain.
          </p>

          {/* CTA Buttons */}
          <div className="anim-4" style={{
            display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center",
          }}>
            <button className="btn-hero-primary" onClick={() => navigate("/login?role=doctor")}>
              Get Started as Doctor
              <ArrowRight size={15} />
            </button>
            <button className="btn-hero-secondary" onClick={() => navigate("/login?role=patient")}>
              Patient Dashboard
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* ── STATS BAR ── */}
      <section style={{ borderTop: "1px solid #F3F4F6", borderBottom: "1px solid #F3F4F6", background: "#FAFAFA" }}>
        <div style={{
          maxWidth: 1120, margin: "0 auto", padding: "0 24px",
          display: "flex", flexWrap: "wrap", justifyContent: "center",
        }}>
          {stats.map((s, i) => (
            <div key={i} style={{
              padding: "28px 40px",
              borderRight: i < stats.length - 1 ? "1px solid #F3F4F6" : "none",
              textAlign: "center",
              flex: "1 1 160px",
            }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#111827", letterSpacing: "-0.03em" }}>{s.value}</div>
              <div style={{ fontSize: 13, color: "#9CA3AF", fontWeight: 500, marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── PREVIEW CARD ── */}
      <section style={{ padding: "80px 24px" }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{
            border: "1.5px solid #E5E7EB",
            borderRadius: 20,
            overflow: "hidden",
            boxShadow: "0 4px 24px rgba(0,0,0,0.04), 0 1px 3px rgba(0,0,0,0.06)",
          }}>
            {/* Window chrome */}
            <div style={{
              background: "#F9FAFB",
              borderBottom: "1px solid #E5E7EB",
              padding: "12px 20px",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}>
              {["#FF5F57", "#FFBD2E", "#28C840"].map(c => (
                <div key={c} style={{ width: 11, height: 11, borderRadius: "50%", background: c }} />
              ))}
              <span style={{ marginLeft: 8, fontSize: 12, color: "#9CA3AF", fontWeight: 500 }}>
                CAVISTA — AI Clinical Analysis
              </span>
            </div>
            {/* Content */}
            <div style={{ padding: "28px 28px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
              {[
                { label: "Primary Diagnosis", value: "Seasonal Influenza + Costochondritis", accent: "#2563EB" },
                { label: "AI Confidence", value: "94.2%", accent: "#10B981" },
                { label: "Verification", value: "✓ Doctor Verified", accent: "#10B981" },
                { label: "ICD Codes", value: "J11.1 · M94.0", accent: "#6B7280" },
                { label: "Medications", value: "Oseltamivir · Ibuprofen · Cetirizine", accent: "#374151" },
                { label: "Blockchain Hash", value: "0xa3f7...c91d", accent: "#9CA3AF" },
              ].map((item, i) => (
                <div key={i} style={{
                  padding: "14px 16px",
                  background: "#FAFAFA",
                  borderRadius: 10,
                  border: "1px solid #F3F4F6",
                }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#9CA3AF", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: item.accent }}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── TRUST STRIP ── */}
      <section style={{ padding: "0 24px 72px" }}>
        <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "center" }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: "#9CA3AF", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 20 }}>
            What's included
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
            {trust.map((item, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "7px 14px",
                background: "#F9FAFB",
                border: "1px solid #E5E7EB",
                borderRadius: 100,
                fontSize: 13,
                fontWeight: 500,
                color: "#374151",
              }}>
                <Check size={12} color="#10B981" strokeWidth={2.5} />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="features" style={{ background: "#FAFAFA", padding: "80px 24px" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 56 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#2563EB", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>
              Features
            </p>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 44px)", fontWeight: 800, letterSpacing: "-0.03em", color: "#111827", marginBottom: 14 }}>
              Every Tool Clinicians Need
            </h2>
            <p style={{ fontSize: 16, color: "#6B7280", maxWidth: 440, margin: "0 auto", lineHeight: 1.65 }}>
              From first voice note to final verified recovery plan — all in one place.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
            {features.map((f, i) => (
              <div key={i} className="feature-card">
                <div style={{
                  width: 40, height: 40, borderRadius: 10,
                  background: "#EFF6FF",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  marginBottom: 18,
                }}>
                  <f.icon size={19} color="#2563EB" strokeWidth={1.8} />
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#111827", marginBottom: 8 }}>{f.title}</h3>
                <p style={{ fontSize: 14, color: "#6B7280", lineHeight: 1.65 }}>{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="flow" style={{ padding: "80px 24px" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 56 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#2563EB", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>
              How It Works
            </p>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 44px)", fontWeight: 800, letterSpacing: "-0.03em", color: "#111827", marginBottom: 14 }}>
              Voice In. Smart EMR Out.
            </h2>
            <p style={{ fontSize: 16, color: "#6B7280", maxWidth: 440, margin: "0 auto", lineHeight: 1.65 }}>
              Seven automated steps from consultation to verified recovery plan.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
            {flowSteps.map((s, i) => (
              <div key={i} className="step-card" style={{ position: "relative" }}>
                <div style={{
                  fontSize: 11, fontWeight: 800, color: "#E5E7EB",
                  letterSpacing: "0.04em", marginBottom: 14,
                }}>
                  {s.num}
                </div>
                <div style={{
                  width: 36, height: 36, borderRadius: 9,
                  background: "#EFF6FF",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  marginBottom: 14,
                }}>
                  <s.icon size={16} color="#2563EB" strokeWidth={1.8} />
                </div>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: "#111827", marginBottom: 5, lineHeight: 1.3 }}>{s.title}</h3>
                <p style={{ fontSize: 12, color: "#9CA3AF", lineHeight: 1.5 }}>{s.desc}</p>
                {i < flowSteps.length - 1 && (
                  <div style={{
                    display: "none", // hidden on mobile, shown on desktop via the row
                  }} />
                )}
              </div>
            ))}
          </div>

          {/* Step connector line */}
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 32 }}>
            {flowSteps.map((_, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#D1D5DB" }} />
                {i < flowSteps.length - 1 && (
                  <div style={{ width: 28, height: 1, background: "#E5E7EB" }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ background: "#F9FAFB", padding: "80px 24px" }}>
        <div style={{ maxWidth: 640, margin: "0 auto", textAlign: "center" }}>
          <h2 style={{
            fontSize: "clamp(28px, 4vw, 44px)",
            fontWeight: 800, letterSpacing: "-0.03em",
            color: "#111827", marginBottom: 16,
          }}>
            Ready to Modernize<br />Your Practice?
          </h2>
          <p style={{ fontSize: 16, color: "#6B7280", marginBottom: 36, lineHeight: 1.65 }}>
            Join healthcare professionals using CAVISTA for AI-powered,
            blockchain-verified EMR management.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            <button className="btn-hero-primary" onClick={() => navigate("/login?role=doctor")}>
              Start as Doctor
              <ArrowRight size={15} />
            </button>
            <button className="btn-hero-secondary" onClick={() => navigate("/login?role=patient")}>
              Patient Access
            </button>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ borderTop: "1px solid #F3F4F6", padding: "28px 24px" }}>
        <div style={{
          maxWidth: 1120, margin: "0 auto",
          display: "flex", flexWrap: "wrap",
          alignItems: "center", justifyContent: "space-between",
          gap: 16,
        }}>
          <div
            onClick={() => navigate("/")}
            style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}
          >
            <div style={{
              width: 26, height: 26, background: "#111827",
              borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg viewBox="0 0 100 100" fill="none" width="14" height="14">
                <path d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z" fill="white" />
              </svg>
            </div>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#111827" }}>CAVISTA</span>
          </div>
          <p style={{ fontSize: 12, color: "#9CA3AF" }}>
            © 2026 CAVISTA Smart EMR & Diagnostic Assistant. All rights reserved.
          </p>
          <div style={{ display: "flex", gap: 20 }}>
            {["Privacy", "Terms", "Security"].map(l => (
              <span key={l} style={{ fontSize: 12, color: "#9CA3AF", cursor: "pointer" }}
                onMouseEnter={e => (e.currentTarget.style.color = "#374151")}
                onMouseLeave={e => (e.currentTarget.style.color = "#9CA3AF")}
              >{l}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;