import { TOOL_TRANSLATIONS, ToolLang } from "../data/toolTranslations";
import type { Tool } from "../data/tools";
import type { Lang } from "./i18n";

function getLangKey(lang: Lang): ToolLang | null {
  if (lang === "pt-PT" || lang === "pt-BR") return null;
  return lang as ToolLang;
}

export function getTranslatedTool(tool: Tool, lang: Lang): Tool {
  const key = getLangKey(lang);
  if (!key) return tool;
  const tr = TOOL_TRANSLATIONS[tool.id]?.[key];
  if (!tr) return tool;
  return { ...tool, tagline: tr.tagline, desc: tr.desc };
}
