import { useState, useMemo, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { SIDEBAR_CATEGORIES, PRICING_FILTERS, TOOLS, getStarString, type Tool } from "@/data/tools";
import { useAuth } from "@/hooks/useAuth";
import { getInitials } from "@/lib/auth";
import LeftNav from "@/components/LeftNav";
import LangPicker from "@/components/LangPicker";
import { useLang } from "@/lib/i18n";
import { getTranslatedTool } from "@/lib/toolI18n";
import ToolLogo from "@/components/ToolLogo";
import { useIsMobile } from "@/hooks/use-mobile";

export default function Home() {
  const [, navigate] = useLocation();
  const { session } = useAuth();
  const { t, lang } = useLang();
  const isMobile = useIsMobile();
  const [activeSidebarCat, setActiveSidebarCat] = useState("carrosseis-slides");
  const [activePricing, setActivePricing] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [customTools, setCustomTools] = useState<Tool[]>([]);
  const [totalToolCount, setTotalToolCount] = useState<number>(TOOLS.length);
  const toolsAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (toolsAreaRef.current) {
      toolsAreaRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeSidebarCat, activePricing]);

  useEffect(() => {
    fetch("/api/tools")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.tools)) setCustomTools(data.tools);
        if (typeof data.totalCount === "number") setTotalToolCount(data.totalCount);
      })
      .catch(() => {});
  }, []);

  const CATIA_TOOL_IDS = ["estudio-creator", "carousel-snap"];

  const filteredTools = useMemo(() => {
    // Special category: Ferramentas Cátia Creator
    if (activeSidebarCat === "catia-creator" && !searchQuery && !activePricing) {
      return [...customTools, ...TOOLS.filter((t) => CATIA_TOOL_IDS.includes(t.id))];
    }

    let tools = [...customTools, ...TOOLS.filter((t) => !CATIA_TOOL_IDS.includes(t.id) || t.id === "estudio-creator")];

    if (searchQuery.trim()) {
      const norm = (s: string) =>
        s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const q = norm(searchQuery);
      tools = tools.filter(
        (t) =>
          norm(t.name).includes(q) ||
          norm(t.tagline).includes(q) ||
          norm(t.desc).includes(q) ||
          t.tags.some((tag) => norm(tag).includes(q))
      );
    }

    if (activePricing) {
      tools = tools.filter((t) => t.badges.includes(activePricing as any));
    }

    if (activeSidebarCat && !searchQuery && !activePricing) {
      tools = tools.filter((t) => t.category === activeSidebarCat);
    }

    return tools;
  }, [activeSidebarCat, activePricing, searchQuery, customTools]);

  const featuredToolRaw = !searchQuery && !activePricing
    ? filteredTools.find((t) => t.featured)
    : null;
  const featuredTool = featuredToolRaw ? getTranslatedTool(featuredToolRaw, lang) : null;
  const regularTools = filteredTools.filter((t) => !t.featured || featuredToolRaw === null);

  const currentCatLabel =
    searchQuery ? `Resultados para "${searchQuery}"`
    : activePricing ? PRICING_FILTERS.find((p) => p.id === activePricing)?.label || "Todos"
    : SIDEBAR_CATEGORIES.find((c) => c.id === activeSidebarCat)?.label || "Todos";

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
  }

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", color: "var(--t1)", minHeight: "100vh", fontSize: 14, paddingBottom: isMobile ? 60 : 0 }}>
      {/* ANNOUNCEMENT BANNER */}
      <div style={{
        background: "linear-gradient(90deg, #1a1008 0%, #1f1200 50%, #1a1008 100%)",
        borderBottom: "1px solid rgba(255,107,53,.2)",
        textAlign: "center",
        padding: "8px 16px",
        fontSize: isMobile ? 11 : 12,
        color: "var(--t2)",
        letterSpacing: ".02em",
      }}>
        <span style={{ marginRight: 8 }}>⚡</span>
        {t("announce")}
      </div>

      {/* NAV */}
      <nav style={{
        background: "rgba(13,13,15,0.96)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)",
        padding: isMobile ? "0 16px" : "0 32px",
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {session ? (
            <button
              onClick={() => navigate("/perfil")}
              title={`${session.name} — Ver perfil`}
              data-testid="btn-user-avatar"
              style={{
                width: 34, height: 34, borderRadius: "50%",
                background: "var(--clr-accent)",
                border: "2px solid rgba(255,107,53,.4)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 900, color: "#fff",
                cursor: "pointer", fontFamily: "inherit",
                flexShrink: 0, transition: "border-color .15s",
              }}
            >
              {getInitials(session.name)}
            </button>
          ) : null}
          <a href="#" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }} data-testid="link-logo">
            <div style={{
              width: 30, height: 30, background: "var(--clr-accent)", borderRadius: 6,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 11, fontWeight: 900, color: "#fff",
            }}>IA</div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t1)" }}>
              IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em>
            </div>
          </a>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <LangPicker />
          <a href="https://estudiocreatorbycatia.lovable.app" target="_blank" rel="noopener noreferrer"
            style={{ padding: isMobile ? "6px 10px" : "6px 14px", background: "var(--clr-accent)", borderRadius: 6, color: "#fff", fontSize: isMobile ? 10 : 11, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", textDecoration: "none", whiteSpace: "nowrap" }}
            data-testid="link-estudio-cta">
            {isMobile ? "Estúdio →" : t("nav_estudio")}
          </a>
        </div>
      </nav>

      {/* MAIN CONTENT WITH LEFT NAV */}
      <div style={{ display: "flex", alignItems: "flex-start" }}>
      <LeftNav />
      <div style={{ flex: 1, minWidth: 0 }}>

      {/* HERO */}
      <section style={{
        background: "var(--bg)",
        borderBottom: "1px solid var(--border-clr)",
        padding: isMobile ? "40px 20px 36px" : "64px 32px 52px",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 60% 50% at 50% 0%, rgba(255,107,53,.09) 0%, transparent 70%)",
        }} />
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          background: "var(--accent-d)", border: "1px solid rgba(255,107,53,.25)",
          borderRadius: 20, padding: "4px 14px",
          fontSize: 10, fontWeight: 700, color: "var(--clr-accent)",
          letterSpacing: ".06em", textTransform: "uppercase", marginBottom: isMobile ? 16 : 24,
        }}>
          {t("hero_badge")}
        </div>
        <h1 style={{ fontSize: isMobile ? 30 : 48, fontWeight: 900, color: "var(--t1)", lineHeight: 1.1, letterSpacing: "-.02em", marginBottom: isMobile ? 12 : 16 }}>
          {t("hero_title1")}<br />{t("hero_title2")}
        </h1>
        <p style={{ fontSize: isMobile ? 13 : 15, color: "var(--t2)", maxWidth: 480, margin: isMobile ? "0 auto 24px" : "0 auto 36px", lineHeight: 1.65 }}>
          {t("hero_subtitle")}
        </p>
        <form onSubmit={handleSearch} style={{
          display: "flex", maxWidth: 520, margin: isMobile ? "0 auto 24px" : "0 auto 32px",
          background: "var(--bg-input)", border: "1px solid var(--border-clr)", borderRadius: 10, overflow: "hidden",
        }}>
          <input
            type="text"
            placeholder={t("search_placeholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: 1, padding: isMobile ? "12px 14px" : "13px 18px", background: "transparent", border: "none", color: "var(--t1)", fontFamily: "inherit", fontSize: 14, outline: "none" }}
            data-testid="input-search"
          />
          <button type="submit" style={{
            background: "var(--clr-accent)", border: "none", color: "#fff", padding: isMobile ? "12px 16px" : "13px 22px",
            fontFamily: "inherit", fontSize: 11, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", cursor: "pointer",
          }}
            data-testid="button-search">
            {t("search_btn")}
          </button>
        </form>
        <div style={{ display: "flex", justifyContent: "center", gap: isMobile ? 24 : 36 }}>
          {[
            { num: String(totalToolCount), lblKey: "stat_tools" },
            { num: "16", lblKey: "stat_cats" },
            { num: "100%", lblKey: "stat_tested" },
          ].map((stat) => (
            <div key={stat.lblKey} style={{ textAlign: "center" }}>
              <span style={{ fontSize: isMobile ? 18 : 22, fontWeight: 900, color: "var(--t1)", display: "block" }}>{stat.num}</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: "var(--t3)", textTransform: "uppercase", letterSpacing: ".06em" }}>{t(stat.lblKey)}</span>
            </div>
          ))}
        </div>
      </section>


      <div id="ferramentas" ref={toolsAreaRef} style={{
        maxWidth: 1120,
        margin: "0 auto",
        padding: isMobile ? "20px 14px" : "36px 32px",
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "200px 1fr",
        gap: isMobile ? 0 : 32,
        alignItems: "start",
      }}>
        {/* SIDEBAR — desktop sticky / mobile horizontal scroll */}
        {isMobile ? (
          <div style={{ marginBottom: 16 }}>
            <div style={{
              overflowX: "auto", display: "flex", gap: 6, paddingBottom: 10,
              scrollbarWidth: "none", WebkitOverflowScrolling: "touch",
            }}>
              {SIDEBAR_CATEGORIES.map((cat) => {
                const isActive = activeSidebarCat === cat.id && !activePricing && !searchQuery;
                const isCatia = cat.id === "catia-creator";
                const catiaCount = isCatia ? 3 + customTools.length : cat.count;
                return (
                  <a
                    key={cat.id}
                    href="#ferramentas"
                    onClick={(e) => { e.preventDefault(); setActiveSidebarCat(cat.id); setActivePricing(null); setSearchQuery(""); }}
                    data-testid={`sidebar-cat-${cat.id}`}
                    style={{
                      display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0,
                      padding: "6px 12px", borderRadius: 20,
                      fontSize: 11, fontWeight: isCatia ? 700 : 600,
                      color: isActive ? "#fff" : isCatia ? "var(--accent2)" : "var(--t2)",
                      background: isActive ? "var(--clr-accent)" : isCatia && !isActive ? "rgba(255,179,71,.1)" : "var(--bg-card)",
                      border: isActive ? "none" : isCatia ? "1px solid rgba(255,179,71,.25)" : "1px solid var(--border-clr)",
                      textDecoration: "none", cursor: "pointer", whiteSpace: "nowrap",
                      transition: "all .15s",
                    }}
                  >
                    {cat.label}
                    <span style={{ fontSize: 9, fontWeight: 700, opacity: 0.7 }}>{catiaCount}</span>
                  </a>
                );
              })}
            </div>
            <div style={{
              overflowX: "auto", display: "flex", gap: 6, paddingBottom: 4,
              scrollbarWidth: "none", WebkitOverflowScrolling: "touch",
            }}>
              {PRICING_FILTERS.map((pf) => (
                <a
                  key={pf.id}
                  href="#ferramentas"
                  onClick={(e) => { e.preventDefault(); setActivePricing(activePricing === pf.id ? null : pf.id); setSearchQuery(""); }}
                  data-testid={`sidebar-pricing-${pf.id}`}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0,
                    padding: "5px 10px", borderRadius: 20,
                    fontSize: 11, fontWeight: 600,
                    color: activePricing === pf.id ? "#fff" : "var(--t3)",
                    background: activePricing === pf.id ? "var(--clr-accent)" : "var(--bg-card)",
                    border: activePricing === pf.id ? "none" : "1px solid var(--border-clr)",
                    textDecoration: "none", cursor: "pointer", whiteSpace: "nowrap",
                    transition: "all .15s",
                  }}
                >
                  {pf.label}
                </a>
              ))}
            </div>
          </div>
        ) : (
          <aside style={{ position: "sticky", top: 72 }}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--t3)", marginBottom: 8 }}>{t("sidebar_cats")}</div>
              {SIDEBAR_CATEGORIES.map((cat) => {
                const isActive = activeSidebarCat === cat.id && !activePricing && !searchQuery;
                const isCatia = cat.id === "catia-creator";
                const catiaCount = isCatia ? 3 + customTools.length : cat.count;
                return (
                  <a
                    key={cat.id}
                    href="#ferramentas"
                    onClick={(e) => { e.preventDefault(); setActiveSidebarCat(cat.id); setActivePricing(null); setSearchQuery(""); }}
                    data-testid={`sidebar-cat-${cat.id}`}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "7px 10px", borderRadius: 6,
                      fontSize: 12, fontWeight: isCatia ? 700 : 600,
                      color: isActive ? "var(--clr-accent)" : isCatia ? "var(--accent2)" : "var(--t2)",
                      background: isActive ? "var(--accent-d)" : isCatia && !isActive ? "rgba(255,179,71,.07)" : "transparent",
                      border: isCatia && !isActive ? "1px solid rgba(255,179,71,.18)" : "1px solid transparent",
                      textDecoration: "none",
                      transition: "all .15s",
                      cursor: "pointer",
                      marginBottom: isCatia ? 8 : 2,
                    }}
                  >
                    <span>{cat.label}</span>
                    <span style={{
                      fontSize: 10, fontWeight: 700,
                      color: isActive ? "var(--clr-accent)" : isCatia ? "var(--accent2)" : "var(--t3)",
                      background: isActive ? "rgba(255,107,53,.15)" : isCatia ? "rgba(255,179,71,.15)" : "var(--tag-bg)",
                      padding: "1px 6px", borderRadius: 4,
                    }}>
                      {catiaCount}
                    </span>
                  </a>
                );
              })}
            </div>

            <div style={{ height: 1, background: "var(--border-clr)", margin: "16px 0" }} />

            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--t3)", marginBottom: 8 }}>{t("sidebar_price")}</div>
              {PRICING_FILTERS.map((pf) => (
                <a
                  key={pf.id}
                  href="#ferramentas"
                  onClick={(e) => { e.preventDefault(); setActivePricing(activePricing === pf.id ? null : pf.id); setSearchQuery(""); }}
                  data-testid={`sidebar-pricing-${pf.id}`}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "7px 10px", borderRadius: 6,
                    fontSize: 12, fontWeight: 600,
                    color: activePricing === pf.id ? "var(--clr-accent)" : "var(--t2)",
                    background: activePricing === pf.id ? "var(--accent-d)" : "transparent",
                    textDecoration: "none",
                    transition: "all .15s",
                    cursor: "pointer",
                    marginBottom: 2,
                  }}
                >
                  <span>{pf.label}</span>
                  <span style={{
                    fontSize: 10, fontWeight: 700,
                    color: activePricing === pf.id ? "var(--clr-accent)" : "var(--t3)",
                    background: activePricing === pf.id ? "rgba(255,107,53,.15)" : "var(--tag-bg)",
                    padding: "1px 6px", borderRadius: 4,
                  }}>
                    {pf.count}
                  </span>
                </a>
              ))}
            </div>
          </aside>
        )}

        {/* TOOLS AREA */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: isMobile ? 12 : 16 }}>
            <h2 style={{ fontSize: isMobile ? 14 : 16, fontWeight: 800, color: "var(--t1)" }}>{currentCatLabel}</h2>
            <span style={{ fontSize: 11, color: "var(--t3)", fontWeight: 600 }}>{filteredTools.length} ferramentas</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)", gap: isMobile ? 10 : 12 }}>

            {/* FEATURED CARD */}
            {featuredTool && (
              <a href={featuredTool.url || "#"} target="_blank" rel="noopener noreferrer"
                data-testid={`card-tool-${featuredTool.id}`}
                style={{
                  gridColumn: "span 2",
                  background: "rgba(255,107,53,.04)",
                  border: "1px solid rgba(255,107,53,.35)",
                  borderRadius: 10, padding: isMobile ? 14 : 18,
                  textDecoration: "none", color: "inherit",
                  display: "flex", flexDirection: isMobile ? "column" : "row" as const, gap: isMobile ? 14 : 24,
                  transition: "border-color .2s, background .2s",
                  cursor: "pointer",
                }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
                    <ToolLogo tool={featuredTool} size={38} borderRadius={8} />
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap" as const, justifyContent: "flex-end" }}>
                      <BadgeEl type="hot">Destaque</BadgeEl>
                      <BadgeEl type="paid">{featuredTool.pricingLabel || "Pago"}</BadgeEl>
                    </div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "var(--t1)", marginBottom: 3 }}>{featuredTool.name}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "var(--clr-accent)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>{featuredTool.tagline}</div>
                  <div style={{ fontSize: 12, color: "var(--t2)", lineHeight: 1.55, marginBottom: 12 }}>{featuredTool.desc}</div>
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" as const }}>
                    {featuredTool.tags.map((tag) => (
                      <span key={tag} style={{ fontSize: 10, fontWeight: 600, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--tag-t)", background: "var(--tag-bg)", padding: "3px 8px", borderRadius: 4 }}>{tag}</span>
                    ))}
                  </div>
                </div>
                <div style={{
                  background: "var(--clr-accent)", borderRadius: 8, padding: isMobile ? 14 : 20,
                  width: isMobile ? "auto" : 220,
                  display: "flex", flexDirection: "column" as const, justifyContent: "center",
                }}>
                  <h3 style={{ fontSize: 13, fontWeight: 800, color: "#fff", marginBottom: 8, lineHeight: 1.3 }}>Porque o Estúdio é diferente</h3>
                  {!isMobile && <p style={{ fontSize: 11, color: "rgba(255,255,255,.75)", lineHeight: 1.55, marginBottom: 16 }}>As ferramentas abaixo fazem tarefas. O Estúdio dá-te o sistema — a estratégia e o contexto para realmente crescer.</p>}
                  <span style={{
                    display: "inline-block", background: "rgba(0,0,0,.3)", color: "#fff",
                    border: "1px solid rgba(255,255,255,.2)",
                    fontSize: 10, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase",
                    padding: "9px 16px", borderRadius: 6, textDecoration: "none", width: "fit-content",
                    marginTop: isMobile ? 8 : 0,
                  }}>
                    Entrar no Estúdio →
                  </span>
                </div>
              </a>
            )}

            {/* REGULAR TOOL CARDS */}
            {regularTools.map((tool, idx) => {
              const showPromo = !searchQuery && !activePricing && activeSidebarCat !== "catia-creator" && regularTools.length > 14;
              if (showPromo && idx === 18) {
                return [
                  <RobotsBanner key="banner-robots" />,
                  <ToolCard key={tool.id} tool={tool} />,
                ];
              }
              return <ToolCard key={tool.id} tool={tool} />;
            })}

            {filteredTools.length === 0 && (
              <div style={{ gridColumn: "span 2", textAlign: "center", padding: "48px 0", color: "var(--t3)" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>🔍</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{t("empty_title")}</div>
                <div style={{ fontSize: 13 }}>{t("empty_sub")}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* NEWSLETTER */}
      <section style={{ background: "var(--bg-card)", borderTop: "1px solid var(--border-clr)", padding: isMobile ? "40px 20px" : "56px 32px", textAlign: "center" }}>
        <h2 style={{ fontSize: isMobile ? 22 : 28, fontWeight: 900, color: "var(--t1)", marginBottom: 10, letterSpacing: "-.02em" }}>{t("nl_title")}</h2>
        <p style={{ fontSize: isMobile ? 13 : 14, color: "var(--t2)", maxWidth: 420, margin: "0 auto 24px", lineHeight: 1.65 }}>
          {t("nl_desc")}
        </p>
        <form onSubmit={(e) => e.preventDefault()} style={{
          display: "flex", flexDirection: isMobile ? "column" : "row" as const,
          maxWidth: 420, margin: "0 auto", gap: isMobile ? 8 : 0,
          background: isMobile ? "transparent" : "var(--bg-input)",
          border: isMobile ? "none" : "1px solid var(--border-clr)",
          borderRadius: isMobile ? 0 : 10, overflow: isMobile ? "visible" : "hidden",
        }}>
          <input
            type="email"
            placeholder={t("nl_placeholder")}
            style={{
              flex: 1, padding: "13px 18px",
              background: "var(--bg-input)", border: isMobile ? "1px solid var(--border-clr)" : "none",
              borderRadius: isMobile ? 8 : 0,
              color: "var(--t1)", fontFamily: "inherit", fontSize: 14, outline: "none",
            }}
            data-testid="input-newsletter-email"
          />
          <button type="submit" style={{
            background: "var(--clr-accent)", border: "none", color: "#fff",
            padding: isMobile ? "13px 0" : "13px 22px",
            borderRadius: isMobile ? 8 : 0,
            fontFamily: "inherit", fontSize: 11, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", cursor: "pointer",
          }}
            data-testid="button-newsletter-submit">
            {t("nl_btn")}
          </button>
        </form>
      </section>

      {/* FOOTER */}
      <footer style={{
        background: "var(--bg)", borderTop: "1px solid var(--border-clr)",
        padding: isMobile ? "24px 20px" : "28px 32px",
        display: "flex", flexDirection: isMobile ? "column" : "row" as const,
        alignItems: isMobile ? "flex-start" : "center",
        justifyContent: "space-between", flexWrap: "wrap" as const, gap: isMobile ? 12 : 16,
      }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t3)" }}>
          IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em>
        </div>
        <div style={{ display: "flex", gap: isMobile ? 14 : 20, flexWrap: "wrap" as const }}>
          {[
            { label: t("sidebar_cats"), href: "#" },
            { label: "Estúdio Creator", href: "https://estudiocreatorbycatia.lovable.app" },
            { label: "Instagram", href: "https://www.instagram.com/catiacreator" },
          ].map(({ label, href }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, fontWeight: 600, color: "var(--t3)", textDecoration: "none", textTransform: "uppercase", letterSpacing: ".05em" }}>{label}</a>
          ))}
        </div>
        <div style={{ fontSize: 11, color: "var(--t3)" }}>
          um projeto de <em style={{ fontStyle: "normal", color: "var(--clr-accent)", fontWeight: 700 }}>@catiacreator</em>
        </div>
      </footer>
      </div>{/* end main content */}
      </div>{/* end flex wrapper */}
    </div>
  );
}


