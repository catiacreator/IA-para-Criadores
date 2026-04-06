import pg from "pg";
import crypto from "crypto";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env["DATABASE_URL"],
  ssl: process.env["NODE_ENV"] === "production" ? { rejectUnauthorized: false } : false,
});

export interface ForumPost {
  id: string;
  userId: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  toolTags: string[];
  tags: string[];
  likes: string[];
  reposts: string[];
  repostOf?: string;
  createdAt: string;
}

export interface ForumComment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  bio: string;
  photoUrl: string;
  top3Tools: string[];
  updatedAt: string;
}

async function ensureTables(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS iapc_forum_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      text TEXT NOT NULL,
      image_url TEXT,
      video_url TEXT,
      tool_tags TEXT[] NOT NULL DEFAULT '{}',
      tags TEXT[] NOT NULL DEFAULT '{}',
      likes TEXT[] NOT NULL DEFAULT '{}',
      reposts TEXT[] NOT NULL DEFAULT '{}',
      repost_of TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS iapc_forum_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS iapc_user_profiles (
      user_id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      top3_tools TEXT[] NOT NULL DEFAULT '{}',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_forum_posts_user ON iapc_forum_posts(user_id);
    CREATE INDEX IF NOT EXISTS idx_forum_posts_created ON iapc_forum_posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_forum_comments_post ON iapc_forum_comments(post_id);
  `);
}

// Initialize tables on module load
ensureTables().catch(console.error);

function rowToPost(row: Record<string, unknown>): ForumPost {
  return {
    id: row["id"] as string,
    userId: row["user_id"] as string,
    text: row["text"] as string,
    imageUrl: (row["image_url"] as string | null) ?? undefined,
    videoUrl: (row["video_url"] as string | null) ?? undefined,
    toolTags: (row["tool_tags"] as string[]) || [],
    tags: (row["tags"] as string[]) || [],
    likes: (row["likes"] as string[]) || [],
    reposts: (row["reposts"] as string[]) || [],
    repostOf: (row["repost_of"] as string | null) ?? undefined,
    createdAt: (row["created_at"] as Date).toISOString(),
  };
}

function rowToComment(row: Record<string, unknown>): ForumComment {
  return {
    id: row["id"] as string,
    postId: row["post_id"] as string,
    userId: row["user_id"] as string,
    text: row["text"] as string,
    createdAt: (row["created_at"] as Date).toISOString(),
  };
}

function rowToProfile(row: Record<string, unknown>): UserProfile {
  return {
    userId: row["user_id"] as string,
    displayName: (row["display_name"] as string) || "",
    bio: (row["bio"] as string) || "",
    photoUrl: (row["photo_url"] as string) || "",
    top3Tools: (row["top3_tools"] as string[]) || [],
    updatedAt: (row["updated_at"] as Date).toISOString(),
  };
}

export async function createPost(userId: string, data: {
  text: string; imageUrl?: string; videoUrl?: string; toolTags?: string[]; tags?: string[]; repostOf?: string;
}): Promise<ForumPost> {
  await ensureTables();
  const id = crypto.randomUUID();
  const toolTags = data.toolTags || [];
  const tags = (data.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean);
  const res = await pool.query(
    `INSERT INTO iapc_forum_posts (id, user_id, text, image_url, video_url, tool_tags, tags, repost_of)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [id, userId, data.text.trim(), data.imageUrl?.trim() || null, data.videoUrl?.trim() || null,
     toolTags, tags, data.repostOf || null]
  );
  return rowToPost(res.rows[0]);
}

export async function searchPosts(query: string): Promise<ForumPost[]> {
  await ensureTables();
  if (!query.trim()) {
    const res = await pool.query("SELECT * FROM iapc_forum_posts ORDER BY created_at DESC");
    return res.rows.map(rowToPost);
  }
  const q = `%${query.toLowerCase().trim()}%`;
  const res = await pool.query(
    `SELECT * FROM iapc_forum_posts WHERE LOWER(text) LIKE $1 OR EXISTS (
       SELECT 1 FROM unnest(tags) t WHERE t LIKE $1
     ) ORDER BY created_at DESC`,
    [q]
  );
  return res.rows.map(rowToPost);
}

export async function getPosts(page = 1, pageSize = 30): Promise<{ posts: ForumPost[]; total: number }> {
  await ensureTables();
  const offset = (page - 1) * pageSize;
  const [postsRes, countRes] = await Promise.all([
    pool.query("SELECT * FROM iapc_forum_posts ORDER BY created_at DESC LIMIT $1 OFFSET $2", [pageSize, offset]),
    pool.query("SELECT COUNT(*) FROM iapc_forum_posts"),
  ]);
  return {
    posts: postsRes.rows.map(rowToPost),
    total: parseInt(countRes.rows[0]["count"] as string, 10),
  };
}

export async function getPostById(id: string): Promise<ForumPost | null> {
  await ensureTables();
  const res = await pool.query("SELECT * FROM iapc_forum_posts WHERE id = $1", [id]);
  return res.rows[0] ? rowToPost(res.rows[0]) : null;
}

