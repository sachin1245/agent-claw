# Sprint 2: Memory + Obsidian Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add persistent memory (daily logs, MEMORY.md, identity files), Obsidian vault integration, and semantic search (Gemini embeddings + SQLite) to the agent.

**Architecture:** File-based memory layer under `src/memory/` with five modules (files, index, obsidian, embeddings, search). Six new tools registered in `src/tools/index.ts`. Agent startup in `src/agent.ts` loads memory context into the system prompt. SQLite stores chunked embeddings for semantic search.

**Tech Stack:** TypeScript (ESM), better-sqlite3, @google/genai (embeddings), Markdown files, SQLite

---

## File Structure

| Action | File | Responsibility |
|--------|------|---------------|
| Create | `src/memory/files.ts` | Read/write MEMORY.md, daily logs, identity files (SOUL.md, USER.md) |
| Create | `src/memory/index.ts` | `buildMemoryContext()` — orchestrates loading all memory into system prompt |
| Create | `src/memory/obsidian.ts` | Read/write Obsidian vault notes with wikilinks and tags |
| Create | `src/memory/embeddings.ts` | Gemini `text-embedding-004` wrapper |
| Create | `src/memory/search.ts` | SQLite schema, chunking, indexing, hybrid search (vector + keyword + decay) |
| Create | `src/tools/memory_read.ts` | Tool: read daily log, yesterday, long-term, or dated file |
| Create | `src/tools/memory_write.ts` | Tool: append to daily log or replace MEMORY.md |
| Create | `src/tools/memory_search.ts` | Tool: semantic search over all memory chunks |
| Create | `src/tools/obsidian_read.ts` | Tool: read a note from Obsidian vault |
| Create | `src/tools/obsidian_write.ts` | Tool: write a note to Obsidian vault |
| Create | `src/tools/user_profile_update.ts` | Tool: propose USER.md update (requires user approval) |
| Modify | `src/tools/index.ts` | Register all 6 new tools |
| Modify | `src/agent.ts` | Memory-aware startup, updated system prompt, `/memory` command, session logging |

---

## Chunk 1: Foundation — Dependencies + File-Based Memory

### Task 1: Install Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install better-sqlite3**

```bash
cd /Users/apple/ai-agent && npm install better-sqlite3 && npm install -D @types/better-sqlite3
```

- [ ] **Step 2: Verify installation**

Run: `cd /Users/apple/ai-agent && node -e "require('better-sqlite3')('test.db'); require('fs').unlinkSync('test.db'); console.log('OK')"`
Expected: `OK`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add package.json package-lock.json
git commit -m "chore: add better-sqlite3 for memory vector storage"
```

---

### Task 2: File-Based Memory Module

**Files:**
- Create: `src/memory/files.ts`

- [ ] **Step 1: Create `src/memory/files.ts`**

This module manages MEMORY.md, daily logs, and identity files (SOUL.md, USER.md).

Key exports:
- `getDailyLogPath()`, `getMemoryFilePath()`, `getIdentityFilePath()`
- `readDailyLog()`, `readYesterdayLog()`, `readLongTermMemory()`
- `appendToDailyLog()`, `writeLongTermMemory()`
- `readIdentityFile()`, `writeIdentityFile()`, `ensureIdentityFiles()`
- `listMemoryFiles()`, `readMemoryFile()`

Implementation details:
- Memory dir: `./memory/` (created on import if missing)
- Data dir: `./data/` (created on import if missing)
- Daily log format: `# Session Log — YYYY-MM-DD` header, then `## HH:MM — title` entries
- Default SOUL.md: personality, values, guardrails
- Default USER.md: identity/preferences/context sections with placeholder text

See spec `specs/sprint-2-memory.md` Block 1 for exact file formats and function signatures.

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import './src/memory/files.js'; console.log('OK')"`
Expected: `OK` (and `memory/` directory created)

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/memory/files.ts
git commit -m "feat: add file-based memory module (daily logs, MEMORY.md, identity files)"
```

---

### Task 3: Memory Manager (Context Builder)

**Files:**
- Create: `src/memory/index.ts`

- [ ] **Step 1: Create `src/memory/index.ts`**

Exports:
- Re-exports from `files.ts` for convenience
- `buildMemoryContext()` — reads SOUL.md, USER.md, MEMORY.md, today's log, yesterday's log and assembles them into a formatted string for injection into the system prompt
- `getMemoryStats(indexedChunks)` — returns `MemoryStats` object with memoryMdSize, todayLogEntries, totalFiles, indexedChunks, obsidianConnected, obsidianPath

See spec `specs/sprint-2-memory.md` Block 2 `buildMemoryContext()` for exact format.

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { buildMemoryContext } from './src/memory/index.js'; buildMemoryContext().then(c => console.log('context length:', c.length))"`
Expected: Prints `context length: <number>`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/memory/index.ts
git commit -m "feat: add memory manager with context builder and stats"
```

---

## Chunk 2: Memory Tools + Identity

### Task 4: Memory Read Tool

**Files:**
- Create: `src/tools/memory_read.ts`

- [ ] **Step 1: Create `src/tools/memory_read.ts`**

RegisteredTool following the existing tool pattern (`src/tools/read_file.ts`).

- Name: `memory_read`
- Input: `target` — `"today" | "yesterday" | "long_term" | "YYYY-MM-DD"`
- Behavior: switch on target, call appropriate `readDailyLog()` / `readYesterdayLog()` / `readLongTermMemory()` from `../memory/files.js`
- Validate date format with regex `^\d{4}-\d{2}-\d{2}$`
- Return content or descriptive empty message

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { memoryReadTool } from './src/tools/memory_read.js'; memoryReadTool.execute({ target: 'today' }).then(console.log)"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/tools/memory_read.ts
git commit -m "feat: add memory_read tool"
```

