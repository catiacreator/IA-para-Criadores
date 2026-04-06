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

interface ToolLogoProps {
  tool: Tool;
  size?: number;
  borderRadius?: number;
  fontSize?: number;
}

export default function ToolLogo({ tool, size = 38, borderRadius = 8, fontSize = 17 }: ToolLogoProps) {
  const domain = getDomain(tool.url);
  const clearbitUrl = domain ? `https://logo.clearbit.com/${domain}` : null;
  const faviconUrl = domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : null;

  const [src, setSrc] = useState<string | null>(clearbitUrl);
  const [tried, setTried] = useState<"clearbit" | "favicon" | "fallback">("clearbit");

  const handleError = () => {
    if (tried === "clearbit" && faviconUrl) {
      setSrc(faviconUrl);
      setTried("favicon");
    } else {
      setSrc(null);
      setTried("fallback");
    }
  };

  const containerStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius,
    background: "var(--tag-bg)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize,
    flexShrink: 0,
    overflow: "hidden",
  };

  if (src && tried !== "fallback") {
    return (
      <div style={containerStyle}>
        <img
          src={src}
          alt={tool.name}
          onError={handleError}
          style={{ width: "70%", height: "70%", objectFit: "contain" }}
        />
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {tool.icon}
    </div>
  );
}
