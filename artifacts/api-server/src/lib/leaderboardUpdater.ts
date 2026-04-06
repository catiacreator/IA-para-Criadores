import Anthropic from "@anthropic-ai/sdk";
import { saveSnapshot, type LeaderboardEntry } from "./leaderboardDb.js";
import { logger } from "./logger.js";

const MODEL = "claude-haiku-4-5";

// All curated tool IDs and names for context (from tools.ts categories)
const TOOL_CATEGORIES = [
  "carrosseis-slides", "reels-video", "podcasts-audio", "avatares-clone",
  "imagens-design", "escrita-copy", "automacao-produtividade", "analise-dados",
  "ecommerce-produto", "musica-som", "seo-pesquisa", "video-edicao",
  "traducao-localizacao", "codigo-dev", "apresentacoes", "chatbots-ia",
];

const PROMPT = `És um especialista em IA para criadores de conteúdo. Hoje é ${new Date().toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", year: "numeric", month: "long", day: "numeric" })}.

Analisa as tendências actuais do mercado de IA para criadores de conteúdo e gera um leaderboard das 20 ferramentas de IA mais em alta AGORA.

Considera:
- Lançamentos recentes e atualizações significativas
- Crescimento viral nas redes sociais (X/Twitter, LinkedIn, TikTok de tech)
- Adoção por criadores de conteúdo profissionais
- Casos de uso para: vídeos, carrosséis, podcasts, avatares, imagens, copy, automação
- Novos modelos de AI lançados recentemente

Para cada ferramenta, responde APENAS com JSON válido (sem markdown, sem texto extra), neste formato exato:

{
  "entries": [
    {
      "rank": 1,
      "toolId": "slug-unico-kebab-case",
      "name": "Nome Exacto da Ferramenta",
      "tagline": "Tagline curta e impactante em português (max 60 chars)",
      "url": "https://url-oficial.com",
      "category": "uma-das-categorias",
      "badges": ["hot", "new"],
      "rating": 4.8,
      "stars": 5,
      "why": "Porquê está em alta: razão específica em 1 frase em português",
      "trend": "up"
    }
  ]
}

Categorias disponíveis: ${TOOL_CATEGORIES.join(", ")}

Badges disponíveis: "hot" (destaque), "new" (lançamento recente), "popular" (muito usado), "freemium" (grátis+pago), "free" (grátis), "paid" (só pago)

Trend: "up" (a subir), "stable" (estável), "new" (estreia no ranking)

Gera exactamente 20 ferramentas, ordenadas por relevância actual para criadores de conteúdo de língua portuguesa. Foca em ferramentas que estão a ganhar tração AGORA em ${new Date().getFullYear()}.`;

let isUpdating = false;

export async function updateLeaderboard(): Promise<boolean> {
  if (isUpdating) {
    logger.info("Leaderboard update already in progress, skipping.");
    return false;
  }
  isUpdating = true;
  const startTime = Date.now();

  try {
    logger.info("Starting leaderboard update via Claude AI...");

    const baseUrl = process.env["AI_INTEGRATIONS_ANTHROPIC_BASE_URL"];
    const apiKey = process.env["AI_INTEGRATIONS_ANTHROPIC_API_KEY"];

    if (!baseUrl || !apiKey) {
      throw new Error("Anthropic integration not configured.");
    }

    const client = new Anthropic({ baseURL: baseUrl, apiKey });

    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 8192,
      messages: [{ role: "user", content: PROMPT }],
    });

    const raw = message.content[0]?.type === "text" ? message.content[0].text : "";

    // Parse JSON - be resilient to markdown fences
    const jsonMatch = raw.match(/\{[\s\S]*"entries"[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No valid JSON found in Claude response");

    const parsed = JSON.parse(jsonMatch[0]) as { entries: LeaderboardEntry[] };

    if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
      throw new Error("Empty entries array from Claude");
    }

    // Validate and sanitize each entry
    const entries: LeaderboardEntry[] = parsed.entries.slice(0, 20).map((e, i) => ({
      rank: i + 1,
      toolId: String(e.toolId || `tool-${i + 1}`),
      name: String(e.name || ""),
      tagline: String(e.tagline || "").slice(0, 120),
      url: String(e.url || ""),
      category: TOOL_CATEGORIES.includes(e.category) ? e.category : "automacao-produtividade",
      badges: Array.isArray(e.badges) ? e.badges.slice(0, 4) : ["freemium"],
      rating: Math.min(5, Math.max(1, Number(e.rating) || 4.0)),
      stars: Math.min(5, Math.max(1, Math.round(Number(e.stars) || 4))),
      why: String(e.why || "").slice(0, 200),
      trend: ["up", "stable", "new"].includes(e.trend) ? e.trend : "up",
    }));

    await saveSnapshot(entries, MODEL);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    logger.info({ count: entries.length, elapsed: `${elapsed}s` }, "Leaderboard updated successfully");
    return true;
  } catch (err) {
    logger.error({ err }, "Leaderboard update failed");
    return false;
  } finally {
    isUpdating = false;
  }
}
