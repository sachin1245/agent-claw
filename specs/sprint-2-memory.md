# Sprint 2: Memory + Obsidian — Implementation Spec

> **For Claude Code**: This spec adds persistent memory and Obsidian integration to the agent. Read the whole thing first, then implement block by block. The agent loop from Sprint 0 and tools from Sprint 1 stay the same — we add new tools and a memory layer on top.

## Goal

Give the agent memory that survives across sessions. It writes daily logs, maintains a curated MEMORY.md, integrates with an Obsidian vault, and uses semantic search (embeddings + SQLite) to recall relevant memories.

**Win condition**: Start the agent → it greets you by name and mentions what you worked on yesterday. Ask "what did we do last week?" → it searches memory files and answers. It writes session learnings to your Obsidian vault as linked notes.

## What We're Building (4 Blocks)

1. **File-based memory** — MEMORY.md + daily logs (memory/YYYY-MM-DD.md)
2. **Memory-aware agent** — auto-load memory at startup, pre-compaction flush, memory tools
3. **Obsidian vault integration** — read/write to vault with wikilinks and tags
4. **Semantic search** — embeddings via Gemini API + SQLite vector storage

## Updated File Tree

```
ai-agent/
├── src/
│   ├── agent.ts              # Modified — memory-aware startup, compaction
│   ├── context.ts            # Modified — token counting, compaction trigger
│   ├── memory/
│   │   ├── index.ts          # Memory manager (read/write/search orchestration)
│   │   ├── files.ts          # File-based memory (MEMORY.md + daily logs)
│   │   ├── obsidian.ts       # Obsidian vault integration
│   │   ├── embeddings.ts     # Embedding generation (Gemini API, free)
│   │   └── search.ts         # Semantic search (SQLite + vector similarity)
│   ├── tools/
│   │   ├── ... (existing Sprint 1 tools)
│   │   ├── memory_read.ts    # NEW — read from memory files
│   │   ├── memory_write.ts   # NEW — write to daily log / MEMORY.md
│   │   └── memory_search.ts  # NEW — semantic search over memory
│   ├── providers/            # No changes
│   └── ...
├── memory/                   # Memory file storage (gitignored optionally)
│   ├── MEMORY.md             # Curated long-term memory
│   ├── SOUL.md               # Agent identity — personality, values, guardrails
│   ├── USER.md               # User profile — evolves based on interactions
│   └── 2026-03-19.md         # Daily log (auto-created)
├── data/
│   └── memory.sqlite         # Vector index + metadata
└── .env                      # Add: OBSIDIAN_VAULT_PATH
```

### New Dependencies

```bash
npm install better-sqlite3
npm install -D @types/better-sqlite3
```

### New Environment Variables

```bash
# Path to your Obsidian vault (optional — enables Layer 3)
# OBSIDIAN_VAULT_PATH=/Users/you/Documents/ObsidianVault

# Gemini API key is already set — we'll reuse it for embeddings (free)
GEMINI_API_KEY=your-existing-key
```

---

## Block 1: File-Based Memory (25 min)

The foundation: plain Markdown files that the agent reads and writes.

### memory/files.ts

Manages the two-layer file system: MEMORY.md (curated) + daily logs (raw).

