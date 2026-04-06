import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { getToken } from "@/lib/auth";
import LeftNav from "@/components/LeftNav";
import { TOOLS } from "@/data/tools";

const API_BASE = "/api/forum";

function authHeaders() {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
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

interface Post {
  id: string; userId: string;
  userDisplayName: string; userPhotoUrl: string;
  text: string; imageUrl?: string; videoUrl?: string;
  toolTags: string[]; likes: string[]; reposts: string[];
  repostOf?: string; commentCount: number; createdAt: string;
}
interface Comment {
  id: string; userId: string; postId: string;
  userDisplayName: string; userPhotoUrl: string;
  text: string; createdAt: string;
}

function Avatar({ photo, name, size = 38 }: { photo?: string; name: string; size?: number }) {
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
      fontSize: size * 0.33, fontWeight: 900, color: "#fff", flexShrink: 0, userSelect: "none",
    }}>{getInitials(name)}</div>
  );
}

function MediaBlock({ imageUrl, videoUrl }: { imageUrl?: string; videoUrl?: string }) {
  if (!imageUrl && !videoUrl) return null;
  if (videoUrl) {
    const yt = videoUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?/\s]+)/);
    if (yt) return (
      <div style={{ borderRadius: 10, overflow: "hidden", marginTop: 10 }}>
        <iframe src={`https://www.youtube.com/embed/${yt[1]}`}
          style={{ width: "100%", height: 240, border: "none" }} allowFullScreen />
      </div>
    );
    return <video src={videoUrl} controls style={{ width: "100%", borderRadius: 10, marginTop: 10, maxHeight: 280 }} />;
  }
  return (
    <img src={imageUrl} alt=""
      style={{ width: "100%", borderRadius: 10, marginTop: 10, maxHeight: 360, objectFit: "cover", display: "block" }}
      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
  );
}

function ToolTag({ toolId, onClick }: { toolId: string; onClick: () => void }) {
  const tool = TOOLS.find(t => t.id === toolId);
  if (!tool) return null;
  return (
    <button onClick={onClick} style={{
      background: "rgba(255,107,53,.13)", border: "1px solid rgba(255,107,53,.3)",
      color: "var(--clr-accent)", borderRadius: 20, padding: "3px 10px",
      fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
      display: "inline-flex", alignItems: "center", gap: 4,
      transition: "all .12s",
    }}
      onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,107,53,.22)")}
      onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,107,53,.13)")}
    >
      🔧 {tool.name}
    </button>
  );
}

