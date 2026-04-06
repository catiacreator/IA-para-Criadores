import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { changePassword, getInitials, getToken } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";
import { TOOLS } from "@/data/tools";

function authHeaders() {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

interface UserProfile {
  displayName: string;
  bio: string;
  photoUrl: string;
  top3Tools: string[];
}

export default function Profile() {
  const [, navigate] = useLocation();
  const { session, logout } = useAuth();

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");
  const [pwLoading, setPwLoading] = useState(false);

  // Profile state
  const [profile, setProfile] = useState<UserProfile>({ displayName: "", bio: "", photoUrl: "", top3Tools: [] });
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profError, setProfError] = useState("");
  const [profSuccess, setProfSuccess] = useState("");
  const [profLoading, setProfLoading] = useState(false);
  const [toolQuery, setToolQuery] = useState("");
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!session) return;
    fetch("/api/forum/profile/me", { headers: authHeaders() as any })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.profile) {
          setProfile({
            displayName: d.profile.displayName || "",
            bio: d.profile.bio || "",
            photoUrl: d.profile.photoUrl || "",
            top3Tools: d.profile.top3Tools || [],
          });
        }
        setProfileLoaded(true);
      });
  }, [session]);

  if (!session) {
    navigate("/login");
    return null;
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(""); setPwSuccess("");
    if (newPassword !== confirmPassword) { setPwError("As novas passwords não coincidem."); return; }
    setPwLoading(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      if (result.ok) {
        setPwSuccess("Password alterada com sucesso.");
        setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      } else {
        setPwError(result.error || "Erro ao alterar password.");
      }
    } finally { setPwLoading(false); }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfError(""); setProfSuccess("");
    setProfLoading(true);
    try {
      const r = await fetch("/api/forum/profile/me", {
        method: "PUT", headers: authHeaders() as any,
        body: JSON.stringify(profile),
      });
      if (r.ok) { setProfSuccess("Perfil actualizado com sucesso."); }
      else { const d = await r.json(); setProfError(d.error || "Erro ao guardar."); }
    } finally { setProfLoading(false); }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    setProfError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const token = getToken();
      const r = await fetch("/api/forum/upload", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const d = await r.json();
      if (r.ok && d.url) {
        setProfile(p => ({ ...p, photoUrl: d.url }));
      } else {
        setProfError(d.error || "Erro ao fazer upload da foto.");
      }
    } catch {
      setProfError("Erro ao fazer upload da foto.");
    } finally {
      setPhotoUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  }

  function handleLogout() { logout(); navigate("/"); }

  const initials = getInitials(session.name);
  const isAdmin = session.isAdmin;

  const toolResults = toolQuery.trim()
    ? TOOLS.filter(t =>
        t.name.toLowerCase().includes(toolQuery.toLowerCase()) &&
        !profile.top3Tools.includes(t.id)
      ).slice(0, 5)
    : [];

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", minHeight: "100vh", color: "var(--t1)" }}>
      <nav style={{
        background: "rgba(13,13,15,0.96)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)", padding: "0 32px",
        height: 56, display: "flex", alignItems: "center", justifyContent: "space-between",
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
        <button onClick={handleLogout} style={{
          background: "transparent", border: "1px solid var(--border-clr)", color: "var(--t2)",
          padding: "6px 14px", borderRadius: 6, fontSize: 11, fontWeight: 700,
          letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit",
        }}>Sair</button>
      </nav>

      <div style={{ maxWidth: 560, margin: "48px auto", padding: "0 24px" }}>

        {/* Profile header */}
        <div style={{
          background: "var(--bg-card)", border: "1px solid var(--border-clr)",
          borderRadius: 14, padding: "32px 32px 28px", marginBottom: 20,
          display: "flex", alignItems: "center", gap: 20,
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: "50%",
            background: profile.photoUrl ? "transparent" : "var(--clr-accent)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 22, fontWeight: 900, color: "#fff", flexShrink: 0, overflow: "hidden",
          }}>
            {profile.photoUrl
              ? <img src={profile.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
              : initials}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--t1)", marginBottom: 4 }}>
              {profile.displayName || session.name}
            </div>
            <div style={{ fontSize: 12, color: "var(--t3)", fontWeight: 500 }}>{session.email}</div>
          </div>
        </div>

        {/* Edit profile */}
        <div style={{
          background: "var(--bg-card)", border: "1px solid var(--border-clr)",
          borderRadius: 14, padding: "28px 32px", marginBottom: 20,
        }}>
          <h2 style={{ fontSize: 14, fontWeight: 800, color: "var(--t1)", marginBottom: 20, letterSpacing: "-.01em" }}>
            O teu perfil público
          </h2>
          <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label style={labelStyle}>Nome de exibição</label>
              <input value={profile.displayName} onChange={e => setProfile(p => ({ ...p, displayName: e.target.value }))}
                placeholder={session.name} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Bio</label>
              <textarea value={profile.bio} onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                placeholder="Conta algo sobre ti..." rows={2}
                style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }} />
            </div>
            <div>
              <label style={labelStyle}>Foto de perfil</label>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                style={{ display: "none" }}
                onChange={handlePhotoUpload}
              />
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{
                  width: 56, height: 56, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
                  background: profile.photoUrl ? "transparent" : "var(--bg-nav)",
                  border: "1px solid var(--border-clr)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 18, fontWeight: 800, color: "var(--t3)",
                }}>
                  {profile.photoUrl
                    ? <img src={profile.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    : initials}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <button type="button" onClick={() => photoInputRef.current?.click()}
                    disabled={photoUploading}
                    style={{
                      background: "var(--bg-nav)", border: "1px solid var(--border-clr)",
                      color: "var(--t1)", borderRadius: 8, padding: "7px 16px",
                      fontSize: 12, fontWeight: 700, cursor: photoUploading ? "wait" : "pointer",
                      letterSpacing: ".03em", fontFamily: "inherit",
                      opacity: photoUploading ? 0.6 : 1,
                    }}>
                    {photoUploading ? "A carregar..." : "Escolher foto"}
                  </button>
                  {profile.photoUrl && (
                    <button type="button" onClick={() => setProfile(p => ({ ...p, photoUrl: "" }))}
                      style={{
                        background: "transparent", border: "none", color: "var(--t3)",
                        fontSize: 11, cursor: "pointer", textAlign: "left", padding: 0,
                        fontFamily: "inherit",
                      }}>
                      Remover foto
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Top 3 tools */}
            <div>
              <label style={labelStyle}>Top 3 Ferramentas</label>
              <div style={{ position: "relative" }}>
                <input value={toolQuery} onChange={e => setToolQuery(e.target.value)}
                  placeholder={profile.top3Tools.length >= 3 ? "Máximo 3 ferramentas" : "Procura uma ferramenta..."}
                  disabled={profile.top3Tools.length >= 3}
                  style={{ ...inputStyle, opacity: profile.top3Tools.length >= 3 ? 0.5 : 1, width: "100%", boxSizing: "border-box" }} />
                {toolResults.length > 0 && (
                  <div style={{
                    position: "absolute", top: "100%", left: 0, right: 0, zIndex: 20,
                    background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                    borderRadius: 8, overflow: "hidden", boxShadow: "0 8px 24px rgba(0,0,0,.4)",
                  }}>
                    {toolResults.map(t => (
                      <button key={t.id} type="button" onClick={() => {
                        setProfile(p => ({ ...p, top3Tools: [...p.top3Tools, t.id] }));
                        setToolQuery("");
                      }} style={{
                        display: "block", width: "100%", textAlign: "left", padding: "9px 14px",
                        background: "none", border: "none", color: "var(--t1)", fontSize: 12,
                        cursor: "pointer", fontFamily: "inherit",
                      }}
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,107,53,.1)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "none")}
                      >{t.name}</button>
                    ))}
                  </div>
                )}
              </div>
              {profile.top3Tools.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                  {profile.top3Tools.map((id, i) => {
                    const tool = TOOLS.find(t => t.id === id);
                    return tool ? (
                      <span key={id} style={{
                        display: "inline-flex", alignItems: "center", gap: 6,
                        background: "rgba(255,107,53,.13)", border: "1px solid rgba(255,107,53,.3)",
                        color: "var(--clr-accent)", borderRadius: 20, padding: "4px 12px",
                        fontSize: 11, fontWeight: 700,
                      }}>
                        #{i + 1} {tool.name}
                        <button type="button" onClick={() => setProfile(p => ({ ...p, top3Tools: p.top3Tools.filter(x => x !== id) }))}
                          style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontSize: 11 }}>✕</button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            {profError && <div style={{ background: "rgba(255,80,80,.08)", border: "1px solid rgba(255,80,80,.25)", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#ff6060" }}>{profError}</div>}
            {profSuccess && <div style={{ background: "rgba(80,200,100,.08)", border: "1px solid rgba(80,200,100,.25)", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#4caf70" }}>{profSuccess}</div>}

            <button type="submit" disabled={profLoading} style={{
              marginTop: 4, background: "var(--clr-accent)", border: "none", color: "#fff",
              padding: "12px 0", borderRadius: 8, fontSize: 11, fontWeight: 800,
              letterSpacing: ".06em", textTransform: "uppercase", fontFamily: "inherit",
              cursor: profLoading ? "not-allowed" : "pointer", opacity: profLoading ? 0.7 : 1,
            }}>
              {profLoading ? "A guardar..." : "Guardar perfil"}
            </button>
          </form>
        </div>

        {/* Change password card */}
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 14, padding: "28px 32px", marginBottom: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 800, color: "var(--t1)", marginBottom: 20, letterSpacing: "-.01em" }}>
            Alterar password
          </h2>
          <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={labelStyle}>Password actual</label>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="A tua password actual" required style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Nova password</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Mínimo 6 caracteres" required style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Confirmar nova password</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repete a nova password" required style={inputStyle} />
            </div>
            {pwError && <div style={{ background: "rgba(255,80,80,.08)", border: "1px solid rgba(255,80,80,.25)", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#ff6060" }}>{pwError}</div>}
            {pwSuccess && <div style={{ background: "rgba(80,200,100,.08)", border: "1px solid rgba(80,200,100,.25)", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#4caf70" }}>{pwSuccess}</div>}
            <button type="submit" disabled={pwLoading} style={{
              marginTop: 4, background: "var(--clr-accent)", border: "none", color: "#fff",
              padding: "12px 0", borderRadius: 8, fontSize: 11, fontWeight: 800,
              letterSpacing: ".06em", textTransform: "uppercase", fontFamily: "inherit",
              cursor: pwLoading ? "not-allowed" : "pointer", opacity: pwLoading ? 0.7 : 1,
            }}>
              {pwLoading ? "A guardar..." : "Guardar alterações"}
            </button>
          </form>
        </div>

        {/* Admin link */}
        {isAdmin && (
          <div style={{
            background: "var(--bg-card)", border: "1px solid rgba(255,179,71,.3)",
            borderRadius: 14, padding: "24px 32px",
            display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20,
          }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", marginBottom: 3 }}>Painel de administração</div>
              <div style={{ fontSize: 11, color: "var(--t3)" }}>Gere os pedidos de acesso à plataforma.</div>
            </div>
            <button onClick={() => navigate("/admin")} style={{
              background: "rgba(255,179,71,.12)", border: "1px solid rgba(255,179,71,.3)",
              color: "var(--clr-amber)", padding: "9px 18px", borderRadius: 7,
              fontSize: 11, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
              cursor: "pointer", fontFamily: "inherit",
            }}>Ir para admin →</button>
          </div>
        )}

        {/* Logout */}
        <div style={{
          background: "var(--bg-card)", border: "1px solid var(--border-clr)",
          borderRadius: 14, padding: "24px 32px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--t1)", marginBottom: 3 }}>Terminar sessão</div>
            <div style={{ fontSize: 11, color: "var(--t3)" }}>Sai da tua conta neste dispositivo.</div>
          </div>
          <button onClick={handleLogout} style={{
            background: "rgba(255,80,80,.08)", border: "1px solid rgba(255,80,80,.2)", color: "#ff6060",
            padding: "9px 18px", borderRadius: 7, fontSize: 11, fontWeight: 800,
            letterSpacing: ".05em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit",
          }}>Logout</button>
        </div>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block", fontSize: 11, fontWeight: 700, color: "var(--t3)",
  textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "11px 14px",
  background: "var(--bg-input)", border: "1px solid var(--border-clr)",
  borderRadius: 8, color: "var(--t1)",
  fontFamily: "'Montserrat', sans-serif", fontSize: 13,
  outline: "none", boxSizing: "border-box",
};
