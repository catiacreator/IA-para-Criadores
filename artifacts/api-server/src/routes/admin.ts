import { Router, type Request, type Response } from "express";
import {
  findUserByToken,
  getAllUsers,
  updateUserStatus,
  deleteUser,
  bulkImportUsers,
  createInvitedUser,
  DEFAULT_INVITE_PASSWORD,
  type BulkImportUser,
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

// ── Invite single user ────────────────────────────────────────────────────────

router.post("/users/invite", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;

  const { name: rawName, email, appUrl } = req.body as { name?: string; email: string; appUrl?: string };
  if (!email?.trim()) {
    res.status(400).json({ error: "Email é obrigatório." });
    return;
  }
  const emailClean = email.trim().toLowerCase();
  const name = rawName?.trim() || emailClean.split("@")[0].replace(/[._+-]/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  try {
    const { alreadyExisted } = await createInvitedUser(emailClean, name);

    const apiKey = process.env["RESEND_API_KEY"];
    if (!apiKey) {
      res.json({ ok: true, alreadyExisted, emailSent: false, reason: "RESEND_API_KEY não configurado." });
      return;
    }

    const FROM = process.env["BROADCAST_FROM_EMAIL"] || "Cátia | IA para Criadores <noreply@resend.dev>";
    const base = (appUrl || "https://iaparacriadores.replit.app").replace(/\/$/, "");
    const loginUrl = `${base}/login`;
    const firstName = name.trim().split(" ")[0];
    const subject = alreadyExisted
      ? "O teu acesso ao IA para Criadores foi atualizado ✨"
      : `${firstName}, o teu acesso ao IA para Criadores está pronto 🚀`;

    const html = buildInviteEmailWithPassword(firstName, email.trim().toLowerCase(), loginUrl, alreadyExisted);

    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [email.trim()], subject, html }),
    });

    if (resp.ok) {
      res.json({ ok: true, alreadyExisted, emailSent: true });
    } else {
      const err = await resp.json() as { message?: string };
      res.json({ ok: true, alreadyExisted, emailSent: false, reason: err.message ?? "Erro Resend." });
    }
  } catch (err) {
    console.error("Invite user error:", err);
    res.status(500).json({ error: "Erro ao convidar utilizador." });
  }
});

function buildInviteEmailWithPassword(firstName: string, email: string, loginUrl: string, alreadyExisted: boolean): string {
  const intro = alreadyExisted
    ? `A tua conta no <strong>IA para Criadores</strong> foi reativada! Podes entrar com as credenciais abaixo.`
    : `A Cátia adicionou-te à plataforma <strong>IA para Criadores</strong> — o diretório com mais de 456 ferramentas de IA curadas, exclusivo para a comunidade Estúdio Creator.`;

  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0f;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0f;">
    <tr><td align="center" style="padding:40px 16px;">
      <table width="100%" style="max-width:560px;background:#18181b;border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#ff6b35,#ffb347);padding:32px;text-align:center;">
            <div style="font-size:32px;font-weight:900;color:#fff;letter-spacing:-1px;">IA para Criadores</div>
            <div style="color:rgba(255,255,255,0.85);font-size:14px;margin-top:6px;">por @catiacreator</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="color:#f1f1f1;font-size:17px;margin:0 0 16px;">Olá, <strong style="color:#ff6b35;">${firstName}</strong>! 👋</p>
            <p style="color:#b0b0b0;font-size:15px;line-height:1.6;margin:0 0 24px;">${intro}</p>

            <div style="background:#111113;border-radius:12px;padding:20px;margin:0 0 24px;border:1px solid #2a2a2e;">
              <p style="color:#b0b0b0;font-size:12px;margin:0 0 14px;text-transform:uppercase;letter-spacing:.5px;font-weight:700;">Os teus dados de acesso</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #2a2a2e;">
                    <span style="color:#888;font-size:12px;">Email</span><br>
                    <span style="color:#f1f1f1;font-size:14px;font-family:monospace;">${email}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:8px 0;">
                    <span style="color:#888;font-size:12px;">Password temporária</span><br>
                    <span style="color:#ff6b35;font-size:18px;font-weight:900;font-family:monospace;letter-spacing:2px;">creator123</span>
                  </td>
                </tr>
              </table>
            </div>

            <div style="background:rgba(255,179,71,.08);border:1px solid rgba(255,179,71,.25);border-radius:10px;padding:14px 18px;margin:0 0 24px;">
              <p style="color:#ffb347;font-size:13px;margin:0;">
                ⚠️ <strong>Altera a password</strong> assim que entrares — vai ao teu <strong>Perfil</strong> no menu do topo.
              </p>
            </div>

            <div style="background:#111113;border-radius:12px;padding:18px 20px;margin:0 0 24px;border:1px solid #2a2a2e;">
              <p style="color:#b0b0b0;font-size:12px;margin:0 0 10px;text-transform:uppercase;letter-spacing:.5px;font-weight:700;">O teu acesso inclui</p>
              <ul style="color:#f1f1f1;font-size:13px;margin:0;padding-left:18px;line-height:1.9;">
                <li>📚 456+ ferramentas de IA curadas pela Cátia</li>
                <li>🏆 Leaderboard diário com as IAs em alta</li>
                <li>💬 Fórum exclusivo da comunidade</li>
                <li>🆕 Novas ferramentas adicionadas regularmente</li>
              </ul>
            </div>

            <div style="text-align:center;margin:28px 0;">
              <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#ff6b35,#ffb347);color:#fff;font-weight:700;font-size:16px;padding:16px 36px;border-radius:50px;text-decoration:none;letter-spacing:.3px;">
                Entrar na plataforma →
              </a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="background:#111113;padding:20px;text-align:center;border-top:1px solid #2a2a2e;">
            <p style="color:#555;font-size:12px;margin:0;">© 2025 IA para Criadores · por @catiacreator</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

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

// ── Bulk import ───────────────────────────────────────────────────────────────

router.post("/import-users", async (req: Request, res: Response) => {
  if (!await getAdminUser(req, res)) return;

  const { users, sendEmails, appUrl } = req.body as {
    users: BulkImportUser[];
    sendEmails?: boolean;
    appUrl?: string;
  };

  if (!Array.isArray(users) || users.length === 0) {
    res.status(400).json({ error: "Lista de utilizadores vazia ou inválida." });
    return;
  }

  try {
    const results = await bulkImportUsers(users);

    if (!sendEmails) {
      res.json({ ok: true, imported: results.length, results });
      return;
    }

    const apiKey = process.env["RESEND_API_KEY"];
    if (!apiKey) {
      res.json({
        ok: true,
        imported: results.length,
        emailsSkipped: true,
        reason: "RESEND_API_KEY não configurado.",
        results,
      });
      return;
    }

    const FROM = process.env["BROADCAST_FROM_EMAIL"] || "Cátia | IA para Criadores <noreply@resend.dev>";
    const base = (appUrl || "https://iaparacriadores.replit.app").replace(/\/$/, "");

    let emailsSent = 0;
    const emailErrors: string[] = [];

    for (const r of results) {
      const magicUrl = `${base}/magic?token=${r.magicToken}`;
      const firstName = r.name.split(" ")[0];
      const html = buildInviteEmail(firstName, magicUrl, r.alreadyExisted);
      const subject = r.alreadyExisted
        ? "O teu acesso ao IA para Criadores está pronto ✨"
        : "Bem-vinda(o) ao IA para Criadores — clica para entrar 🚀";

      try {
        const resp = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ from: FROM, to: [r.email], subject, html }),
        });
        if (resp.ok) {
          emailsSent++;
        } else {
          const err = await resp.json() as { message?: string };
          emailErrors.push(`${r.email}: ${err.message ?? "erro"}`);
        }
      } catch (e: unknown) {
        emailErrors.push(`${r.email}: ${e instanceof Error ? e.message : "erro de rede"}`);
      }

      // small delay to avoid Resend rate limits
      await new Promise(resolve => setTimeout(resolve, 80));
    }

    res.json({
      ok: true,
      imported: results.length,
      emailsSent,
      emailErrors: emailErrors.length ? emailErrors : undefined,
      results,
    });
  } catch (err) {
    console.error("Bulk import error:", err);
    res.status(500).json({ error: "Erro no import." });
  }
});

