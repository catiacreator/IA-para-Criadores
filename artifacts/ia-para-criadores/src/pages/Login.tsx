import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { register, login } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";

export default function Login() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const queryMode = new URLSearchParams(search).get("mode");
  const { refresh } = useAuth();
  const [mode, setMode] = useState<"login" | "register">(queryMode === "register" ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (mode === "register" && password !== confirmPassword) {
      setError("As passwords não coincidem.");
      return;
    }
    setLoading(true);
    try {
      const result =
        mode === "register"
          ? await register(name, email, password)
          : await login(email, password);
      if (result.ok) {
        await refresh();
        navigate(result.user?.isAdmin ? "/admin" : "/");
      } else {
        setError(result.error || "Erro desconhecido.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      fontFamily: "'Montserrat', sans-serif",
      background: "var(--bg)",
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    }}>
      {/* Logo */}
      <a href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10, marginBottom: 40 }}>
        <div style={{
          width: 36, height: 36, background: "var(--clr-accent)", borderRadius: 8,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, fontWeight: 900, color: "#fff",
        }}>IA</div>
        <div style={{ fontSize: 15, fontWeight: 800, color: "var(--t1)" }}>
          IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em>
        </div>
      </a>

      <div style={{
        width: "100%", maxWidth: 400,
        background: "var(--bg-card)",
        border: "1px solid var(--border-clr)",
        borderRadius: 14, padding: 36,
      }}>
        {/* Tab switcher */}
        <div style={{
          display: "flex", background: "var(--bg)", borderRadius: 8,
          padding: 4, marginBottom: 28, gap: 4,
        }}>
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(""); }}
              style={{
                flex: 1, padding: "8px 0",
                background: mode === m ? "var(--bg-card)" : "transparent",
                border: mode === m ? "1px solid var(--border-clr)" : "1px solid transparent",
                borderRadius: 6,
                fontSize: 12, fontWeight: 700,
                color: mode === m ? "var(--t1)" : "var(--t3)",
                cursor: "pointer", fontFamily: "inherit",
                letterSpacing: ".04em", textTransform: "uppercase",
                transition: "all .15s",
              }}
            >
              {m === "login" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {mode === "register" && (
            <div>
              <label style={labelStyle}>Nome</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="O teu nome"
                required
                style={inputStyle}
              />
            </div>
          )}

          <div>
            <label style={labelStyle}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@exemplo.com"
              required
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "Mínimo 6 caracteres" : "A tua password"}
              required
              style={inputStyle}
            />
          </div>

          {mode === "register" && (
            <div>
              <label style={labelStyle}>Confirmar password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repete a password"
                required
                style={inputStyle}
              />
            </div>
          )}

          {error && (
            <div style={{
              background: "rgba(255,80,80,.08)",
              border: "1px solid rgba(255,80,80,.25)",
              borderRadius: 8, padding: "10px 14px",
              fontSize: 12, color: "#ff6060", lineHeight: 1.5,
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 6,
              background: "var(--clr-accent)", border: "none",
              color: "#fff", padding: "13px 0", borderRadius: 8,
              fontSize: 12, fontWeight: 800, letterSpacing: ".06em",
              textTransform: "uppercase", fontFamily: "inherit",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.7 : 1, transition: "opacity .15s",
            }}
          >
            {loading ? "A processar..." : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>
      </div>

      <p style={{ marginTop: 24, fontSize: 12, color: "var(--t3)", textAlign: "center", lineHeight: 1.6 }}>
        Acesso sujeito a aprovação pela administração.
      </p>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 700,
  color: "var(--t3)",
  textTransform: "uppercase",
  letterSpacing: ".06em",
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "11px 14px",
  background: "var(--bg-input)",
  border: "1px solid var(--border-clr)",
  borderRadius: 8,
  color: "var(--t1)",
  fontFamily: "'Montserrat', sans-serif",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};
