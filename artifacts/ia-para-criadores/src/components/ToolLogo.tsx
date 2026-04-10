import { useState } from "react";
import type { Tool } from "@/data/tools";

function getDomain(url?: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

type Stage = "clearbit" | "google" | "duckduckgo" | "fallback";

interface ToolLogoProps {
  tool: Tool;
  size?: number;
  borderRadius?: number;
  fontSize?: number;
}

export default function ToolLogo({ tool, size = 38, borderRadius = 8, fontSize = 17 }: ToolLogoProps) {
  const domain = getDomain(tool.url);

  const sources: { stage: Stage; url: string }[] = domain
    ? [
        { stage: "clearbit", url: `https://logo.clearbit.com/${domain}` },
        { stage: "google", url: `https://www.google.com/s2/favicons?domain=${domain}&sz=128` },
        { stage: "duckduckgo", url: `https://icons.duckduckgo.com/ip3/${domain}.ico` },
      ]
    : [];

  const [stageIdx, setStageIdx] = useState(0);
  const current = sources[stageIdx] ?? null;

  const handleError = () => {
    if (stageIdx < sources.length - 1) {
      setStageIdx((i) => i + 1);
    } else {
      setStageIdx(sources.length);
    }
  };

  const isFallback = !current || stageIdx >= sources.length;

  const containerStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
  };

  if (!isFallback) {
    return (
      <div
        style={{
          ...containerStyle,
          background: "#fff",
          boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
        }}
      >
        <img
          src={current!.url}
          alt={tool.name}
          onError={handleError}
          style={{ width: "72%", height: "72%", objectFit: "contain", display: "block" }}
        />
      </div>
    );
  }

  const initial = tool.name.charAt(0).toUpperCase();
  const hue = (tool.name.charCodeAt(0) * 47 + tool.name.charCodeAt(1) * 13) % 360;

  return (
    <div
      style={{
        ...containerStyle,
        background: `hsl(${hue}, 55%, 28%)`,
        color: `hsl(${hue}, 80%, 85%)`,
        fontWeight: 700,
        fontSize: Math.round(size * 0.44),
        fontFamily: "Montserrat, sans-serif",
        letterSpacing: "-0.5px",
      }}
    >
      {initial}
    </div>
  );
}
