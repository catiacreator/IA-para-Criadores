import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";

export default function MagicLogin() {
  const [, navigate] = useLocation();
  const { refresh } = useAuth();
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token) {
      setErrorMsg("Link inválido — falta o token.");
      setStatus("error");
      return;
    }

    fetch(`/api/auth/magic/${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({})) as { error?: string };
          throw new Error(body.error ?? "Link inválido ou expirado.");
        }
        return r.json() as Promise<{ token: string; user: object }>;
      })
      .then(({ token: sessionToken }) => {
        localStorage.setItem("iapc_token", sessionToken);
        refresh();
        navigate("/");
      })
      .catch((e: Error) => {
        setErrorMsg(e.message);
        setStatus("error");
      });
  }, [navigate, refresh]);

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center",
      justifyContent: "center", background: "#0d0d0f", flexDirection: "column", gap: 24,
    }}>
      {status === "loading" ? (
        <>
          <div style={{
            width: 48, height: 48, border: "4px solid #ff6b35",
            borderTopColor: "transparent", borderRadius: "50%",
            animation: "spin 0.7s linear infinite",
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p style={{ color: "#b0b0b0", fontFamily: "Montserrat, sans-serif", fontSize: 16 }}>
            A autenticar...
          </p>
        </>
      ) : (
        <div style={{
          background: "#18181b", border: "1px solid #2a2a2e", borderRadius: 16,
          padding: "36px 40px", textAlign: "center", maxWidth: 400,
        }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
          <h2 style={{
            color: "#f1f1f1", fontFamily: "Montserrat, sans-serif",
            fontSize: 20, fontWeight: 700, margin: "0 0 12px",
          }}>
            Link inválido
          </h2>
          <p style={{ color: "#888", fontSize: 14, margin: "0 0 24px" }}>{errorMsg}</p>
          <button
            onClick={() => navigate("/login")}
            style={{
              background: "linear-gradient(135deg,#ff6b35,#ffb347)", border: "none",
              borderRadius: 50, color: "#fff", fontWeight: 700, fontSize: 15,
              padding: "12px 28px", cursor: "pointer",
            }}
          >
            Ir para o login
          </button>
        </div>
      )}
    </div>
  );
}
