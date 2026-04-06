import { Router, type Request, type Response } from "express";
import multer from "multer";
import crypto from "crypto";
import { objectStorageClient } from "../lib/objectStorage.js";
import { findUserByToken, findUserById } from "../lib/usersDb.js";
import {
  createPost, getPosts, getPostById, getPostsByUser, deletePost,
  toggleLike, doRepost, createComment, getComments, deleteComment,
  getProfile, upsertProfile, getCommentCount, searchPosts,
  type ForumComment,
} from "../lib/forumDb.js";

// Object Storage (GCS via Replit sidecar auth)
const GCS_BUCKET = process.env["DEFAULT_OBJECT_STORAGE_BUCKET_ID"];

async function uploadToGCS(buffer: Buffer, filename: string, mimetype: string): Promise<string> {
  if (!GCS_BUCKET) throw new Error("GCS not configured");
  const bucket = objectStorageClient.bucket(GCS_BUCKET);
  const file = bucket.file(`uploads/${filename}`);
  await file.save(buffer, { contentType: mimetype, resumable: false, public: false });
  return `/api/forum/media/${filename}`;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
    cb(null, allowed.includes(file.mimetype));
  },
});

const router = Router();

async function getUser(req: Request) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return findUserByToken(auth.slice(7));
}

async function requireAuth(req: Request, res: Response) {
  const user = await getUser(req);
  if (!user) { res.status(401).json({ error: "Sem autenticação." }); return null; }
  if (user.status !== "approved" && !user.isAdmin) {
    res.status(403).json({ error: "Conta não aprovada." }); return null;
  }
  return user;
}

function pid(v: string | string[]): string {
  return Array.isArray(v) ? v[0] : v;
}

async function enrichPost(post: NonNullable<Awaited<ReturnType<typeof getPostById>>>) {
  const [profile, user, commentCount] = await Promise.all([
    getProfile(post.userId),
    findUserById(post.userId),
    getCommentCount(post.id),
  ]);
  return {
    ...post,
    userName: user?.name ?? "Utilizador",
    userDisplayName: profile?.displayName || user?.name || "Utilizador",
    userPhotoUrl: profile?.photoUrl ?? "",
    commentCount,
  };
}

async function enrichComment(c: ForumComment) {
  const [profile, user] = await Promise.all([
    getProfile(c.userId),
    findUserById(c.userId),
  ]);
  return {
    ...c,
    userName: user?.name ?? "Utilizador",
    userDisplayName: profile?.displayName || user?.name || "Utilizador",
    userPhotoUrl: profile?.photoUrl ?? "",
  };
}

// Upload media → GCS
router.post("/upload", upload.single("file"), async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  if (!req.file) { res.status(400).json({ error: "Nenhum ficheiro enviado." }); return; }
  try {
    const ext = req.file.originalname.split(".").pop()?.toLowerCase() || "bin";
    const filename = `${crypto.randomUUID()}.${ext}`;
    const url = await uploadToGCS(req.file.buffer, filename, req.file.mimetype);
    res.json({ url, isVideo: req.file.mimetype.startsWith("video/") });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Erro ao fazer upload do ficheiro." });
  }
});

// Serve uploaded media from GCS
router.get("/media/:filename", async (req: Request, res: Response) => {
  if (!GCS_BUCKET) { res.status(503).json({ error: "Storage not configured." }); return; }
  const { filename } = req.params as { filename: string };
  if (!/^[\w\-]+\.\w{2,5}$/.test(filename)) { res.status(400).end(); return; }
  try {
    const bucket = objectStorageClient.bucket(GCS_BUCKET);
    const file = bucket.file(`uploads/${filename}`);
    const [meta] = await file.getMetadata();
    const contentType = (meta.contentType as string) || "application/octet-stream";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    file.createReadStream().pipe(res);
  } catch {
    res.status(404).end();
  }
});

