import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { TOOLS, SIDEBAR_CATEGORIES, getStarString } from "@/data/tools";
import { useAuth } from "@/hooks/useAuth";
import { getInitials } from "@/lib/auth";
import LeftNav from "@/components/LeftNav";
import LangPicker from "@/components/LangPicker";
import { useLang } from "@/lib/i18n";
import ToolLogo from "@/components/ToolLogo";

interface LiveEntry {
  rank: number;
  toolId: string;
  name: string;
  tagline: string;
  url: string;
  category: string;
  badges: string[];
  rating: number;
  stars: number;
  why: string;
  trend: "up" | "stable" | "new";
}

interface LiveData {
  entries: LiveEntry[];
  date: string | null;
  generatedAt: string | null;
  pending: boolean;
}

const MEDAL: Record<number, { emoji: string; color: string; bg: string }> = {
  0: { emoji: "🥇", color: "#FFD700", bg: "rgba(255,215,0,.1)" },
  1: { emoji: "🥈", color: "#C0C0C0", bg: "rgba(192,192,192,.08)" },
  2: { emoji: "🥉", color: "#CD7F32", bg: "rgba(205,127,50,.1)" },
};

const TREND_ICON: Record<string, string> = { up: "▲", stable: "●", new: "★" };
const TREND_COLOR: Record<string, string> = { up: "#4caf70", stable: "#ffb347", new: "#a78bfa" };

const BADGE_PRIORITY: Record<string, number> = { popular: 4, hot: 3, new: 2, featured: 1 };

function badgeStyle(b: string) {
  const styles: Record<string, { bg: string; color: string }> = {
    free:     { bg: "rgba(76,175,112,.15)",  color: "#4caf70" },
    paid:     { bg: "rgba(255,179,71,.15)",   color: "#ffb347" },
    hot:      { bg: "rgba(255,107,53,.2)",    color: "#ff6b35" },
    popular:  { bg: "rgba(255,107,53,.2)",    color: "#ff6b35" },
    new:      { bg: "rgba(139,92,246,.15)",   color: "#a78bfa" },
    freemium: { bg: "rgba(100,150,255,.15)",  color: "#6496ff" },
  };
  return styles[b] ?? { bg: "rgba(180,180,180,.12)", color: "#aaa" };
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "numeric", month: "long", year: "numeric",
  });
}

