import { Router, type Request, type Response } from "express";
import { getLatestSnapshot, getTodaySnapshot, needsUpdate } from "../lib/leaderboardDb.js";
import { updateLeaderboard } from "../lib/leaderboardUpdater.js";
import { findUserByToken } from "../lib/usersDb.js";

const router = Router();

// Trigger update if needed (lazy refresh)
async function refreshIfStale(): Promise<void> {
  if (await needsUpdate()) {
    // Fire and forget — don't block the request
    updateLeaderboard().catch(() => {});
  }
}

// GET /api/leaderboard — public, returns today's snapshot or latest
router.get("/", async (_req: Request, res: Response) => {
  try {
    await refreshIfStale();
    const snapshot = await getTodaySnapshot() ?? await getLatestSnapshot();
    if (!snapshot) {
      res.json({ entries: [], date: null, generatedAt: null, pending: true });
      return;
    }
    res.json({
      entries: snapshot.entries,
      date: snapshot.date,
      generatedAt: snapshot.generatedAt,
      pending: false,
    });
  } catch (err) {
    console.error("Leaderboard fetch error:", err);
    res.status(500).json({ error: "Erro ao carregar leaderboard." });
  }
});

// POST /api/leaderboard/refresh — admin only, force refresh
router.post("/refresh", async (req: Request, res: Response) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Sem autenticação." }); return; }
  const user = await findUserByToken(auth.slice(7));
  if (!user?.isAdmin) { res.status(403).json({ error: "Acesso negado." }); return; }

  const ok = await updateLeaderboard();
  if (!ok) { res.status(500).json({ error: "Erro ao atualizar leaderboard." }); return; }

  const snapshot = await getTodaySnapshot();
  res.json({ ok: true, count: snapshot?.entries.length ?? 0, date: snapshot?.date });
});

export default router;
