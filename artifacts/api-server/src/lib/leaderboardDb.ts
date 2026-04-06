import pg from "pg";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env["DATABASE_URL"],
  ssl: process.env["NODE_ENV"] === "production" ? { rejectUnauthorized: false } : false,
});

export interface LeaderboardEntry {
  rank: number;
  toolId: string;
  name: string;
  tagline: string;
  url: string;
  category: string;
  badges: string[];
  rating: number;
  stars: number;
  why: string; // AI-generated "porquê está em alta" 1-liner
  trend: "up" | "stable" | "new";
}

export interface LeaderboardSnapshot {
  id: number;
  date: string; // YYYY-MM-DD
  entries: LeaderboardEntry[];
  generatedAt: string;
  model: string;
}

async function ensureTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS iapc_leaderboard (
      id SERIAL PRIMARY KEY,
      date DATE NOT NULL UNIQUE,
      entries JSONB NOT NULL DEFAULT '[]',
      generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      model TEXT NOT NULL DEFAULT 'claude-haiku-4-5'
    );
  `);
}

function rowToSnapshot(row: Record<string, unknown>): LeaderboardSnapshot {
  return {
    id: row["id"] as number,
    date: (row["date"] as Date).toISOString().slice(0, 10),
    entries: row["entries"] as LeaderboardEntry[],
    generatedAt: (row["generated_at"] as Date).toISOString(),
    model: row["model"] as string,
  };
}

export async function getLatestSnapshot(): Promise<LeaderboardSnapshot | null> {
  await ensureTable();
  const res = await pool.query(
    "SELECT * FROM iapc_leaderboard ORDER BY date DESC LIMIT 1"
  );
  return res.rows[0] ? rowToSnapshot(res.rows[0]) : null;
}

export async function getTodaySnapshot(): Promise<LeaderboardSnapshot | null> {
  await ensureTable();
  const res = await pool.query(
    "SELECT * FROM iapc_leaderboard WHERE date = CURRENT_DATE"
  );
  return res.rows[0] ? rowToSnapshot(res.rows[0]) : null;
}

export async function saveSnapshot(
  entries: LeaderboardEntry[],
  model: string
): Promise<LeaderboardSnapshot> {
  await ensureTable();
  const res = await pool.query(
    `INSERT INTO iapc_leaderboard (date, entries, model)
     VALUES (CURRENT_DATE, $1, $2)
     ON CONFLICT (date) DO UPDATE
       SET entries = EXCLUDED.entries,
           generated_at = NOW(),
           model = EXCLUDED.model
     RETURNING *`,
    [JSON.stringify(entries), model]
  );
  return rowToSnapshot(res.rows[0]);
}

/** True if no snapshot for today exists and current Lisbon time >= 09:00 */
export async function needsUpdate(): Promise<boolean> {
  const today = await getTodaySnapshot();
  if (today) return false;
  const now = new Date();
  const lisbon = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Lisbon" }));
  return lisbon.getHours() >= 9;
}
