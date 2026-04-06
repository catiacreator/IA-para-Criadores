import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { getToken } from "@/lib/auth";
import LeftNav from "@/components/LeftNav";
import { TOOLS } from "@/data/tools";

function authHeaders() {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function getInitials(name: string) {
  return name.split(" ").slice(0, 2).map(w => w[0] ?? "").join("").toUpperCase() || "?";
}

function Avatar({ photo, name, size = 72 }: { photo?: string; name: string; size?: number }) {
  const [err, setErr] = useState(false);
  if (photo && !err) {
    return (
      <img src={photo} alt={name} onError={() => setErr(true)}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
    );
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: "var(--clr-accent)",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.32, fontWeight: 900, color: "#fff", flexShrink: 0,
    }}>{getInitials(name)}</div>
  );
}

interface Profile {
  userId: string; userName: string; displayName: string;
  bio: string; photoUrl: string; top3Tools: string[];
}

interface Post {
  id: string; userId: string;
  userDisplayName: string; userPhotoUrl: string;
  text: string; imageUrl?: string; videoUrl?: string;
  toolTags: string[]; likes: string[]; reposts: string[];
  commentCount: number; createdAt: string;
}

export default function UserProfile() {
  const params = useParams<{ userId: string }>();
  const userId = params.userId;
  const [, navigate] = useLocation();
  const { session } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    Promise.all([
      fetch(`/api/forum/profile/${userId}`, { headers: authHeaders() as any }),
      fetch(`/api/forum/user/${userId}/posts`, { headers: authHeaders() as any }),
    ]).then(async ([rp, rpo]) => {
      if (!rp.ok) { setNotFound(true); setLoading(false); return; }
      const dp = await rp.json();
      const dpo = await rpo.json();
      setProfile(dp.profile);
      setPosts(dpo.posts || []);
      setLoading(false);
    });
  }, [userId]);

  if (loading) return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", minHeight: "100vh", color: "var(--t1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ color: "var(--t3)", fontSize: 14 }}>A carregar perfil...</span>
    </div>
  );

  if (notFound || !profile) return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", minHeight: "100vh", color: "var(--t1)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 40 }}>🔍</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: "var(--t2)" }}>Utilizador não encontrado</div>
      <button onClick={() => navigate("/forum")} style={{
        background: "var(--clr-accent)", border: "none", color: "#fff",
        padding: "9px 20px", borderRadius: 8, fontSize: 11, fontWeight: 800,
        cursor: "pointer", fontFamily: "inherit",
      }}>← Voltar ao fórum</button>
    </div>
  );

  const isOwnProfile = session?.id === profile.userId;

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", minHeight: "100vh", color: "var(--t1)" }}>
      <nav style={{
        background: "rgba(13,13,15,0.96)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)", padding: "0 24px",
        height: 56, display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <button onClick={() => navigate("/")} style={{
          display: "flex", alignItems: "center", gap: 10,
          background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
        }}>
          <div style={{
            width: 30, height: 30, background: "var(--clr-accent)", borderRadius: 6,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, fontWeight: 900, color: "#fff",
          }}>IA</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)" }}>
            IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em>
          </div>
        </button>
        <button onClick={() => navigate("/forum")} style={{
          background: "rgba(255,107,53,.12)", border: "1px solid rgba(255,107,53,.3)",
          color: "var(--clr-accent)", padding: "7px 14px", borderRadius: 7,
          fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
        }}>← Fórum</button>
      </nav>

      <div style={{ display: "flex", maxWidth: 1100, margin: "0 auto", minHeight: "calc(100vh - 56px)" }}>
        <LeftNav />
        <main style={{ flex: 1, padding: "32px 32px 60px", minWidth: 0 }}>
          <div style={{ maxWidth: 640, margin: "0 auto" }}>

            {/* Profile card */}
            <div style={{
              background: "var(--bg-card)", border: "1px solid var(--border-clr)",
              borderRadius: 16, padding: "28px 28px 24px", marginBottom: 24,
            }}>
              <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
                <Avatar photo={profile.photoUrl} name={profile.displayName} size={72} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 20, fontWeight: 900, color: "var(--t1)", marginBottom: 4 }}>
                    {profile.displayName}
                  </div>
                  {profile.displayName !== profile.userName && (
                    <div style={{ fontSize: 11, color: "var(--t3)", marginBottom: 6 }}>@{profile.userName}</div>
                  )}
                  {profile.bio && (
                    <div style={{ fontSize: 12, color: "var(--t2)", lineHeight: 1.6, marginTop: 6, maxWidth: 420 }}>
                      {profile.bio}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
                    <span style={{ fontSize: 11, color: "var(--t3)" }}>
                      <strong style={{ color: "var(--t1)" }}>{posts.length}</strong> posts
                    </span>
                  </div>
                </div>
                {isOwnProfile && (
                  <button onClick={() => navigate("/perfil")} style={{
                    background: "rgba(255,255,255,.04)", border: "1px solid var(--border-clr)",
                    color: "var(--t2)", padding: "7px 14px", borderRadius: 8,
                    fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                    flexShrink: 0,
                  }}>Editar perfil</button>
                )}
              </div>

              {profile.top3Tools?.length > 0 && (
                <div style={{ marginTop: 20, paddingTop: 20, borderTop: "1px solid var(--border-clr)" }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "var(--t3)", letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 12 }}>
                    Top 3 Ferramentas
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {profile.top3Tools.map((tid, i) => {
                      const tool = TOOLS.find(t => t.id === tid);
                      if (!tool) return null;
                      return (
                        <button key={tid} onClick={() => navigate(`/?q=${encodeURIComponent(tool.name)}`)} style={{
                          display: "flex", alignItems: "center", gap: 8,
                          background: "var(--bg)", border: "1px solid var(--border-clr)",
                          borderRadius: 10, padding: "8px 14px", cursor: "pointer",
                          fontFamily: "inherit", transition: "all .12s",
                        }}
                          onMouseEnter={e => (e.currentTarget.style.borderColor = "var(--clr-accent)")}
                          onMouseLeave={e => (e.currentTarget.style.borderColor = "var(--border-clr)")}
                        >
                          <span style={{
                            width: 22, height: 22, background: "var(--clr-accent)",
                            borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 9, fontWeight: 900, color: "#fff",
                          }}>#{i + 1}</span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--t1)" }}>{tool.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Posts */}
            <div style={{ fontSize: 12, fontWeight: 800, color: "var(--t3)", letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 14 }}>
              Posts de {profile.displayName}
            </div>
            {posts.length === 0 ? (
              <div style={{
                background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 14,
                padding: 40, textAlign: "center", color: "var(--t3)", fontSize: 13,
              }}>
                Ainda nenhum post publicado.
              </div>
            ) : (
              posts.map(p => (
                <div key={p.id} style={{
                  background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                  borderRadius: 14, padding: "16px 20px", marginBottom: 12,
                }}>
                  <div style={{ fontSize: 10, color: "var(--t3)", marginBottom: 8 }}>{timeAgo(p.createdAt)}</div>
                  <div style={{ fontSize: 13, color: "var(--t1)", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {p.text}
                  </div>
                  {p.imageUrl && (
                    <img src={p.imageUrl} alt="" style={{ width: "100%", borderRadius: 8, marginTop: 10, maxHeight: 280, objectFit: "cover" }}
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  )}
                  {p.toolTags?.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                      {p.toolTags.map(tid => {
                        const tool = TOOLS.find(t => t.id === tid);
                        return tool ? (
                          <button key={tid} onClick={() => navigate(`/?q=${encodeURIComponent(tool.name)}`)} style={{
                            background: "rgba(255,107,53,.13)", border: "1px solid rgba(255,107,53,.3)",
                            color: "var(--clr-accent)", borderRadius: 20, padding: "3px 10px",
                            fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                          }}>🔧 {tool.name}</button>
                        ) : null;
                      })}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
                    <span style={{ fontSize: 11, color: "var(--t3)" }}>♥ {p.likes.length}</span>
                    <span style={{ fontSize: 11, color: "var(--t3)" }}>💬 {p.commentCount}</span>
                    <span style={{ fontSize: 11, color: "var(--t3)" }}>🔁 {p.reposts.length}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
