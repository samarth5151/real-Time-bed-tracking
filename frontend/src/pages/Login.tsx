import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Mail,
  Lock,
  User,
  Stethoscope,
  ChevronRight,
  Eye,
  EyeOff,
  Check,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppStore } from "@/store/useAppStore";
import type { UserRole } from "@/store/useAppStore";
import { useToast } from "@/hooks/use-toast";
import { dbLogin, dbRegisterDoctor, dbRegisterPatient } from "@/services/api";

const Login = () => {
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get("role") as UserRole) || null;

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(initialRole);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const user = useAppStore((s) => s.user);
  const setAuth = useAppStore((s) => s.setAuth);
  const { toast } = useToast();

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === "doctor" ? "/doctor" : "/patient");
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setLoading(true);

    try {
      if (isLogin) {
        const result = await dbLogin(email, password, selectedRole);
        setAuth(
          {
            id: result.user_id,
            email: result.email,
            name: result.name,
            role: result.role,
            profile_completed: result.profile_completed,
          },
          null
        );
        toast({ title: `Welcome back, ${result.name}!` });
        navigate(result.role === "doctor" ? "/doctor" : "/patient");
      } else {
        if (!name.trim()) {
          toast({ title: "Name required", description: "Please enter your full name.", variant: "destructive" });
          setLoading(false);
          return;
        }
        if (selectedRole === "doctor") {
          await dbRegisterDoctor({ full_name: name, email, password });
        } else {
          await dbRegisterPatient({ full_name: name, email, password });
        }
        toast({ title: "Account created!", description: "Please sign in with your credentials." });
        setIsLogin(true);
        setPassword("");
        setName("");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Authentication failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const isDoctor = selectedRole === "doctor";

  const doctorFeatures = [
    "Voice-first EMR recording",
    "AI multi-agent diagnosis",
    "Blockchain-verified records",
    "Patient analytics dashboard",
  ];

  const patientFeatures = [
    "Full medical timeline",
    "Lab reports & diagnostics",
    "Prescription history",
    "Recovery plans & follow-ups",
  ];

  /* ─────────────────────────────────────────────────────────
     Shared style tokens — mirrors the homepage design system
  ───────────────────────────────────────────────────────── */
  const base: React.CSSProperties = {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
    WebkitFontSmoothing: "antialiased" as const,
    background: "#ffffff",
    minHeight: "100vh",
    color: "#111827",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px 14px 11px 40px",
    background: "#ffffff",
    border: "1.5px solid #E5E7EB",
    borderRadius: 10,
    color: "#111827",
    fontSize: 14,
    fontFamily: "inherit",
    outline: "none",
    transition: "border-color 0.15s, box-shadow 0.15s",
    boxSizing: "border-box" as const,
  };

  /* ════════════════════════════════════════════════════════
     STEP 1 — Role Selection
  ════════════════════════════════════════════════════════ */
  if (!selectedRole) {
    return (
      <div style={base}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
          * { box-sizing: border-box; }
          .role-card {
            border: 1.5px solid #E5E7EB;
            border-radius: 16px;
            padding: 28px 24px;
            background: #ffffff;
            cursor: pointer;
            transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
          }
          .role-card:hover {
            border-color: #111827;
            box-shadow: 0 8px 24px rgba(0,0,0,0.07);
            transform: translateY(-2px);
          }
          .back-btn {
            display: inline-flex; align-items: center; gap: 5px;
            background: none; border: none; cursor: pointer;
            color: #9CA3AF; font-size: 13px; font-weight: 500;
            padding: 0; font-family: inherit;
            transition: color 0.15s;
          }
          .back-btn:hover { color: #374151; }
        `}</style>

        {/* Nav */}
        <header style={{ borderBottom: "1px solid #F3F4F6", padding: "0 24px", height: 56, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div onClick={() => navigate("/")} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <div style={{ width: 30, height: 30, background: "#111827", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 100 100" fill="none" width="16" height="16">
                <path d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z" fill="white" />
              </svg>
            </div>
            <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.02em", color: "#111827" }}>CAVISTA</span>
          </div>
        </header>

        {/* Body */}
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "64px 24px" }}>
          <button className="back-btn" onClick={() => navigate("/")}>
            <ArrowLeft size={13} /> Back to home
          </button>

          <div style={{ marginTop: 40, marginBottom: 48 }}>
            <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: "#111827", marginBottom: 10 }}>
              Choose your portal
            </h1>
            <p style={{ fontSize: 15, color: "#6B7280", margin: 0 }}>
              Select your role to sign in or create an account.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            {/* Doctor card */}
            <div className="role-card" onClick={() => setSelectedRole("doctor")}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: "#EFF6FF", border: "1px solid #DBEAFE",
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 18,
              }}>
                <Stethoscope size={20} color="#2563EB" strokeWidth={1.8} />
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#111827", margin: 0 }}>Doctor</h3>
                <ChevronRight size={15} color="#D1D5DB" />
              </div>
              <p style={{ fontSize: 12, color: "#9CA3AF", lineHeight: 1.6, margin: "0 0 18px" }}>
                Manage patients, consultations, and AI diagnoses.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {["EMR", "AI Dx", "Prescribe"].map(t => (
                  <span key={t} style={{
                    fontSize: 10, fontWeight: 700, color: "#2563EB",
                    background: "#EFF6FF", border: "1px solid #DBEAFE",
                    padding: "2px 8px", borderRadius: 6,
                    letterSpacing: "0.02em",
                  }}>{t}</span>
                ))}
              </div>
            </div>

            {/* Patient card */}
            <div className="role-card" onClick={() => setSelectedRole("patient")}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: "#F0FDF4", border: "1px solid #BBF7D0",
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 18,
              }}>
                <User size={20} color="#16A34A" strokeWidth={1.8} />
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#111827", margin: 0 }}>Patient</h3>
                <ChevronRight size={15} color="#D1D5DB" />
              </div>
              <p style={{ fontSize: 12, color: "#9CA3AF", lineHeight: 1.6, margin: "0 0 18px" }}>
                Access your timeline, reports, and recovery plans.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {["Timeline", "Reports", "Recovery"].map(t => (
                  <span key={t} style={{
                    fontSize: 10, fontWeight: 700, color: "#16A34A",
                    background: "#F0FDF4", border: "1px solid #BBF7D0",
                    padding: "2px 8px", borderRadius: 6,
                    letterSpacing: "0.02em",
                  }}>{t}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ════════════════════════════════════════════════════════
     STEP 2 — Login / Register Form
  ════════════════════════════════════════════════════════ */
  return (
    <div style={base}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; }
        input::placeholder { color: #9CA3AF !important; }
        input:focus {
          border-color: #111827 !important;
          box-shadow: 0 0 0 3px rgba(17,24,39,0.06) !important;
          outline: none;
        }
        input:-webkit-autofill {
          -webkit-box-shadow: 0 0 0 100px #ffffff inset !important;
          -webkit-text-fill-color: #111827 !important;
        }
        .submit-btn {
          width: 100%; padding: 13px 20px;
          background: #111827; color: #ffffff;
          border: none; border-radius: 10px;
          font-size: 14px; font-weight: 600;
          cursor: pointer; font-family: inherit;
          display: flex; align-items: center; justify-content: center; gap: 7px;
          transition: background 0.15s, transform 0.15s, box-shadow 0.15s;
        }
        .submit-btn:hover:not(:disabled) {
          background: #1f2937;
          transform: translateY(-1px);
          box-shadow: 0 4px 16px rgba(0,0,0,0.12);
        }
        .submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .toggle-btn {
          background: none; border: none;
          color: #2563EB; font-size: 13px; font-weight: 600;
          cursor: pointer; padding: 0; font-family: inherit;
        }
        .toggle-btn:hover { text-decoration: underline; }
        .back-btn {
          display: inline-flex; align-items: center; gap: 5px;
          background: none; border: none; cursor: pointer;
          color: #9CA3AF; font-size: 13px; font-weight: 500;
          padding: 0; font-family: inherit; transition: color 0.15s;
        }
        .back-btn:hover { color: #374151; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      {/* Nav */}
      <header style={{ borderBottom: "1px solid #F3F4F6", padding: "0 24px", height: 56, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div onClick={() => navigate("/")} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
          <div style={{ width: 30, height: 30, background: "#111827", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 100 100" fill="none" width="16" height="16">
              <path d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z" fill="white" />
            </svg>
          </div>
          <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.02em", color: "#111827" }}>CAVISTA</span>
        </div>
        <span style={{ fontSize: 13, color: "#9CA3AF", fontWeight: 500 }}>
          {isDoctor ? "Doctor Portal" : "Patient Portal"}
        </span>
      </header>

      {/* Two-column layout */}
      <div style={{ display: "flex", minHeight: "calc(100vh - 56px)" }}>

        {/* ── Left info panel (hidden on mobile) ── */}
        <div style={{
          flex: "0 0 400px",
          background: "#FAFAFA",
          borderRight: "1px solid #F3F4F6",
          padding: "60px 48px",
          display: "flex",
          flexDirection: "column",
        }} className="info-panel">
          <style>{`.info-panel { display: flex; } @media(max-width: 768px){ .info-panel { display: none !important; } }`}</style>

          <div style={{ marginBottom: "auto" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: isDoctor ? "#EFF6FF" : "#F0FDF4",
              border: `1px solid ${isDoctor ? "#DBEAFE" : "#BBF7D0"}`,
              borderRadius: 100, padding: "4px 12px",
              fontSize: 11, fontWeight: 700,
              color: isDoctor ? "#2563EB" : "#16A34A",
              letterSpacing: "0.06em", textTransform: "uppercase" as const,
              marginBottom: 24,
            }}>
              {isDoctor ? "Doctor Portal" : "Patient Portal"}
            </div>
            <h2 style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.03em", color: "#111827", lineHeight: 1.2, marginBottom: 12 }}>
              {isLogin
                ? isDoctor ? "Your patients\nare waiting." : "Your health\nat a glance."
                : isDoctor ? "Start your\ndigital practice." : "Take control\nof your health."}
            </h2>
            <p style={{ fontSize: 14, color: "#6B7280", lineHeight: 1.7, marginBottom: 40 }}>
              {isDoctor
                ? "Manage consultations, get AI-generated insights, and keep patient records blockchain-verified."
                : "Access your complete medical history, lab results, prescriptions, and recovery plans in one place."}
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
              {(isDoctor ? doctorFeatures : patientFeatures).map((item, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{
                    width: 18, height: 18, borderRadius: "50%",
                    background: isDoctor ? "#DBEAFE" : "#BBF7D0",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    <Check size={10} color={isDoctor ? "#2563EB" : "#16A34A"} strokeWidth={3} />
                  </div>
                  <span style={{ fontSize: 13, color: "#374151", fontWeight: 500 }}>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom note */}
          <div style={{
            marginTop: 48, padding: "16px 18px",
            background: "#ffffff", border: "1px solid #E5E7EB",
            borderRadius: 12,
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#9CA3AF", letterSpacing: "0.08em", textTransform: "uppercase" as const, marginBottom: 6 }}>
              Secured by
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" as const }}>
              {["Blockchain Hash", "Multi-Agent AI", "Role-Based Access"].map(b => (
                <span key={b} style={{ fontSize: 11, fontWeight: 600, color: "#374151" }}>· {b}</span>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right form panel ── */}
        <div style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px 24px",
        }}>
          <div style={{ width: "100%", maxWidth: 380 }}>

            {/* Back */}
            <button className="back-btn" onClick={() => setSelectedRole(null)} style={{ marginBottom: 36 }}>
              <ArrowLeft size={13} /> Change role
            </button>

            {/* Heading */}
            <div style={{ marginBottom: 32 }}>
              <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: "#111827", marginBottom: 6, margin: "0 0 6px" }}>
                {isLogin ? "Sign in" : "Create account"}
              </h1>
              <p style={{ fontSize: 14, color: "#6B7280", margin: 0 }}>
                {isLogin
                  ? `Sign in as a ${isDoctor ? "healthcare provider" : "patient"}`
                  : `Register as a ${isDoctor ? "healthcare provider" : "patient"}`}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>

              {/* Full name — sign-up only */}
              {!isLogin && (
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 7, letterSpacing: "0.01em" }}>
                    Full name
                  </label>
                  <div style={{ position: "relative" }}>
                    <User size={14} color="#9CA3AF" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                    <input
                      type="text"
                      placeholder={isDoctor ? "Dr. Aditi Mehta" : "Rajesh Kumar"}
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required
                      style={inputStyle}
                    />
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 7, letterSpacing: "0.01em" }}>
                  Email address
                </label>
                <div style={{ position: "relative" }}>
                  <Mail size={14} color="#9CA3AF" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                  <input
                    type="email"
                    placeholder={isDoctor ? "doctor@hospital.com" : "patient@email.com"}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 7, letterSpacing: "0.01em" }}>
                  Password
                </label>
                <div style={{ position: "relative" }}>
                  <Lock size={14} color="#9CA3AF" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    style={{ ...inputStyle, paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                      background: "none", border: "none", cursor: "pointer", padding: 0,
                      color: "#9CA3AF", display: "flex", alignItems: "center",
                    }}
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {/* Divider before button */}
              <div style={{ height: 4 }} />

              {/* Submit */}
              <button type="submit" disabled={loading} className="submit-btn">
                {loading ? (
                  <>
                    <span style={{
                      width: 14, height: 14,
                      border: "2px solid rgba(255,255,255,0.3)",
                      borderTopColor: "#fff",
                      borderRadius: "50%",
                      animation: "spin 0.75s linear infinite",
                      display: "inline-block",
                    }} />
                    Please wait…
                  </>
                ) : (
                  <>
                    {isLogin ? "Sign In" : "Create Account"}
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "24px 0" }}>
              <div style={{ flex: 1, height: 1, background: "#F3F4F6" }} />
              <span style={{ fontSize: 12, color: "#9CA3AF", fontWeight: 500 }}>or</span>
              <div style={{ flex: 1, height: 1, background: "#F3F4F6" }} />
            </div>

            {/* Toggle login/signup */}
            <p style={{ textAlign: "center", fontSize: 13, color: "#6B7280", margin: 0 }}>
              {isLogin ? "Don't have an account? " : "Already have an account? "}
              <button
                type="button"
                className="toggle-btn"
                onClick={() => { setIsLogin(!isLogin); setPassword(""); setName(""); }}
              >
                {isLogin ? "Sign up" : "Sign in"}
              </button>
            </p>

          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