function BadgeEl({ type, children }: { type: string; children: React.ReactNode }) {
  const styles: Record<string, React.CSSProperties> = {
    free: { background: "var(--green-bg)", color: "var(--green)" },
    paid: { background: "#1a120a", color: "var(--accent2)" },
    freemium: { background: "var(--purple-bg)", color: "var(--purple)" },
    hot: { background: "var(--clr-accent)", color: "#fff" },
    new: { background: "rgba(255,179,71,.15)", color: "var(--accent2)" },
    popular: { background: "var(--clr-accent)", color: "#fff" },
  };
  return (
    <span style={{
      fontSize: 9, fontWeight: 800, letterSpacing: ".07em", textTransform: "uppercase",
      padding: "3px 7px", borderRadius: 4, ...styles[type],
    }}>
      {children}
    </span>
  );
}

function ToolCard({ tool: rawTool }: { tool: Tool }) {
  const { lang, t } = useLang();
  const tool = getTranslatedTool(rawTool, lang);
  const badgeLabels: Record<string, string> = {
    free: tool.pricingLabel || "Grátis",
    paid: tool.pricingLabel || "Pago",
    freemium: tool.pricingLabel || "Freemium",
    hot: tool.pricingLabel || "Destaque",
    new: "Novo",
    popular: "Popular",
  };

  // Deduplicate: if freemium + paid (pricing label), just show freemium with label
  const badgesToShow = tool.badges.filter((b, i, arr) => {
    if (b === "hot" && arr.includes("paid")) return true;
    if (b === "hot" && arr.includes("freemium")) return true;
    if (b === "paid" && arr.includes("hot")) return false;
    return true;
  });

  return (
    <a
      href={tool.url || "#"}
      target={tool.url && tool.url !== "#" ? "_blank" : undefined}
      rel="noopener noreferrer"
      data-testid={`card-tool-${tool.id}`}
      style={{
        background: "var(--bg-card)", border: "1px solid var(--border-clr)", borderRadius: 10, padding: 18,
        textDecoration: "none", color: "inherit", display: "block", cursor: "pointer",
        transition: "border-color .2s, background .2s",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
        <ToolLogo tool={tool} size={38} borderRadius={8} />
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" as const, justifyContent: "flex-end" }}>
          {badgesToShow.map((b) => (
            <BadgeEl key={b} type={b}>{badgeLabels[b]}</BadgeEl>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 14, fontWeight: 800, color: "var(--t1)", marginBottom: 3 }}>{tool.name}</div>
      <div style={{ fontSize: 10, fontWeight: 700, color: "var(--clr-accent)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>{tool.tagline}</div>
      <div style={{ fontSize: 12, color: "var(--t2)", lineHeight: 1.55, marginBottom: 12 }}>{tool.desc}</div>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" as const }}>
        {tool.tags.map((tag) => (
          <span key={tag} style={{ fontSize: 10, fontWeight: 600, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--tag-t)", background: "var(--tag-bg)", padding: "3px 8px", borderRadius: 4 }}>{tag}</span>
        ))}
      </div>
      {tool.rating !== undefined && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border-clr)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, color: "var(--t1)" }}>
            <span style={{ color: "var(--accent2)", fontSize: 10, letterSpacing: 1 }}>
              {getStarString(tool.stars || 4)}
            </span>
            {tool.rating}
          </div>
          <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--clr-accent)" }}>
            {t("card_view")}
          </span>
        </div>
      )}
    </a>
  );
}

function EstudioBanner() {
  const isMobile = useIsMobile();
  return (
    <div style={{
      gridColumn: "span 2",
      background: "var(--bg-card)",
      border: "1px solid rgba(255,107,53,.2)",
      borderRadius: 12, padding: isMobile ? "20px 18px" : "28px 32px",
      display: "flex", flexDirection: isMobile ? "column" : "row" as const,
      alignItems: isMobile ? "flex-start" : "center",
      justifyContent: "space-between", gap: isMobile ? 16 : 24,
    }}>
      <div>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--clr-accent)", display: "block", marginBottom: 8 }}>
          Estúdio Creator by Cátia
        </span>
        <h3 style={{ fontSize: isMobile ? 16 : 20, fontWeight: 900, color: "var(--t1)", lineHeight: 1.2, marginBottom: 6 }}>
          As ferramentas fazem tarefas.<br />A estratégia és tu.
        </h3>
        <p style={{ fontSize: 13, color: "var(--t2)" }}>8 agentes de IA + comunidade + mentoria. O sistema que faz as ferramentas acima realmente funcionarem.</p>
      </div>
      <a
        href="https://estudiocreatorbycatia.lovable.app"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="link-estudio-banner"
        style={{
          display: "inline-block", background: "var(--clr-accent)", color: "#fff",
          fontSize: 12, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
          padding: "13px 24px", borderRadius: 8, textDecoration: "none", whiteSpace: "nowrap" as const, flexShrink: 0,
          alignSelf: isMobile ? "stretch" : "auto", textAlign: "center",
        }}
      >
        Entrar por €90/ano →
      </a>
    </div>
  );
}