**Requirements:**
- Memory files live in `./memory/` directory (relative to project root)
- Create directory if it doesn't exist on first use
- Daily log filename: `memory/YYYY-MM-DD.md` (today's date)
- MEMORY.md lives at `memory/MEMORY.md`

**Exports:**

```typescript
// Get the path to today's daily log
function getDailyLogPath(): string

// Get the path to MEMORY.md
function getMemoryFilePath(): string

// Read today's daily log (empty string if doesn't exist yet)
async function readDailyLog(): Promise<string>

// Read yesterday's daily log (empty string if doesn't exist)
async function readYesterdayLog(): Promise<string>

// Read MEMORY.md (empty string if doesn't exist yet)
async function readLongTermMemory(): Promise<string>

// Append to today's daily log (creates file if needed)
// Prepends timestamp to each entry
async function appendToDailyLog(entry: string): Promise<void>

// Write/update MEMORY.md (full replace)
async function writeLongTermMemory(content: string): Promise<void>

// List all memory files (for indexing)
async function listMemoryFiles(): Promise<string[]>

// Read any memory file by path
async function readMemoryFile(filePath: string): Promise<string>
```

**Daily log format:**

```markdown
# Session Log — 2026-03-19

## 14:23 — Session started
Provider: gemini (gemini-2.5-flash)

## 14:25 — User preference noted
User prefers TypeScript over JavaScript. Building a personal AI assistant project.

## 15:10 — Architecture decision
Decided to use SQLite for vector storage instead of a separate vector DB.
Reason: simpler deployment, good enough for personal use scale.

## 15:45 — Session summary
Worked on memory system design. Key decisions: file-based memory with OpenClaw pattern,
Obsidian integration for shared brain, Gemini embeddings for free semantic search.
```

**MEMORY.md format:**

```markdown
# Long-Term Memory

## About the User
- Name: [learned from conversation]
- Prefers TypeScript
- Has ADHD — needs chunked learning, small wins, visual models first
- Building a personal AI assistant (this project) and LaunchLab

## Project Context
- Multi-provider agent: Gemini (primary, free), Anthropic, Fireworks
- Using Claude Code for implementation
- Obsidian vault synced via iCloud

## Preferences
- Concise responses preferred
- Show code examples, not just descriptions
- Working directory: /path/to/ai-agent

## Key Decisions
- 2026-03-19: Chose SQLite over Milvus for vector storage
```

---

## Block 2: Memory Tools + Agent Integration (25 min)

### New Tools

Add three memory-specific tools that the LLM can call:

#### tools/memory_read.ts

```typescript
// Tool: memory_read
// Description: Read from memory. Can read today's log, yesterday's log, 
//   long-term memory (MEMORY.md), or a specific memory file by date.
// Inputs:
//   target: "today" | "yesterday" | "long_term" | "YYYY-MM-DD"
// Returns: The contents of the requested memory file
```

#### tools/memory_write.ts

```typescript
// Tool: memory_write
// Description: Write to memory. Appends to today's daily log, or updates
//   long-term memory (MEMORY.md). Use daily log for session events and
//   temporary context. Use long-term memory for stable facts and preferences.
// Inputs:
//   target: "daily_log" | "long_term"
//   content: string — what to write
// For daily_log: appends with timestamp
// For long_term: full replace of MEMORY.md (agent should read first, then update)
```

#### tools/memory_search.ts

```typescript
// Tool: memory_search
// Description: Search memory files using semantic similarity. Finds relevant
//   information from daily logs and long-term memory based on meaning,
//   not just keywords. Use when you need to recall something from a past session.
// Inputs:
//   query: string — what to search for
//   maxResults: number (optional, default 5)
// Returns: Relevant memory snippets with source file and relevance score
```

### Agent Integration (changes to agent.ts)

**At startup:**
1. Read SOUL.md → use as foundation of system prompt (agent identity)
2. Read USER.md → inject as "Who the user is"
3. Read MEMORY.md → inject as "Known context"
4. Read today's daily log → inject as "Today so far"
5. Read yesterday's daily log → inject as "Yesterday's context"
6. Log session start to daily log

```typescript
// Build the full context to inject into system prompt
async function buildMemoryContext(): Promise<string> {
  const soul = await readIdentityFile("SOUL.md");       // Agent personality
  const user = await readIdentityFile("USER.md");       // User profile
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
```

### Identity Files (memory/SOUL.md + memory/USER.md)

**SOUL.md — Agent Identity (user writes, rarely changes):**

Create a default SOUL.md on first run if it doesn't exist:

```markdown
# Soul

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
```

**USER.md — User Profile (evolves based on interactions):**

Create a minimal USER.md on first run if it doesn't exist:

```markdown
# User Profile

<!-- This file evolves over time. The agent will propose updates
     based on patterns it notices. You always approve changes. -->

## Identity
- Name: (not yet known)

## Preferences
- (Will be learned from interactions)

## Context
- (Will be learned from interactions)

Last updated: (auto)
```

**Evolution mechanism:** Add a `user_profile_update` tool:

```typescript
// Tool: user_profile_update
// Description: Propose an update to the user's profile (USER.md).
//   Use when you notice a consistent pattern in the user's preferences,
//   work style, or context. Always explains what change is proposed and why.
//   The user must approve before the file is updated.
// Inputs:
//   observation: string — what pattern you noticed
//   proposed_addition: string — what to add to USER.md
//   section: string — which section ("Identity", "Preferences", "Context")
// Behavior: Prints the proposal to stdout for user to approve/reject.
//   Only writes to USER.md if user types "yes" or "approve".
```

**Updated system prompt:**

```typescript
const SYSTEM_PROMPT = `${soulContent || defaultSoulPrompt}

${userProfile ? `## About the user\n${userProfile}` : ""}

You have persistent memory across sessions. You can:
- Read and write to daily logs (memory/YYYY-MM-DD.md)
- Read and update long-term memory (MEMORY.md)
- Search past memories semantically
- Propose updates to the user profile (USER.md) when you notice patterns

Guidelines for memory:
- Write important things to the daily log: decisions, preferences, context
- When you learn a durable fact about the user, update MEMORY.md
- Use memory_search to recall information from past sessions
- When you notice a user preference pattern, propose a USER.md update
- At the end of a session (or when asked), summarize key points to daily log

${memoryContext}

Available tools: read_file, write_file, run_shell, web_search,
  memory_read, memory_write, memory_search
Working directory: ${process.cwd()}
Session started: ${new Date().toISOString()}`;
```

**Session start logging:**

```typescript
// At startup, after loading memory
await appendToDailyLog(
  `Session started. Provider: ${registry.getActiveProviderName()} (${registry.getActive().model})`
);
```

---

## Block 3: Obsidian Vault Integration (20 min)

### memory/obsidian.ts

Reads and writes to an Obsidian vault directory. Obsidian vaults are just folders of Markdown files with wikilinks (`[[note-name]]`) and tags (`#tag`).

**Requirements:**
- Vault path from env var `OBSIDIAN_VAULT_PATH`
- If not set, Obsidian features are disabled (graceful degradation)
- Read any note from the vault
- Write/update notes in the vault
- Create daily notes in the vault's daily notes folder
- Support wikilinks: `[[concept-name]]` creates/references other notes
- Support tags: `#decision`, `#learning`, `#todo`

**Exports:**

```typescript
function isObsidianConfigured(): boolean

// Read a note from the vault
async function readVaultNote(noteName: string): Promise<string | null>

// Write a note to the vault (creates if needed)
// Puts notes in a configurable subfolder (default: "AI-Agent/")
async function writeVaultNote(
  noteName: string,
  content: string,
  subfolder?: string  // default "AI-Agent"
): Promise<string>  // returns full path

// Append to the vault's daily note
// Uses Obsidian daily notes format: YYYY-MM-DD.md in daily-notes/ folder
async function appendToVaultDailyNote(content: string): Promise<string>

// Search vault notes by filename (simple glob/filter)
async function listVaultNotes(subfolder?: string): Promise<string[]>
```

**Vault note format (what the agent writes):**

```markdown
---
created: 2026-03-19T14:23:00Z
tags: [decision, architecture, ai-agent]
---

# Architecture: Memory System Design

Decided to use a 5-layer memory architecture for the personal AI agent.

## Key decisions
- File-based memory using OpenClaw pattern ([[OpenClaw]])
- SQLite for vector storage (not Milvus — simpler for personal use)
- Gemini API for free embeddings
- [[Obsidian]] vault as shared brain between human and AI

## Related
- [[LaunchLab]] — will use same memory pattern
- [[Sprint-2-Memory]] — implementation sprint
- [[embedding-search]] — how semantic recall works

#decision #architecture #ai-agent
```

**Add Obsidian tool to tools registry:**

```typescript
// Tool: obsidian_write
// Description: Write a note to the Obsidian vault. Creates linked notes with
//   wikilinks and tags. Use for decisions, learnings, and concepts worth
//   preserving in the shared knowledge base.
// Inputs:
//   title: string — note title (becomes filename)
//   content: string — Markdown content (can include [[wikilinks]] and #tags)
//   tags: string[] — tags for categorization
```

```typescript
// Tool: obsidian_read
// Description: Read a note from the Obsidian vault by name.
// Inputs:
//   name: string — note name (without .md extension)
```

---

## Block 4: Semantic Search with Embeddings (30 min)

This is the most complex block. We use Gemini's free embedding API + SQLite for vector storage.

### memory/embeddings.ts

Generate embeddings using Gemini's free API.

**Why Gemini for embeddings?**
- Free (same API key you already have)
- `text-embedding-004` model is good quality (768 dimensions)
- No additional cost or setup

```typescript
import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Generate embedding for a text chunk
async function embed(text: string): Promise<number[]> {
  const result = await client.models.embedContent({
    model: "text-embedding-004",
    contents: text,
  });
  return result.embeddings[0].values;
}

// Generate embeddings for multiple chunks (batch)
async function embedBatch(texts: string[]): Promise<number[][]> {
  // Gemini supports batch embedding — send multiple texts at once
  // Implementation depends on SDK batch support
  // Fallback: sequential calls with small delay
  const results: number[][] = [];
  for (const text of texts) {
    results.push(await embed(text));
  }
  return results;
}
```

**Note to Claude Code**: Check the actual `@google/genai` SDK for the exact embedding method. The method name might be `embedContent` or similar. The model name `text-embedding-004` should be verified against current Gemini docs.

### memory/search.ts

SQLite-based vector search with hybrid scoring.

**Requirements:**
- Use `better-sqlite3` for synchronous SQLite access
- Store: chunk text, source file, embedding vector, created timestamp
- Vector similarity: cosine similarity computed in JavaScript
- BM25-style keyword search: simple term frequency matching
- Hybrid scoring: combine vector + keyword scores
- Temporal decay: exponential decay based on file date
- Database file: `data/memory.sqlite`

**Schema:**

```sql
CREATE TABLE IF NOT EXISTS memory_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_file TEXT NOT NULL,      -- e.g., "memory/2026-03-19.md"
  chunk_text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,   -- position within file
  embedding BLOB,                 -- float32 array serialized
  file_date TEXT,                 -- YYYY-MM-DD extracted from filename (null for non-dated)
  created_at TEXT NOT NULL,       -- ISO timestamp
  updated_at TEXT NOT NULL        -- ISO timestamp
);

CREATE INDEX IF NOT EXISTS idx_source ON memory_chunks(source_file);
CREATE INDEX IF NOT EXISTS idx_date ON memory_chunks(file_date);
```

**Chunking strategy:**
- Split files by double newline (`\n\n`) — roughly paragraph-level
- Each chunk gets its own embedding
- Chunks under 20 characters are skipped (headers, blank sections)
- Maximum chunk size: ~500 tokens (~2000 chars) — split longer paragraphs

**Search function:**

```typescript
interface SearchResult {
  text: string;
  sourceFile: string;
  score: number;        // combined score after decay
  rawScore: number;     // score before temporal decay
  fileDate: string | null;
}

async function searchMemory(
  query: string,
  maxResults: number = 5
): Promise<SearchResult[]> {
  // 1. Embed the query
  const queryEmbedding = await embed(query);

  // 2. Get all chunks from SQLite
  // (For personal scale — hundreds of files, not millions — loading all is fine)
  const chunks = getAllChunks();

  // 3. Score each chunk:
  //    vectorScore = cosineSimilarity(queryEmbedding, chunkEmbedding)
  //    keywordScore = simpleTermOverlap(query, chunkText)
  //    rawScore = 0.7 * vectorScore + 0.3 * keywordScore
  //    finalScore = rawScore * temporalDecay(fileDate)

  // 4. Sort by finalScore descending, return top maxResults
}
```

**Cosine similarity (pure JS, no external lib):**

```typescript
function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
```

**Temporal decay:**

```typescript
function temporalDecay(fileDate: string | null, halfLifeDays: number = 30): number {
  if (!fileDate) return 1.0;  // Non-dated files (reference docs) don't decay

  const ageMs = Date.now() - new Date(fileDate).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);

  // Exponential decay: score × e^(-λ × age)
  // λ = ln(2) / halfLife
  const lambda = Math.LN2 / halfLifeDays;
  return Math.exp(-lambda * ageDays);
}
```

### Indexing Flow

When the agent starts (or when memory files change):

```typescript
async function indexMemoryFiles(): Promise<void> {
  const files = await listMemoryFiles();
  // Also include Obsidian vault files if configured

  for (const file of files) {
    // Check if file has been modified since last index
    // If not, skip (use updated_at in DB vs file mtime)

    const content = await readMemoryFile(file);
    const chunks = chunkText(content);

    for (let i = 0; i < chunks.length; i++) {
      const embedding = await embed(chunks[i]);

      // Upsert into SQLite
      // (delete existing chunks for this file, insert new ones)
    }
  }
}
```

---

## Agent Startup Sequence (Updated)

```
1. Load .env
2. Initialize providers (Sprint 0)
3. Initialize memory system:
   a. Ensure memory/ directory exists
   b. Create default SOUL.md and USER.md if they don't exist
   c. Open/create SQLite database
   d. Index any new/changed memory files (background, non-blocking if possible)
4. Build full context (SOUL.md + USER.md + MEMORY.md + today + yesterday)
5. Inject context into system prompt
6. Log session start to daily log
7. Print startup banner (with memory stats)
8. Enter main loop
```

**Updated startup banner:**

```
🤖 Agent ready. Provider: gemini (gemini-2.5-flash)
   Available: gemini, anthropic, fireworks
   Tools: read_file, write_file, run_shell, web_search, memory_read, memory_write, memory_search
   Memory: MEMORY.md (342 chars) | Today's log (0 entries) | 47 indexed chunks
   Obsidian: connected (/Users/you/Documents/Vault)
   Commands: /switch | /model | /clear | /status | /memory | /exit
```

**New CLI command:**
- `/memory` — show memory stats (file count, chunk count, MEMORY.md size, last indexed)

---

## Testing Checklist

### File-based memory
1. Start agent → `memory/MEMORY.md` created if doesn't exist
2. Start agent → `memory/YYYY-MM-DD.md` created with session start entry
3. Tell agent your name → it writes to daily log
4. Restart agent → it greets you by name (loaded from memory)
5. `/memory` → shows file count and chunk count

### Identity files
6. First run → default SOUL.md and USER.md created in memory/
7. Edit SOUL.md to change personality → restart → agent behavior changes
8. Tell agent "I prefer dark mode and short answers" → agent proposes USER.md update
9. Approve the update → USER.md is modified
10. Restart → agent reflects the updated preferences

### Memory tools
11. "What do you remember about me?" → reads MEMORY.md + USER.md
12. "Write to your memory that I prefer dark mode" → writes to daily log
13. "What did we work on yesterday?" → searches memory, finds yesterday's log
14. "Save to long-term memory that I'm building LaunchLab" → updates MEMORY.md

### Obsidian integration (if configured)
15. "Write a note about today's architecture decisions to Obsidian" → creates vault note with wikilinks
16. "Read my Obsidian note about LaunchLab" → reads from vault
17. Agent writes session summary to vault daily note

### Semantic search
18. Ask about something from 3+ days ago → semantic search finds it
19. Ask about something using different words → vector similarity matches
20. Recent memories rank higher than old ones (temporal decay working)
21. `/memory` shows indexed chunk count > 0

### Edge cases
22. First run (no memory files) → graceful, creates defaults
23. Obsidian path not set → features disabled, no errors
24. Very long daily log → truncated when loaded into context
25. SQLite file missing → recreated automatically

---

## Safety Considerations

1. **Memory files are plain text.** Anyone with file access can read them. Don't store passwords or API keys in memory.
2. **MEMORY.md + SOUL.md + USER.md in context window.** Keep them concise — each KB eats ~250 tokens per request.
3. **Embedding API calls.** Gemini embeddings are free, but we still batch and cache to avoid unnecessary calls.
4. **Obsidian vault access.** The agent has full read/write to the vault path. In Sprint 6, we add permission controls.
5. **USER.md updates require approval.** The agent never silently changes the user profile.

---

## What NOT to Build (Sprint 2 scope)

- ❌ No context window compaction yet — we'll track token count but won't auto-summarize (complex, separate concern)
- ❌ No automatic promotion from daily logs to MEMORY.md — agent does this when asked
- ❌ No memory deletion/forget commands (Sprint 6 with permissions)
- ❌ No cross-session search UI — terminal only
- ❌ No MMR (Maximal Marginal Relevance) deduplication — add if needed
- ❌ No multi-agent memory isolation (Sprint 4)
- ❌ No PageIndex / vectorless RAG — earmarked for Sprint 3+ when we add document ingestion (PDFs, long docs). Vector search is the right tool for short memory files.
- ❌ No AGENTS.md / IDENTITY.md (OpenClaw has these but they're overkill for a single-agent system — revisit in Sprint 4 multi-agent)

---

## Next Sprint Preview

Sprint 3 adds MCP (Model Context Protocol). The memory tools we built here could become an MCP server — letting other AI apps (Claude Desktop, Cursor, etc.) access your agent's memory through a standardized protocol. PageIndex could be added as an MCP tool for deep document analysis alongside our vector-based memory search.