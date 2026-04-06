import pg from "pg";
import crypto from "crypto";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env["DATABASE_URL"],
  ssl: process.env["NODE_ENV"] === "production" ? { rejectUnauthorized: false } : false,
});

export interface CustomTool {
  id: string;
  icon: string;
  name: string;
  tagline: string;
  desc: string;
  tags: string[];
  badges: string[];
  pricingLabel?: string;
  rating?: number;
  stars?: number;
  url?: string;
  category: string;
  featured?: boolean;
  createdAt: string;
}

const ICONS = ["✦", "◈", "⬡", "▣", "◎", "✐", "↻", "◐", "◉", "▶", "◧", "✂", "◑", "◒", "⬓", "◎", "▣", "◈", "✦"];

async function ensureTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS iapc_custom_tools (
      id TEXT PRIMARY KEY,
      icon TEXT NOT NULL DEFAULT '✦',
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      tags TEXT[] NOT NULL DEFAULT '{}',
      badges TEXT[] NOT NULL DEFAULT '{freemium}',
      pricing_label TEXT,
      rating NUMERIC(3,1),
      stars INTEGER,
      url TEXT,
      category TEXT NOT NULL,
      featured BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

function rowToTool(row: Record<string, unknown>): CustomTool {
  return {
    id: row["id"] as string,
    icon: row["icon"] as string,
    name: row["name"] as string,
    tagline: row["tagline"] as string,
    desc: row["description"] as string,
    tags: row["tags"] as string[],
    badges: row["badges"] as string[],
    pricingLabel: row["pricing_label"] as string | undefined,
    rating: row["rating"] != null ? Number(row["rating"]) : undefined,
    stars: row["stars"] != null ? Number(row["stars"]) : undefined,
    url: row["url"] as string | undefined,
    category: row["category"] as string,
    featured: row["featured"] as boolean,
    createdAt: (row["created_at"] as Date).toISOString(),
  };
}

function randomIcon(): string {
  return ICONS[Math.floor(Math.random() * ICONS.length)];
}

export async function getAllCustomTools(): Promise<CustomTool[]> {
  await ensureTable();
  const res = await pool.query("SELECT * FROM iapc_custom_tools ORDER BY created_at DESC");
  return res.rows.map(rowToTool);
}

export async function createCustomTool(
  data: Omit<CustomTool, "id" | "icon" | "createdAt">
): Promise<CustomTool> {
  await ensureTable();
  const id = `custom-${crypto.randomUUID().slice(0, 8)}`;
  const icon = randomIcon();
  const res = await pool.query(
    `INSERT INTO iapc_custom_tools
      (id, icon, name, tagline, description, tags, badges, pricing_label, rating, stars, url, category, featured)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING *`,
    [
      id, icon, data.name, data.tagline, data.desc,
      data.tags, data.badges, data.pricingLabel ?? null,
      data.rating ?? null, data.stars ?? null,
      data.url ?? null, data.category, data.featured ?? false,
    ]
  );
  return rowToTool(res.rows[0]);
}

export async function deleteCustomTool(id: string): Promise<boolean> {
  await ensureTable();
  const res = await pool.query("DELETE FROM iapc_custom_tools WHERE id = $1", [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function updateCustomTool(
  id: string,
  data: Partial<Omit<CustomTool, "id" | "createdAt">>
): Promise<boolean> {
  await ensureTable();
  const sets: string[] = [];
  const vals: unknown[] = [];
  let i = 1;
  const map: Record<string, string> = {
    icon: "icon", name: "name", tagline: "tagline", desc: "description",
    tags: "tags", badges: "badges", pricingLabel: "pricing_label",
    rating: "rating", stars: "stars", url: "url",
    category: "category", featured: "featured",
  };
  for (const [key, col] of Object.entries(map)) {
    if (key in data && data[key as keyof typeof data] !== undefined) {
      sets.push(`${col} = $${i++}`);
      vals.push(data[key as keyof typeof data]);
    }
  }
  if (sets.length === 0) return true;
  vals.push(id);
  const res = await pool.query(
    `UPDATE iapc_custom_tools SET ${sets.join(", ")} WHERE id = $${i}`,
    vals
  );
  return (res.rowCount ?? 0) > 0;
}

export async function countCustomTools(): Promise<number> {
  await ensureTable();
  const res = await pool.query("SELECT COUNT(*) FROM iapc_custom_tools");
  return Number(res.rows[0]["count"]);
}
