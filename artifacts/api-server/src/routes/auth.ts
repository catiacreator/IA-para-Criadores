import { Router, type Request, type Response } from "express";
import {
  findUserByEmail,
  findUserByToken,
  createUser,
  saveSession,
  removeSession,
  updateUserPassword,
  hashPassword,
  createToken,
  consumeMagicToken,
} from "../lib/usersDb.js";

const router = Router();

function safeUser(u: {
  id: string;
  name: string;
  email: string;
  status: string;
  isAdmin: boolean;
}) {
  return { id: u.id, name: u.name, email: u.email, status: u.status, isAdmin: u.isAdmin };
}

function getBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.slice(7);
}

router.post("/register", async (req: Request, res: Response) => {
  const { name, email, password } = req.body ?? {};
  if (!name || !email || !password) {
    res.status(400).json({ error: "Campos obrigatórios em falta." });
    return;
  }
  if ((password as string).length < 6) {
    res.status(400).json({ error: "A password deve ter pelo menos 6 caracteres." });
    return;
  }
  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: "Este email já está registado." });
      return;
    }
    const user = await createUser(name, email, hashPassword(password));
    const token = createToken();
    await saveSession(token, user.id);
    res.json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Erro interno. Tenta novamente." });
  }
});

router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Campos obrigatórios em falta." });
    return;
  }
  try {
    const user = await findUserByEmail(email);
    if (!user || user.passwordHash !== hashPassword(password)) {
      res.status(401).json({ error: "Email ou password incorrectos." });
      return;
    }
    if (user.status === "rejected") {
      res.status(403).json({ error: "A tua conta foi rejeitada pelo administrador." });
      return;
    }
    const token = createToken();
    await saveSession(token, user.id);
    res.json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Erro interno. Tenta novamente." });
  }
});

router.get("/me", async (req: Request, res: Response) => {
  const token = getBearerToken(req);
  if (!token) { res.status(401).json({ error: "Sem autenticação." }); return; }
  try {
    const user = await findUserByToken(token);
    if (!user) { res.status(401).json({ error: "Sessão inválida." }); return; }
    res.json({ user: safeUser(user) });
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ error: "Erro interno." });
  }
});

router.post("/logout", async (req: Request, res: Response) => {
  const token = getBearerToken(req);
  if (token) await removeSession(token);
  res.json({ ok: true });
});

router.post("/change-password", async (req: Request, res: Response) => {
  const token = getBearerToken(req);
  if (!token) { res.status(401).json({ error: "Sem autenticação." }); return; }
  try {
    const user = await findUserByToken(token);
    if (!user) { res.status(401).json({ error: "Sessão inválida." }); return; }
    const { currentPassword, newPassword } = req.body ?? {};
    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: "Campos obrigatórios em falta." });
      return;
    }
    if ((newPassword as string).length < 6) {
      res.status(400).json({ error: "A nova password deve ter pelo menos 6 caracteres." });
      return;
    }
    if (user.passwordHash !== hashPassword(currentPassword)) {
      res.status(400).json({ error: "Password actual incorrecta." });
      return;
    }
    await updateUserPassword(user.id, hashPassword(newPassword));
    res.json({ ok: true });
  } catch (err) {
    console.error("Change-password error:", err);
    res.status(500).json({ error: "Erro interno." });
  }
});

// Magic link login — GET /api/auth/magic/:token
router.get("/magic/:token", async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const user = await consumeMagicToken(token as string);
    if (!user) {
      res.status(400).json({ error: "Link inválido ou expirado." });
      return;
    }
    if (user.status === "rejected") {
      res.status(403).json({ error: "Conta rejeitada." });
      return;
    }
    const sessionToken = createToken();
    await saveSession(sessionToken, user.id);
    res.json({ token: sessionToken, user: safeUser(user) });
  } catch (err) {
    console.error("Magic login error:", err);
    res.status(500).json({ error: "Erro interno." });
  }
});

export default router;