---

### Task 5: Memory Write Tool

**Files:**
- Create: `src/tools/memory_write.ts`

- [ ] **Step 1: Create `src/tools/memory_write.ts`**

RegisteredTool following existing pattern.

- Name: `memory_write`
- Inputs: `target` (`"daily_log" | "long_term"`), `content` (string)
- For `daily_log`: calls `appendToDailyLog(content)` — appends with timestamp
- For `long_term`: calls `writeLongTermMemory(content)` — full replace of MEMORY.md
- Returns confirmation string with char count for long_term

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { memoryWriteTool } from './src/tools/memory_write.js'; memoryWriteTool.execute({ target: 'daily_log', content: 'Test entry' }).then(console.log)"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/tools/memory_write.ts
git commit -m "feat: add memory_write tool"
```

---

### Task 6: User Profile Update Tool

**Files:**
- Create: `src/tools/user_profile_update.ts`

- [ ] **Step 1: Create `src/tools/user_profile_update.ts`**

RegisteredTool with interactive approval flow.

- Name: `user_profile_update`
- Inputs: `observation` (string), `proposed_addition` (string), `section` (`"Identity" | "Preferences" | "Context"`)
- Behavior:
  1. Print formatted proposal box to console
  2. Prompt user with readline: "Approve this update? (yes/no): "
  3. If approved: read USER.md, find the `## {section}` header, insert `- {proposed_addition}` after it, update "Last updated" timestamp, write back
  4. If declined: return "User declined the profile update."
- Uses separate readline interface (create/close within execute)

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { userProfileUpdateTool } from './src/tools/user_profile_update.js'; console.log(userProfileUpdateTool.definition.name)"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/tools/user_profile_update.ts
git commit -m "feat: add user_profile_update tool with approval flow"
```

---

## Chunk 3: Obsidian Vault Integration

### Task 7: Obsidian Module

**Files:**
- Create: `src/memory/obsidian.ts`

- [ ] **Step 1: Create `src/memory/obsidian.ts`**

Reads vault path from `OBSIDIAN_VAULT_PATH` env var. All functions gracefully handle unconfigured state.

Exports:
- `isObsidianConfigured()` — checks env var is set AND path exists
- `readVaultNote(noteName)` — tries exact path, then with .md, then recursive search; returns `string | null`
- `writeVaultNote(noteName, content, subfolder="AI-Agent")` — creates subfolder if needed, writes file, returns full path
- `appendToVaultDailyNote(content)` — appends to `daily-notes/YYYY-MM-DD.md` in vault
- `listVaultNotes(subfolder?)` — recursively collects all .md files, skipping hidden dirs

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { isObsidianConfigured } from './src/memory/obsidian.js'; console.log('configured:', isObsidianConfigured())"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/memory/obsidian.ts
git commit -m "feat: add Obsidian vault integration module"
```

---

### Task 8: Obsidian Tools

**Files:**
- Create: `src/tools/obsidian_read.ts`
- Create: `src/tools/obsidian_write.ts`

- [ ] **Step 1: Create `src/tools/obsidian_read.ts`**

- Name: `obsidian_read`
- Input: `name` (string, note name without .md)
- Returns note content or "not configured" / "not found" messages
- Uses `readVaultNote()` and `isObsidianConfigured()` from `../memory/obsidian.js`

- [ ] **Step 2: Create `src/tools/obsidian_write.ts`**

- Name: `obsidian_write`
- Inputs: `title` (string), `content` (string), `tags` (string[] optional)
- Builds YAML frontmatter with `created` timestamp and tags
- Appends `#tag` footer
- Uses `writeVaultNote()` from `../memory/obsidian.js`
- Returns saved path or "not configured" message

