import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../../data");
const DB_FILE = join(DATA_DIR, "users.json");

export const ADMIN_EMAIL = "catiacreator@gmail.com";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  status: "pending" | "approved" | "rejected";
  isAdmin: boolean;
  createdAt: string;
}

interface DB {
  users: UserRecord[];
  sessions: Record<string, string>;
}

function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function readDB(): DB {
  ensureDir();
  if (!existsSync(DB_FILE)) {
    const empty: DB = { users: [], sessions: {} };
    writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), "utf-8");
    return empty;
  }
  try {
    return JSON.parse(readFileSync(DB_FILE, "utf-8")) as DB;
  } catch {
    return { users: [], sessions: {} };
  }
}

function writeDB(db: DB): void {
  ensureDir();
  writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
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

export function findUserByToken(token: string): UserRecord | null {
  const db = readDB();
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.users.find((u) => u.id === userId) ?? null;
}

export function findUserByEmail(email: string): UserRecord | null {
  const db = readDB();
  return db.users.find((u) => u.email === email.toLowerCase().trim()) ?? null;
}

export function findUserById(id: string): UserRecord | null {
  const db = readDB();
  return db.users.find((u) => u.id === id) ?? null;
}

export function createUser(
  name: string,
  email: string,
  passwordHash: string
): UserRecord {
  const db = readDB();
  const isAdmin = email.toLowerCase().trim() === ADMIN_EMAIL;
  const user: UserRecord = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    status: isAdmin ? "approved" : "pending",
    isAdmin,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  writeDB(db);
  return user;
}

export function saveSession(token: string, userId: string): void {
  const db = readDB();
  db.sessions[token] = userId;
  writeDB(db);
}

export function removeSession(token: string): void {
  const db = readDB();
  delete db.sessions[token];
  writeDB(db);
}

export function updateUserStatus(
  id: string,
  status: "approved" | "rejected" | "pending"
): boolean {
  const db = readDB();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  db.users[idx].status = status;
  writeDB(db);
  return true;
}

export function deleteUser(id: string): boolean {
  const db = readDB();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  db.users.splice(idx, 1);
  for (const [token, uid] of Object.entries(db.sessions)) {
    if (uid === id) delete db.sessions[token];
  }
  writeDB(db);
  return true;
}

export function updateUserPassword(id: string, passwordHash: string): boolean {
  const db = readDB();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  db.users[idx].passwordHash = passwordHash;
  writeDB(db);
  return true;
}

export function getAllUsers(): Omit<UserRecord, "passwordHash">[] {
  const db = readDB();
  return db.users.map(({ passwordHash: _ph, ...rest }) => rest);
}