function RobotsBanner() {
  const isMobile = useIsMobile();
  return (
    <div style={{
      gridColumn: "span 2",
      background: "linear-gradient(135deg, rgba(255,179,71,.06) 0%, rgba(255,107,53,.06) 100%)",
      border: "1px solid rgba(255,179,71,.25)",
      borderRadius: 12, padding: isMobile ? "20px 18px" : "28px 32px",
      display: "flex", flexDirection: isMobile ? "column" : "row" as const,
      alignItems: isMobile ? "flex-start" : "center",
      justifyContent: "space-between", gap: isMobile ? 16 : 24,
    }}>
      <div>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--accent2)", display: "block", marginBottom: 8 }}>
          ✦ Criado por @catiacreator
        </span>
        <h3 style={{ fontSize: isMobile ? 16 : 20, fontWeight: 900, color: "var(--t1)", lineHeight: 1.2, marginBottom: 6 }}>
          Robots Criadores.<br />Agentes prontos a trabalhar por ti.
        </h3>
        <p style={{ fontSize: 13, color: "var(--t2)", maxWidth: 480 }}>
          Pack de agentes IA criados e testados pela Cátia. Prompts e workflows prontos para o teu negócio de criador — sem aprender a fazer prompts do zero.
        </p>
      </div>
      <a
        href="https://catiacreators.gumroad.com/l/ecxmj"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="link-robots-banner"
        style={{
          display: "inline-block",
          background: "var(--accent2)",
          color: "#0d0d0f",
          fontSize: 12, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
          padding: "13px 24px", borderRadius: 8, textDecoration: "none", whiteSpace: "nowrap" as const, flexShrink: 0,
          alignSelf: isMobile ? "stretch" : "auto", textAlign: "center",
        }}
      >
        Ver Robots Criadores →
      </a>
    </div>
  );
}

