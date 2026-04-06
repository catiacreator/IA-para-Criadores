import { useState, useMemo } from "react";
import { CATEGORIES, SIDEBAR_CATEGORIES, PRICING_FILTERS, TOOLS, getStarString, type Tool } from "@/data/tools";

export default function Home() {
  const [activeCatPill, setActiveCatPill] = useState("all");
  const [activeSidebarCat, setActiveSidebarCat] = useState("carrosseis-slides");
  const [activePricing, setActivePricing] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredTools = useMemo(() => {
    let tools = [...TOOLS];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      tools = tools.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.tagline.toLowerCase().includes(q) ||
          t.desc.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }

    if (activePricing) {
      tools = tools.filter((t) => t.badges.includes(activePricing as any));
    }

    if (activeCatPill !== "all") {
      const catMap: Record<string, string[]> = {
        carrosseis: ["carrosseis-slides"],
        captions: ["captions-copy"],
        hooks: ["hooks-abertura"],
        reels: ["reels-video"],
        imagens: ["imagens-design"],
        agendamento: ["agendamento"],
        analytics: ["analytics"],
        newsletter: ["newsletter"],
        automatizar: ["automatizar-dms"],
        "voz-audio": ["voz-audio"],
      };
      const cats = catMap[activeCatPill] || [];
      if (cats.length > 0) {
        tools = tools.filter((t) => cats.includes(t.category));
      }
    } else if (activeSidebarCat) {
      tools = tools.filter((t) => t.category === activeSidebarCat);
    }

    return tools;
  }, [activeCatPill, activeSidebarCat, activePricing, searchQuery]);

  const featuredTool = filteredTools.find((t) => t.featured);
  const regularTools = filteredTools.filter((t) => !t.featured);

  const currentCatLabel =
    SIDEBAR_CATEGORIES.find((c) => c.id === activeSidebarCat)?.label ||
    CATEGORIES.find((c) => c.id === activeCatPill)?.label ||
    "Todos";

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
  }

  return (
    <div style={{ fontFamily: "'Montserrat', sans-serif", background: "var(--bg)", color: "var(--t1)", minHeight: "100vh", fontSize: 14 }}>
      {/* NAV */}
      <nav style={{
        background: "rgba(13,13,15,0.96)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-clr)",
        padding: "0 32px",
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 100,
      }}>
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
        <ul style={{ display: "flex", alignItems: "center", gap: 4, listStyle: "none" }}>
          <li><a href="#ferramentas" style={navLinkStyle}>Ferramentas</a></li>
          <li><a href="#" style={navLinkStyle}>Categorias</a></li>
          <li><a href="#" style={navLinkStyle}>Submeter</a></li>
          <li>
            <a href="https://catiacreator.com" target="_blank" rel="noopener noreferrer"
              style={{ ...navLinkStyle, background: "var(--clr-accent)", color: "#fff", fontWeight: 700 }}
              data-testid="link-estudio-cta">
              Estúdio Creator →
            </a>
          </li>
        </ul>
      </nav>

      {/* HERO */}
      <section style={{
        background: "var(--bg)",
        borderBottom: "1px solid var(--border-clr)",
        padding: "64px 32px 52px",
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
          fontSize: 11, fontWeight: 700, color: "var(--clr-accent)",
          letterSpacing: ".06em", textTransform: "uppercase", marginBottom: 24,
        }}>
          ✦ Curado por @catiacreator
        </div>
        <h1 style={{ fontSize: 48, fontWeight: 900, color: "var(--t1)", lineHeight: 1.05, letterSpacing: "-.03em", marginBottom: 16 }}>
          As melhores IAs<br />para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>criadores</em>.
        </h1>
        <p style={{ fontSize: 15, color: "var(--t2)", maxWidth: 480, margin: "0 auto 36px", lineHeight: 1.7 }}>
          Sem hype. Sem listas de 500 ferramentas que nunca usaste. Só o que funciona — com contexto real de como usar.
        </p>
        <form onSubmit={handleSearch} style={{
          display: "flex", maxWidth: 520, margin: "0 auto 32px",
          background: "var(--bg-input)", border: "1px solid var(--border-clr)", borderRadius: 10, overflow: "hidden",
        }}>
          <input
            type="text"
            placeholder="pesquisa por tarefa: hooks, Reels, carrosséis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: 1, padding: "13px 18px", background: "transparent", border: "none", color: "var(--t1)", fontFamily: "inherit", fontSize: 14, outline: "none" }}
            data-testid="input-search"
          />
          <button type="submit" style={{
            background: "var(--clr-accent)", border: "none", color: "#fff", padding: "13px 22px",
            fontFamily: "inherit", fontSize: 11, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", cursor: "pointer",
          }}
            data-testid="button-search">
            Pesquisar
          </button>
        </form>
        <div style={{ display: "flex", justifyContent: "center", gap: 36 }}>
          {[
            { num: "187", lbl: "Ferramentas" },
            { num: "12", lbl: "Categorias" },
            { num: "100%", lbl: "Testadas" },
          ].map((stat) => (
            <div key={stat.lbl} style={{ textAlign: "center" }}>
              <span style={{ fontSize: 22, fontWeight: 900, color: "var(--t1)", display: "block" }}>{stat.num}</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--t3)", textTransform: "uppercase", letterSpacing: ".06em" }}>{stat.lbl}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CATEGORY BAR */}
      <div style={{
        background: "var(--bg-card)", borderBottom: "1px solid var(--border-clr)",
        padding: "0 32px", display: "flex", overflowX: "auto",
        scrollbarWidth: "none",
      }}>
        {CATEGORIES.map((cat) => (
          <a
            key={cat.id}
            href="#ferramentas"
            onClick={(e) => { e.preventDefault(); setActiveCatPill(cat.id); if (cat.id !== "all") { setActiveSidebarCat(cat.id === "carrosseis" ? "carrosseis-slides" : cat.id === "captions" ? "captions-copy" : cat.id === "hooks" ? "hooks-abertura" : cat.id === "reels" ? "reels-video" : cat.id === "imagens" ? "imagens-design" : cat.id === "voz-audio" ? "voz-audio" : cat.id === "automatizar" ? "automatizar-dms" : cat.id); } }}
            data-testid={`cat-pill-${cat.id}`}
            style={{
              padding: "14px 16px",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: ".04em",
              textTransform: "uppercase",
              color: activeCatPill === cat.id ? "var(--clr-accent)" : "var(--t3)",
              cursor: "pointer",
              whiteSpace: "nowrap",
              borderBottom: activeCatPill === cat.id ? "2px solid var(--clr-accent)" : "2px solid transparent",
              textDecoration: "none",
              display: "block",
              transition: "all .15s",
            }}
          >
            {cat.label}
          </a>
        ))}
      </div>

      {/* MAIN LAYOUT */}
      <div id="ferramentas" style={{
        maxWidth: 1120,
        margin: "0 auto",
        padding: "36px 32px",
        display: "grid",
        gridTemplateColumns: "200px 1fr",
        gap: 32,
        alignItems: "start",
      }}>
        {/* SIDEBAR */}
        <aside style={{ position: "sticky", top: 72 }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--t3)", marginBottom: 8 }}>Categorias</div>
            {SIDEBAR_CATEGORIES.map((cat) => (
              <a
                key={cat.id}
                href="#"
                onClick={(e) => { e.preventDefault(); setActiveSidebarCat(cat.id); setActiveCatPill("all"); }}
                data-testid={`sidebar-cat-${cat.id}`}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "7px 10px", borderRadius: 6,
                  fontSize: 12, fontWeight: 600,
                  color: activeSidebarCat === cat.id ? "var(--clr-accent)" : "var(--t2)",
                  background: activeSidebarCat === cat.id ? "var(--accent-d)" : "transparent",
                  textDecoration: "none",
                  transition: "all .15s",
                  cursor: "pointer",
                  marginBottom: 2,
                }}
              >
                <span>{cat.label}</span>
                <span style={{
                  fontSize: 10, fontWeight: 700,
                  color: activeSidebarCat === cat.id ? "var(--clr-accent)" : "var(--t3)",
                  background: activeSidebarCat === cat.id ? "rgba(255,107,53,.15)" : "var(--tag-bg)",
                  padding: "1px 6px", borderRadius: 4,
                }}>
                  {cat.count}
                </span>
              </a>
            ))}
          </div>

          <div style={{ height: 1, background: "var(--border-clr)", margin: "16px 0" }} />

          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--t3)", marginBottom: 8 }}>Preço</div>
            {PRICING_FILTERS.map((pf) => (
              <a
                key={pf.id}
                href="#"
                onClick={(e) => { e.preventDefault(); setActivePricing(activePricing === pf.id ? null : pf.id); }}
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

          <div style={{ height: 1, background: "var(--border-clr)", margin: "16px 0" }} />

          <div style={{
            background: "var(--bg-card)", border: "1px solid var(--border-clr)",
            borderRadius: 8, padding: 14,
          }}>
            <strong style={{ fontSize: 12, fontWeight: 700, color: "var(--t1)", display: "block", marginBottom: 6 }}>Nova ferramenta?</strong>
            <p style={{ fontSize: 11, color: "var(--t3)", lineHeight: 1.5, marginBottom: 12 }}>Submete — se passar na curadoria, listamos aqui.</p>
            <a href="#" style={{ fontSize: 11, fontWeight: 800, color: "var(--clr-accent)", textDecoration: "none", letterSpacing: ".04em", textTransform: "uppercase" }}
              data-testid="link-submeter">
              Submeter →
            </a>
          </div>
        </aside>

        {/* TOOLS AREA */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: "var(--t1)" }}>{currentCatLabel}</h2>
            <span style={{ fontSize: 12, color: "var(--t3)", fontWeight: 600 }}>{filteredTools.length} ferramentas</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>

            {/* FEATURED CARD */}
            {featuredTool && (
              <a href={featuredTool.url || "#"} target="_blank" rel="noopener noreferrer"
                data-testid={`card-tool-${featuredTool.id}`}
                style={{
                  gridColumn: "span 2",
                  background: "rgba(255,107,53,.04)",
                  border: "1px solid rgba(255,107,53,.35)",
                  borderRadius: 10, padding: 18,
                  textDecoration: "none", color: "inherit",
                  display: "grid", gridTemplateColumns: "1fr auto", gap: 24,
                  transition: "border-color .2s, background .2s",
                  cursor: "pointer",
                }}>
                <div>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
                    <div style={{ width: 38, height: 38, borderRadius: 8, background: "var(--tag-bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>
                      {featuredTool.icon}
                    </div>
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
                  background: "var(--clr-accent)", borderRadius: 8, padding: 20, width: 220,
                  display: "flex", flexDirection: "column" as const, justifyContent: "center",
                }}>
                  <h3 style={{ fontSize: 13, fontWeight: 800, color: "#fff", marginBottom: 8, lineHeight: 1.3 }}>Porque o Estúdio é diferente</h3>
                  <p style={{ fontSize: 11, color: "rgba(255,255,255,.75)", lineHeight: 1.55, marginBottom: 16 }}>As ferramentas abaixo fazem tarefas. O Estúdio dá-te o sistema — a estratégia e o contexto para realmente crescer.</p>
                  <span style={{
                    display: "inline-block", background: "rgba(0,0,0,.3)", color: "#fff",
                    border: "1px solid rgba(255,255,255,.2)",
                    fontSize: 10, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase",
                    padding: "9px 16px", borderRadius: 6, textDecoration: "none", width: "fit-content",
                  }}>
                    Entrar no Estúdio →
                  </span>
                </div>
              </a>
            )}

            {/* REGULAR TOOL CARDS */}
            {regularTools.map((tool, idx) => {
              if (idx === 5 && !searchQuery && !activePricing) {
                return [
                  <EstudioBanner key="banner" />,
                  <SectionDivider key="divider" label="Captions & Copy" />,
                  <ToolCard key={tool.id} tool={tool} />,
                ];
              }
              return <ToolCard key={tool.id} tool={tool} />;
            })}

            {filteredTools.length === 0 && (
              <div style={{ gridColumn: "span 2", textAlign: "center", padding: "48px 0", color: "var(--t3)" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>🔍</div>
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Nenhuma ferramenta encontrada</div>
                <div style={{ fontSize: 13 }}>Tenta pesquisar com outras palavras</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* NEWSLETTER */}
      <section style={{ background: "var(--bg-card)", borderTop: "1px solid var(--border-clr)", padding: "56px 32px", textAlign: "center" }}>
        <h2 style={{ fontSize: 28, fontWeight: 900, color: "var(--t1)", marginBottom: 10, letterSpacing: "-.02em" }}>As melhores IAs, na tua caixa.</h2>
        <p style={{ fontSize: 14, color: "var(--t2)", maxWidth: 420, margin: "0 auto 28px", lineHeight: 1.65 }}>
          Toda a semana, uma ferramenta nova com contexto real de criador. Sem spam. Sem hype.
        </p>
        <form onSubmit={(e) => e.preventDefault()} style={{
          display: "flex", maxWidth: 420, margin: "0 auto",
          background: "var(--bg-input)", border: "1px solid var(--border-clr)", borderRadius: 10, overflow: "hidden",
        }}>
          <input
            type="email"
            placeholder="o teu email"
            style={{ flex: 1, padding: "13px 18px", background: "transparent", border: "none", color: "var(--t1)", fontFamily: "inherit", fontSize: 14, outline: "none" }}
            data-testid="input-newsletter-email"
          />
          <button type="submit" style={{
            background: "var(--clr-accent)", border: "none", color: "#fff", padding: "13px 22px",
            fontFamily: "inherit", fontSize: 11, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", cursor: "pointer",
          }}
            data-testid="button-newsletter-submit">
            Quero receber
          </button>
        </form>
      </section>

      {/* FOOTER */}
      <footer style={{
        background: "var(--bg)", borderTop: "1px solid var(--border-clr)",
        padding: "28px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" as const, gap: 16,
      }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "var(--t3)" }}>
          IA para <em style={{ fontStyle: "normal", color: "var(--clr-accent)" }}>Criadores</em>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {["Submeter ferramenta", "Categorias", "Estúdio Creator", "Instagram"].map((link) => (
            <a key={link} href="#" style={{ fontSize: 11, fontWeight: 600, color: "var(--t3)", textDecoration: "none", textTransform: "uppercase", letterSpacing: ".05em" }}>{link}</a>
          ))}
        </div>
        <div style={{ fontSize: 11, color: "var(--t3)" }}>
          um projeto de <em style={{ fontStyle: "normal", color: "var(--clr-accent)", fontWeight: 700 }}>@catiacreator</em>
        </div>
      </footer>
    </div>
  );
}

const navLinkStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: "var(--t2)",
  textDecoration: "none",
  padding: "6px 12px",
  borderRadius: 6,
  transition: "all .15s",
};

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

function ToolCard({ tool }: { tool: Tool }) {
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
        <div style={{ width: 38, height: 38, borderRadius: 8, background: "var(--tag-bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>
          {tool.icon}
        </div>
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" as const, justifyContent: "flex-end" }}>
          {tool.badges.map((b) => {
            const labels: Record<string, string> = {
              free: "Grátis",
              paid: tool.pricingLabel || "Pago",
              freemium: "Freemium",
              hot: tool.pricingLabel || "Destaque",
              new: "Novo",
              popular: "Popular",
            };
            return <BadgeEl key={b} type={b}>{labels[b] || b}</BadgeEl>;
          })}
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
          <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--clr-accent)", textDecoration: "none" }}>
            Ver ferramenta →
          </span>
        </div>
      )}
    </a>
  );
}

