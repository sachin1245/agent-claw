import {
  readLongTermMemory,
  readDailyLog,
  readYesterdayLog,
  readIdentityFile,
  ensureIdentityFiles,
  appendToDailyLog,
  listMemoryFiles,
  getMemoryFilePath,
  getMemoryDir,
} from "./files.js";

export {
  readLongTermMemory,
  readDailyLog,
  readYesterdayLog,
  readIdentityFile,
  ensureIdentityFiles,
  appendToDailyLog,
  listMemoryFiles,
  getMemoryFilePath,
  getMemoryDir,
} from "./files.js";

export async function buildMemoryContext(): Promise<string> {
  const soul = await readIdentityFile("SOUL.md");
  const user = await readIdentityFile("USER.md");
  const longTerm = await readLongTermMemory();
  const todayLog = await readDailyLog();
  const yesterdayLog = await readYesterdayLog();

  let context = "";

  if (soul) {
    context += `\n## Agent identity (SOUL.md)\n${soul}\n`;
  }
  if (user) {
    context += `\n## User profile (USER.md)\n${user}\n`;
  }
  if (longTerm) {
    context += `\n## Known context (MEMORY.md)\n${longTerm}\n`;
  }
  if (yesterdayLog) {
    context += `\n## Yesterday's session\n${yesterdayLog}\n`;
  }
  if (todayLog) {
    context += `\n## Today so far\n${todayLog}\n`;
  }

  return context;
}

export interface MemoryStats {
  memoryMdSize: number;
  todayLogEntries: number;
  totalFiles: number;
  indexedChunks: number;
  obsidianConnected: boolean;
  obsidianPath: string | null;
}

export async function getMemoryStats(indexedChunks: number = 0): Promise<MemoryStats> {
  const longTerm = await readLongTermMemory();
  const todayLog = await readDailyLog();
  const files = await listMemoryFiles();

  const todayLogEntries = todayLog
    ? todayLog.split("\n").filter(l => l.startsWith("## ")).length
    : 0;

  const obsidianPath = process.env.OBSIDIAN_VAULT_PATH || null;

  return {
    memoryMdSize: longTerm.length,
    todayLogEntries,
    totalFiles: files.length,
    indexedChunks,
    obsidianConnected: !!obsidianPath,
    obsidianPath,
  };
}