export async function getPostsByUser(userId: string): Promise<ForumPost[]> {
  await ensureTables();
  const res = await pool.query(
    "SELECT * FROM iapc_forum_posts WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );
  return res.rows.map(rowToPost);
}

export async function deletePost(id: string, userId: string, isAdmin = false): Promise<boolean> {
  await ensureTables();
  const query = isAdmin
    ? "DELETE FROM iapc_forum_posts WHERE id = $1"
    : "DELETE FROM iapc_forum_posts WHERE id = $1 AND user_id = $2";
  const params = isAdmin ? [id] : [id, userId];
  const res = await pool.query(query, params);
  return (res.rowCount ?? 0) > 0;
}

export async function toggleLike(postId: string, userId: string): Promise<{ liked: boolean; count: number }> {
  await ensureTables();
  const res = await pool.query("SELECT likes FROM iapc_forum_posts WHERE id = $1", [postId]);
  if (!res.rows[0]) return { liked: false, count: 0 };
  const likes: string[] = res.rows[0]["likes"] || [];
  const idx = likes.indexOf(userId);
  let newLikes: string[];
  if (idx === -1) { newLikes = [...likes, userId]; } else { newLikes = likes.filter((l) => l !== userId); }
  await pool.query("UPDATE iapc_forum_posts SET likes = $1 WHERE id = $2", [newLikes, postId]);
  return { liked: idx === -1, count: newLikes.length };
}

export async function doRepost(postId: string, userId: string): Promise<ForumPost | null> {
  await ensureTables();
  const original = await getPostById(postId);
  if (!original) return null;
  const newReposts = original.reposts.includes(userId)
    ? original.reposts
    : [...original.reposts, userId];
  await pool.query("UPDATE iapc_forum_posts SET reposts = $1 WHERE id = $2", [newReposts, postId]);
  return createPost(userId, {
    text: original.text,
    imageUrl: original.imageUrl,
    videoUrl: original.videoUrl,
    toolTags: original.toolTags,
    tags: original.tags,
    repostOf: postId,
  });
}

export async function getCommentCount(postId: string): Promise<number> {
  await ensureTables();
  const res = await pool.query("SELECT COUNT(*) FROM iapc_forum_comments WHERE post_id = $1", [postId]);
  return parseInt(res.rows[0]["count"] as string, 10);
}

export async function createComment(postId: string, userId: string, text: string): Promise<ForumComment> {
  await ensureTables();
  const id = crypto.randomUUID();
  const res = await pool.query(
    "INSERT INTO iapc_forum_comments (id, post_id, user_id, text) VALUES ($1, $2, $3, $4) RETURNING *",
    [id, postId, userId, text.trim()]
  );
  return rowToComment(res.rows[0]);
}

export async function getComments(postId: string): Promise<ForumComment[]> {
  await ensureTables();
  const res = await pool.query(
    "SELECT * FROM iapc_forum_comments WHERE post_id = $1 ORDER BY created_at ASC",
    [postId]
  );
  return res.rows.map(rowToComment);
}

export async function deleteComment(id: string, userId: string, isAdmin = false): Promise<boolean> {
  await ensureTables();
  const query = isAdmin
    ? "DELETE FROM iapc_forum_comments WHERE id = $1"
    : "DELETE FROM iapc_forum_comments WHERE id = $1 AND user_id = $2";
  const params = isAdmin ? [id] : [id, userId];
  const res = await pool.query(query, params);
  return (res.rowCount ?? 0) > 0;
}

export async function getProfile(userId: string): Promise<UserProfile | null> {
  await ensureTables();
  const res = await pool.query("SELECT * FROM iapc_user_profiles WHERE user_id = $1", [userId]);
  return res.rows[0] ? rowToProfile(res.rows[0]) : null;
}

export async function upsertProfile(userId: string, data: {
  displayName?: string; bio?: string; photoUrl?: string; top3Tools?: string[];
}): Promise<UserProfile> {
  await ensureTables();
  const existing = await getProfile(userId);
  const displayName = data.displayName !== undefined ? data.displayName : (existing?.displayName || "");
  const bio = data.bio !== undefined ? data.bio : (existing?.bio || "");
  const photoUrl = data.photoUrl !== undefined ? data.photoUrl : (existing?.photoUrl || "");
  const top3Tools = data.top3Tools !== undefined ? data.top3Tools.slice(0, 3) : (existing?.top3Tools || []);
  const res = await pool.query(
    `INSERT INTO iapc_user_profiles (user_id, display_name, bio, photo_url, top3_tools, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       bio = EXCLUDED.bio,
       photo_url = EXCLUDED.photo_url,
       top3_tools = EXCLUDED.top3_tools,
       updated_at = NOW()
     RETURNING *`,
    [userId, displayName, bio, photoUrl, top3Tools]
  );
  return rowToProfile(res.rows[0]);
}