function buildInviteEmail(firstName: string, magicUrl: string, alreadyExisted: boolean): string {
  const intro = alreadyExisted
    ? `A tua conta no <strong>IA para Criadores</strong> está pronta! Geramos um link personalizado para entrares sem precisares de password.`
    : `Criámos a tua conta no <strong>IA para Criadores</strong> — o diretório com mais de 456 ferramentas de IA curadas pela @catiacreator, exclusivo para a comunidade Estúdio Creator.`;

  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0f;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0f;">
    <tr><td align="center" style="padding:40px 16px;">
      <table width="100%" style="max-width:560px;background:#18181b;border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#ff6b35,#ffb347);padding:32px;text-align:center;">
            <div style="font-size:32px;font-weight:900;color:#fff;letter-spacing:-1px;">IA para Criadores</div>
            <div style="color:rgba(255,255,255,0.85);font-size:14px;margin-top:6px;">por @catiacreator</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="color:#f1f1f1;font-size:17px;margin:0 0 16px;">Olá, <strong style="color:#ff6b35;">${firstName}</strong>! 👋</p>
            <p style="color:#b0b0b0;font-size:15px;line-height:1.6;margin:0 0 24px;">${intro}</p>
            <div style="background:#111113;border-radius:12px;padding:20px;margin:0 0 24px;border:1px solid #2a2a2e;">
              <p style="color:#b0b0b0;font-size:13px;margin:0 0 8px;text-transform:uppercase;letter-spacing:.5px;">O teu acesso inclui</p>
              <ul style="color:#f1f1f1;font-size:14px;margin:0;padding-left:20px;line-height:2;">
                <li>📚 456+ ferramentas de IA curadas</li>
                <li>🏆 Leaderboard diário com as IAs em alta</li>
                <li>💬 Fórum exclusivo da comunidade</li>
                <li>🆕 Novas ferramentas adicionadas regularmente</li>
              </ul>
            </div>
            <div style="text-align:center;margin:28px 0;">
              <a href="${magicUrl}" style="display:inline-block;background:linear-gradient(135deg,#ff6b35,#ffb347);color:#fff;font-weight:700;font-size:16px;padding:16px 36px;border-radius:50px;text-decoration:none;letter-spacing:.3px;">
                Entrar agora →
              </a>
            </div>
            <p style="color:#666;font-size:12px;text-align:center;margin:0;">
              Este link é válido por 14 dias e é pessoal — não partilhes.<br>
              Após clicar serás automaticamente autenticada(o).
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#111113;padding:20px;text-align:center;border-top:1px solid #2a2a2e;">
            <p style="color:#555;font-size:12px;margin:0;">© 2025 IA para Criadores · por @catiacreator<br>Fizemos parte da comunidade Estúdio Creator</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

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
