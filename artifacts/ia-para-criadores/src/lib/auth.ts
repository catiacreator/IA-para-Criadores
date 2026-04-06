const USERS_KEY = "iapc_users";
const SESSION_KEY = "iapc_session";

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface Session {
  userId: string;
  name: string;
  email: string;
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "iapc_salt_2026");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getUsers(): User[] {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveUsers(users: User[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getSession(): Session | null {
  try {
    const s = localStorage.getItem(SESSION_KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

function saveSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export async function register(
  name: string,
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const users = getUsers();
  const normalised = email.toLowerCase().trim();
  if (users.find((u) => u.email === normalised)) {
    return { ok: false, error: "Este email já está registado." };
  }
  if (password.length < 6) {
    return { ok: false, error: "A password deve ter pelo menos 6 caracteres." };
  }
  const passwordHash = await hashPassword(password);
  const user: User = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalised,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  saveUsers([...users, user]);
  saveSession({ userId: user.id, name: user.name, email: user.email });
  return { ok: true };
}

export async function login(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const users = getUsers();
  const user = users.find((u) => u.email === email.toLowerCase().trim());
  if (!user) {
    return { ok: false, error: "Email ou password incorrectos." };
  }
  const hash = await hashPassword(password);
  if (hash !== user.passwordHash) {
    return { ok: false, error: "Email ou password incorrectos." };
  }
  saveSession({ userId: user.id, name: user.name, email: user.email });
  return { ok: true };
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const session = getSession();
  if (!session) return { ok: false, error: "Sem sessão activa." };
  if (newPassword.length < 6) {
    return { ok: false, error: "A nova password deve ter pelo menos 6 caracteres." };
  }
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === session.userId);
  if (idx === -1) return { ok: false, error: "Utilizador não encontrado." };
  const currentHash = await hashPassword(currentPassword);
  if (currentHash !== users[idx].passwordHash) {
    return { ok: false, error: "Password actual incorrecta." };
  }
  users[idx].passwordHash = await hashPassword(newPassword);
  saveUsers(users);
  return { ok: true };
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}
