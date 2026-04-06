import pg from "pg";
import crypto from "crypto";

const { Pool } = pg;

export const ADMIN_EMAIL = "catiacreator@gmail.com";

const pool = new Pool({
  connectionString: process.env["DATABASE_URL"],
  ssl: process.env["NODE_ENV"] === "production" ? { rejectUnauthorized: false } : false,
});

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  status: "pending" | "approved" | "rejected";
  isAdmin: boolean;
  createdAt: string;
}

async function ensureTables(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS iapc_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      is_admin BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS iapc_sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES iapc_users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS iapc_magic_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES iapc_users(id) ON DELETE CASCADE,
      used BOOLEAN NOT NULL DEFAULT false,
      expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

function rowToUser(row: Record<string, unknown>): UserRecord {
  return {
    id: row["id"] as string,
    name: row["name"] as string,
    email: row["email"] as string,
    passwordHash: row["password_hash"] as string,
    status: row["status"] as "pending" | "approved" | "rejected",
    isAdmin: row["is_admin"] as boolean,
    createdAt: (row["created_at"] as Date).toISOString(),
  };
}

export function hashPassword(password: string): string {
  return crypto
    .createHash("sha256")
    .update(password + "iapc_salt_2026")
    .digest("hex");
}

export function createToken(): string {
  return crypto.randomUUID();
}

export async function findUserByToken(token: string): Promise<UserRecord | null> {
  await ensureTables();
  const res = await pool.query(
    `SELECT u.* FROM iapc_users u
     JOIN iapc_sessions s ON s.user_id = u.id
     WHERE s.token = $1`,
    [token]
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  await ensureTables();
  const res = await pool.query(
    "SELECT * FROM iapc_users WHERE email = $1",
    [email.toLowerCase().trim()]
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  await ensureTables();
  const res = await pool.query("SELECT * FROM iapc_users WHERE id = $1", [id]);
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function createUser(
  name: string,
  email: string,
  passwordHash: string
): Promise<UserRecord> {
  await ensureTables();
  const isAdmin = email.toLowerCase().trim() === ADMIN_EMAIL;
  const id = crypto.randomUUID();
  const status = isAdmin ? "approved" : "pending";
  const res = await pool.query(
    `INSERT INTO iapc_users (id, name, email, password_hash, status, is_admin)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [id, name.trim(), email.toLowerCase().trim(), passwordHash, status, isAdmin]
  );
  return rowToUser(res.rows[0]);
}

export async function saveSession(token: string, userId: string): Promise<void> {
  await ensureTables();
  await pool.query(
    "INSERT INTO iapc_sessions (token, user_id) VALUES ($1, $2) ON CONFLICT (token) DO NOTHING",
    [token, userId]
  );
}

export async function removeSession(token: string): Promise<void> {
  await pool.query("DELETE FROM iapc_sessions WHERE token = $1", [token]);
}

export async function updateUserStatus(
  id: string,
  status: "approved" | "rejected" | "pending"
): Promise<boolean> {
  const res = await pool.query(
    "UPDATE iapc_users SET status = $1 WHERE id = $2",
    [status, id]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function deleteUser(id: string): Promise<boolean> {
  const res = await pool.query("DELETE FROM iapc_users WHERE id = $1", [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function updateUserPassword(id: string, passwordHash: string): Promise<boolean> {
  const res = await pool.query(
    "UPDATE iapc_users SET password_hash = $1 WHERE id = $2",
    [passwordHash, id]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function getAllUsers(): Promise<Omit<UserRecord, "passwordHash">[]> {
  await ensureTables();
  const res = await pool.query("SELECT * FROM iapc_users ORDER BY created_at DESC");
  return res.rows.map((row) => {
    const { passwordHash: _ph, ...rest } = rowToUser(row);
    return rest;
  });
}

export async function createMagicToken(userId: string): Promise<string> {
  await ensureTables();
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query(
    "INSERT INTO iapc_magic_tokens (token, user_id) VALUES ($1, $2)",
    [token, userId]
  );
  return token;
}

export async function consumeMagicToken(token: string): Promise<UserRecord | null> {
  await ensureTables();
  const res = await pool.query(
    `UPDATE iapc_magic_tokens SET used = true
     WHERE token = $1 AND used = false AND expires_at > NOW()
     RETURNING user_id`,
    [token]
  );
  if (!res.rows.length) return null;
  const userId = res.rows[0]["user_id"] as string;
  const userRes = await pool.query("SELECT * FROM iapc_users WHERE id = $1", [userId]);
  if (!userRes.rows.length) return null;
  return rowToUser(userRes.rows[0]);
}

export interface BulkImportUser {
  email: string;
  name: string;
}

export interface BulkImportResult {
  email: string;
  name: string;
  userId: string;
  magicToken: string;
  alreadyExisted: boolean;
}

export const DEFAULT_INVITE_PASSWORD = "creator123";

export async function createInvitedUser(email: string, name: string): Promise<{ userId: string; alreadyExisted: boolean }> {
  await ensureTables();
  const existing = await findUserByEmail(email);
  if (existing) {
    const passwordHash = hashPassword(DEFAULT_INVITE_PASSWORD);
    await pool.query(
      "UPDATE iapc_users SET status = 'approved', password_hash = $1 WHERE id = $2",
      [passwordHash, existing.id]
    );
    return { userId: existing.id, alreadyExisted: true };
  }
  const id = crypto.randomUUID();
  const passwordHash = hashPassword(DEFAULT_INVITE_PASSWORD);
  const isAdmin = email === ADMIN_EMAIL;
  await pool.query(
    `INSERT INTO iapc_users (id, name, email, password_hash, status, is_admin)
     VALUES ($1, $2, $3, $4, 'approved', $5)`,
    [id, name, email, passwordHash, isAdmin]
  );
  return { userId: id, alreadyExisted: false };
}

export async function bulkImportUsers(users: BulkImportUser[]): Promise<BulkImportResult[]> {
  await ensureTables();
  const results: BulkImportResult[] = [];
  for (const u of users) {
    const { userId, alreadyExisted } = await createInvitedUser(u.email, u.name);
    const magicToken = await createMagicToken(userId);
    results.push({ email: u.email, name: u.name, userId, magicToken, alreadyExisted });
  }
  return results;
}