function CarouselSnapBanner() {
  const isMobile = useIsMobile();
  return (
    <div style={{
      gridColumn: "span 2",
      background: "linear-gradient(135deg, rgba(80,120,255,.06) 0%, rgba(120,80,255,.06) 100%)",
      border: "1px solid rgba(100,130,255,.22)",
      borderRadius: 12, padding: isMobile ? "20px 18px" : "28px 32px",
      display: "flex", flexDirection: isMobile ? "column" : "row" as const,
      alignItems: isMobile ? "flex-start" : "center",
      justifyContent: "space-between", gap: isMobile ? 16 : 24,
    }}>
      <div>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#8fa8ff", display: "block", marginBottom: 8 }}>
          Destaque · Carrosséis
        </span>
        <h3 style={{ fontSize: isMobile ? 16 : 20, fontWeight: 900, color: "var(--t1)", lineHeight: 1.2, marginBottom: 6 }}>
          Carousel Snap.<br />Carrosséis Instagram com IA em minutos.
        </h3>
        <p style={{ fontSize: 13, color: "var(--t2)", maxWidth: 480 }}>
          Desenvolvido especificamente para formato vertical Instagram. Copy + design integrados. De uma ideia a um carrossel publicável em menos de 5 minutos.
        </p>
      </div>
      <a
        href="https://carouselsnap.app"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="link-carousel-snap-banner"
        style={{
          display: "inline-block",
          background: "#6480ff",
          color: "#fff",
          fontSize: 12, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
          padding: "13px 24px", borderRadius: 8, textDecoration: "none", whiteSpace: "nowrap" as const, flexShrink: 0,
          alignSelf: isMobile ? "stretch" : "auto", textAlign: "center",
        }}
      >
        Experimentar Grátis →
      </a>
    </div>
  );
}
