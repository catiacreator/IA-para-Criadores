const TOKEN_KEY = "iapc_token";
const USER_KEY = "iapc_user";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  status: "pending" | "approved" | "rejected";
  isAdmin: boolean;
}

export type Session = SessionUser;

function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function getStoredUser(): SessionUser | null {
  try {
    const s = localStorage.getItem(USER_KEY);
    return s ? (JSON.parse(s) as SessionUser) : null;
  } catch {
    return null;
  }
}

function saveLocal(token: string, user: SessionUser): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  const token = getStoredToken();
  if (token) {
    fetch("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getSession(): SessionUser | null {
  return getStoredUser();
}

export function getToken(): string | null {
  return getStoredToken();
}

export async function refreshSession(): Promise<SessionUser | null> {
  const token = getStoredToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      clearSession();
      return null;
    }
    const data = await res.json();
    const user = data.user as SessionUser;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    return user;
  } catch {
    return getStoredUser();
  }
}

export async function register(
  name: string,
  email: string,
  password: string
): Promise<{ ok: boolean; user?: SessionUser; error?: string }> {
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error };
    saveLocal(data.token, data.user);
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: "Erro de ligação ao servidor." };
  }
}

export async function login(
  email: string,
  password: string
): Promise<{ ok: boolean; user?: SessionUser; error?: string }> {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error };
    saveLocal(data.token, data.user);
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: "Erro de ligação ao servidor." };
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const token = getStoredToken();
  if (!token) return { ok: false, error: "Sem sessão activa." };
  try {
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error };
    return { ok: true };
  } catch {
    return { ok: false, error: "Erro de ligação ao servidor." };
  }
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}