- [ ] **Step 3: Verify both compile**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { obsidianReadTool } from './src/tools/obsidian_read.js'; import { obsidianWriteTool } from './src/tools/obsidian_write.js'; console.log(obsidianReadTool.definition.name, obsidianWriteTool.definition.name)"`

- [ ] **Step 4: Commit**

```bash
cd /Users/apple/ai-agent
git add src/tools/obsidian_read.ts src/tools/obsidian_write.ts
git commit -m "feat: add obsidian_read and obsidian_write tools"
```

---

## Chunk 4: Semantic Search

### Task 9: Embeddings Module

**Files:**
- Create: `src/memory/embeddings.ts`

- [ ] **Step 1: Create `src/memory/embeddings.ts`**

Wraps Gemini's free embedding API using the existing `@google/genai` SDK.

Exports:
- `embed(text)` — returns `number[]` (768-dim vector from `text-embedding-004`)
- `embedBatch(texts)` — sequential calls to `embed()` (batch fallback)
- `isEmbeddingAvailable()` — checks `GEMINI_API_KEY` env var

Uses lazy client initialization (created on first call).

API call: `client.models.embedContent({ model: "text-embedding-004", contents: text })`
Result: `result.embeddings[0].values`

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { isEmbeddingAvailable } from './src/memory/embeddings.js'; console.log('embeddings available:', isEmbeddingAvailable())"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/memory/embeddings.ts
git commit -m "feat: add Gemini embedding module (text-embedding-004)"
```

---

### Task 10: SQLite Search Module

**Files:**
- Create: `src/memory/search.ts`

- [ ] **Step 1: Create `src/memory/search.ts`**

The most complex module. Uses `better-sqlite3` for synchronous SQLite access.

**Schema** (see spec Block 4):
- Table `memory_chunks`: id, source_file, chunk_text, chunk_index, embedding (BLOB), file_date, created_at, updated_at
- Indexes on source_file and file_date

**Exports:**

`chunkText(text)` — split by double newline, skip chunks under 20 chars, split chunks over 2000 chars at sentence boundaries.

`cosineSimilarity(a, b)` — pure JS dot product / (normA * normB).

`temporalDecay(fileDate, halfLifeDays=30)` — exponential decay `e^(-lambda * ageDays)` where `lambda = ln(2) / halfLife`. Non-dated files return 1.0.

`serializeEmbedding(embedding)` / `deserializeEmbedding(buf)` — Float32 array to/from Buffer.

`indexMemoryFiles()` — lists all memory files (+ Obsidian AI-Agent notes if configured), checks mtime vs DB updated_at, re-chunks and re-embeds changed files, upserts into SQLite. Returns total chunk count.

`searchMemory(query, maxResults=5)` — embeds query, loads all chunks from SQLite, scores each chunk with `0.7 * vectorScore + 0.3 * keywordScore`, applies temporal decay, sorts descending, returns top N as `SearchResult[]`.

`getIndexedChunkCount()` — simple COUNT(*) query.

`keywordScore(query, text)` — simple term overlap: split query into words >2 chars, count how many appear in text (case-insensitive), divide by total terms.

**Database file:** `data/memory.sqlite`, lazy-initialized with WAL mode.

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { chunkText, getIndexedChunkCount } from './src/memory/search.js'; console.log('chunks:', chunkText('Hello world paragraph one.\n\nThis is paragraph two with enough text.').length); console.log('indexed:', getIndexedChunkCount())"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/memory/search.ts
git commit -m "feat: add SQLite-based semantic search with hybrid scoring"
```

---

### Task 11: Memory Search Tool

**Files:**
- Create: `src/tools/memory_search.ts`

- [ ] **Step 1: Create `src/tools/memory_search.ts`**

- Name: `memory_search`
- Inputs: `query` (string), `maxResults` (number, optional, default 5)
- Calls `searchMemory(query, maxResults)` from `../memory/search.js`
- Formats results as numbered list with score percentage, source file (last 2 path segments), date, and chunk text
- Returns "No relevant memories found" if empty

