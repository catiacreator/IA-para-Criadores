import { useState, useEffect, useCallback, useMemo } from "react";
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

type FilterStatus = "all" | "pending" | "approved" | "rejected";

export default function Admin() {
  const [, navigate] = useLocation();
  const { session, logout } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("pending");
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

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

  async function handleAction(id: string, action: "approve" | "reject" | "pending") {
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

  async function handleDelete(id: string) {
    setActionId(id);
    const token = getToken();
    try {
      await fetch(`/api/admin/users/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      await loadUsers();
    } finally {
      setActionId(null);
      setConfirmDelete(null);
    }
  }

  const counts = useMemo(() => ({
    pending: users.filter((u) => u.status === "pending").length,
    approved: users.filter((u) => u.status === "approved").length,
    rejected: users.filter((u) => u.status === "rejected").length,
  }), [users]);

  const displayed = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const q = norm(search.trim());
    let list = filter === "all" ? users : users.filter((u) => u.status === filter);
    if (q) list = list.filter((u) => norm(u.name).includes(q) || norm(u.email).includes(q));
    return list;
  }, [users, filter, search]);

  if (!session?.isAdmin) return null;

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", color: "var(--t1)", minHeight: "100vh" }}>
      {/* Nav */}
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

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "40px 24px" }}>
        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 22, fontWeight: 900, color: "var(--t1)", marginBottom: 4, letterSpacing: "-.02em" }}>
            Painel de administração
          </h1>
          <p style={{ fontSize: 13, color: "var(--t3)" }}>
            Gere os pedidos de acesso. Acesso exclusivo a <strong style={{ color: "var(--clr-accent)" }}>catiacreator@gmail.com</strong>.
          </p>
        </div>

        {/* Stats cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 12, marginBottom: 28 }}>
          {[
            { label: "Total", value: users.length, color: "var(--t2)", bg: "var(--bg-card)" },
            { label: "Pendentes", value: counts.pending, color: "#ffb347", bg: "rgba(255,179,71,.08)" },
            { label: "Aprovadas", value: counts.approved, color: "#4caf70", bg: "rgba(76,175,112,.08)" },
            { label: "Rejeitadas", value: counts.rejected, color: "#ff6060", bg: "rgba(255,96,96,.08)" },
          ].map((s) => (
            <div key={s.label} style={{
              background: s.bg, border: `1px solid ${s.color}22`,
              borderRadius: 10, padding: "14px 18px",
            }}>
              <div style={{ fontSize: 26, fontWeight: 900, color: s.color, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: 10, fontWeight: 700, color: "var(--t3)", textTransform: "uppercase", letterSpacing: ".06em", marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Filters + Search */}
        <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(["all", "pending", "approved", "rejected"] as FilterStatus[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  padding: "7px 14px", borderRadius: 8,
                  background: filter === f ? "var(--clr-accent)" : "var(--bg-card)",
                  border: `1px solid ${filter === f ? "var(--clr-accent)" : "var(--border-clr)"}`,
                  color: filter === f ? "#fff" : "var(--t2)",
                  fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase",
                  cursor: "pointer", fontFamily: "inherit", transition: "all .15s",
                }}
              >
                {f === "all" ? "Todos" : STATUS_LABEL[f]}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Pesquisar por nome ou email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              flex: 1, minWidth: 200, padding: "8px 14px",
              background: "var(--bg-card)", border: "1px solid var(--border-clr)",
              borderRadius: 8, color: "var(--t1)", fontSize: 12, fontFamily: "inherit",
              outline: "none",
            }}
          />
          <span style={{ fontSize: 11, color: "var(--t3)", fontWeight: 600, whiteSpace: "nowrap" }}>
            {displayed.length} resultado{displayed.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* User list */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>
            A carregar…
          </div>
        ) : displayed.length === 0 ? (
          <div style={{
            background: "var(--bg-card)", border: "1px solid var(--border-clr)",
            borderRadius: 12, padding: "48px 24px", textAlign: "center",
            color: "var(--t3)", fontSize: 13,
          }}>
            Nenhum utilizador encontrado.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {displayed.map((u) => (
              <div key={u.id}>
                {/* Confirm delete overlay */}
                {confirmDelete === u.id && (
                  <div style={{
                    background: "rgba(255,96,96,.06)", border: "1px solid rgba(255,96,96,.3)",
                    borderRadius: 10, padding: "14px 20px", marginBottom: 4,
                    display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12,
                  }}>
                    <span style={{ fontSize: 12, color: "#ff6060", fontWeight: 700 }}>
                      Tens a certeza que queres eliminar <strong>{u.name}</strong>? Esta acção não pode ser desfeita.
                    </span>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        style={{
                          padding: "7px 14px", borderRadius: 7, background: "transparent",
                          border: "1px solid var(--border-clr)", color: "var(--t2)",
                          fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                        }}
                      >Cancelar</button>
                      <button
                        disabled={actionId === u.id}
                        onClick={() => handleDelete(u.id)}
                        style={{
                          padding: "7px 14px", borderRadius: 7,
                          background: "rgba(255,96,96,.18)", border: "1px solid rgba(255,96,96,.4)",
                          color: "#ff6060", fontSize: 11, fontWeight: 800,
                          cursor: actionId === u.id ? "not-allowed" : "pointer",
                          fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1,
                        }}
                      >
                        {actionId === u.id ? "A eliminar…" : "Eliminar definitivamente"}
                      </button>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                    borderRadius: 10, padding: "14px 20px",
                    display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap",
                  }}
                >
                  {/* Avatar */}
                  <div style={{
                    width: 38, height: 38, borderRadius: "50%",
                    background: u.isAdmin ? "var(--clr-amber)" : "rgba(255,107,53,.18)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, fontWeight: 900,
                    color: u.isAdmin ? "#fff" : "var(--clr-accent)",
                    flexShrink: 0,
                  }}>
                    {getInitials(u.name)}
                  </div>

                  {/* Info */}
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

                  {/* Status badge */}
                  <div style={{
                    fontSize: 10, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase",
                    color: STATUS_COLOR[u.status], border: `1px solid ${STATUS_COLOR[u.status]}33`,
                    background: `${STATUS_COLOR[u.status]}11`, padding: "4px 10px", borderRadius: 6,
                    flexShrink: 0,
                  }}>
                    {STATUS_LABEL[u.status]}
                  </div>

                  {/* Actions */}
                  {!u.isAdmin && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {u.status !== "approved" && (
                        <button
                          disabled={actionId === u.id}
                          onClick={() => handleAction(u.id, "approve")}
                          style={{
                            padding: "6px 12px", borderRadius: 6,
                            background: "rgba(76,175,112,.12)", border: "1px solid rgba(76,175,112,.3)",
                            color: "#4caf70", fontSize: 10, fontWeight: 800,
                            letterSpacing: ".04em", textTransform: "uppercase",
                            cursor: actionId === u.id ? "not-allowed" : "pointer",
                            fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1,
                          }}
                        >Aprovar</button>
                      )}
                      {u.status !== "rejected" && (
                        <button
                          disabled={actionId === u.id}
                          onClick={() => handleAction(u.id, "reject")}
                          style={{
                            padding: "6px 12px", borderRadius: 6,
                            background: "rgba(255,96,96,.08)", border: "1px solid rgba(255,96,96,.25)",
                            color: "#ff6060", fontSize: 10, fontWeight: 800,
                            letterSpacing: ".04em", textTransform: "uppercase",
                            cursor: actionId === u.id ? "not-allowed" : "pointer",
                            fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1,
                          }}
                        >Rejeitar</button>
                      )}
                      {u.status !== "pending" && (
                        <button
                          disabled={actionId === u.id}
                          onClick={() => handleAction(u.id, "pending")}
                          style={{
                            padding: "6px 12px", borderRadius: 6,
                            background: "rgba(255,179,71,.08)", border: "1px solid rgba(255,179,71,.25)",
                            color: "#ffb347", fontSize: 10, fontWeight: 800,
                            letterSpacing: ".04em", textTransform: "uppercase",
                            cursor: actionId === u.id ? "not-allowed" : "pointer",
                            fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1,
                          }}
                        >Pendente</button>
                      )}
                      <button
                        disabled={actionId === u.id}
                        onClick={() => setConfirmDelete(confirmDelete === u.id ? null : u.id)}
                        style={{
                          padding: "6px 10px", borderRadius: 6,
                          background: "transparent", border: "1px solid rgba(255,96,96,.2)",
                          color: "rgba(255,96,96,.6)", fontSize: 14, lineHeight: 1,
                          cursor: actionId === u.id ? "not-allowed" : "pointer",
                          fontFamily: "inherit", opacity: actionId === u.id ? 0.4 : 1,
                          display: "flex", alignItems: "center",
                        }}
                        title="Eliminar utilizador"
                      >🗑</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