export default function Leaderboard() {
  const [, navigate] = useLocation();
  const { session } = useAuth();
  const { t } = useLang();
  const [activeCat, setActiveCat] = useState<string>("all");
  const [liveData, setLiveData] = useState<LiveData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((d: LiveData) => { setLiveData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // Fallback: compute from static tools if no live data yet
  const staticRanked = useMemo(() => {
    const excluded = ["estudio-creator", "carousel-snap"];
    const all = TOOLS.filter((t) => !excluded.includes(t.id));
    return all
      .sort((a, b) => {
        const rA = (a.rating ?? a.stars ?? 3.5) * 10 + a.badges.reduce((mx, b) => Math.max(mx, BADGE_PRIORITY[b] ?? 0), 0) + (a.featured ? 5 : 0);
        const rB = (b.rating ?? b.stars ?? 3.5) * 10 + b.badges.reduce((mx, b) => Math.max(mx, BADGE_PRIORITY[b] ?? 0), 0) + (b.featured ? 5 : 0);
        return rB - rA;
      })
      .slice(0, 20)
      .map((tool, i): LiveEntry => ({
        rank: i + 1,
        toolId: tool.id,
        name: tool.name,
        tagline: tool.tagline,
        url: tool.url || "",
        category: tool.category,
        badges: tool.badges,
        rating: tool.rating ?? tool.stars ?? 3.5,
        stars: tool.stars ?? 4,
        why: "",
        trend: "stable",
      }));
  }, []);

  const entries: LiveEntry[] = (liveData && liveData.entries.length > 0)
    ? liveData.entries
    : staticRanked;

  const isLive = !!(liveData && liveData.entries.length > 0 && !liveData.pending);

  const displayed = useMemo(() => {
    if (activeCat === "all") return entries;
    return entries.filter((e) => e.category === activeCat);
  }, [entries, activeCat]);

  const catCounts = useMemo(() => {
    const map: Record<string, number> = {};
    entries.forEach((e) => { map[e.category] = (map[e.category] || 0) + 1; });
    return map;
  }, [entries]);

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", color: "var(--t1)", minHeight: "100vh" }}>

      {/* TOP NAV */}
      <nav style={{
        background: "rgba(13,13,15,0.97)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)",
        padding: "0 24px", height: 56,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {session && (
            <button onClick={() => navigate("/perfil")}
              style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--clr-accent)", border: "2px solid rgba(255,107,53,.4)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, color: "#fff", cursor: "pointer", fontFamily: "inherit" }}>
              {getInitials(session.name)}
            </button>
          )}
          <button onClick={() => navigate("/")} style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
            <div style={{ width: 30, height: 30, background: "var(--clr-accent)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: "#fff" }}>IA</div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)" }}>IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em></div>
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <LangPicker />
          {!session ? (
            <button onClick={() => navigate("/login")}
              style={{ padding: "6px 14px", background: "transparent", border: "1px solid var(--border-clr)", borderRadius: 6, color: "var(--t2)", fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit" }}>
              {t("nav_enter")}
            </button>
          ) : null}
          <a href="https://estudiocreatorbycatia.lovable.app" target="_blank" rel="noopener noreferrer"
            style={{ padding: "6px 14px", background: "var(--clr-accent)", borderRadius: 6, color: "#fff", fontSize: 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", textDecoration: "none" }}>
            {t("nav_estudio")}
          </a>
        </div>
      </nav>

      {/* BODY */}
      <div style={{ display: "flex", minHeight: "calc(100vh - 56px)" }}>
        <LeftNav />

        <main style={{ flex: 1, minWidth: 0, padding: "36px 32px 60px" }}>

          {/* Header */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(255,215,0,.08)", border: "1px solid rgba(255,215,0,.2)", borderRadius: 20, padding: "4px 14px", fontSize: 11, fontWeight: 700, color: "#FFD700", letterSpacing: ".06em", textTransform: "uppercase" }}>
                {t("lb_badge_label")}
              </div>
              {isLive ? (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(76,175,112,.08)", border: "1px solid rgba(76,175,112,.25)", borderRadius: 20, padding: "4px 12px", fontSize: 10, fontWeight: 700, color: "#4caf70" }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#4caf70", display: "inline-block" }} />
                  IA · {formatDate(liveData?.date ?? null)}
                </div>
              ) : loading ? (
                <div style={{ fontSize: 10, color: "var(--t3)", fontWeight: 600 }}>A carregar ranking IA...</div>
              ) : (
                <div style={{ fontSize: 10, color: "var(--t3)", fontWeight: 600 }}>Atualiza diariamente às 9h (Lisboa)</div>
              )}
            </div>
            <h1 style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-.03em", color: "var(--t1)", marginBottom: 6 }}>
              {t("lb_title")}
            </h1>
            <p style={{ fontSize: 13, color: "var(--t3)", maxWidth: 520, lineHeight: 1.55 }}>
              {isLive
                ? "Ranking gerado por IA com as ferramentas que estão em alta agora para criadores de conteúdo."
                : t("lb_desc")}
            </p>
          </div>

          {/* TOP 3 PODIUM */}
          {activeCat === "all" && displayed.length >= 3 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 36 }}>
              {displayed.slice(0, 3).map((entry, i) => {
                const med = MEDAL[i];
                return (
                  <div key={entry.toolId} style={{
                    background: med.bg, border: `1px solid ${med.color}33`,
                    borderRadius: 14, padding: "22px 18px",
                    position: "relative",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 26 }}>{med.emoji}</span>
                      {isLive && (
                        <span style={{ fontSize: 10, fontWeight: 800, color: TREND_COLOR[entry.trend] }}>
                          {TREND_ICON[entry.trend]} {entry.trend === "up" ? "Em alta" : entry.trend === "new" ? "Estreia" : "Estável"}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 9, fontWeight: 800, color: med.color, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 10 }}>
                      #{i + 1} {t("lb_place")}
                    </div>
                    <div style={{ marginBottom: 8, display: "flex", justifyContent: "center" }}>
                      <ToolLogo tool={{ ...entry, id: entry.toolId, icon: "", tags: [], desc: "" } as any} size={42} borderRadius={10} />
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: "var(--t1)", marginBottom: 4, lineHeight: 1.2 }}>{entry.name}</div>
                    <div style={{ fontSize: 11, color: "var(--t3)", marginBottom: 8, lineHeight: 1.4 }}>{entry.tagline}</div>
                    {isLive && entry.why && (
                      <div style={{ fontSize: 10, color: "var(--t2)", lineHeight: 1.45, marginBottom: 8, borderLeft: `2px solid ${med.color}55`, paddingLeft: 8 }}>
                        {entry.why}
                      </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 10, fontWeight: 800, color: med.color }}>★ {entry.rating.toFixed(1)}</span>
                      {entry.badges.slice(0, 2).map((b) => {
                        const bs = badgeStyle(b);
                        return <span key={b} style={{ fontSize: 9, padding: "2px 7px", borderRadius: 4, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", background: bs.bg, color: bs.color }}>{b}</span>;
                      })}
                    </div>
                    {entry.url && (
                      <a href={entry.url} target="_blank" rel="noopener noreferrer"
                        style={{ display: "inline-block", marginTop: 12, fontSize: 10, fontWeight: 700, color: med.color, textDecoration: "none", letterSpacing: ".04em", textTransform: "uppercase" }}>
                        {t("lb_see")} →
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Category filter */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 22 }}>
            <button onClick={() => setActiveCat("all")}
              style={{ padding: "6px 14px", borderRadius: 20, background: activeCat === "all" ? "var(--clr-accent)" : "var(--bg-card)", border: `1px solid ${activeCat === "all" ? "var(--clr-accent)" : "var(--border-clr)"}`, color: activeCat === "all" ? "#fff" : "var(--t3)", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
              {t("lb_all")} ({entries.length})
            </button>
            {SIDEBAR_CATEGORIES.filter((c) => (catCounts[c.id] ?? 0) > 0).map((cat) => (
              <button key={cat.id} onClick={() => setActiveCat(cat.id)}
                style={{ padding: "6px 14px", borderRadius: 20, background: activeCat === cat.id ? "var(--clr-accent)" : "var(--bg-card)", border: `1px solid ${activeCat === cat.id ? "var(--clr-accent)" : "var(--border-clr)"}`, color: activeCat === cat.id ? "#fff" : "var(--t3)", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                {cat.label.split(" ")[0]} ({catCounts[cat.id] ?? 0})
              </button>
            ))}
          </div>

          {/* Ranked list */}
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {displayed.map((entry, idx) => {
              const globalIdx = activeCat === "all" ? idx : entries.indexOf(entry);
              const med = MEDAL[globalIdx];
              const isTop3 = activeCat === "all" && globalIdx < 3;
              const bs = badgeStyle(entry.badges[0] ?? "freemium");

              return (
                <div key={entry.toolId} style={{
                  display: "flex", alignItems: "center", gap: 13,
                  background: isTop3 ? med.bg : "var(--bg-card)",
                  border: `1px solid ${isTop3 ? med.color + "33" : "var(--border-clr)"}`,
                  borderRadius: 10, padding: "12px 16px",
                  transition: "border-color .15s",
                }}>
                  {/* Rank */}
                  <div style={{ width: 34, flexShrink: 0, textAlign: "center" }}>
                    {isTop3
                      ? <span style={{ fontSize: 18 }}>{med.emoji}</span>
                      : <span style={{ fontSize: 12, fontWeight: 900, color: "var(--t3)" }}>#{globalIdx + 1}</span>}
                  </div>

                  {/* Logo */}
                  <ToolLogo tool={{ ...entry, id: entry.toolId, icon: "", tags: [], desc: "" } as any} size={32} borderRadius={6} fontSize={13} />

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)" }}>{entry.name}</span>
                      {isLive && (
                        <span style={{ fontSize: 9, fontWeight: 800, color: TREND_COLOR[entry.trend] }}>
                          {TREND_ICON[entry.trend]}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--t3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {isLive && entry.why ? entry.why : entry.tagline}
                    </div>
                  </div>

                  {/* Badges */}
                  <div style={{ display: "flex", gap: 4, flexShrink: 0, flexWrap: "wrap", maxWidth: 110 }}>
                    {entry.badges.slice(0, 2).map((b) => {
                      const s = badgeStyle(b);
                      return (
                        <span key={b} style={{ fontSize: 8, padding: "2px 6px", borderRadius: 4, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase", background: s.bg, color: s.color }}>
                          {b}
                        </span>
                      );
                    })}
                  </div>

                  {/* Rating */}
                  <div style={{ flexShrink: 0, minWidth: 42, textAlign: "right" }}>
                    <div style={{ fontSize: 12, fontWeight: 900, color: isTop3 ? med?.color : "var(--clr-accent)" }}>★ {entry.rating.toFixed(1)}</div>
                    <div style={{ fontSize: 9, color: "var(--t3)", letterSpacing: 1 }}>{getStarString(entry.stars)}</div>
                  </div>

                  {/* Link */}
                  {entry.url && (
                    <a href={entry.url} target="_blank" rel="noopener noreferrer"
                      style={{ flexShrink: 0, padding: "6px 12px", background: "transparent", border: "1px solid var(--border-clr)", borderRadius: 6, color: "var(--t3)", fontSize: 10, fontWeight: 700, textDecoration: "none", letterSpacing: ".04em", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                      {t("lb_see_btn")}
                    </a>
                  )}
                </div>
              );
            })}
          </div>

          {loading && entries.length === 0 && (
            <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>
              A carregar ranking...
            </div>
          )}

          {!loading && displayed.length === 0 && (
            <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>
              {t("empty_title")}
            </div>
          )}

          {/* Footer */}
          <div style={{ marginTop: 40, padding: "20px 0", borderTop: "1px solid var(--border-clr)", fontSize: 11, color: "var(--t3)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span>
              {isLive
                ? `Ranking gerado por IA · Última atualização: ${formatDate(liveData?.generatedAt ?? null)}`
                : "Atualiza automaticamente todos os dias às 09:00 (hora de Lisboa)"}
            </span>
            <span>{displayed.length} ferramentas</span>
          </div>

        </main>
      </div>
    </div>
  );
}