function CommentsSection({ postId, session, initialCount }: {
  postId: string; session: { id: string; status: string; isAdmin: boolean; } | null; initialCount: number;
}) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [count, setCount] = useState(initialCount);

  async function load() {
    if (loaded) return;
    const r = await fetch(`${API_BASE}/posts/${postId}/comments`, { headers: authHeaders() as any });
    if (r.ok) { const d = await r.json(); setComments(d.comments); setLoaded(true); }
  }

  useEffect(() => { load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    const r = await fetch(`${API_BASE}/posts/${postId}/comments`, {
      method: "POST", headers: authHeaders() as any, body: JSON.stringify({ text }),
    });
    if (r.ok) {
      const d = await r.json();
      setComments(prev => [...prev, d.comment]);
      setCount(c => c + 1);
      setText("");
    }
    setSending(false);
  }

  async function removeComment(id: string) {
    const r = await fetch(`${API_BASE}/comments/${id}`, { method: "DELETE", headers: authHeaders() as any });
    if (r.ok) { setComments(prev => prev.filter(c => c.id !== id)); setCount(c => c - 1); }
  }

  const canPost = session && (session.status === "approved" || session.isAdmin);

  return (
    <div style={{ marginTop: 14, borderTop: "1px solid var(--border-clr)", paddingTop: 14 }}>
      {comments.map(c => (
        <div key={c.id} style={{ display: "flex", gap: 10, marginBottom: 12 }}>
          <Avatar photo={c.userPhotoUrl} name={c.userDisplayName} size={28} />
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "var(--t1)" }}>{c.userDisplayName}</span>
              <span style={{ fontSize: 10, color: "var(--t3)" }}>{timeAgo(c.createdAt)}</span>
              {session && (session.id === c.userId || session.isAdmin) && (
                <button onClick={() => removeComment(c.id)} style={{
                  marginLeft: "auto", background: "none", border: "none", color: "var(--t3)",
                  fontSize: 10, cursor: "pointer", fontFamily: "inherit", padding: "0 2px",
                }}>✕</button>
              )}
            </div>
            <div style={{ fontSize: 12, color: "var(--t2)", lineHeight: 1.5 }}>{c.text}</div>
          </div>
        </div>
      ))}
      {canPost && (
        <form onSubmit={submit} style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <Avatar photo={undefined} name={session!.name ?? "?"} size={28} />
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Escreve um comentário..."
            style={{
              flex: 1, background: "var(--bg-input)", border: "1px solid var(--border-clr)",
              borderRadius: 20, padding: "6px 14px", color: "var(--t1)", fontSize: 12,
              fontFamily: "inherit", outline: "none",
            }} />
          <button type="submit" disabled={!text.trim() || sending} style={{
            background: "var(--clr-accent)", border: "none", color: "#fff",
            borderRadius: 20, padding: "6px 14px", fontSize: 11, fontWeight: 800,
            cursor: text.trim() && !sending ? "pointer" : "not-allowed",
            fontFamily: "inherit", opacity: text.trim() && !sending ? 1 : 0.5,
          }}>Enviar</button>
        </form>
      )}
    </div>
  );
}

function PostCard({ post, session, onDelete, onLike, onRepost, navigate }: {
  post: Post;
  session: any;
  onDelete: (id: string) => void;
  onLike: (id: string, liked: boolean, count: number) => void;
  onRepost: (id: string) => void;
  navigate: (path: string) => void;
}) {
  const [showComments, setShowComments] = useState(false);
  const isLiked = session ? post.likes.includes(session.id) : false;
  const hasReposted = session ? post.reposts.includes(session.id) : false;

  const tool = post.repostOf ? TOOLS.find(t => false) : null; // placeholder
  const originalPost = post.repostOf ? { id: post.repostOf } : null;

  async function like() {
    if (!session) return;
    const r = await fetch(`${API_BASE}/posts/${post.id}/like`, { method: "POST", headers: authHeaders() as any });
    if (r.ok) { const d = await r.json(); onLike(post.id, d.liked, d.count); }
  }

  async function repost() {
    if (!session || hasReposted) return;
    const r = await fetch(`${API_BASE}/posts/${post.id}/repost`, { method: "POST", headers: authHeaders() as any });
    if (r.ok) { onRepost(post.id); }
  }

  async function del() {
    if (!confirm("Eliminar este post?")) return;
    const r = await fetch(`${API_BASE}/posts/${post.id}`, { method: "DELETE", headers: authHeaders() as any });
    if (r.ok) onDelete(post.id);
  }

  const canAct = session && (session.status === "approved" || session.isAdmin);

  return (
    <div style={{
      background: "var(--bg-card)", border: "1px solid var(--border-clr)",
      borderRadius: 14, padding: "18px 20px", marginBottom: 12,
    }}>
      {post.repostOf && (
        <div style={{ fontSize: 10, color: "var(--t3)", marginBottom: 8, display: "flex", alignItems: "center", gap: 4 }}>
          <span>🔁</span> repostado
        </div>
      )}
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ cursor: "pointer" }} onClick={() => navigate(`/u/${post.userId}`)}>
          <Avatar photo={post.userPhotoUrl} name={post.userDisplayName} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <button onClick={() => navigate(`/u/${post.userId}`)} style={{
              background: "none", border: "none", padding: 0, cursor: "pointer",
              fontSize: 13, fontWeight: 800, color: "var(--t1)", fontFamily: "inherit",
            }}>
              {post.userDisplayName}
            </button>
            <span style={{ fontSize: 10, color: "var(--t3)" }}>{timeAgo(post.createdAt)}</span>
            {session && (session.id === post.userId || session.isAdmin) && (
              <button onClick={del} style={{
                marginLeft: "auto", background: "none", border: "none", color: "var(--t3)",
                fontSize: 11, cursor: "pointer", fontFamily: "inherit", padding: "2px 6px",
                borderRadius: 4, transition: "color .12s",
              }}
                onMouseEnter={e => (e.currentTarget.style.color = "#ff6060")}
                onMouseLeave={e => (e.currentTarget.style.color = "var(--t3)")}
              >✕</button>
            )}
          </div>

          <div style={{ fontSize: 13, color: "var(--t1)", lineHeight: 1.6, marginBottom: 2, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {post.text}
          </div>

          <MediaBlock imageUrl={post.imageUrl} videoUrl={post.videoUrl} />

          {post.toolTags?.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
              {post.toolTags.map(tid => (
                <ToolTag key={tid} toolId={tid} onClick={() => {
                  const tool = TOOLS.find(t => t.id === tid);
                  if (tool) navigate(`/?q=${encodeURIComponent(tool.name)}`);
                }} />
              ))}
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 14 }}>
            <ActionBtn icon="♥" label={String(post.likes.length)} active={isLiked} activeColor="#e05" onClick={canAct ? like : undefined} />
            <ActionBtn icon="💬" label={String(post.commentCount)} onClick={() => setShowComments(v => !v)} active={showComments} />
            <ActionBtn icon="🔁" label={String(post.reposts.length)} active={hasReposted} activeColor="var(--clr-accent)" onClick={canAct && !hasReposted ? repost : undefined} />
          </div>

          {showComments && (
            <CommentsSection postId={post.id} session={session} initialCount={post.commentCount} />
          )}
        </div>
      </div>
    </div>
  );
}

