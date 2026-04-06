import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { getToken, getInitials } from "@/lib/auth";
import { TOOLS, SIDEBAR_CATEGORIES } from "@/data/tools";
import { useIsMobile } from "@/hooks/use-mobile";

// ── Types ────────────────────────────────────────────────────────────────────

interface UserRow {
  id: string;
  name: string;
  email: string;
  status: "pending" | "approved" | "rejected";
  isAdmin: boolean;
  createdAt: string;
}

interface CustomTool {
  id: string;
  icon: string;
  name: string;
  tagline: string;
  desc: string;
  tags: string[];
  badges: string[];
  pricingLabel?: string;
  rating?: number;
  url?: string;
  category: string;
  createdAt: string;
}

const EMPTY_FORM = {
  name: "", url: "", tagline: "", desc: "",
  category: SIDEBAR_CATEGORIES[0].id,
  tags: [] as string[],
  badges: ["freemium"] as string[],
  pricingLabel: "",
  rating: "",
  notify: false,
};

const STATUS_LABEL: Record<string, string> = { pending: "Pendente", approved: "Aprovada", rejected: "Rejeitada" };
const STATUS_COLOR: Record<string, string> = { pending: "#ffb347", approved: "#4caf70", rejected: "#ff6060" };
const BADGE_OPTIONS = [
  { id: "free", label: "Grátis" },
  { id: "freemium", label: "Freemium" },
  { id: "paid", label: "Pago" },
  { id: "hot", label: "🔥 Hot" },
  { id: "new", label: "✨ Novo" },
  { id: "popular", label: "🌟 Popular" },
];
type ActiveTab = "users" | "tools" | "email" | "import";
type FilterStatus = "all" | "pending" | "approved" | "rejected";

// ── Tag Input Component ───────────────────────────────────────────────────────

