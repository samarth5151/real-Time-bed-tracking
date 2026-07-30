import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: "100vh",
      background: "#ffffff",
      display: "flex",
      flexDirection: "column",
      fontFamily: "'Inter', -apple-system, system-ui, sans-serif",
      WebkitFontSmoothing: "antialiased",
    }}>
      {/* Nav */}
      <header style={{
        borderBottom: "1px solid #F3F4F6",
        padding: "0 24px",
        height: 56,
        display: "flex",
        alignItems: "center",
      }}>
        <div
          onClick={() => navigate("/")}
          style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}
        >
          <div style={{
            width: 30, height: 30,
            background: "#111827",
            borderRadius: 8,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg viewBox="0 0 100 100" fill="none" width="16" height="16">
              <path d="M35 30 H65 V45 H80 V65 H65 V80 H35 V65 H20 V45 H35 V30Z" fill="white" />
            </svg>
          </div>
          <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.02em", color: "#111827" }}>
            CAVISTA
          </span>
        </div>
      </header>

      {/* Body */}
      <div style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 24px",
        textAlign: "center",
      }}>
        <div style={{ maxWidth: 400 }}>
          {/* 404 number */}
          <div style={{
            fontSize: 96,
            fontWeight: 900,
            color: "#F3F4F6",
            lineHeight: 1,
            letterSpacing: "-0.05em",
            marginBottom: 16,
          }}>
            404
          </div>

          <h1 style={{
            fontSize: 22,
            fontWeight: 800,
            color: "#111827",
            letterSpacing: "-0.02em",
            marginBottom: 10,
          }}>
            Page not found
          </h1>

          <p style={{
            fontSize: 14,
            color: "#6B7280",
            lineHeight: 1.65,
            marginBottom: 36,
          }}>
            The page you're looking for doesn't exist or has been moved.
          </p>

          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button
              onClick={() => navigate(-1 as any)}
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                padding: "10px 18px",
                background: "#ffffff",
                border: "1.5px solid #E5E7EB",
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 600,
                color: "#374151",
                cursor: "pointer",
                transition: "all 0.15s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "#9CA3AF"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "#E5E7EB"; }}
            >
              <ArrowLeft size={14} /> Go back
            </button>
            <button
              onClick={() => navigate("/")}
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                padding: "10px 20px",
                background: "#111827",
                border: "none",
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 600,
                color: "#ffffff",
                cursor: "pointer",
                transition: "background 0.15s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#1f2937"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#111827"; }}
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
