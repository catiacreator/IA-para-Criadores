import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { getToken, getInitials } from "@/lib/auth";

interface UserRow {
  id: string;
  name: string;
  email: string;
  status: "pending" | "approved" | "rejected";
  isAdmin: boolean;
  createdAt: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  approved: "Aprovada",
  rejected: "Rejeitada",
};

const STATUS_COLOR: Record<string, string> = {
  pending: "#ffb347",
  approved: "#4caf70",
  rejected: "#ff6060",
};

export default function Admin() {
  const [, navigate] = useLocation();
  const { session, logout } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");

  useEffect(() => {
    if (!session) { navigate("/login"); return; }
    if (!session.isAdmin) { navigate("/"); return; }
  }, [session, navigate]);

  const loadUsers = useCallback(async () => {
    const token = getToken();
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  async function handleAction(id: string, action: "approve" | "reject") {
    setActionId(id);
    const token = getToken();
    try {
      await fetch(`/api/admin/users/${id}/${action}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      await loadUsers();
    } finally {
      setActionId(null);
    }
  }

  const displayed = filter === "all" ? users : users.filter((u) => u.status === filter);
  const counts = {
    pending: users.filter((u) => u.status === "pending").length,
    approved: users.filter((u) => u.status === "approved").length,
    rejected: users.filter((u) => u.status === "rejected").length,
  };

  if (!session?.isAdmin) return null;

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", color: "var(--t1)", minHeight: "100vh" }}>
      <nav style={{
        background: "rgba(13,13,15,0.96)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)", padding: "0 32px",
        height: 56, display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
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
          <span style={{ color: "var(--border-clr)" }}>·</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: "var(--clr-accent)", letterSpacing: ".06em", textTransform: "uppercase" }}>Admin</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: "50%", background: "var(--clr-accent)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, fontWeight: 900, color: "#fff",
          }}>
            {getInitials(session.name)}
          </div>
          <button
            onClick={() => { logout(); navigate("/"); }}
            style={{
              background: "transparent", border: "1px solid var(--border-clr)",
              color: "var(--t2)", padding: "6px 14px", borderRadius: 6,
              fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase",
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Sair
          </button>
        </div>
      </nav>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 22, fontWeight: 900, color: "var(--t1)", marginBottom: 6, letterSpacing: "-.02em" }}>
            Painel de administração
          </h1>
          <p style={{ fontSize: 13, color: "var(--t3)" }}>Gere os pedidos de acesso à plataforma.</p>
        </div>

        {/* Stats */}
        <div style={{ display: "flex", gap: 12, marginBottom: 28, flexWrap: "wrap" }}>
          {(["all", "pending", "approved", "rejected"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: "8px 16px", borderRadius: 8,
                background: filter === f ? "var(--clr-accent)" : "var(--bg-card)",
                border: `1px solid ${filter === f ? "var(--clr-accent)" : "var(--border-clr)"}`,
                color: filter === f ? "#fff" : "var(--t2)",
                fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase",
                cursor: "pointer", fontFamily: "inherit", transition: "all .15s",
              }}
            >
              {f === "all" ? `Todos (${users.length})` : `${STATUS_LABEL[f]} (${counts[f]})`}
            </button>
          ))}
        </div>

        {/* User list */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>
            A carregar...
          </div>
        ) : displayed.length === 0 ? (
          <div style={{
            background: "var(--bg-card)", border: "1px solid var(--border-clr)",
            borderRadius: 12, padding: "48px 24px", textAlign: "center",
            color: "var(--t3)", fontSize: 13,
          }}>
            Nenhum utilizador {filter !== "all" ? `com estado "${STATUS_LABEL[filter]}"` : "registado"}.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {displayed.map((u) => (
              <div
                key={u.id}
                style={{
                  background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                  borderRadius: 10, padding: "16px 20px",
                  display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
                }}
              >
                <div style={{
                  width: 40, height: 40, borderRadius: "50%",
                  background: u.isAdmin ? "var(--clr-amber)" : "rgba(255,107,53,.18)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 13, fontWeight: 900,
                  color: u.isAdmin ? "#fff" : "var(--clr-accent)",
                  flexShrink: 0,
                }}>
                  {getInitials(u.name)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", marginBottom: 2 }}>
                    {u.name}
                    {u.isAdmin && (
                      <span style={{
                        marginLeft: 8, fontSize: 9, fontWeight: 800, letterSpacing: ".06em",
                        background: "var(--clr-amber)", color: "#000",
                        padding: "2px 6px", borderRadius: 4, textTransform: "uppercase",
                      }}>Admin</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--t3)" }}>{u.email}</div>
                  <div style={{ fontSize: 10, color: "var(--t3)", marginTop: 2 }}>
                    Registado em {new Date(u.createdAt).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" })}
                  </div>
                </div>
                <div style={{
                  fontSize: 10, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase",
                  color: STATUS_COLOR[u.status], border: `1px solid ${STATUS_COLOR[u.status]}22`,
                  background: `${STATUS_COLOR[u.status]}11`, padding: "4px 10px", borderRadius: 6,
                }}>
                  {STATUS_LABEL[u.status]}
                </div>
                {!u.isAdmin && (
                  <div style={{ display: "flex", gap: 8 }}>
                    {u.status !== "approved" && (
                      <button
                        disabled={actionId === u.id}
                        onClick={() => handleAction(u.id, "approve")}
                        style={{
                          padding: "7px 14px", borderRadius: 7,
                          background: "rgba(76,175,112,.12)", border: "1px solid rgba(76,175,112,.3)",
                          color: "#4caf70", fontSize: 11, fontWeight: 800,
                          letterSpacing: ".04em", textTransform: "uppercase",
                          cursor: actionId === u.id ? "not-allowed" : "pointer",
                          fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1,
                        }}
                      >
                        Aprovar
                      </button>
                    )}
                    {u.status !== "rejected" && (
                      <button
                        disabled={actionId === u.id}
                        onClick={() => handleAction(u.id, "reject")}
                        style={{
                          padding: "7px 14px", borderRadius: 7,
                          background: "rgba(255,96,96,.08)", border: "1px solid rgba(255,96,96,.25)",
                          color: "#ff6060", fontSize: 11, fontWeight: 800,
                          letterSpacing: ".04em", textTransform: "uppercase",
                          cursor: actionId === u.id ? "not-allowed" : "pointer",
                          fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1,
                        }}
                      >
                        Rejeitar
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