function TagInput({ tags, onChange, suggestions }: {
  tags: string[];
  onChange: (tags: string[]) => void;
  suggestions: string[];
}) {
  const [input, setInput] = useState("");
  const [showSugs, setShowSugs] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const filtered = input.trim().length > 0
    ? suggestions.filter((s) => norm(s).includes(norm(input)) && !tags.includes(s)).slice(0, 8)
    : suggestions.filter((s) => !tags.includes(s)).slice(0, 12);

  function addTag(tag: string) {
    const t = tag.trim();
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setInput("");
    setShowSugs(false);
    inputRef.current?.focus();
  }

  function removeTag(tag: string) { onChange(tags.filter((t) => t !== tag)); }

  function handleKeyDown(e: React.KeyboardEvent) {
    if ((e.key === "Enter" || e.key === ",") && input.trim()) {
      e.preventDefault();
      addTag(input);
    }
    if (e.key === "Backspace" && !input && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  }

  return (
    <div style={{ position: "relative" }}>
      <div
        onClick={() => { setShowSugs(true); inputRef.current?.focus(); }}
        style={{
          minHeight: 40, padding: "6px 10px", background: "var(--bg)",
          border: "1px solid var(--border-clr)", borderRadius: 8,
          display: "flex", flexWrap: "wrap", gap: 5, cursor: "text", alignItems: "center",
        }}
      >
        {tags.map((t) => (
          <span key={t} style={{
            background: "rgba(255,107,53,.15)", color: "var(--clr-accent)",
            border: "1px solid rgba(255,107,53,.3)", borderRadius: 5,
            padding: "2px 7px", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", gap: 4,
          }}>
            {t}
            <button onClick={(e) => { e.stopPropagation(); removeTag(t); }}
              style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", padding: 0, lineHeight: 1, fontSize: 12 }}>×</button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => { setInput(e.target.value); setShowSugs(true); }}
          onFocus={() => setShowSugs(true)}
          onBlur={() => setTimeout(() => setShowSugs(false), 150)}
          onKeyDown={handleKeyDown}
          placeholder={tags.length === 0 ? "Escreve uma tag e prime Enter…" : ""}
          style={{
            background: "transparent", border: "none", outline: "none",
            color: "var(--t1)", fontSize: 12, fontFamily: "inherit", flex: 1, minWidth: 100,
          }}
        />
      </div>
      {showSugs && filtered.length > 0 && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0, zIndex: 50,
          background: "#1a1a20", border: "1px solid var(--border-clr)", borderRadius: 8,
          marginTop: 4, padding: 8, display: "flex", flexWrap: "wrap", gap: 5, maxHeight: 180, overflowY: "auto",
        }}>
          {filtered.map((s) => (
            <button key={s}
              onMouseDown={(e) => { e.preventDefault(); addTag(s); }}
              style={{
                background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                color: "var(--t2)", borderRadius: 5, padding: "3px 9px",
                fontSize: 11, cursor: "pointer", fontFamily: "inherit",
              }}>{s}</button>
          ))}
        </div>
      )}
      <div style={{ fontSize: 10, color: "var(--t3)", marginTop: 4 }}>
        Prime <strong>Enter</strong> ou <strong>,</strong> para adicionar · Clica nas sugestões abaixo
      </div>
    </div>
  );
}

// ── Main Admin Page ───────────────────────────────────────────────────────────

export default function Admin() {
  const [, navigate] = useLocation();
  const { session, loading: authLoading, logout } = useAuth();
  const isMobile = useIsMobile();

  const [activeTab, setActiveTab] = useState<ActiveTab>("users");

  // Users state
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("pending");
  const [userSearch, setUserSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // Tools state
  const [tools, setTools] = useState<CustomTool[]>([]);
  const [loadingTools, setLoadingTools] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingTool, setEditingTool] = useState<CustomTool | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [confirmDeleteTool, setConfirmDeleteTool] = useState<string | null>(null);
  const [toolSearch, setToolSearch] = useState("");

  // Email state
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailResult, setEmailResult] = useState<{ sent: number; total: number; errors?: string[] } | null>(null);
  const [emailError, setEmailError] = useState("");

  // Invite single/bulk user state
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmails, setInviteEmails] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteResults, setInviteResults] = useState<{ email: string; ok: boolean; text: string }[]>([]);

  // Import state
  const [importParsed, setImportParsed] = useState<{ email: string; name: string }[]>([]);
  const [importSendEmails, setImportSendEmails] = useState(true);
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    emailsSent?: number;
    emailsSkipped?: boolean;
    reason?: string;
    results?: { email: string; name: string; alreadyExisted: boolean; magicToken: string }[];
    emailErrors?: string[];
  } | null>(null);
  const [importError, setImportError] = useState("");

  // Tag suggestions from static tools
  const tagSuggestions = useMemo(() => {
    const s = new Set<string>();
    TOOLS.forEach((t) => t.tags.forEach((tag) => s.add(tag)));
    return Array.from(s).sort();
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!session) { navigate("/login"); return; }
    if (!session.isAdmin) { navigate("/"); return; }
  }, [session, authLoading, navigate]);

  const token = () => getToken();

  // ── Load users ──────────────────────────────────────────────────────────────
  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${token()}` } });
      if (res.ok) { const d = await res.json(); setUsers(d.users); }
    } finally { setLoadingUsers(false); }
  }, []);

  // ── Load tools ──────────────────────────────────────────────────────────────
  const loadTools = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/tools", { headers: { Authorization: `Bearer ${token()}` } });
      if (res.ok) { const d = await res.json(); setTools(d.tools); }
    } finally { setLoadingTools(false); }
  }, []);

  useEffect(() => { loadUsers(); loadTools(); }, [loadUsers, loadTools]);

  // ── User actions ────────────────────────────────────────────────────────────
  async function handleUserAction(id: string, action: "approve" | "reject" | "pending") {
    setActionId(id);
    try {
      await fetch(`/api/admin/users/${id}/${action}`, { method: "POST", headers: { Authorization: `Bearer ${token()}` } });
      await loadUsers();
    } finally { setActionId(null); }
  }

  async function handleDeleteUser(id: string) {
    setActionId(id);
    try {
      await fetch(`/api/admin/users/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token()}` } });
      await loadUsers();
    } finally { setActionId(null); setConfirmDelete(null); }
  }

  // ── Tool actions ────────────────────────────────────────────────────────────
  function openNewForm() {
    setEditingTool(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
    setShowForm(true);
  }

  function openEditForm(tool: CustomTool) {
    setEditingTool(tool);
    setForm({
      name: tool.name,
      url: tool.url || "",
      tagline: tool.tagline,
      desc: tool.desc,
      category: tool.category,
      tags: [...tool.tags],
      badges: [...tool.badges],
      pricingLabel: tool.pricingLabel || "",
      rating: tool.rating?.toString() || "",
      notify: false,
    });
    setFormError("");
    setShowForm(true);
  }

  async function handlePublish() {
    if (!form.name.trim() || !form.tagline.trim() || !form.desc.trim() || !form.category) {
      setFormError("Nome, tagline, descrição e categoria são obrigatórios.");
      return;
    }
    setFormLoading(true);
    setFormError("");
    try {
      const body = {
        name: form.name,
        url: form.url,
        tagline: form.tagline,
        desc: form.desc,
        category: form.category,
        tags: form.tags,
        badges: form.badges,
        pricingLabel: form.pricingLabel || undefined,
        rating: form.rating ? parseFloat(form.rating) : undefined,
        stars: form.rating ? Math.round(parseFloat(form.rating)) : undefined,
      };

      let newTool: CustomTool | null = null;
      if (editingTool) {
        await fetch(`/api/admin/tools/${editingTool.id}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        const res = await fetch("/api/admin/tools", {
          method: "POST",
          headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const d = await res.json();
        newTool = d.tool;
      }

      await loadTools();
      setShowForm(false);

      // Send email notification if requested
      if (form.notify && !editingTool && newTool) {
        const approvedCount = users.filter((u) => u.status === "approved" && !u.isAdmin).length;
        if (approvedCount > 0) {
          const subject = `Nova ferramenta na biblioteca: ${newTool.name} ✨`;
          const html = buildEmailHtml(newTool);
          await fetch("/api/admin/broadcast", {
            method: "POST",
            headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
            body: JSON.stringify({ subject, html }),
          });
        }
      }
    } catch {
      setFormError("Erro ao publicar. Tenta novamente.");
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDeleteTool(id: string) {
    try {
      await fetch(`/api/admin/tools/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token()}` } });
      await loadTools();
    } finally { setConfirmDeleteTool(null); }
  }

  // ── Invite users by email ───────────────────────────────────────────────────
  async function handleInvite() {
    const rawEmails = inviteEmails
      .split(/[\n,;]+/)
      .map(e => e.trim().toLowerCase())
      .filter(e => e.includes("@"));
    if (!rawEmails.length) return;
    setInviteLoading(true);
    setInviteResults([]);
    const appUrl = `${window.location.protocol}//${window.location.host}`;
    const results: { email: string; ok: boolean; text: string }[] = [];
    for (const email of rawEmails) {
      const name = email.split("@")[0].replace(/[._+-]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
      try {
        const res = await fetch("/api/admin/users/invite", {
          method: "POST",
          headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, appUrl }),
        });
        const d = await res.json();
        if (!res.ok) {
          results.push({ email, ok: false, text: d.error || "Erro" });
        } else {
          const emailNote = d.emailSent ? " · email enviado ✓" : d.reason ? ` · sem email (${d.reason})` : "";
          results.push({ email, ok: true, text: d.alreadyExisted ? `conta já existia${emailNote}` : `conta criada${emailNote}` });
        }
      } catch {
        results.push({ email, ok: false, text: "Erro de rede" });
      }
    }
    setInviteResults(results);
    setInviteEmails("");
    await loadUsers();
    setInviteLoading(false);
  }

  // ── CSV import ──────────────────────────────────────────────────────────────
  function handleCsvFile(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split("\n").filter(l => l.trim());
      if (lines.length < 2) { setImportError("CSV sem dados."); return; }
      const parsed: { email: string; name: string }[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",");
        const email = (cols[4] ?? "").trim().replace(/"/g, "").toLowerCase();
        const firstName = (cols[2] ?? "").trim().replace(/"/g, "");
        const lastName = (cols[3] ?? "").trim().replace(/"/g, "");
        const name = [firstName, lastName].filter(Boolean).join(" ") || email.split("@")[0] || "Utilizador";
        if (email && email.includes("@")) parsed.push({ email, name });
      }
      setImportParsed(parsed);
      setImportResult(null);
      setImportError("");
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    if (!importParsed.length) { setImportError("Carrega um CSV primeiro."); return; }
    setImportLoading(true);
    setImportError("");
    setImportResult(null);
    try {
      const appUrl = `${window.location.protocol}//${window.location.host}`;
      const res = await fetch("/api/admin/import-users", {
        method: "POST",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ users: importParsed, sendEmails: importSendEmails, appUrl }),
      });
      const d = await res.json();
      if (!res.ok) { setImportError(d.error || "Erro no import."); }
      else { setImportResult(d); await loadUsers(); }
    } finally { setImportLoading(false); }
  }

  // ── Email broadcast ─────────────────────────────────────────────────────────
  async function handleBroadcast() {
    if (!emailSubject.trim() || !emailBody.trim()) {
      setEmailError("Assunto e mensagem são obrigatórios.");
      return;
    }
    setEmailSending(true);
    setEmailError("");
    setEmailResult(null);
    try {
      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ subject: emailSubject, html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0d0d0f;color:#fff;border-radius:12px">${emailBody.replace(/\n/g, "<br>")}</div>` }),
      });
      const d = await res.json();
      if (!res.ok) { setEmailError(d.error || "Erro ao enviar."); }
      else { setEmailResult(d); }
    } finally { setEmailSending(false); }
  }

  // ── Computed data ───────────────────────────────────────────────────────────
  const userCounts = useMemo(() => ({
    pending: users.filter((u) => u.status === "pending").length,
    approved: users.filter((u) => u.status === "approved").length,
    rejected: users.filter((u) => u.status === "rejected").length,
  }), [users]);

  const displayedUsers = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const q = norm(userSearch.trim());
    let list = filterStatus === "all" ? users : users.filter((u) => u.status === filterStatus);
    if (q) list = list.filter((u) => norm(u.name).includes(q) || norm(u.email).includes(q));
    return list;
  }, [users, filterStatus, userSearch]);

  const displayedTools = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const q = norm(toolSearch.trim());
    if (!q) return tools;
    return tools.filter((t) => norm(t.name).includes(q) || norm(t.tagline).includes(q) || norm(t.category).includes(q));
  }, [tools, toolSearch]);

  const approvedUserCount = useMemo(() => users.filter((u) => u.status === "approved" && !u.isAdmin).length, [users]);

  if (authLoading || !session?.isAdmin) return null;

  // ── Nav ──────────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", color: "var(--t1)", minHeight: "100vh" }}>
      <nav style={{
        background: "rgba(13,13,15,0.96)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)", padding: isMobile ? "0 14px" : "0 32px",
        height: 56, display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <a href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 30, height: 30, background: "var(--clr-accent)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: "#fff" }}>IA</div>
            {!isMobile && <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)" }}>IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em></div>}
          </a>
          <span style={{ color: "var(--border-clr)" }}>·</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: "var(--clr-accent)", letterSpacing: ".06em", textTransform: "uppercase" }}>Admin</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--clr-accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: "#fff" }}>
            {getInitials(session.name)}
          </div>
          <button onClick={() => { logout(); navigate("/"); }}
            style={{ background: "transparent", border: "1px solid var(--border-clr)", color: "var(--t2)", padding: "6px 12px", borderRadius: 6, fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit" }}>
            Sair
          </button>
        </div>
      </nav>

      {/* Tab navigation */}
      <div style={{
        borderBottom: "1px solid var(--border-clr)", background: "rgba(13,13,15,0.7)",
        position: "sticky", top: 56, zIndex: 90,
        padding: isMobile ? "0 4px" : "0 32px",
        display: "flex", gap: 0,
        overflowX: "auto", scrollbarWidth: "none",
      }}>
        {([
          { id: "users", label: isMobile ? "👥 Membros" : "👥 Utilizadores", badge: userCounts.pending },
          { id: "tools", label: isMobile ? "🛠 Tools" : "🛠 Ferramentas", badge: tools.length },
          { id: "import", label: isMobile ? "📥 CSV" : "📥 Import CSV" },
          { id: "email", label: isMobile ? "📧 Email" : "📧 Enviar Email" },
        ] as { id: ActiveTab; label: string; badge?: number }[]).map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{
              padding: isMobile ? "12px 14px" : "14px 20px",
              background: "transparent",
              border: "none", borderBottom: `2px solid ${activeTab === tab.id ? "var(--clr-accent)" : "transparent"}`,
              color: activeTab === tab.id ? "var(--clr-accent)" : "var(--t3)",
              fontSize: isMobile ? 11 : 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              display: "flex", alignItems: "center", gap: 5,
              whiteSpace: "nowrap", flexShrink: 0,
            }}>
            {tab.label}
            {tab.badge !== undefined && tab.badge > 0 && (
              <span style={{ background: "var(--clr-accent)", color: "#fff", fontSize: 9, fontWeight: 900, borderRadius: 10, padding: "2px 6px" }}>{tab.badge}</span>
            )}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: 1000, margin: "0 auto", padding: isMobile ? "20px 14px" : "32px 24px" }}>

        {/* ── USERS TAB ──────────────────────────────────────────────────────── */}
        {activeTab === "users" && (
          <div>
            <div style={{ marginBottom: 24, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
              <div>
                <h1 style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-.02em", marginBottom: 4 }}>Gestão de acessos</h1>
                <p style={{ fontSize: 13, color: "var(--t3)" }}>Acesso exclusivo a <strong style={{ color: "var(--clr-accent)" }}>catiacreator@gmail.com</strong>.</p>
              </div>
              <button
                onClick={() => { setShowInviteForm(!showInviteForm); setInviteResults([]); setInviteEmails(""); }}
                style={{
                  background: showInviteForm ? "var(--bg-card)" : "linear-gradient(135deg,#ff6b35,#ffb347)",
                  border: showInviteForm ? "1px solid var(--border-clr)" : "none",
                  borderRadius: 50, color: "#fff", fontWeight: 700, fontSize: 13,
                  padding: "10px 22px", cursor: "pointer", fontFamily: "inherit", flexShrink: 0,
                }}
              >
                {showInviteForm ? "Cancelar" : "+ Adicionar membro"}
              </button>
            </div>

            {/* Invite Form */}
            {showInviteForm && (
              <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 12, padding: "20px 24px", marginBottom: 24 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", margin: "0 0 4px" }}>
                  Adicionar membros por email
                </p>
                <p style={{ fontSize: 12, color: "var(--t3)", margin: "0 0 14px" }}>
                  Cola um ou vários emails (separados por linha, vírgula ou ponto-e-vírgula). Password inicial: <code style={{ background: "rgba(255,107,53,.12)", color: "var(--clr-accent)", padding: "2px 6px", borderRadius: 4, fontFamily: "monospace", fontWeight: 900 }}>creator123</code>
                </p>
                <textarea
                  value={inviteEmails}
                  onChange={(e) => setInviteEmails(e.target.value)}
                  placeholder={"joana@gmail.com\nrui.silva@hotmail.com\nana.ferreira@gmail.com"}
                  rows={4}
                  style={{
                    width: "100%", padding: "10px 12px", background: "var(--bg)",
                    border: "1px solid var(--border-clr)", borderRadius: 8, color: "var(--t1)",
                    fontSize: 13, fontFamily: "monospace", outline: "none", resize: "vertical",
                    boxSizing: "border-box", marginBottom: 12,
                  }}
                />
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <button
                    onClick={handleInvite}
                    disabled={inviteLoading || !inviteEmails.trim()}
                    style={{
                      background: (inviteLoading || !inviteEmails.trim()) ? "var(--bg)" : "var(--clr-accent)",
                      border: `1px solid ${(inviteLoading || !inviteEmails.trim()) ? "var(--border-clr)" : "transparent"}`,
                      borderRadius: 8, color: "#fff", fontWeight: 700,
                      fontSize: 13, padding: "10px 22px", cursor: (inviteLoading || !inviteEmails.trim()) ? "not-allowed" : "pointer",
                      fontFamily: "inherit", whiteSpace: "nowrap",
                    }}
                  >
                    {inviteLoading ? "A processar…" : "Adicionar + Enviar email"}
                  </button>
                  <span style={{ fontSize: 11, color: "var(--t3)" }}>
                    {inviteEmails.split(/[\n,;]+/).filter(e => e.trim().includes("@")).length > 0
                      ? `${inviteEmails.split(/[\n,;]+/).filter(e => e.trim().includes("@")).length} email(s) detectado(s)`
                      : "Cola os emails acima"}
                  </span>
                </div>

                {inviteResults.length > 0 && (
                  <div style={{ marginTop: 14 }}>
                    {inviteResults.map((r) => (
                      <div key={r.email} style={{
                        display: "flex", alignItems: "center", gap: 10,
                        padding: "6px 10px", borderRadius: 6, marginBottom: 4, fontSize: 12,
                        background: r.ok ? "rgba(76,175,112,.06)" : "rgba(255,96,96,.06)",
                        border: `1px solid ${r.ok ? "rgba(76,175,112,.2)" : "rgba(255,96,96,.2)"}`,
                      }}>
                        <span style={{ fontFamily: "monospace", color: r.ok ? "#4caf70" : "#ff6060", fontWeight: 700 }}>{r.email}</span>
                        <span style={{ color: "var(--t3)" }}>— {r.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 24 }}>
              {[
                { label: "Total", value: users.length, color: "var(--t2)", bg: "var(--bg-card)" },
                { label: "Pendentes", value: userCounts.pending, color: "#ffb347", bg: "rgba(255,179,71,.08)" },
                { label: "Aprovadas", value: userCounts.approved, color: "#4caf70", bg: "rgba(76,175,112,.08)" },
                { label: "Rejeitadas", value: userCounts.rejected, color: "#ff6060", bg: "rgba(255,96,96,.08)" },
              ].map((s) => (
                <div key={s.label} style={{ background: s.bg, border: `1px solid ${s.color}22`, borderRadius: 10, padding: "12px 16px" }}>
                  <div style={{ fontSize: 24, fontWeight: 900, color: s.color, lineHeight: 1 }}>{s.value}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "var(--t3)", textTransform: "uppercase", letterSpacing: ".06em", marginTop: 3 }}>{s.label}</div>
                </div>
              ))}
            </div>
            {/* Filters + Search */}
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ display: "flex", gap: 6 }}>
                {(["all", "pending", "approved", "rejected"] as FilterStatus[]).map((f) => (
                  <button key={f} onClick={() => setFilterStatus(f)}
                    style={{ padding: "6px 12px", borderRadius: 7, background: filterStatus === f ? "var(--clr-accent)" : "var(--bg-card)", border: `1px solid ${filterStatus === f ? "var(--clr-accent)" : "var(--border-clr)"}`, color: filterStatus === f ? "#fff" : "var(--t2)", fontSize: 10, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit" }}>
                    {f === "all" ? "Todos" : STATUS_LABEL[f]}
                  </button>
                ))}
              </div>
              <input type="text" placeholder="Pesquisar por nome ou email…" value={userSearch} onChange={(e) => setUserSearch(e.target.value)}
                style={{ flex: 1, minWidth: 200, padding: "7px 12px", background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 7, color: "var(--t1)", fontSize: 12, fontFamily: "inherit", outline: "none" }} />
              <span style={{ fontSize: 11, color: "var(--t3)", fontWeight: 600, whiteSpace: "nowrap" }}>{displayedUsers.length} resultado{displayedUsers.length !== 1 ? "s" : ""}</span>
            </div>
            {/* User list */}
            {loadingUsers ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>A carregar…</div>
            ) : displayedUsers.length === 0 ? (
              <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 12, padding: "40px 24px", textAlign: "center", color: "var(--t3)", fontSize: 13 }}>Nenhum utilizador encontrado.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {displayedUsers.map((u) => (
                  <div key={u.id}>
                    {confirmDelete === u.id && (
                      <div style={{ background: "rgba(255,96,96,.06)", border: "1px solid rgba(255,96,96,.3)", borderRadius: 10, padding: "12px 18px", marginBottom: 4, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                        <span style={{ fontSize: 12, color: "#ff6060", fontWeight: 700 }}>Eliminar <strong>{u.name}</strong>? Acção irreversível.</span>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button onClick={() => setConfirmDelete(null)} style={{ padding: "6px 12px", borderRadius: 6, background: "transparent", border: "1px solid var(--border-clr)", color: "var(--t2)", fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Cancelar</button>
                          <button disabled={actionId === u.id} onClick={() => handleDeleteUser(u.id)} style={{ padding: "6px 12px", borderRadius: 6, background: "rgba(255,96,96,.18)", border: "1px solid rgba(255,96,96,.4)", color: "#ff6060", fontSize: 10, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                            {actionId === u.id ? "A eliminar…" : "Eliminar definitivamente"}
                          </button>
                        </div>
                      </div>
                    )}
                    <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 10, padding: "13px 18px", display: "flex", alignItems: "center", gap: 13, flexWrap: "wrap" }}>
                      <div style={{ width: 36, height: 36, borderRadius: "50%", background: u.isAdmin ? "var(--clr-amber)" : "rgba(255,107,53,.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, color: u.isAdmin ? "#fff" : "var(--clr-accent)", flexShrink: 0 }}>
                        {getInitials(u.name)}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", marginBottom: 2 }}>
                          {u.name}
                          {u.isAdmin && <span style={{ marginLeft: 8, fontSize: 9, fontWeight: 800, letterSpacing: ".06em", background: "var(--clr-amber)", color: "#000", padding: "2px 6px", borderRadius: 4, textTransform: "uppercase" }}>Admin</span>}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--t3)" }}>{u.email}</div>
                        <div style={{ fontSize: 10, color: "var(--t3)", marginTop: 1 }}>
                          {new Date(u.createdAt).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })}
                        </div>
                      </div>
                      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: STATUS_COLOR[u.status], border: `1px solid ${STATUS_COLOR[u.status]}33`, background: `${STATUS_COLOR[u.status]}11`, padding: "4px 9px", borderRadius: 6, flexShrink: 0 }}>
                        {STATUS_LABEL[u.status]}
                      </div>
                      {!u.isAdmin && (
                        <div style={{ display: "flex", gap: 5 }}>
                          {u.status !== "approved" && (
                            <button disabled={actionId === u.id} onClick={() => handleUserAction(u.id, "approve")}
                              style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(76,175,112,.12)", border: "1px solid rgba(76,175,112,.3)", color: "#4caf70", fontSize: 10, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1 }}>
                              Aprovar
                            </button>
                          )}
                          {u.status !== "rejected" && (
                            <button disabled={actionId === u.id} onClick={() => handleUserAction(u.id, "reject")}
                              style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(255,96,96,.08)", border: "1px solid rgba(255,96,96,.25)", color: "#ff6060", fontSize: 10, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1 }}>
                              Rejeitar
                            </button>
                          )}
                          {u.status !== "pending" && (
                            <button disabled={actionId === u.id} onClick={() => handleUserAction(u.id, "pending")}
                              style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(255,179,71,.08)", border: "1px solid rgba(255,179,71,.25)", color: "#ffb347", fontSize: 10, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit", opacity: actionId === u.id ? 0.6 : 1 }}>
                              Pendente
                            </button>
                          )}
                          <button disabled={actionId === u.id} onClick={() => setConfirmDelete(confirmDelete === u.id ? null : u.id)}
                            style={{ padding: "5px 9px", borderRadius: 6, background: "transparent", border: "1px solid rgba(255,96,96,.2)", color: "rgba(255,96,96,.6)", fontSize: 13, cursor: "pointer", fontFamily: "inherit", opacity: actionId === u.id ? 0.4 : 1, display: "flex", alignItems: "center" }}
                            title="Eliminar utilizador">🗑</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TOOLS TAB ──────────────────────────────────────────────────────── */}
        {activeTab === "tools" && (
          <div>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
              <div>
                <h1 style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-.02em", marginBottom: 4 }}>Ferramentas criadas por ti</h1>
                <p style={{ fontSize: 13, color: "var(--t3)" }}>{tools.length} ferramenta{tools.length !== 1 ? "s" : ""} personalizadas · aparecem primeiro na biblioteca</p>
              </div>
              <button onClick={openNewForm}
                style={{ padding: "10px 20px", background: "var(--clr-accent)", border: "none", borderRadius: 8, color: "#fff", fontSize: 12, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 7 }}>
                ＋ Nova ferramenta
              </button>
            </div>

            {tools.length > 0 && (
              <input type="text" placeholder="Pesquisar ferramentas…" value={toolSearch} onChange={(e) => setToolSearch(e.target.value)}
                style={{ width: "100%", padding: "8px 14px", background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 8, color: "var(--t1)", fontSize: 12, fontFamily: "inherit", outline: "none", marginBottom: 16, boxSizing: "border-box" }} />
            )}

            {loadingTools ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>A carregar…</div>
            ) : displayedTools.length === 0 ? (
              <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 12, padding: "40px 24px", textAlign: "center" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>🛠</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--t2)", marginBottom: 6 }}>Ainda não criaste nenhuma ferramenta</div>
                <div style={{ fontSize: 12, color: "var(--t3)", marginBottom: 20 }}>Clica em "Nova ferramenta" para adicionar à biblioteca</div>
                <button onClick={openNewForm}
                  style={{ padding: "10px 20px", background: "var(--clr-accent)", border: "none", borderRadius: 8, color: "#fff", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                  ＋ Nova ferramenta
                </button>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border-clr)" }}>
                      {["Ferramenta", "Categoria", "Tags", "Badges", "Data", ""].map((h) => (
                        <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: 10, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--t3)", whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {displayedTools.map((t) => (
                      <tr key={t.id} style={{ borderBottom: "1px solid rgba(255,255,255,.04)" }}>
                        <td style={{ padding: "12px 14px", verticalAlign: "top" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ fontSize: 18 }}>{t.icon}</span>
                            <div>
                              <div style={{ fontWeight: 800, color: "var(--t1)", marginBottom: 2 }}>{t.name}</div>
                              <div style={{ fontSize: 11, color: "var(--t3)", maxWidth: 240 }}>{t.tagline}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px", verticalAlign: "top", whiteSpace: "nowrap" }}>
                          <span style={{ fontSize: 10, color: "var(--t2)", background: "var(--bg-card)", border: "1px solid var(--border-clr)", padding: "3px 8px", borderRadius: 5 }}>
                            {SIDEBAR_CATEGORIES.find((c) => c.id === t.category)?.label || t.category}
                          </span>
                        </td>
                        <td style={{ padding: "12px 14px", verticalAlign: "top" }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 3, maxWidth: 200 }}>
                            {t.tags.slice(0, 4).map((tag) => (
                              <span key={tag} style={{ fontSize: 9, background: "rgba(255,107,53,.1)", color: "var(--clr-accent)", border: "1px solid rgba(255,107,53,.2)", padding: "2px 6px", borderRadius: 4, fontWeight: 700 }}>{tag}</span>
                            ))}
                            {t.tags.length > 4 && <span style={{ fontSize: 9, color: "var(--t3)", fontWeight: 600 }}>+{t.tags.length - 4}</span>}
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px", verticalAlign: "top" }}>
                          <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                            {t.badges.map((b) => (
                              <span key={b} style={{ fontSize: 9, padding: "2px 6px", borderRadius: 4, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", background: b === "free" ? "rgba(76,175,112,.15)" : b === "paid" ? "rgba(255,179,71,.15)" : "rgba(139,92,246,.15)", color: b === "free" ? "#4caf70" : b === "paid" ? "#ffb347" : "#a78bfa" }}>{b}</span>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px", verticalAlign: "top", whiteSpace: "nowrap", color: "var(--t3)", fontSize: 11 }}>
                          {new Date(t.createdAt).toLocaleDateString("pt-PT", { day: "numeric", month: "short" })}
                        </td>
                        <td style={{ padding: "12px 14px", verticalAlign: "top" }}>
                          <div style={{ display: "flex", gap: 5 }}>
                            <button onClick={() => openEditForm(t)}
                              style={{ padding: "5px 10px", borderRadius: 6, background: "var(--bg-card)", border: "1px solid var(--border-clr)", color: "var(--t2)", fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                              Editar
                            </button>
                            {confirmDeleteTool === t.id ? (
                              <>
                                <button onClick={() => handleDeleteTool(t.id)}
                                  style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(255,96,96,.18)", border: "1px solid rgba(255,96,96,.4)", color: "#ff6060", fontSize: 10, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                                  Confirmar
                                </button>
                                <button onClick={() => setConfirmDeleteTool(null)}
                                  style={{ padding: "5px 10px", borderRadius: 6, background: "transparent", border: "1px solid var(--border-clr)", color: "var(--t3)", fontSize: 10, cursor: "pointer", fontFamily: "inherit" }}>
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <button onClick={() => setConfirmDeleteTool(t.id)}
                                style={{ padding: "5px 9px", borderRadius: 6, background: "transparent", border: "1px solid rgba(255,96,96,.2)", color: "rgba(255,96,96,.6)", fontSize: 13, cursor: "pointer" }}>🗑</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── IMPORT TAB ─────────────────────────────────────────────────────── */}
        {activeTab === "import" && (
          <div style={{ maxWidth: 720 }}>
            <div style={{ marginBottom: 28 }}>
              <h1 style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-.02em", marginBottom: 4 }}>Import membros por CSV</h1>
              <p style={{ fontSize: 13, color: "var(--t3)" }}>
                Carrega o CSV do Estúdio Creator para criar contas e enviar links de acesso automático. Válido 14 dias.
              </p>
            </div>

            {/* Drop zone */}
            {!importParsed.length && !importResult && (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleCsvFile(f); }}
                style={{
                  border: "2px dashed var(--border-clr)", borderRadius: 12, padding: "48px 24px",
                  textAlign: "center", marginBottom: 20, cursor: "pointer",
                  background: "rgba(255,107,53,.04)", transition: "border-color .2s",
                }}
                onClick={() => { const i = document.createElement("input"); i.type = "file"; i.accept = ".csv"; i.onchange = (e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) handleCsvFile(f); }; i.click(); }}
              >
                <div style={{ fontSize: 36, marginBottom: 12 }}>📥</div>
                <p style={{ color: "var(--t2)", fontSize: 15, fontWeight: 700, margin: "0 0 6px" }}>Arrasta o CSV aqui ou clica para selecionar</p>
                <p style={{ color: "var(--t3)", fontSize: 12, margin: 0 }}>Formato: export do Estúdio Creator (Circle.so)</p>
              </div>
            )}

            {importError && (
              <div style={{ background: "rgba(255,96,96,.08)", border: "1px solid rgba(255,96,96,.3)", borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 12, color: "#ff6060" }}>{importError}</div>
            )}

            {/* Preview parsed */}
            {importParsed.length > 0 && !importResult && (
              <div>
                <div style={{ background: "rgba(76,175,112,.08)", border: "1px solid rgba(76,175,112,.3)", borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 13, color: "#4caf70" }}>
                  ✓ CSV carregado — <strong>{importParsed.length} utilizadores</strong> válidos encontrados.
                </div>

                <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 10, overflow: "hidden", marginBottom: 20, maxHeight: 220, overflowY: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                    <thead>
                      <tr style={{ background: "rgba(255,107,53,.08)", borderBottom: "1px solid var(--border-clr)" }}>
                        <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, color: "var(--t2)" }}>Nome</th>
                        <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, color: "var(--t2)" }}>Email</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importParsed.map((u, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,.04)" }}>
                          <td style={{ padding: "7px 12px", color: "var(--t1)" }}>{u.name}</td>
                          <td style={{ padding: "7px 12px", color: "var(--t3)", fontFamily: "monospace" }}>{u.email}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, padding: "14px 18px", background: "var(--bg-card)", borderRadius: 10, border: "1px solid var(--border-clr)" }}>
                  <input type="checkbox" id="sendEmails" checked={importSendEmails} onChange={(e) => setImportSendEmails(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: "#ff6b35", cursor: "pointer" }} />
                  <label htmlFor="sendEmails" style={{ fontSize: 13, color: "var(--t1)", cursor: "pointer" }}>
                    Enviar email com link de acesso a cada utilizador
                    <span style={{ color: "var(--t3)", fontSize: 11, display: "block" }}>
                      Requer RESEND_API_KEY configurado · Links válidos 14 dias
                    </span>
                  </label>
                </div>

                <div style={{ display: "flex", gap: 12 }}>
                  <button onClick={handleImport} disabled={importLoading}
                    style={{
                      background: importLoading ? "var(--bg-card)" : "linear-gradient(135deg,#ff6b35,#ffb347)",
                      border: "none", borderRadius: 50, color: "#fff", fontWeight: 700,
                      fontSize: 14, padding: "12px 28px", cursor: importLoading ? "not-allowed" : "pointer", fontFamily: "inherit",
                    }}>
                    {importLoading ? "A importar..." : `🚀 Importar ${importParsed.length} utilizadores`}
                  </button>
                  <button onClick={() => { setImportParsed([]); setImportError(""); setImportResult(null); }}
                    style={{ background: "transparent", border: "1px solid var(--border-clr)", borderRadius: 50, color: "var(--t2)", fontWeight: 700, fontSize: 13, padding: "12px 20px", cursor: "pointer", fontFamily: "inherit" }}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {/* Results */}
            {importResult && (
              <div>
                <div style={{ background: "rgba(76,175,112,.08)", border: "1px solid rgba(76,175,112,.3)", borderRadius: 10, padding: "18px 20px", marginBottom: 20 }}>
                  <p style={{ color: "#4caf70", fontWeight: 700, fontSize: 15, margin: "0 0 8px" }}>✓ Import concluído!</p>
                  <p style={{ color: "var(--t2)", fontSize: 13, margin: "0 0 4px" }}>
                    <strong>{importResult.imported}</strong> contas criadas/atualizadas.
                    {importResult.emailsSent !== undefined && (
                      <> <strong>{importResult.emailsSent}</strong> emails enviados.</>
                    )}
                    {importResult.emailsSkipped && (
                      <span style={{ color: "#ffb347" }}> Emails não enviados: {importResult.reason}</span>
                    )}
                  </p>
                  {importResult.emailErrors && importResult.emailErrors.length > 0 && (
                    <p style={{ color: "#ff6060", fontSize: 12, margin: "4px 0 0" }}>
                      {importResult.emailErrors.length} email(s) falharam.
                    </p>
                  )}
                </div>

                {importResult.results && (
                  <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 10, overflow: "hidden", maxHeight: 320, overflowY: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                      <thead>
                        <tr style={{ background: "rgba(255,107,53,.08)", borderBottom: "1px solid var(--border-clr)" }}>
                          <th style={{ padding: "8px 12px", textAlign: "left", color: "var(--t2)", fontWeight: 700 }}>Nome</th>
                          <th style={{ padding: "8px 12px", textAlign: "left", color: "var(--t2)", fontWeight: 700 }}>Email</th>
                          <th style={{ padding: "8px 12px", textAlign: "left", color: "var(--t2)", fontWeight: 700 }}>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importResult.results.map((r, i) => (
                          <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,.04)" }}>
                            <td style={{ padding: "7px 12px", color: "var(--t1)" }}>{r.name}</td>
                            <td style={{ padding: "7px 12px", color: "var(--t3)", fontFamily: "monospace" }}>{r.email}</td>
                            <td style={{ padding: "7px 12px" }}>
                              <span style={{
                                fontSize: 10, fontWeight: 700, borderRadius: 6, padding: "2px 8px",
                                background: r.alreadyExisted ? "rgba(255,179,71,.15)" : "rgba(76,175,112,.15)",
                                color: r.alreadyExisted ? "#ffb347" : "#4caf70",
                              }}>
                                {r.alreadyExisted ? "Já existia" : "Nova conta"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <button onClick={() => { setImportParsed([]); setImportResult(null); setImportError(""); }}
                  style={{ marginTop: 16, background: "transparent", border: "1px solid var(--border-clr)", borderRadius: 50, color: "var(--t2)", fontWeight: 700, fontSize: 13, padding: "10px 20px", cursor: "pointer", fontFamily: "inherit" }}>
                  Fazer novo import
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── EMAIL TAB ──────────────────────────────────────────────────────── */}
        {activeTab === "email" && (
          <div style={{ maxWidth: 680 }}>
            <div style={{ marginBottom: 28 }}>
              <h1 style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-.02em", marginBottom: 4 }}>Enviar email a todos</h1>
              <p style={{ fontSize: 13, color: "var(--t3)" }}>
                Envia um email de disparo para os <strong style={{ color: "var(--clr-accent)" }}>{approvedUserCount} utilizadores aprovados</strong>.
              </p>
            </div>

            <div style={{ background: "rgba(255,179,71,.08)", border: "1px solid rgba(255,179,71,.25)", borderRadius: 10, padding: "14px 18px", marginBottom: 24, fontSize: 12, color: "#ffb347" }}>
              <strong>Atenção:</strong> Necessita do secret <code style={{ background: "rgba(255,179,71,.2)", padding: "2px 6px", borderRadius: 4, fontFamily: "monospace" }}>RESEND_API_KEY</code> configurado. Obtém uma chave gratuita em <a href="https://resend.com" target="_blank" rel="noopener noreferrer" style={{ color: "#ffb347" }}>resend.com</a>.
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: "var(--t2)", textTransform: "uppercase", letterSpacing: ".06em", display: "block", marginBottom: 6 }}>Assunto *</label>
                <input type="text" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Ex: Nova ferramenta na biblioteca: CapCut AI ✨"
                  style={{ width: "100%", padding: "10px 14px", background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 8, color: "var(--t1)", fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: "var(--t2)", textTransform: "uppercase", letterSpacing: ".06em", display: "block", marginBottom: 6 }}>Mensagem *</label>
                <textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Olá! Esta semana adicionámos uma nova ferramenta incrível à biblioteca..."
                  rows={8}
                  style={{ width: "100%", padding: "10px 14px", background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 8, color: "var(--t1)", fontSize: 13, fontFamily: "inherit", outline: "none", resize: "vertical", boxSizing: "border-box" }} />
                <div style={{ fontSize: 11, color: "var(--t3)", marginTop: 4 }}>Podes usar quebras de linha. O texto será enviado como HTML.</div>
              </div>

              {emailError && (
                <div style={{ background: "rgba(255,96,96,.08)", border: "1px solid rgba(255,96,96,.3)", borderRadius: 8, padding: "12px 16px", fontSize: 12, color: "#ff6060" }}>{emailError}</div>
              )}
              {emailResult && (
                <div style={{ background: "rgba(76,175,112,.08)", border: "1px solid rgba(76,175,112,.3)", borderRadius: 8, padding: "12px 16px", fontSize: 12, color: "#4caf70" }}>
                  ✓ Enviado para <strong>{emailResult.sent}</strong> de <strong>{emailResult.total}</strong> utilizadores.
                  {emailResult.errors && emailResult.errors.length > 0 && (
                    <div style={{ marginTop: 6, color: "#ff6060" }}>{emailResult.errors.length} erro(s): {emailResult.errors.slice(0, 3).join(", ")}</div>
                  )}
                </div>
              )}

              <button onClick={handleBroadcast} disabled={emailSending || approvedUserCount === 0}
                style={{ padding: "12px 24px", background: emailSending ? "var(--bg-card)" : "var(--clr-accent)", border: `1px solid ${emailSending ? "var(--border-clr)" : "var(--clr-accent)"}`, borderRadius: 8, color: emailSending ? "var(--t3)" : "#fff", fontSize: 12, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", cursor: emailSending || approvedUserCount === 0 ? "not-allowed" : "pointer", fontFamily: "inherit", alignSelf: "flex-start" }}>
                {emailSending ? "A enviar…" : `Enviar a ${approvedUserCount} utilizadores`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── TOOL FORM MODAL ──────────────────────────────────────────────────── */}
      {showForm && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", backdropFilter: "blur(6px)",
            zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
          }}>
          <div style={{
            background: "#141418", border: "1px solid var(--border-clr)", borderRadius: 16,
            width: "100%", maxWidth: 680, maxHeight: "90vh", overflowY: "auto",
            padding: "28px 28px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ fontSize: 17, fontWeight: 900, color: "var(--t1)", letterSpacing: "-.01em" }}>
                {editingTool ? "Editar ferramenta" : "Nova ferramenta"}
              </h2>
              <button onClick={() => setShowForm(false)}
                style={{ background: "transparent", border: "none", color: "var(--t3)", fontSize: 22, cursor: "pointer", lineHeight: 1 }}>×</button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* Row: Name + URL */}
              <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: 12 }}>
                <div>
                  <label style={labelStyle}>Nome *</label>
                  <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Ex: CapCut AI"
                    style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>URL</label>
                  <input value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                    placeholder="https://..."
                    style={inputStyle} />
                </div>
              </div>

              {/* Tagline */}
              <div>
                <label style={labelStyle}>Tagline * <span style={{ color: "var(--t3)", fontWeight: 500, textTransform: "none" }}>— uma frase curta</span></label>
                <input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                  placeholder="Ex: Editor de vídeo com IA para criadores"
                  style={inputStyle} />
              </div>

              {/* Description */}
              <div>
                <label style={labelStyle}>Descrição * <span style={{ color: "var(--t3)", fontWeight: 500, textTransform: "none" }}>— contexto real de criador</span></label>
                <textarea value={form.desc} onChange={(e) => setForm((f) => ({ ...f, desc: e.target.value }))}
                  placeholder="O que faz? Para quem? Quando usar? Qual o diferencial?"
                  rows={4}
                  style={{ ...inputStyle, resize: "vertical" }} />
              </div>

              {/* Category + Pricing label */}
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
                <div>
                  <label style={labelStyle}>Categoria *</label>
                  <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    style={{ ...inputStyle, appearance: "auto" }}>
                    {SIDEBAR_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Preço</label>
                  <input value={form.pricingLabel} onChange={(e) => setForm((f) => ({ ...f, pricingLabel: e.target.value }))}
                    placeholder="Ex: $0–15/mês"
                    style={inputStyle} />
                </div>
              </div>

              {/* Badges + Rating */}
              <div style={{ display: "grid", gridTemplateColumns: "3fr 1fr", gap: 12, alignItems: "start" }}>
                <div>
                  <label style={labelStyle}>Tipo de acesso</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 4 }}>
                    {BADGE_OPTIONS.map((b) => {
                      const on = form.badges.includes(b.id);
                      return (
                        <button key={b.id}
                          onClick={() => setForm((f) => ({
                            ...f,
                            badges: on ? f.badges.filter((x) => x !== b.id) : [...f.badges, b.id],
                          }))}
                          style={{
                            padding: "6px 12px", borderRadius: 7,
                            background: on ? "var(--clr-accent)" : "var(--bg-card)",
                            border: `1px solid ${on ? "var(--clr-accent)" : "var(--border-clr)"}`,
                            color: on ? "#fff" : "var(--t2)",
                            fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                          }}>
                          {b.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Avaliação (0–5)</label>
                  <input type="number" min={0} max={5} step={0.1} value={form.rating}
                    onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))}
                    placeholder="Ex: 4.5"
                    style={inputStyle} />
                </div>
              </div>

              {/* Tags */}
              <div>
                <label style={labelStyle}>Tags <span style={{ color: "var(--t3)", fontWeight: 500, textTransform: "none" }}>— palavras-chave de pesquisa</span></label>
                <TagInput
                  tags={form.tags}
                  onChange={(tags) => setForm((f) => ({ ...f, tags }))}
                  suggestions={tagSuggestions}
                />
              </div>

              {/* Notify */}
              {!editingTool && (
                <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                  <input type="checkbox" checked={form.notify} onChange={(e) => setForm((f) => ({ ...f, notify: e.target.checked }))}
                    style={{ width: 16, height: 16, accentColor: "var(--clr-accent)" }} />
                  <span style={{ fontSize: 12, color: "var(--t2)", fontWeight: 600 }}>
                    Notificar os {approvedUserCount} utilizadores aprovados por email ao publicar
                  </span>
                </label>
              )}

              {formError && (
                <div style={{ background: "rgba(255,96,96,.08)", border: "1px solid rgba(255,96,96,.3)", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#ff6060" }}>{formError}</div>
              )}

              {/* Actions */}
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", paddingTop: 8, borderTop: "1px solid var(--border-clr)" }}>
                <button onClick={() => setShowForm(false)}
                  style={{ padding: "10px 20px", background: "transparent", border: "1px solid var(--border-clr)", borderRadius: 8, color: "var(--t2)", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                  Cancelar
                </button>
                <button onClick={handlePublish} disabled={formLoading}
                  style={{ padding: "10px 24px", background: formLoading ? "var(--bg-card)" : "var(--clr-accent)", border: "none", borderRadius: 8, color: formLoading ? "var(--t3)" : "#fff", fontSize: 12, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", cursor: formLoading ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
                  {formLoading ? "A publicar…" : (editingTool ? "Guardar alterações" : "✓ Publicar ferramenta")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const labelStyle: React.CSSProperties = {
  fontSize: 10, fontWeight: 800, color: "var(--t2)", textTransform: "uppercase",
  letterSpacing: ".06em", display: "block", marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "9px 12px", background: "var(--bg)",
  border: "1px solid var(--border-clr)", borderRadius: 8,
  color: "var(--t1)", fontSize: 13, fontFamily: "inherit", outline: "none",
  boxSizing: "border-box",
};

// ── Email template builder ───────────────────────────────────────────────────

function buildEmailHtml(tool: { name: string; tagline: string; desc: string; url?: string; badges: string[] }): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0c;font-family:'Segoe UI',Arial,sans-serif">
  <div style="max-width:600px;margin:0 auto;padding:32px 24px">
    <div style="margin-bottom:28px">
      <span style="background:#ff6b35;color:#fff;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase">IA para Criadores</span>
    </div>
    <h1 style="color:#fff;font-size:26px;font-weight:900;margin:0 0 8px;letter-spacing:-.02em">
      Nova ferramenta na biblioteca ✨
    </h1>
    <p style="color:#888;font-size:14px;margin:0 0 28px">Curado por @catiacreator — só o que funciona de verdade.</p>
    <div style="background:#141418;border:1px solid #2a2a30;border-radius:16px;padding:24px;margin-bottom:24px">
      <h2 style="color:#ff6b35;font-size:20px;font-weight:900;margin:0 0 8px">${tool.name}</h2>
      <p style="color:#ccc;font-size:14px;font-weight:600;margin:0 0 12px">${tool.tagline}</p>
      <p style="color:#888;font-size:13px;line-height:1.65;margin:0 0 20px">${tool.desc}</p>
      ${tool.url ? `<a href="${tool.url}" style="display:inline-block;background:#ff6b35;color:#fff;padding:10px 22px;border-radius:8px;font-size:12px;font-weight:800;text-decoration:none;letter-spacing:.04em;text-transform:uppercase">Ver ferramenta →</a>` : ""}
    </div>
    <p style="color:#555;font-size:11px;text-align:center;margin:0">
      Recebeste este email porque és membro da plataforma IA para Criadores.<br>
      <a href="#" style="color:#ff6b35">Ver todas as ferramentas</a>
    </p>
  </div>
</body>
</html>`;
}