function ActionBtn({ icon, label, active, activeColor, onClick }: {
  icon: string; label: string; active?: boolean; activeColor?: string; onClick?: (() => void) | undefined;
}) {
  return (
    <button onClick={onClick} disabled={!onClick} style={{
      display: "flex", alignItems: "center", gap: 5,
      background: "none", border: "none",
      color: active ? (activeColor || "var(--clr-accent)") : "var(--t3)",
      fontSize: 11, fontWeight: active ? 700 : 500,
      cursor: onClick ? "pointer" : "default",
      fontFamily: "inherit", padding: "4px 10px", borderRadius: 20,
      transition: "all .12s",
    }}
      onMouseEnter={e => { if (onClick) e.currentTarget.style.background = "rgba(255,255,255,.05)"; }}
      onMouseLeave={e => { e.currentTarget.style.background = "none"; }}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function Composer({ session, onPost }: { session: any; onPost: (p: Post) => void }) {
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [toolQuery, setToolQuery] = useState("");
  const [toolTags, setToolTags] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const toolResults = toolQuery.trim()
    ? TOOLS.filter(t => t.name.toLowerCase().includes(toolQuery.toLowerCase())).slice(0, 6)
    : [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setError("");
    setSending(true);
    try {
      const r = await fetch(`${API_BASE}/posts`, {
        method: "POST", headers: authHeaders() as any,
        body: JSON.stringify({ text, imageUrl: imageUrl || undefined, videoUrl: videoUrl || undefined, toolTags }),
      });
      const d = await r.json();
      if (!r.ok) { setError(d.error || "Erro ao publicar."); return; }
      onPost(d.post);
      setText(""); setImageUrl(""); setVideoUrl(""); setToolTags([]); setExpanded(false);
    } finally { setSending(false); }
  }

  return (
    <div style={{
      background: "var(--bg-card)", border: "1px solid var(--border-clr)",
      borderRadius: 14, padding: "18px 20px", marginBottom: 20,
    }}>
      <div style={{ display: "flex", gap: 12 }}>
        <Avatar photo={undefined} name={session.name ?? "?"} />
        <div style={{ flex: 1 }}>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            onFocus={() => setExpanded(true)}
            placeholder="Partilha uma ideia, ferramenta ou dica..."
            rows={expanded ? 3 : 2}
            style={{
              width: "100%", background: "transparent", border: "none", outline: "none",
              color: "var(--t1)", fontSize: 13, fontFamily: "inherit", resize: "none",
              lineHeight: 1.6,
            }}
          />

          {expanded && (
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", gap: 10 }}>
                <input value={imageUrl} onChange={e => setImageUrl(e.target.value)}
                  placeholder="URL de imagem (opcional)"
                  style={{ flex: 1, ...inputStyle }} />
                <input value={videoUrl} onChange={e => setVideoUrl(e.target.value)}
                  placeholder="URL de vídeo / YouTube (opcional)"
                  style={{ flex: 1, ...inputStyle }} />
              </div>
              <div style={{ position: "relative" }}>
                <input value={toolQuery} onChange={e => setToolQuery(e.target.value)}
                  placeholder="🔧 Identificar ferramenta..."
                  style={{ width: "100%", ...inputStyle, boxSizing: "border-box" }} />
                {toolResults.length > 0 && (
                  <div style={{
                    position: "absolute", top: "100%", left: 0, right: 0, zIndex: 20,
                    background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                    borderRadius: 10, overflow: "hidden", boxShadow: "0 8px 24px rgba(0,0,0,.4)",
                  }}>
                    {toolResults.map(t => (
                      <button key={t.id} onClick={() => {
                        if (!toolTags.includes(t.id)) setToolTags(prev => [...prev, t.id]);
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
              {toolTags.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {toolTags.map(id => {
                    const t = TOOLS.find(t => t.id === id);
                    return t ? (
                      <span key={id} style={{
                        background: "rgba(255,107,53,.13)", border: "1px solid rgba(255,107,53,.3)",
                        color: "var(--clr-accent)", borderRadius: 20, padding: "3px 10px",
                        fontSize: 10, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 6,
                      }}>
                        🔧 {t.name}
                        <button onClick={() => setToolTags(prev => prev.filter(x => x !== id))}
                          style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontSize: 10 }}>✕</button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
              {error && (
                <div style={{ fontSize: 11, color: "#ff6060" }}>{error}</div>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button onClick={() => { setExpanded(false); setError(""); }} style={{
                  background: "none", border: "1px solid var(--border-clr)", color: "var(--t3)",
                  borderRadius: 20, padding: "7px 16px", fontSize: 11, fontWeight: 700,
                  cursor: "pointer", fontFamily: "inherit",
                }}>Cancelar</button>
                <button onClick={submit} disabled={!text.trim() || sending} style={{
                  background: "var(--clr-accent)", border: "none", color: "#fff",
                  borderRadius: 20, padding: "7px 18px", fontSize: 11, fontWeight: 800,
                  cursor: text.trim() && !sending ? "pointer" : "not-allowed",
                  fontFamily: "inherit", opacity: text.trim() && !sending ? 1 : 0.6,
                }}>{sending ? "A publicar..." : "Publicar"}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: "var(--bg-input)", border: "1px solid var(--border-clr)",
  borderRadius: 8, padding: "8px 12px", color: "var(--t1)",
  fontFamily: "inherit", fontSize: 11, outline: "none",
};

export default function Forum() {
  const [, navigate] = useLocation();
  const { session } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  async function loadPosts(p = 1) {
    setLoading(true);
    const r = await fetch(`${API_BASE}/posts?page=${p}`, { headers: authHeaders() as any });
    if (r.ok) {
      const d = await r.json();
      if (p === 1) setPosts(d.posts);
      else setPosts(prev => [...prev, ...d.posts]);
      setTotal(d.total);
      setPage(p);
    }
    setLoading(false);
  }

  useEffect(() => { loadPosts(1); }, []);

  function handleDelete(id: string) {
    setPosts(prev => prev.filter(p => p.id !== id));
  }

  function handleLike(id: string, liked: boolean, count: number) {
    setPosts(prev => prev.map(p => {
      if (p.id !== id) return p;
      const base = p.likes.filter(uid => session ? uid !== session.id : true);
      return { ...p, likes: liked ? [...base, session!.id] : base };
    }));
  }

  function handleRepost(id: string) {
    loadPosts(1);
  }

  const canPost = session && (session.status === "approved" || session.isAdmin);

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
        <div style={{ display: "flex", gap: 8 }}>
          {!session && (
            <button onClick={() => navigate("/login")} style={{
              background: "var(--clr-accent)", border: "none", color: "#fff",
              padding: "7px 16px", borderRadius: 7, fontSize: 11, fontWeight: 800,
              cursor: "pointer", fontFamily: "inherit", letterSpacing: ".04em", textTransform: "uppercase",
            }}>Entrar</button>
          )}
          {session && (
            <button onClick={() => navigate("/perfil")} style={{
              background: "rgba(255,107,53,.12)", border: "1px solid rgba(255,107,53,.3)",
              color: "var(--clr-accent)", padding: "7px 14px", borderRadius: 7,
              fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
            }}>
              <Avatar photo={undefined} name={session.name} size={22} />
            </button>
          )}
        </div>
      </nav>

      <div style={{ display: "flex", maxWidth: 1100, margin: "0 auto", minHeight: "calc(100vh - 56px)" }}>
        <LeftNav />

        <main style={{ flex: 1, padding: "28px 32px 60px", minWidth: 0 }}>
          <div style={{ maxWidth: 640, margin: "0 auto" }}>
            <div style={{ marginBottom: 24 }}>
              <h1 style={{ fontSize: 20, fontWeight: 900, color: "var(--t1)", margin: 0, marginBottom: 4 }}>
                Comunidade
              </h1>
              <p style={{ fontSize: 12, color: "var(--t3)", margin: 0 }}>
                Partilha descobertas, dicas e ferramentas com outros criadores.
              </p>
            </div>

            {canPost && (
              <Composer session={session} onPost={p => setPosts(prev => [p, ...prev])} />
            )}

            {!session && (
              <div style={{
                background: "var(--bg-card)", border: "1px solid var(--border-clr)",
                borderRadius: 14, padding: "24px", marginBottom: 20, textAlign: "center",
              }}>
                <div style={{ fontSize: 13, color: "var(--t2)", marginBottom: 12 }}>
                  Entra na tua conta para participar na comunidade.
                </div>
                <button onClick={() => navigate("/login")} style={{
                  background: "var(--clr-accent)", border: "none", color: "#fff",
                  padding: "9px 22px", borderRadius: 8, fontSize: 11, fontWeight: 800,
                  cursor: "pointer", fontFamily: "inherit",
                }}>Entrar</button>
              </div>
            )}

            {loading && posts.length === 0 ? (
              <div style={{ textAlign: "center", padding: 60, color: "var(--t3)", fontSize: 13 }}>A carregar...</div>
            ) : posts.length === 0 ? (
              <div style={{
                textAlign: "center", padding: 60,
                background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 14,
              }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>💬</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--t2)", marginBottom: 6 }}>Ainda nada por aqui</div>
                <div style={{ fontSize: 12, color: "var(--t3)" }}>Sê o primeiro a partilhar algo com a comunidade!</div>
              </div>
            ) : (
              <>
                {posts.map(p => (
                  <PostCard
                    key={p.id} post={p} session={session}
                    onDelete={handleDelete} onLike={handleLike} onRepost={handleRepost}
                    navigate={navigate}
                  />
                ))}
                {posts.length < total && (
                  <div style={{ textAlign: "center", marginTop: 16 }}>
                    <button onClick={() => loadPosts(page + 1)} disabled={loading} style={{
                      background: "rgba(255,255,255,.04)", border: "1px solid var(--border-clr)",
                      color: "var(--t2)", padding: "10px 24px", borderRadius: 8,
                      fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                    }}>
                      {loading ? "A carregar..." : "Ver mais posts"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