// Search + list posts
router.get("/posts", async (req: Request, res: Response) => {
  const q = (req.query["q"] as string || "").trim();
  const page = Math.max(1, parseInt(req.query["page"] as string || "1"));
  if (q) {
    const allPosts = await searchPosts(q);
    const enriched = await Promise.all(allPosts.map(enrichPost));
    const qLow = q.toLowerCase();
    const filtered = enriched.filter(p =>
      p.text?.toLowerCase().includes(qLow) ||
      p.userDisplayName?.toLowerCase().includes(qLow) ||
      p.userName?.toLowerCase().includes(qLow) ||
      p.tags?.some((t: string) => t.includes(qLow)) ||
      p.toolTags?.some((tid: string) => tid.toLowerCase().includes(qLow))
    );
    res.json({ posts: filtered, total: filtered.length, page: 1, query: q });
  } else {
    const { posts, total } = await getPosts(page);
    const enriched = await Promise.all(posts.map(enrichPost));
    res.json({ posts: enriched, total, page });
  }
});

router.get("/posts/:id", async (req: Request, res: Response) => {
  const post = await getPostById(pid(req.params["id"]));
  if (!post) { res.status(404).json({ error: "Post não encontrado." }); return; }
  const [enrichedPost, rawComments] = await Promise.all([enrichPost(post), getComments(post.id)]);
  const comments = await Promise.all(rawComments.map(enrichComment));
  res.json({ post: enrichedPost, comments });
});

router.post("/posts", async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const { text, imageUrl, videoUrl, toolTags, tags } = req.body ?? {};
  if (!text?.trim()) { res.status(400).json({ error: "O texto é obrigatório." }); return; }
  const post = await createPost(user.id, { text, imageUrl, videoUrl, toolTags, tags });
  res.json({ post: await enrichPost(post) });
});

router.delete("/posts/:id", async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const ok = await deletePost(pid(req.params["id"]), user.id, user.isAdmin);
  if (!ok) { res.status(404).json({ error: "Post não encontrado." }); return; }
  res.json({ ok: true });
});

router.post("/posts/:id/like", async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const result = await toggleLike(pid(req.params["id"]), user.id);
  res.json(result);
});

router.post("/posts/:id/repost", async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const repost = await doRepost(pid(req.params["id"]), user.id);
  if (!repost) { res.status(404).json({ error: "Post não encontrado." }); return; }
  res.json({ post: await enrichPost(repost) });
});

router.get("/posts/:id/comments", async (req: Request, res: Response) => {
  const rawComments = await getComments(pid(req.params["id"]));
  const comments = await Promise.all(rawComments.map(enrichComment));
  res.json({ comments });
});

router.post("/posts/:id/comments", async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const { text } = req.body ?? {};
  if (!text?.trim()) { res.status(400).json({ error: "Comentário vazio." }); return; }
  const comment = await createComment(pid(req.params["id"]), user.id, text);
  res.json({ comment: await enrichComment(comment) });
});

router.delete("/comments/:id", async (req: Request, res: Response) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  const ok = await deleteComment(pid(req.params["id"]), user.id, user.isAdmin);
  if (!ok) { res.status(404).json({ error: "Comentário não encontrado." }); return; }
  res.json({ ok: true });
});

router.get("/user/:userId/posts", async (req: Request, res: Response) => {
  const posts = await getPostsByUser(pid(req.params["userId"]));
  const enriched = await Promise.all(posts.map(enrichPost));
  res.json({ posts: enriched });
});

router.get("/profile/me", async (req: Request, res: Response) => {
  const user = await getUser(req);
  if (!user) { res.status(401).json({ error: "Sem autenticação." }); return; }
  const profile = await getProfile(user.id);
  res.json({
    profile: {
      userId: user.id, userName: user.name,
      displayName: profile?.displayName || user.name,
      bio: profile?.bio || "", photoUrl: profile?.photoUrl || "",
      top3Tools: profile?.top3Tools || [],
    },
  });
});

router.put("/profile/me", async (req: Request, res: Response) => {
  const user = await getUser(req);
  if (!user) { res.status(401).json({ error: "Sem autenticação." }); return; }
  const { displayName, bio, photoUrl, top3Tools } = req.body ?? {};
  const profile = await upsertProfile(user.id, { displayName, bio, photoUrl, top3Tools });
  res.json({ profile });
});

router.get("/profile/:userId", async (req: Request, res: Response) => {
  const user = await findUserById(pid(req.params["userId"]));
  if (!user) { res.status(404).json({ error: "Utilizador não encontrado." }); return; }
  const profile = await getProfile(user.id);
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