function EstudioBanner() {
  return (
    <div style={{
      gridColumn: "span 2",
      background: "var(--bg-card)",
      border: "1px solid rgba(255,107,53,.2)",
      borderRadius: 12, padding: "28px 32px",
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24,
    }}>
      <div>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--clr-accent)", display: "block", marginBottom: 8 }}>
          Estúdio Creator by Cátia
        </span>
        <h3 style={{ fontSize: 20, fontWeight: 900, color: "var(--t1)", lineHeight: 1.2, marginBottom: 6 }}>
          As ferramentas fazem tarefas.<br />A estratégia és tu.
        </h3>
        <p style={{ fontSize: 13, color: "var(--t2)" }}>8 agentes de IA + comunidade + mentoria. O sistema que faz as ferramentas acima realmente funcionarem.</p>
      </div>
      <a
        href="https://catiacreator.com"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="link-estudio-banner"
        style={{
          display: "inline-block", background: "var(--clr-accent)", color: "#fff",
          fontSize: 12, fontWeight: 800, letterSpacing: ".05em", textTransform: "uppercase",
          padding: "13px 24px", borderRadius: 8, textDecoration: "none", whiteSpace: "nowrap" as const, flexShrink: 0,
        }}
      >
        Entrar por €90/ano →
      </a>
    </div>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div style={{ gridColumn: "span 2", display: "flex", alignItems: "center", gap: 14, margin: "4px 0" }}>
      <div style={{ flex: 1, height: 1, background: "var(--border-clr)" }} />
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--t3)" }}>{label}</div>
      <div style={{ flex: 1, height: 1, background: "var(--border-clr)" }} />
    </div>
  );
}
