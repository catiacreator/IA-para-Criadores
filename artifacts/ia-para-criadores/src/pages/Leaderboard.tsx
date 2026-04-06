import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { TOOLS, SIDEBAR_CATEGORIES, getStarString, type Tool } from "@/data/tools";
import { useAuth } from "@/hooks/useAuth";
import { getInitials } from "@/lib/auth";
import LeftNav from "@/components/LeftNav";
import LangPicker from "@/components/LangPicker";
import { useLang } from "@/lib/i18n";
import { getTranslatedTool } from "@/lib/toolI18n";
import ToolLogo from "@/components/ToolLogo";

type CustomTool = Tool & { createdAt?: string };

const BADGE_PRIORITY: Record<string, number> = {
  popular: 4, hot: 3, new: 2, featured: 1,
};

function toolScore(t: Tool): number {
  const r = t.rating ?? t.stars ?? 3.5;
  const badgeBonus = t.badges.reduce((max, b) => Math.max(max, BADGE_PRIORITY[b] ?? 0), 0);
  const featuredBonus = t.featured ? 5 : 0;
  return r * 10 + badgeBonus + featuredBonus;
}

const MEDAL: Record<number, { emoji: string; color: string; bg: string }> = {
  0: { emoji: "🥇", color: "#FFD700", bg: "rgba(255,215,0,.1)" },
  1: { emoji: "🥈", color: "#C0C0C0", bg: "rgba(192,192,192,.08)" },
  2: { emoji: "🥉", color: "#CD7F32", bg: "rgba(205,127,50,.1)" },
};

