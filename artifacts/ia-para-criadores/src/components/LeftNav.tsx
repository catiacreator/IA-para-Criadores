import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { SIDEBAR_CATEGORIES } from "@/data/tools";
import { useLang } from "@/lib/i18n";
import { useIsMobile } from "@/hooks/use-mobile";

interface LeftNavProps {
  activeCat?: string;
  onCatClick?: (id: string) => void;
  showCats?: boolean;
  onCollapseChange?: (collapsed: boolean) => void;
}

const NAV_ITEMS = [
  { href: "/", icon: "⊞", label: "Biblioteca", labelKey: "nav_library" },
  { href: "/leaderboard", icon: "🏆", label: "Leaderboard", labelKey: "nav_leaderboard" },
  { href: "/forum", icon: "💬", label: "Comunidade", labelKey: "nav_forum" },
];

const LINKS = [
  { href: "https://estudiocreatorbycatia.lovable.app", icon: "🏛", label: "Estúdio Creator", external: true },
  { href: "https://catiacreator.store/loja", icon: "🛍", label: "Loja Cátia Creator", external: true },
  { href: "https://www.carouselsnap.app", icon: "🎠", label: "CarouselSnap", external: true },
  { href: "https://prelancamento-levezanodigital.replit.app/", icon: "🌿", label: "Mentoria Leveza no Digital", external: true },
  { href: "https://www.instagram.com/catiacreator", icon: "📸", label: "@catiacreator", external: true },
];

const COLLAPSED_W = 52;
const EXPANDED_W = 220;

