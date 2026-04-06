import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../../data");
const POSTS_FILE = join(DATA_DIR, "forum-posts.json");
const COMMENTS_FILE = join(DATA_DIR, "forum-comments.json");
const PROFILES_FILE = join(DATA_DIR, "user-profiles.json");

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

function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function readPosts(): ForumPost[] {
  ensureDir();
  if (!existsSync(POSTS_FILE)) { writeFileSync(POSTS_FILE, "[]", "utf-8"); return []; }
  try { return JSON.parse(readFileSync(POSTS_FILE, "utf-8")); } catch { return []; }
}
function writePosts(posts: ForumPost[]): void {
  ensureDir();
  writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2), "utf-8");
}

function readComments(): ForumComment[] {
  ensureDir();
  if (!existsSync(COMMENTS_FILE)) { writeFileSync(COMMENTS_FILE, "[]", "utf-8"); return []; }
  try { return JSON.parse(readFileSync(COMMENTS_FILE, "utf-8")); } catch { return []; }
}
function writeComments(comments: ForumComment[]): void {
  ensureDir();
  writeFileSync(COMMENTS_FILE, JSON.stringify(comments, null, 2), "utf-8");
}

function readProfiles(): UserProfile[] {
  ensureDir();
  if (!existsSync(PROFILES_FILE)) { writeFileSync(PROFILES_FILE, "[]", "utf-8"); return []; }
  try { return JSON.parse(readFileSync(PROFILES_FILE, "utf-8")); } catch { return []; }
}
function writeProfiles(profiles: UserProfile[]): void {
  ensureDir();
  writeFileSync(PROFILES_FILE, JSON.stringify(profiles, null, 2), "utf-8");
}

export function createPost(userId: string, data: {
  text: string; imageUrl?: string; videoUrl?: string; toolTags?: string[]; tags?: string[]; repostOf?: string;
}): ForumPost {
  const posts = readPosts();
  const post: ForumPost = {
    id: crypto.randomUUID(),
    userId,
    text: data.text.trim(),
    imageUrl: data.imageUrl?.trim() || undefined,
    videoUrl: data.videoUrl?.trim() || undefined,
    toolTags: data.toolTags || [],
    tags: (data.tags || []).map(t => t.toLowerCase().trim()).filter(Boolean),
    likes: [],
    reposts: [],
    repostOf: data.repostOf,
    createdAt: new Date().toISOString(),
  };
  posts.unshift(post);
  writePosts(posts);
  return post;
}

export function searchPosts(query: string): ForumPost[] {
  const q = query.toLowerCase().trim();
  if (!q) return readPosts();
  return readPosts().filter(p => {
    if (p.text.toLowerCase().includes(q)) return true;
    if (p.tags?.some(t => t.includes(q))) return true;
    return false;
  });
}

export function getPosts(page = 1, pageSize = 30): { posts: ForumPost[]; total: number } {
  const posts = readPosts();
  const total = posts.length;
  const start = (page - 1) * pageSize;
  return { posts: posts.slice(start, start + pageSize), total };
}

export function getPostById(id: string): ForumPost | null {
  return readPosts().find(p => p.id === id) ?? null;
}

export function getPostsByUser(userId: string): ForumPost[] {
  return readPosts().filter(p => p.userId === userId);
}

export function deletePost(id: string, userId: string, isAdmin = false): boolean {
  const posts = readPosts();
  const idx = posts.findIndex(p => p.id === id && (p.userId === userId || isAdmin));
  if (idx === -1) return false;
  posts.splice(idx, 1);
  writePosts(posts);
  return true;
}

export function toggleLike(postId: string, userId: string): { liked: boolean; count: number } {
  const posts = readPosts();
  const post = posts.find(p => p.id === postId);
  if (!post) return { liked: false, count: 0 };
  const idx = post.likes.indexOf(userId);
  if (idx === -1) { post.likes.push(userId); } else { post.likes.splice(idx, 1); }
  writePosts(posts);
  return { liked: idx === -1, count: post.likes.length };
}

export function doRepost(postId: string, userId: string): ForumPost | null {
  const posts = readPosts();
  const original = posts.find(p => p.id === postId);
  if (!original) return null;
  if (!original.reposts.includes(userId)) original.reposts.push(userId);
  const repost: ForumPost = {
    id: crypto.randomUUID(),
    userId,
    text: original.text,
    imageUrl: original.imageUrl,
    videoUrl: original.videoUrl,
    toolTags: original.toolTags,
    tags: original.tags || [],
    likes: [],
    reposts: [],
    repostOf: postId,
    createdAt: new Date().toISOString(),
  };
  posts.unshift(repost);
  writePosts(posts);
  return repost;
}

export function getCommentCount(postId: string): number {
  return readComments().filter(c => c.postId === postId).length;
}

export function createComment(postId: string, userId: string, text: string): ForumComment {
  const comments = readComments();
  const comment: ForumComment = {
    id: crypto.randomUUID(),
    postId,
    userId,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  comments.push(comment);
  writeComments(comments);
  return comment;
}

export function getComments(postId: string): ForumComment[] {
  return readComments().filter(c => c.postId === postId);
}

export function deleteComment(id: string, userId: string, isAdmin = false): boolean {
  const comments = readComments();
  const idx = comments.findIndex(c => c.id === id && (c.userId === userId || isAdmin));
  if (idx === -1) return false;
  comments.splice(idx, 1);
  writeComments(comments);
  return true;
}

export function getProfile(userId: string): UserProfile | null {
  return readProfiles().find(p => p.userId === userId) ?? null;
}

export function upsertProfile(userId: string, data: {
  displayName?: string; bio?: string; photoUrl?: string; top3Tools?: string[];
}): UserProfile {
  const profiles = readProfiles();
  const idx = profiles.findIndex(p => p.userId === userId);
  const existing: UserProfile = idx !== -1 ? profiles[idx] : {
    userId, displayName: "", bio: "", photoUrl: "", top3Tools: [], updatedAt: "",
  };
  const updated: UserProfile = {
    ...existing,
    ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
    ...(data.bio !== undefined ? { bio: data.bio } : {}),
    ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {}),
    ...(data.top3Tools !== undefined ? { top3Tools: data.top3Tools.slice(0, 3) } : {}),
    userId,
    updatedAt: new Date().toISOString(),
  };
  if (idx !== -1) { profiles[idx] = updated; } else { profiles.push(updated); }
  writeProfiles(profiles);
  return updated;
}
