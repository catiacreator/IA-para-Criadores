import { Router, type Request, type Response } from "express";
import {
  findUserByToken,
  getAllUsers,
  updateUserStatus,
  deleteUser,
} from "../lib/usersDb.js";
import {
  getAllCustomTools,
  createCustomTool,
  deleteCustomTool,
  updateCustomTool,
} from "../lib/customToolsDb.js";

const router = Router();

async function getAdminUser(req: Request, res: Response) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Sem autenticação." });
    return null;
  }
  const user = await findUserByToken(auth.slice(7));
  if (!user || !user.isAdmin) {
    res.status(403).json({ error: "Acesso negado." });
    return null;
  }
  return user;
}

// ── User management ──────────────────────────────────────────────────────────

router.get("/users", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  try {
    const users = await getAllUsers();
    res.json({ users });
  } catch (err) {
    console.error("Get users error:", err);
    res.status(500).json({ error: "Erro ao carregar utilizadores." });
  }
});

router.post("/users/:id/approve", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  const ok = await updateUserStatus(String(req.params["id"]), "approved");
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

router.post("/users/:id/reject", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  const ok = await updateUserStatus(String(req.params["id"]), "rejected");
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

router.post("/users/:id/pending", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  const ok = await updateUserStatus(String(req.params["id"]), "pending");
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

router.delete("/users/:id", async (req: Request, res: Response) => {
  const admin = await getAdminUser(req, res);
  if (!admin) return;
  if (admin.id === String(req.params["id"])) {
    res.status(400).json({ error: "Não podes eliminar a tua própria conta." });
    return;
  }
  const ok = await deleteUser(String(req.params["id"]));
  if (!ok) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  res.json({ ok: true });
});

// ── Custom tools management ───────────────────────────────────────────────────

router.get("/tools", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  try {
    const tools = await getAllCustomTools();
    res.json({ tools });
  } catch (err) {
    console.error("Get tools error:", err);
    res.status(500).json({ error: "Erro ao carregar ferramentas." });
  }
});

router.post("/tools", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  const { name, url, tagline, desc, tags, badges, pricingLabel, rating, stars, category, featured } = req.body;
  if (!name || !tagline || !desc || !category) {
    res.status(400).json({ error: "Campos obrigatórios em falta: name, tagline, desc, category." });
    return;
  }
  try {
    const tool = await createCustomTool({
      name,
      url: url || "",
      tagline,
      desc,
      tags: Array.isArray(tags) ? tags : [],
      badges: Array.isArray(badges) ? badges : ["freemium"],
      pricingLabel: pricingLabel || undefined,
      rating: rating ? Number(rating) : undefined,
      stars: stars ? Number(stars) : undefined,
      category,
      featured: Boolean(featured),
    });
    res.json({ ok: true, tool });
  } catch (err) {
    console.error("Create tool error:", err);
    res.status(500).json({ error: "Erro ao criar ferramenta." });
  }
});

router.put("/tools/:id", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  const { name, url, tagline, desc, tags, badges, pricingLabel, rating, stars, category, featured } = req.body;
  try {
    const ok = await updateCustomTool(String(req.params["id"]), {
      name,
      url,
      tagline,
      desc,
      tags: Array.isArray(tags) ? tags : undefined,
      badges: Array.isArray(badges) ? badges : undefined,
      pricingLabel: pricingLabel || undefined,
      rating: rating !== undefined ? Number(rating) : undefined,
      stars: stars !== undefined ? Number(stars) : undefined,
      category,
      featured: featured !== undefined ? Boolean(featured) : undefined,
    });
    if (!ok) { res.status(404).json({ error: "Ferramenta não encontrada." }); return; }
    res.json({ ok: true });
  } catch (err) {
    console.error("Update tool error:", err);
    res.status(500).json({ error: "Erro ao atualizar ferramenta." });
  }
});

router.delete("/tools/:id", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;
  try {
    const ok = await deleteCustomTool(String(req.params["id"]));
    if (!ok) { res.status(404).json({ error: "Ferramenta não encontrada." }); return; }
    res.json({ ok: true });
  } catch (err) {
    console.error("Delete tool error:", err);
    res.status(500).json({ error: "Erro ao eliminar ferramenta." });
  }
});

// ── Email broadcast ───────────────────────────────────────────────────────────

router.post("/broadcast", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;

  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) {
    res.status(503).json({ error: "RESEND_API_KEY não configurado. Configura o secret para enviar emails." });
    return;
  }

  const { subject, html, text } = req.body;
  if (!subject || (!html && !text)) {
    res.status(400).json({ error: "subject e html/text são obrigatórios." });
    return;
  }

  const users = (await getAllUsers()).filter((u) => u.status === "approved" && !u.isAdmin);
  if (users.length === 0) {
    res.json({ ok: true, sent: 0, message: "Nenhum utilizador aprovado para enviar." });
    return;
  }

  const FROM = process.env["BROADCAST_FROM_EMAIL"] || "IA para Criadores <noreply@resend.dev>";

  let sent = 0;
  const errors: string[] = [];

  for (const user of users) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          to: [user.email],
          subject,
          html: html || `<p>${text}</p>`,
        }),
      });
      if (response.ok) {
        sent++;
      } else {
        const err = await response.json() as { message?: string };
        errors.push(`${user.email}: ${err.message ?? "erro desconhecido"}`);
      }
    } catch (e: unknown) {
      errors.push(`${user.email}: ${e instanceof Error ? e.message : "erro de rede"}`);
    }
  }

  res.json({ ok: true, sent, total: users.length, errors: errors.length > 0 ? errors : undefined });
});

export default router;
