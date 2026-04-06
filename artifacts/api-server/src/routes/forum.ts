import { Router, type Request, type Response } from "express";
import multer from "multer";
import { join, dirname, extname } from "path";
import { fileURLToPath } from "url";
import { existsSync, mkdirSync } from "fs";
import crypto from "crypto";
import { findUserByToken, findUserById } from "../lib/usersDb.js";
import {
  createPost, getPosts, getPostById, getPostsByUser, deletePost,
  toggleLike, doRepost, createComment, getComments, deleteComment,
  getProfile, upsertProfile, getCommentCount, searchPosts,
} from "../lib/forumDb.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = join(__dirname, "../../data/uploads");
if (!existsSync(UPLOADS_DIR)) mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
    cb(null, allowed.includes(file.mimetype));
  },
});

const router = Router();

function getUser(req: Request) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return findUserByToken(auth.slice(7));
}

function requireAuth(req: Request, res: Response) {
  const user = getUser(req);
  if (!user) { res.status(401).json({ error: "Sem autenticação." }); return null; }
  if (user.status !== "approved" && !user.isAdmin) {
    res.status(403).json({ error: "Conta não aprovada." }); return null;
  }
  return user;
}

function enrichPost(post: ReturnType<typeof getPostById> & object) {
  const profile = getProfile((post as any).userId);
  const user = findUserById((post as any).userId);
  return {
    ...post,
    userName: user?.name ?? "Utilizador",
    userDisplayName: profile?.displayName || user?.name || "Utilizador",
    userPhotoUrl: profile?.photoUrl ?? "",
    commentCount: getCommentCount((post as any).id),
  };
}

function enrichComment(c: { userId: string; [k: string]: unknown }) {
  const profile = getProfile(c.userId);
  const user = findUserById(c.userId);
  return {
    ...c,
    userName: user?.name ?? "Utilizador",
    userDisplayName: profile?.displayName || user?.name || "Utilizador",
    userPhotoUrl: profile?.photoUrl ?? "",
  };
}

// Upload media file
router.post("/upload", upload.single("file"), (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!req.file) { res.status(400).json({ error: "Nenhum ficheiro enviado." }); return; }
  const url = `/api/uploads/${req.file.filename}`;
  const isVideo = req.file.mimetype.startsWith("video/");
  res.json({ url, isVideo });
});

// Search + list posts
router.get("/posts", (req: Request, res: Response) => {
  const q = (req.query.q as string || "").trim();
  const page = Math.max(1, parseInt(req.query.page as string || "1"));

  if (q) {
    const allPosts = searchPosts(q);
    // Also search by user display name
    const enriched = allPosts.map(enrichPost);
    const qLow = q.toLowerCase();
    const filtered = enriched.filter(p =>
      p.text?.toLowerCase().includes(qLow) ||
      p.userDisplayName?.toLowerCase().includes(qLow) ||
      p.userName?.toLowerCase().includes(qLow) ||
      (p as any).tags?.some((t: string) => t.includes(qLow)) ||
      (p as any).toolTags?.some((tid: string) => {
        // Search by tool ID or name would be matched on frontend
        return tid.toLowerCase().includes(qLow);
      })
    );
    res.json({ posts: filtered, total: filtered.length, page: 1, query: q });
  } else {
    const { posts, total } = getPosts(page);
    res.json({ posts: posts.map(enrichPost), total, page });
  }
});

router.get("/posts/:id", (req: Request, res: Response) => {
  const post = getPostById(req.params.id);
  if (!post) { res.status(404).json({ error: "Post não encontrado." }); return; }
  const comments = getComments(post.id).map(enrichComment);
  res.json({ post: enrichPost(post), comments });
});

router.post("/posts", (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { text, imageUrl, videoUrl, toolTags, tags } = req.body ?? {};
  if (!text?.trim()) { res.status(400).json({ error: "O texto é obrigatório." }); return; }
  const post = createPost(user.id, { text, imageUrl, videoUrl, toolTags, tags });
  res.json({ post: enrichPost(post) });
});

router.delete("/posts/:id", (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const ok = deletePost(req.params.id, user.id, user.isAdmin);
  if (!ok) { res.status(404).json({ error: "Post não encontrado." }); return; }
  res.json({ ok: true });
});

router.post("/posts/:id/like", (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const result = toggleLike(req.params.id, user.id);
  res.json(result);
});

router.post("/posts/:id/repost", (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const repost = doRepost(req.params.id, user.id);
  if (!repost) { res.status(404).json({ error: "Post não encontrado." }); return; }
  res.json({ post: enrichPost(repost) });
});

router.get("/posts/:id/comments", (req: Request, res: Response) => {
  const comments = getComments(req.params.id).map(enrichComment);
  res.json({ comments });
});

router.post("/posts/:id/comments", (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { text } = req.body ?? {};
  if (!text?.trim()) { res.status(400).json({ error: "Comentário vazio." }); return; }
  const comment = createComment(req.params.id, user.id, text);
  res.json({ comment: enrichComment({ ...comment, userId: user.id }) });
});

router.delete("/comments/:id", (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const ok = deleteComment(req.params.id, user.id, user.isAdmin);
  if (!ok) { res.status(404).json({ error: "Comentário não encontrado." }); return; }
  res.json({ ok: true });
});

router.get("/user/:userId/posts", (req: Request, res: Response) => {
  const posts = getPostsByUser(req.params.userId);
  res.json({ posts: posts.map(enrichPost) });
});

router.get("/profile/me", (req: Request, res: Response) => {
  const user = getUser(req);
  if (!user) { res.status(401).json({ error: "Sem autenticação." }); return; }
  const profile = getProfile(user.id);
  res.json({
    profile: {
      userId: user.id, userName: user.name,
      displayName: profile?.displayName || user.name,
      bio: profile?.bio || "", photoUrl: profile?.photoUrl || "",
      top3Tools: profile?.top3Tools || [],
    },
  });
});

router.put("/profile/me", (req: Request, res: Response) => {
  const user = getUser(req);
  if (!user) { res.status(401).json({ error: "Sem autenticação." }); return; }
  const { displayName, bio, photoUrl, top3Tools } = req.body ?? {};
  const profile = upsertProfile(user.id, { displayName, bio, photoUrl, top3Tools });
  res.json({ profile });
});

router.get("/profile/:userId", (req: Request, res: Response) => {
  const user = findUserById(req.params.userId);
  if (!user) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  const profile = getProfile(user.id);
  res.json({
    profile: {
      userId: user.id, userName: user.name,
      displayName: profile?.displayName || user.name,
      bio: profile?.bio || "", photoUrl: profile?.photoUrl || "",
      top3Tools: profile?.top3Tools || [],
    },
  });
});

export default router;