- [ ] **Step 2: Verify it compiles**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { memorySearchTool } from './src/tools/memory_search.js'; console.log(memorySearchTool.definition.name)"`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/tools/memory_search.ts
git commit -m "feat: add memory_search tool with semantic similarity"
```

---

## Chunk 5: Agent Integration + Wiring

### Task 12: Register All New Tools

**Files:**
- Modify: `src/tools/index.ts`

- [ ] **Step 1: Update `src/tools/index.ts`**

Add 6 imports and 6 `tools.set()` calls after existing ones:
- `memoryReadTool` from `./memory_read.js` → `"memory_read"`
- `memoryWriteTool` from `./memory_write.js` → `"memory_write"`
- `memorySearchTool` from `./memory_search.js` → `"memory_search"`
- `obsidianReadTool` from `./obsidian_read.js` → `"obsidian_read"`
- `obsidianWriteTool` from `./obsidian_write.js` → `"obsidian_write"`
- `userProfileUpdateTool` from `./user_profile_update.js` → `"user_profile_update"`

No other changes — `getToolDefinitions()` and `executeTool()` remain the same.

- [ ] **Step 2: Verify all 10 tools register**

Run: `cd /Users/apple/ai-agent && npx tsx -e "import { getToolDefinitions } from './src/tools/index.js'; console.log(getToolDefinitions().map(t => t.name).join(', '))"`
Expected: `read_file, write_file, run_shell, web_search, memory_read, memory_write, memory_search, obsidian_read, obsidian_write, user_profile_update`

- [ ] **Step 3: Commit**

```bash
cd /Users/apple/ai-agent
git add src/tools/index.ts
git commit -m "feat: register all memory and obsidian tools"
```

---

### Task 13: Agent Integration

**Files:**
- Modify: `src/agent.ts`

This is the largest change. Key modifications:

- [ ] **Step 1: Update imports**

Add imports for memory system:
- `buildMemoryContext`, `ensureIdentityFiles`, `appendToDailyLog`, `getMemoryStats` from `./memory/index.js`
- `indexMemoryFiles`, `getIndexedChunkCount` from `./memory/search.js`
- `isObsidianConfigured` from `./memory/obsidian.js`

- [ ] **Step 2: Replace static SYSTEM_PROMPT with `buildSystemPrompt()` async function**

- Remove the `const SYSTEM_PROMPT = ...` constant
- Create `async function buildSystemPrompt(registry): Promise<string>` that:
  1. Calls `await buildMemoryContext()` to get the assembled memory context
  2. Returns the full prompt string including memory guidelines, tool list, and injected context
  3. See spec Block 2 "Updated system prompt" for exact template

- [ ] **Step 3: Update `main()` for memory initialization**

After provider registry init, before the input loop:
1. `await ensureIdentityFiles()` — creates SOUL.md and USER.md if missing
2. `indexedChunks = await indexMemoryFiles()` — wrapped in try/catch (non-fatal)
3. `const systemPrompt = await buildSystemPrompt(registry)` — build dynamic prompt
4. `await appendToDailyLog(...)` — log session start with provider info
5. Update startup banner to include memory stats and Obsidian status (see spec "Updated startup banner")

- [ ] **Step 4: Pass systemPrompt to agentLoop**

- Add `systemPrompt: string` parameter to `agentLoop()`
- Pass it from the main loop call
- Use it in `provider.chat()` instead of the old constant

- [ ] **Step 5: Add `/memory` command**

In `handleCommand()`, add case `"/memory"`:
- Call `getIndexedChunkCount()` and `getMemoryStats(chunks)`
- Print formatted memory stats (MEMORY.md size, today's entries, file count, chunk count, Obsidian status)

- [ ] **Step 6: Make `shutdown()` async and log to daily log**

- Change `shutdown()` to `async`
- Call `await appendToDailyLog("Session ended\n...")` with message count and provider
- Update all callers to `await shutdown()`
- Make `handleCommand()` async too (returns `Promise<boolean>`)

- [ ] **Step 7: Verify it compiles and starts**

Run: `cd /Users/apple/ai-agent && timeout 5 npx tsx src/agent.ts 2>&1 || true`
Expected: Startup banner with memory stats, no import errors.

- [ ] **Step 8: Commit**

```bash
cd /Users/apple/ai-agent
git add src/agent.ts
git commit -m "feat: memory-aware agent startup, dynamic system prompt, /memory command"
```

---

### Task 14: Add memory/ and data/ to .gitignore

**Files:**
- Create or modify: `.gitignore`

- [ ] **Step 1: Create/update `.gitignore`**

Add entries:
```
memory/*.md
data/
logs/
.env
```

- [ ] **Step 2: Commit**

```bash
cd /Users/apple/ai-agent
git add .gitignore
git commit -m "chore: gitignore memory files, sqlite data, and logs"
```

---

### Task 15: Smoke Test

- [ ] **Step 1: Start the agent and verify startup banner**

```bash
cd /Users/apple/ai-agent && npm start
```

Verify: Banner shows all 10 tools, memory stats, and Obsidian status.

- [ ] **Step 2: Test `/memory` command**

- [ ] **Step 3: Test memory write — tell agent your name**

- [ ] **Step 4: Test memory read — ask "What do you remember about me?"**

- [ ] **Step 5: Verify identity files exist in `memory/`**

- [ ] **Step 6: Final commit if any cleanup needed**

```bash
cd /Users/apple/ai-agent
git add -A
git commit -m "feat: Sprint 2 complete — memory system with Obsidian + semantic search"
```
