import { Router, type Request, type Response } from "express";
import {
  findUserByToken,
  getAllUsers,
  updateUserStatus,
  deleteUser,
} from "../lib/usersDb.js";

const router = Router();

function getAdminUser(req: Request, res: Response) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Sem autenticação." });
    return null;
  }
  const user = findUserByToken(auth.slice(7));
  if (!user || !user.isAdmin) {
    res.status(403).json({ error: "Acesso negado." });
    return null;
  }
  return user;
}

router.get("/users", (req: Request, res: Response) => {
  if (!getAdminUser(req, res)) return;
  res.json({ users: getAllUsers() });
});

router.post("/users/:id/approve", (req: Request, res: Response) => {
  if (!getAdminUser(req, res)) return;
  const ok = updateUserStatus(req.params.id, "approved");
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

router.post("/users/:id/reject", (req: Request, res: Response) => {
  if (!getAdminUser(req, res)) return;
  const ok = updateUserStatus(req.params.id, "rejected");
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

router.post("/users/:id/pending", (req: Request, res: Response) => {
  if (!getAdminUser(req, res)) return;
  const ok = updateUserStatus(req.params.id, "pending");
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

router.delete("/users/:id", (req: Request, res: Response) => {
  const admin = getAdminUser(req, res);
  if (!admin) return;
  if (admin.id === req.params.id) {
    res.status(400).json({ error: "Não podes eliminar a tua própria conta." });
    return;
  }
  const ok = deleteUser(req.params.id);
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

export default router;
