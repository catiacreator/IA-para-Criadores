import { useState, useRef, useEffect } from "react";
import { useLang, LANGS } from "@/lib/i18n";

export default function LangPicker() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang)!;
  const shortLabel = lang === "pt-PT" ? "PT" : lang === "pt-BR" ? "BR" : lang.toUpperCase();

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          display: "flex", alignItems: "center", gap: 5,
          padding: "5px 10px",
          background: "transparent",
          border: "1px solid var(--border-clr)",
          borderRadius: 6,
          color: "var(--t2)",
          fontSize: 11, fontWeight: 700,
          cursor: "pointer", fontFamily: "inherit",
          letterSpacing: ".03em",
          transition: "border-color .15s",
        }}
        title={current.label}
      >
        <span style={{ fontSize: 14, lineHeight: 1 }}>{current.flag}</span>
        <span>{shortLabel}</span>
        <span style={{ fontSize: 7, opacity: 0.5, marginLeft: 1 }}>{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 8px)", right: 0,
          background: "var(--bg-card)",
          border: "1px solid var(--border-clr)",
          borderRadius: 10, padding: 4,
          zIndex: 300,
          minWidth: 190,
          boxShadow: "0 12px 32px rgba(0,0,0,.5)",
        }}>
          {LANGS.map((l) => {
            const active = lang === l.code;
            return (
              <button
                key={l.code}
                onClick={() => { setLang(l.code); setOpen(false); }}
                style={{
                  display: "flex", alignItems: "center", gap: 10,
                  width: "100%", padding: "9px 12px",
                  background: active ? "var(--accent-d)" : "transparent",
                  border: "none", borderRadius: 7,
                  color: active ? "var(--clr-accent)" : "var(--t2)",
                  fontSize: 12, fontWeight: active ? 700 : 500,
                  cursor: "pointer", fontFamily: "inherit",
                  textAlign: "left",
                  transition: "background .1s",
                }}
              >
                <span style={{ fontSize: 17, lineHeight: 1 }}>{l.flag}</span>
                <span style={{ flex: 1 }}>{l.label}</span>
                {active && <span style={{ fontSize: 10, color: "var(--clr-accent)" }}>✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
