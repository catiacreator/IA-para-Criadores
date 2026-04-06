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
