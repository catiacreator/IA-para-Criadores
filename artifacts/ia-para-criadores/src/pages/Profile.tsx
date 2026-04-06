import { useState } from "react";
import { useLocation } from "wouter";
import { changePassword, getInitials } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";

export default function Profile() {
  const [, navigate] = useLocation();
  const { session, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  if (!session) {
    navigate("/login");
    return null;
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword !== confirmPassword) {
      setError("As novas passwords não coincidem.");
      return;
    }
    setLoading(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      if (result.ok) {
        setSuccess("Password alterada com sucesso.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setError(result.error || "Erro ao alterar password.");
      }
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/");
  }

  const initials = getInitials(session.name);
  const isAdmin = session.isAdmin;

  return (
    <div style={{
      fontFamily: "'Montserrat', sans-serif",
      background: "var(--bg)",
      minHeight: "100vh",
      color: "var(--t1)",
    }}>
      {/* NAV */}
      <nav style={{
        background: "rgba(13,13,15,0.96)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)",
        padding: "0 32px",
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <a href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <div style={{
            width: 30, height: 30, background: "var(--clr-accent)", borderRadius: 6,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, fontWeight: 900, color: "#fff",
          }}>IA</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)" }}>
            IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em>
          </div>
        </a>
        <button
          onClick={handleLogout}
          style={{
            background: "transparent",
            border: "1px solid var(--border-clr)",
            color: "var(--t2)",
            padding: "6px 14px",
            borderRadius: 6,
            fontSize: 11, fontWeight: 700,
            letterSpacing: ".04em", textTransform: "uppercase",
            cursor: "pointer", fontFamily: "inherit",
            transition: "all .15s",
          }}
        >
          Sair
        </button>
      </nav>

      <div style={{
        maxWidth: 520,
        margin: "48px auto",
        padding: "0 24px",
      }}>
        {/* Profile header */}
        <div style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border-clr)",
          borderRadius: 14, padding: "32px 32px 28px",
          marginBottom: 20,
          display: "flex", alignItems: "center", gap: 20,
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: "50%",
            background: "var(--clr-accent)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 22, fontWeight: 900, color: "#fff",
            flexShrink: 0,
          }}>
            {initials}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--t1)", marginBottom: 4 }}>
              {session.name}
            </div>
            <div style={{ fontSize: 12, color: "var(--t3)", fontWeight: 500 }}>
              {session.email}
            </div>
          </div>
        </div>

        {/* Change password card */}
        <div style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border-clr)",
          borderRadius: 14, padding: "28px 32px",
          marginBottom: 20,
        }}>
          <h2 style={{ fontSize: 14, fontWeight: 800, color: "var(--t1)", marginBottom: 20, letterSpacing: "-.01em" }}>
            Alterar password
          </h2>
          <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={labelStyle}>Password actual</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="A tua password actual"
                required
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Nova password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                required
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Confirmar nova password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repete a nova password"
                required
                style={inputStyle}
              />
            </div>

            {error && (
              <div style={{
                background: "rgba(255,80,80,.08)",
                border: "1px solid rgba(255,80,80,.25)",
                borderRadius: 8, padding: "10px 14px",
                fontSize: 12, color: "#ff6060",
              }}>
                {error}
              </div>
            )}
            {success && (
              <div style={{
                background: "rgba(80,200,100,.08)",
                border: "1px solid rgba(80,200,100,.25)",
                borderRadius: 8, padding: "10px 14px",
                fontSize: 12, color: "#4caf70",
              }}>
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: 4,
                background: "var(--clr-accent)", border: "none",
                color: "#fff", padding: "12px 0", borderRadius: 8,
                fontSize: 11, fontWeight: 800, letterSpacing: ".06em",
                textTransform: "uppercase", fontFamily: "inherit",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? "A guardar..." : "Guardar alterações"}
            </button>
          </form>
        </div>

        {/* Admin link */}
        {isAdmin && (
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid rgba(255,179,71,.3)",
            borderRadius: 14, padding: "24px 32px",
            display: "flex", alignItems: "center", justifyContent: "space-between",
            marginBottom: 20,
          }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", marginBottom: 3 }}>Painel de administração</div>
              <div style={{ fontSize: 11, color: "var(--t3)" }}>Gere os pedidos de acesso à plataforma.</div>
            </div>
            <button
              onClick={() => navigate("/admin")}
              style={{
                background: "rgba(255,179,71,.12)", border: "1px solid rgba(255,179,71,.3)",
                color: "var(--clr-amber)", padding: "9px 18px", borderRadius: 7,
                fontSize: 11, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Ir para admin →
            </button>
          </div>
        )}

        {/* Logout button */}
        <div style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border-clr)",
          borderRadius: 14, padding: "24px 32px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", marginBottom: 3 }}>Terminar sessão</div>
            <div style={{ fontSize: 11, color: "var(--t3)" }}>Sai da tua conta neste dispositivo.</div>
          </div>
          <button
            onClick={handleLogout}
            style={{
              background: "rgba(255,80,80,.08)",
              border: "1px solid rgba(255,80,80,.2)",
              color: "#ff6060",
              padding: "9px 18px", borderRadius: 7,
              fontSize: 11, fontWeight: 800,
              letterSpacing: ".05em", textTransform: "uppercase",
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11, fontWeight: 700, color: "var(--t3)",
  textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "11px 14px",
  background: "var(--bg-input)",
  border: "1px solid var(--border-clr)",
  borderRadius: 8, color: "var(--t1)",
  fontFamily: "'Montserrat', sans-serif",
  fontSize: 13, outline: "none", boxSizing: "border-box",
};
