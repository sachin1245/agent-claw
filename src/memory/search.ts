import Database from "better-sqlite3";
import * as path from "path";
import { existsSync, mkdirSync } from "fs";
import * as fs from "fs/promises";
import { embed, isEmbeddingAvailable } from "./embeddings.js";
import { listMemoryFiles, readMemoryFile, getDataDir } from "./files.js";
import { listVaultNotes, isObsidianConfigured } from "./obsidian.js";

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!db) {
    const dataDir = getDataDir();
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

    const dbPath = path.join(dataDir, "memory.sqlite");
    db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    initSchema(db);
  }
  return db;
}

function initSchema(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS memory_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_file TEXT NOT NULL,
      chunk_text TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      embedding BLOB,
      file_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_source ON memory_chunks(source_file);
    CREATE INDEX IF NOT EXISTS idx_date ON memory_chunks(file_date);
  `);
}

// --- Chunking ---

const MAX_CHUNK_CHARS = 2000;
const MIN_CHUNK_CHARS = 20;

export function chunkText(text: string): string[] {
  const rawChunks = text.split(/\n\n+/);
  const chunks: string[] = [];

  for (const raw of rawChunks) {
    const trimmed = raw.trim();
    if (trimmed.length < MIN_CHUNK_CHARS) continue;

    if (trimmed.length <= MAX_CHUNK_CHARS) {
      chunks.push(trimmed);
    } else {
      const sentences = trimmed.split(/(?<=[.!?])\s+/);
      let current = "";
      for (const sentence of sentences) {
        if (current.length + sentence.length > MAX_CHUNK_CHARS && current.length > 0) {
          chunks.push(current.trim());
          current = sentence;
        } else {
          current += (current ? " " : "") + sentence;
        }
      }
      if (current.trim().length >= MIN_CHUNK_CHARS) {
        chunks.push(current.trim());
      }
    }
  }

  return chunks;
}

// --- Vector math ---

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function temporalDecay(fileDate: string | null, halfLifeDays: number = 30): number {
  if (!fileDate) return 1.0;
  const ageMs = Date.now() - new Date(fileDate).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  const lambda = Math.LN2 / halfLifeDays;
  return Math.exp(-lambda * ageDays);
}

function keywordScore(query: string, text: string): number {
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  if (queryTerms.length === 0) return 0;

  const textLower = text.toLowerCase();
  let matches = 0;
  for (const term of queryTerms) {
    if (textLower.includes(term)) matches++;
  }
  return matches / queryTerms.length;
}

// --- Serialization ---

function serializeEmbedding(embedding: number[]): Buffer {
  const buf = Buffer.alloc(embedding.length * 4);
  for (let i = 0; i < embedding.length; i++) {
    buf.writeFloatLE(embedding[i], i * 4);
  }
  return buf;
}

function deserializeEmbedding(buf: Buffer): number[] {
  const result: number[] = [];
  for (let i = 0; i < buf.length; i += 4) {
    result.push(buf.readFloatLE(i));
  }
  return result;
}

// --- Date extraction ---

function extractDate(filePath: string): string | null {
  const match = path.basename(filePath).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

// --- Indexing ---

export async function indexMemoryFiles(): Promise<number> {
  if (!isEmbeddingAvailable()) return 0;

  const database = getDb();
  const files = await listMemoryFiles();

  if (isObsidianConfigured()) {
    const vaultNotes = await listVaultNotes("AI-Agent");
    files.push(...vaultNotes);
  }

  let totalChunks = 0;

  for (const file of files) {
    const stat = await fs.stat(file);
    const mtime = stat.mtime.toISOString();

    const existing = database
      .prepare("SELECT updated_at FROM memory_chunks WHERE source_file = ? LIMIT 1")
      .get(file) as { updated_at: string } | undefined;

    if (existing && existing.updated_at >= mtime) {
      const count = database
        .prepare("SELECT COUNT(*) as cnt FROM memory_chunks WHERE source_file = ?")
        .get(file) as { cnt: number };
      totalChunks += count.cnt;
      continue;
    }

    const content = await readMemoryFile(file);
    if (!content.trim()) continue;

    const chunks = chunkText(content);
    const fileDate = extractDate(file);
    const now = new Date().toISOString();

    database.prepare("DELETE FROM memory_chunks WHERE source_file = ?").run(file);

    const insert = database.prepare(`
      INSERT INTO memory_chunks (source_file, chunk_text, chunk_index, embedding, file_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (let i = 0; i < chunks.length; i++) {
      try {
        const emb = await embed(chunks[i]);
        insert.run(file, chunks[i], i, serializeEmbedding(emb), fileDate, now, now);
        totalChunks++;
      } catch {
        insert.run(file, chunks[i], i, null, fileDate, now, now);
        totalChunks++;
      }
    }
  }

  return totalChunks;
}

// --- Search ---

export interface SearchResult {
  text: string;
  sourceFile: string;
  score: number;
  rawScore: number;
  fileDate: string | null;
}

export async function searchMemory(
  query: string,
  maxResults: number = 5
): Promise<SearchResult[]> {
  const database = getDb();

  const allChunks = database
    .prepare("SELECT chunk_text, source_file, embedding, file_date FROM memory_chunks")
    .all() as Array<{
      chunk_text: string;
      source_file: string;
      embedding: Buffer | null;
      file_date: string | null;
    }>;

  if (allChunks.length === 0) return [];

  let queryEmbedding: number[] | null = null;
  if (isEmbeddingAvailable()) {
    try {
      queryEmbedding = await embed(query);
    } catch {
      // Fall back to keyword-only search
    }
  }

  const scored: SearchResult[] = allChunks.map(chunk => {
    let vectorScore = 0;
    if (queryEmbedding && chunk.embedding) {
      const chunkEmb = deserializeEmbedding(chunk.embedding);
      vectorScore = cosineSimilarity(queryEmbedding, chunkEmb);
    }

    const kwScore = keywordScore(query, chunk.chunk_text);

    const rawScore = queryEmbedding && chunk.embedding
      ? 0.7 * vectorScore + 0.3 * kwScore
      : kwScore;

    const decay = temporalDecay(chunk.file_date);
    const finalScore = rawScore * decay;

    return {
      text: chunk.chunk_text,
      sourceFile: chunk.source_file,
      score: finalScore,
      rawScore,
      fileDate: chunk.file_date,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults);
}

export function getIndexedChunkCount(): number {
  try {
    const database = getDb();
    const row = database.prepare("SELECT COUNT(*) as cnt FROM memory_chunks").get() as { cnt: number };
    return row.cnt;
  } catch {
    return 0;
  }
}
