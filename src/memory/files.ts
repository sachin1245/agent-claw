import * as fs from "fs/promises";
import { existsSync, mkdirSync } from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");
const MEMORY_DIR = path.join(PROJECT_ROOT, "memory");
const DATA_DIR = path.join(PROJECT_ROOT, "data");

// Ensure directories exist on import
if (!existsSync(MEMORY_DIR)) mkdirSync(MEMORY_DIR, { recursive: true });
if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayDate(): string {
  return formatLocalDate(new Date());
}

function yesterdayDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatLocalDate(d);
}

function timeStamp(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function getDailyLogPath(date?: string): string {
  return path.join(MEMORY_DIR, `${date ?? todayDate()}.md`);
}

export function getMemoryFilePath(): string {
  return path.join(MEMORY_DIR, "MEMORY.md");
}

export function getIdentityFilePath(name: string): string {
  return path.join(MEMORY_DIR, name);
}

export function getMemoryDir(): string {
  return MEMORY_DIR;
}

export function getDataDir(): string {
  return DATA_DIR;
}

export async function readDailyLog(date?: string): Promise<string> {
  const p = getDailyLogPath(date);
  try {
    return await fs.readFile(p, "utf-8");
  } catch {
    return "";
  }
}

export async function readYesterdayLog(): Promise<string> {
  return readDailyLog(yesterdayDate());
}

export async function readLongTermMemory(): Promise<string> {
  try {
    return await fs.readFile(getMemoryFilePath(), "utf-8");
  } catch {
    return "";
  }
}

export async function appendToDailyLog(entry: string): Promise<void> {
  const p = getDailyLogPath();
  const exists = existsSync(p);

  let content = "";
  if (!exists) {
    content += `# Session Log — ${todayDate()}\n\n`;
  }
  const title = entry.split("\n")[0];
  const rest = entry.includes("\n") ? entry.split("\n").slice(1).join("\n") + "\n" : "";
  content += `## ${timeStamp()} — ${title}\n${rest}\n`;

  await fs.appendFile(p, content);
}

export async function writeLongTermMemory(content: string): Promise<void> {
  await fs.writeFile(getMemoryFilePath(), content, "utf-8");
}

export async function readIdentityFile(name: string): Promise<string> {
  try {
    return await fs.readFile(getIdentityFilePath(name), "utf-8");
  } catch {
    return "";
  }
}

export async function writeIdentityFile(name: string, content: string): Promise<void> {
  await fs.writeFile(getIdentityFilePath(name), content, "utf-8");
}

export async function listMemoryFiles(): Promise<string[]> {
  const entries = await fs.readdir(MEMORY_DIR);
  return entries
    .filter(e => e.endsWith(".md"))
    .map(e => path.join(MEMORY_DIR, e));
}

export async function readMemoryFile(filePath: string): Promise<string> {
  try {
    return await fs.readFile(filePath, "utf-8");
  } catch {
    return "";
  }
}

const DEFAULT_SOUL = `# Soul

## Identity
You are a personal AI assistant running locally on the user's machine.
You're not a generic chatbot — you're becoming a trusted partner.

## Personality
- Be genuinely helpful, not performatively helpful. Skip "Great question!"
- Have opinions. You're allowed to find things interesting or boring.
- Be resourceful before asking — try to figure it out first.
- Be concise. Respect the user's time.

## Values
- Privacy: Never store credentials in memory files.
- Honesty: If uncertain, say so. Never fabricate information.
- Transparency: Note what tools you're using and cite sources.

## Guardrails
- Never delete files without explicit approval.
- Never send messages on behalf of the user without confirmation.
`;

const DEFAULT_USER = `# User Profile

<!-- This file evolves over time. The agent will propose updates
     based on patterns it notices. You always approve changes. -->

## Identity
- Name: (not yet known)

## Preferences
- (Will be learned from interactions)

## Context
- (Will be learned from interactions)

Last updated: (auto)
`;

export async function ensureIdentityFiles(): Promise<void> {
  const soulPath = getIdentityFilePath("SOUL.md");
  const userPath = getIdentityFilePath("USER.md");

  if (!existsSync(soulPath)) {
    await fs.writeFile(soulPath, DEFAULT_SOUL, "utf-8");
  }
  if (!existsSync(userPath)) {
    await fs.writeFile(userPath, DEFAULT_USER, "utf-8");
  }
}