function MobileBottomNav() {
  const [location, navigate] = useLocation();
  const { t } = useLang();

  return (
    <nav style={{
      position: "fixed",
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 200,
      background: "rgba(13,13,15,0.97)",
      backdropFilter: "blur(16px)",
      borderTop: "1px solid var(--border-clr)",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-around",
      height: 60,
      paddingBottom: "env(safe-area-inset-bottom)",
    }}>
      {NAV_ITEMS.map((item) => {
        const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
        const label = item.labelKey ? t(item.labelKey) : item.label;
        return (
          <button
            key={item.href}
            onClick={() => navigate(item.href)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              background: "transparent",
              border: "none",
              cursor: "pointer",
              padding: "6px 20px",
              color: active ? "var(--clr-accent)" : "var(--t3)",
              fontFamily: "inherit",
              transition: "color .12s",
              flex: 1,
            }}
          >
            <span style={{ fontSize: 20 }}>{item.icon}</span>
            <span style={{ fontSize: 9, fontWeight: active ? 800 : 600, letterSpacing: ".04em", textTransform: "uppercase" }}>
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export default function LeftNav({ activeCat, onCatClick, showCats = false, onCollapseChange }: LeftNavProps) {
  const isMobile = useIsMobile();
  const [location, navigate] = useLocation();
  const { t } = useLang();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("iapc_nav_collapsed") === "1"; } catch { return false; }
  });

  useEffect(() => {
    try { localStorage.setItem("iapc_nav_collapsed", collapsed ? "1" : "0"); } catch {}
    onCollapseChange?.(collapsed);
  }, [collapsed, onCollapseChange]);

  const toggle = () => setCollapsed((c) => !c);

  if (isMobile) {
    return <MobileBottomNav />;
  }

  return (
    <aside style={{
      width: collapsed ? COLLAPSED_W : EXPANDED_W,
      flexShrink: 0,
      position: "sticky",
      top: 56,
      height: "calc(100vh - 56px)",
      borderRight: "1px solid var(--border-clr)",
      background: "var(--bg)",
      display: "flex",
      flexDirection: "column",
      transition: "width 0.22s cubic-bezier(.4,0,.2,1)",
      overflow: "hidden",
    }}>

      {/* Toggle button */}
      <button
        onClick={toggle}
        title={collapsed ? "Expandir menu" : "Colapsar menu"}
        style={{
          position: "absolute",
          top: 14,
          right: collapsed ? "50%" : 10,
          transform: collapsed ? "translateX(50%)" : "none",
          zIndex: 10,
          width: 26,
          height: 26,
          background: "var(--bg-card)",
          border: "1px solid var(--border-clr)",
          borderRadius: 6,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          color: "var(--t3)",
          fontSize: 12,
          transition: "right 0.22s cubic-bezier(.4,0,.2,1), transform 0.22s, color .12s",
          flexShrink: 0,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = "var(--t1)")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "var(--t3)")}
      >
        {collapsed ? "›" : "‹"}
      </button>

      {/* Scrollable content area */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        overflowX: "hidden",
        scrollbarWidth: "none",
        paddingTop: 48,
        paddingBottom: 8,
        display: "flex",
        flexDirection: "column",
        gap: 0,
      }}>

        {/* Navigation */}
        <div style={{ padding: collapsed ? "0 6px" : "0 12px", marginBottom: 6 }}>
          {!collapsed && (
            <div style={{ fontSize: 9, fontWeight: 800, color: "var(--t3)", letterSpacing: ".1em", textTransform: "uppercase", marginBottom: 8, paddingLeft: 10 }}>
              {t("nav_section")}
            </div>
          )}
          {NAV_ITEMS.map((item) => {
            const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            const label = item.labelKey ? t(item.labelKey) : item.label;
            return (
              <button
                key={item.href}
                onClick={() => navigate(item.href)}
                title={collapsed ? label : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: collapsed ? "center" : "flex-start",
                  gap: collapsed ? 0 : 10,
                  width: "100%",
                  padding: collapsed ? "9px 0" : "9px 10px",
                  background: active ? "rgba(255,107,53,.1)" : "transparent",
                  border: "none",
                  borderRadius: 8,
                  color: active ? "var(--clr-accent)" : "var(--t2)",
                  fontSize: 12, fontWeight: active ? 800 : 600,
                  cursor: "pointer", fontFamily: "inherit",
                  textAlign: "left",
                  transition: "all .12s",
                  marginBottom: 2,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                }}
              >
                <span style={{ fontSize: 15, width: 20, textAlign: "center", flexShrink: 0 }}>{item.icon}</span>
                {!collapsed && (
                  <>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
                    {active && (
                      <span style={{ marginLeft: "auto", width: 4, height: 4, borderRadius: "50%", background: "var(--clr-accent)", flexShrink: 0 }} />
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ margin: "10px 16px", borderTop: "1px solid var(--border-clr)" }} />

        {/* Category filter (only on home, only expanded) */}
        {showCats && !collapsed && (
          <div style={{ padding: "0 12px", marginBottom: 6 }}>
            <div style={{ fontSize: 9, fontWeight: 800, color: "var(--t3)", letterSpacing: ".1em", textTransform: "uppercase", marginBottom: 8, paddingLeft: 10 }}>
              Categorias
            </div>
            {SIDEBAR_CATEGORIES.map((cat) => {
              const active = activeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => onCatClick?.(cat.id)}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    width: "100%", padding: "7px 10px",
                    background: active ? "rgba(255,107,53,.1)" : "transparent",
                    border: "none", borderRadius: 7,
                    color: active ? "var(--clr-accent)" : "var(--t3)",
                    fontSize: 11, fontWeight: active ? 700 : 500,
                    cursor: "pointer", fontFamily: "inherit",
                    textAlign: "left", transition: "all .12s",
                    marginBottom: 1,
                  }}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cat.label}</span>
                  <span style={{ fontSize: 9, color: active ? "var(--clr-accent)" : "var(--t3)", fontWeight: 600, flexShrink: 0, marginLeft: 4 }}>
                    {cat.count}
                  </span>
                </button>
              );
            })}
            <div style={{ margin: "10px 4px", borderTop: "1px solid var(--border-clr)" }} />
          </div>
        )}

        {/* External links */}
        <div style={{ padding: collapsed ? "0 6px" : "0 12px", marginBottom: 6 }}>
          {!collapsed && (
            <div style={{ fontSize: 9, fontWeight: 800, color: "var(--t3)", letterSpacing: ".1em", textTransform: "uppercase", marginBottom: 8, paddingLeft: 10 }}>
              {t("links_section")}
            </div>
          )}
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target={link.external ? "_blank" : undefined}
              rel={link.external ? "noopener noreferrer" : undefined}
              title={collapsed ? link.label : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: collapsed ? "center" : "flex-start",
                gap: collapsed ? 0 : 10,
                width: "100%",
                padding: collapsed ? "8px 0" : "8px 10px",
                color: "var(--t3)",
                fontSize: 11, fontWeight: 600,
                textDecoration: "none", borderRadius: 7,
                transition: "color .12s",
                marginBottom: 2,
                overflow: "hidden",
                whiteSpace: "nowrap",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "var(--t2)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "var(--t3)")}
            >
              <span style={{ fontSize: 13, width: 20, textAlign: "center", flexShrink: 0 }}>{link.icon}</span>
              {!collapsed && (
                <>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{link.label}</span>
                  {link.external && <span style={{ marginLeft: "auto", fontSize: 9, opacity: 0.4, flexShrink: 0 }}>↗</span>}
                </>
              )}
            </a>
          ))}
        </div>

      </div>

      {/* Fixed bottom — Platform stats */}
      {!collapsed && (
        <div style={{
          flexShrink: 0,
          borderTop: "1px solid var(--border-clr)",
          background: "var(--bg)",
          padding: "14px 22px 18px",
        }}>
          <div style={{ fontSize: 9, fontWeight: 800, color: "var(--t3)", letterSpacing: ".1em", textTransform: "uppercase", marginBottom: 10 }}>
            {t("platform_section")}
          </div>
          {[
            { labelKey: "platform_tools", value: "422+" },
            { labelKey: "platform_cats", value: "16" },
            { labelKey: "platform_curated", value: "@catiacreator" },
          ].map((stat) => (
            <div key={stat.labelKey} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 10, color: "var(--t3)" }}>{t(stat.labelKey)}</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: "var(--clr-accent)" }}>{stat.value}</span>
            </div>
          ))}
        </div>
      )}

    </aside>
  );
}
