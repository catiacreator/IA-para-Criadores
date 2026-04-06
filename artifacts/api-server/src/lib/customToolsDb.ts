import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../../data");
const DB_FILE = join(DATA_DIR, "custom-tools.json");

export interface CustomTool {
  id: string;
  icon: string;
  name: string;
  tagline: string;
  desc: string;
  tags: string[];
  badges: string[];
  pricingLabel?: string;
  rating?: number;
  stars?: number;
  url?: string;
  category: string;
  featured?: boolean;
  createdAt: string;
}

const ICONS = ["✦","◈","⬡","▣","◎","✐","↻","◐","◉","▶","◧","✂","◑","◒","⬓","⬡","◎","▣","◈","✦"];

function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function readDB(): CustomTool[] {
  ensureDir();
  if (!existsSync(DB_FILE)) {
    writeFileSync(DB_FILE, JSON.stringify([], null, 2), "utf-8");
    return [];
  }
  try {
    return JSON.parse(readFileSync(DB_FILE, "utf-8")) as CustomTool[];
  } catch {
    return [];
  }
}

function writeDB(tools: CustomTool[]): void {
  ensureDir();
  writeFileSync(DB_FILE, JSON.stringify(tools, null, 2), "utf-8");
}

function randomIcon(): string {
  return ICONS[Math.floor(Math.random() * ICONS.length)];
}

export function getAllCustomTools(): CustomTool[] {
  return readDB();
}

export function createCustomTool(
  data: Omit<CustomTool, "id" | "icon" | "createdAt">
): CustomTool {
  const tools = readDB();
  const tool: CustomTool = {
    ...data,
    id: `custom-${crypto.randomUUID().slice(0, 8)}`,
    icon: randomIcon(),
    createdAt: new Date().toISOString(),
  };
  tools.unshift(tool);
  writeDB(tools);
  return tool;
}

export function deleteCustomTool(id: string): boolean {
  const tools = readDB();
  const idx = tools.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  tools.splice(idx, 1);
  writeDB(tools);
  return true;
}

export function updateCustomTool(
  id: string,
  data: Partial<Omit<CustomTool, "id" | "createdAt">>
): boolean {
  const tools = readDB();
  const idx = tools.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  tools[idx] = { ...tools[idx], ...data };
  writeDB(tools);
  return true;
}
