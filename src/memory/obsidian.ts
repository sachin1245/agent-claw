import * as fs from "fs/promises";
import { existsSync, mkdirSync } from "fs";
import * as path from "path";

function getVaultPath(): string | null {
  return process.env.OBSIDIAN_VAULT_PATH || null;
}

export function isObsidianConfigured(): boolean {
  const vp = getVaultPath();
  return !!vp && existsSync(vp);
}

function ensureSubfolder(subfolder: string): string {
  const vp = getVaultPath();
  if (!vp) throw new Error("Obsidian vault path not configured (set OBSIDIAN_VAULT_PATH)");

  const dir = path.join(vp, subfolder);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export async function readVaultNote(noteName: string): Promise<string | null> {
  const vp = getVaultPath();
  if (!vp) return null;

  // Try exact path first, then with .md extension
  const candidates = [
    path.join(vp, noteName),
    path.join(vp, `${noteName}.md`),
  ];

  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, "utf-8");
    } catch {
      // try next
    }
  }

  // Search recursively for the note name
  const found = await findNoteRecursive(vp, noteName);
  if (found) {
    return fs.readFile(found, "utf-8");
  }

  return null;
}

async function findNoteRecursive(dir: string, noteName: string): Promise<string | null> {
  const target = noteName.endsWith(".md") ? noteName : `${noteName}.md`;
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);

    if (entry.isFile() && entry.name === target) {
      return fullPath;
    }
    if (entry.isDirectory()) {
      const found = await findNoteRecursive(fullPath, noteName);
      if (found) return found;
    }
  }
  return null;
}

export async function writeVaultNote(
  noteName: string,
  content: string,
  subfolder: string = "AI-Agent"
): Promise<string> {
  const dir = ensureSubfolder(subfolder);
  const fileName = noteName.endsWith(".md") ? noteName : `${noteName}.md`;
  const fullPath = path.join(dir, fileName);

  await fs.writeFile(fullPath, content, "utf-8");
  return fullPath;
}

export async function appendToVaultDailyNote(content: string): Promise<string> {
  const vp = getVaultPath();
  if (!vp) throw new Error("Obsidian vault path not configured");

  const dailyDir = path.join(vp, "daily-notes");
  if (!existsSync(dailyDir)) mkdirSync(dailyDir, { recursive: true });

  const date = new Date().toISOString().split("T")[0];
  const notePath = path.join(dailyDir, `${date}.md`);

  const exists = existsSync(notePath);
  let text = "";
  if (!exists) {
    text += `# ${date}\n\n`;
  }
  text += `${content}\n\n`;

  await fs.appendFile(notePath, text);
  return notePath;
}

export async function listVaultNotes(subfolder?: string): Promise<string[]> {
  const vp = getVaultPath();
  if (!vp) return [];

  const searchDir = subfolder ? path.join(vp, subfolder) : vp;
  if (!existsSync(searchDir)) return [];

  const results: string[] = [];
  await collectNotes(searchDir, results);
  return results;
}

async function collectNotes(dir: string, results: string[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(fullPath);
    } else if (entry.isDirectory()) {
      await collectNotes(fullPath, results);
    }
  }
}