export default function Leaderboard() {
  const [, navigate] = useLocation();
  const { session } = useAuth();
  const { t, lang } = useLang();
  const [activeCat, setActiveCat] = useState<string>("all");
  const [customTools, setCustomTools] = useState<CustomTool[]>([]);

  useEffect(() => {
    fetch("/api/tools")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d.tools)) setCustomTools(d.tools); })
      .catch(() => {});
  }, []);

  const rankedTools = useMemo(() => {
    const all = [...customTools, ...TOOLS].filter(
      (t) => !["estudio-creator", "carousel-snap"].includes(t.id)
    );
    const unique = Array.from(new Map(all.map((t) => [t.id, t])).values());
    return unique.sort((a, b) => toolScore(b) - toolScore(a));
  }, [customTools]);

  const displayed = useMemo(() => {
    const filtered = activeCat === "all" ? rankedTools : rankedTools.filter((t) => t.category === activeCat);
    return filtered.map((t) => getTranslatedTool(t, lang));
  }, [rankedTools, activeCat, lang]);

  const catCounts = useMemo(() => {
    const map: Record<string, number> = {};
    rankedTools.forEach((t) => {
      map[t.category] = (map[t.category] || 0) + 1;
    });
    return map;
  }, [rankedTools]);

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

      {/* BODY: LeftNav + Content */}
      <div style={{ display: "flex", minHeight: "calc(100vh - 56px)" }}>
        <LeftNav />

        <main style={{ flex: 1, minWidth: 0, padding: "36px 32px 60px" }}>

          {/* Header */}
          <div style={{ marginBottom: 32 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(255,215,0,.08)", border: "1px solid rgba(255,215,0,.2)", borderRadius: 20, padding: "4px 14px", fontSize: 11, fontWeight: 700, color: "#FFD700", letterSpacing: ".06em", textTransform: "uppercase", marginBottom: 16 }}>
              {t("lb_badge_label")}
            </div>
            <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: "-.03em", color: "var(--t1)", marginBottom: 8 }}>
              {t("lb_title")}
            </h1>
            <p style={{ fontSize: 13, color: "var(--t3)", maxWidth: 500 }}>
              {t("lb_desc")}
            </p>
          </div>

          {/* TOP 3 PODIUM */}
          {activeCat === "all" && displayed.length >= 3 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 36 }}>
              {displayed.slice(0, 3).map((tool, i) => {
                const med = MEDAL[i];
                return (
                  <div key={tool.id} style={{
                    background: med.bg, border: `1px solid ${med.color}33`,
                    borderRadius: 14, padding: "22px 18px",
                    position: "relative", overflow: "hidden",
                  }}>
                    <div style={{ fontSize: 28, marginBottom: 6 }}>{med.emoji}</div>
                    <div style={{ fontSize: 9, fontWeight: 800, color: med.color, letterSpacing: ".08em", textTransform: "uppercase", marginBottom: 8 }}>
                      #{i + 1} {t("lb_place")}
                    </div>
                    <div style={{ marginBottom: 6, display: "flex", justifyContent: "center" }}>
                      <ToolLogo tool={tool} size={42} borderRadius={10} />
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: "var(--t1)", marginBottom: 4, lineHeight: 1.2 }}>{tool.name}</div>
                    <div style={{ fontSize: 11, color: "var(--t3)", marginBottom: 10, lineHeight: 1.4 }}>{tool.tagline}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      {tool.rating && (
                        <span style={{ fontSize: 10, fontWeight: 800, color: med.color }}>
                          ★ {tool.rating.toFixed(1)}
                        </span>
                      )}
                      {tool.badges.slice(0, 2).map((b) => (
                        <span key={b} style={{ fontSize: 9, padding: "2px 7px", borderRadius: 4, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", background: `${med.color}20`, color: med.color }}>{b}</span>
                      ))}
                    </div>
                    {tool.url && (
                      <a href={tool.url} target="_blank" rel="noopener noreferrer"
                        style={{ display: "inline-block", marginTop: 12, fontSize: 10, fontWeight: 700, color: med.color, textDecoration: "none", letterSpacing: ".04em", textTransform: "uppercase" }}>
                        {t("lb_see")}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Category filter */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 24 }}>
            <button onClick={() => setActiveCat("all")}
              style={{ padding: "6px 14px", borderRadius: 20, background: activeCat === "all" ? "var(--clr-accent)" : "var(--bg-card)", border: `1px solid ${activeCat === "all" ? "var(--clr-accent)" : "var(--border-clr)"}`, color: activeCat === "all" ? "#fff" : "var(--t3)", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
              {t("lb_all")} ({rankedTools.length})
            </button>
            {SIDEBAR_CATEGORIES.filter((c) => (catCounts[c.id] ?? 0) > 0).map((cat) => (
              <button key={cat.id} onClick={() => setActiveCat(cat.id)}
                style={{ padding: "6px 14px", borderRadius: 20, background: activeCat === cat.id ? "var(--clr-accent)" : "var(--bg-card)", border: `1px solid ${activeCat === cat.id ? "var(--clr-accent)" : "var(--border-clr)"}`, color: activeCat === cat.id ? "#fff" : "var(--t3)", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                {cat.label.split(" ")[0]} ({catCounts[cat.id] ?? 0})
              </button>
            ))}
          </div>

          {/* Ranked list */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {displayed.map((tool, idx) => {
              const globalRank = activeCat === "all" ? idx : rankedTools.indexOf(tool);
              const med = MEDAL[globalRank];
              const isTop3 = activeCat === "all" && globalRank < 3;

              return (
                <div key={tool.id} style={{
                  display: "flex", alignItems: "center", gap: 14,
                  background: isTop3 ? med.bg : "var(--bg-card)",
                  border: `1px solid ${isTop3 ? med.color + "33" : "var(--border-clr)"}`,
                  borderRadius: 10, padding: "13px 16px",
                  transition: "border-color .15s",
                }}>
                  {/* Rank */}
                  <div style={{ width: 36, flexShrink: 0, textAlign: "center" }}>
                    {isTop3 ? (
                      <span style={{ fontSize: 18 }}>{med.emoji}</span>
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 900, color: "var(--t3)" }}>
                        #{globalRank + 1}
                      </span>
                    )}
                  </div>

                  {/* Icon */}
                  <ToolLogo tool={tool} size={32} borderRadius={6} fontSize={14} />

                  {/* Name + tagline */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)", marginBottom: 2 }}>{tool.name}</div>
                    <div style={{ fontSize: 11, color: "var(--t3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tool.tagline}</div>
                  </div>

                  {/* Category */}
                  <div style={{ flexShrink: 0, display: "none" }} className="lb-cat">
                    <span style={{ fontSize: 9, color: "var(--t3)", background: "var(--bg)", border: "1px solid var(--border-clr)", padding: "3px 8px", borderRadius: 5, fontWeight: 600 }}>
                      {SIDEBAR_CATEGORIES.find((c) => c.id === tool.category)?.label.split(" ")[0] || tool.category}
                    </span>
                  </div>

                  {/* Badges */}
                  <div style={{ display: "flex", gap: 4, flexShrink: 0, flexWrap: "wrap", maxWidth: 120 }}>
                    {tool.badges.slice(0, 2).map((b) => (
                      <span key={b} style={{
                        fontSize: 8, padding: "2px 6px", borderRadius: 4,
                        fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
                        background: b === "free" ? "rgba(76,175,112,.15)" : b === "paid" ? "rgba(255,179,71,.15)" : b === "hot" ? "rgba(255,107,53,.2)" : b === "popular" ? "rgba(255,107,53,.2)" : "rgba(139,92,246,.15)",
                        color: b === "free" ? "#4caf70" : b === "paid" ? "#ffb347" : b === "hot" || b === "popular" ? "var(--clr-accent)" : "#a78bfa",
                      }}>{b}</span>
                    ))}
                  </div>

                  {/* Rating */}
                  <div style={{ flexShrink: 0, minWidth: 40, textAlign: "right" }}>
                    {tool.rating ? (
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 900, color: isTop3 ? med?.color : "var(--clr-accent)" }}>★ {tool.rating.toFixed(1)}</div>
                        {tool.stars && <div style={{ fontSize: 9, color: "var(--t3)", letterSpacing: 1 }}>{getStarString(tool.stars)}</div>}
                      </div>
                    ) : (
                      <span style={{ fontSize: 10, color: "var(--t3)" }}>—</span>
                    )}
                  </div>

                  {/* Link */}
                  {tool.url && (
                    <a href={tool.url} target="_blank" rel="noopener noreferrer"
                      style={{ flexShrink: 0, padding: "6px 12px", background: "transparent", border: "1px solid var(--border-clr)", borderRadius: 6, color: "var(--t3)", fontSize: 10, fontWeight: 700, textDecoration: "none", letterSpacing: ".04em", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                      {t("lb_see_btn")}
                    </a>
                  )}
                </div>
              );
            })}
          </div>

          {displayed.length === 0 && (
            <div style={{ textAlign: "center", padding: "60px 0", color: "var(--t3)", fontSize: 13 }}>
              {t("empty_title")}
            </div>
          )}

          {/* Footer note */}
          <div style={{ marginTop: 40, padding: "20px 0", borderTop: "1px solid var(--border-clr)", fontSize: 11, color: "var(--t3)", textAlign: "center" }}>
            {t("lb_desc")} — {displayed.length} {t("tools_count_suffix")}.
          </div>
        </main>
      </div>
    </div>
  );
}
