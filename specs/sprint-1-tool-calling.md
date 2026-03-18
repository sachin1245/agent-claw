# Sprint 1: Tool Calling — Implementation Spec

> **For Claude Code**: This spec adds real tools to the agent loop built in Sprint 0. The loop structure stays the same — we fill in the tool execution step. Read the whole thing first, then implement block by block.

## Goal

Add four tools to the agent: `read_file`, `write_file`, `run_shell`, `web_search`. The tool loop skeleton from Sprint 0 becomes a real execution engine. The agent can now read files, write files, run shell commands, and search the web.

**Win condition**: User asks "What files are in this directory?" → agent calls `run_shell` with `ls` → shows the listing. User asks "Read my package.json" → agent calls `read_file` → summarizes the contents.

## What Changes from Sprint 0

Sprint 0 built the full loop structure with a placeholder that returned "no tools available." Sprint 1 replaces that placeholder with real tool execution. Specifically:

1. **New file: `src/tools/index.ts`** — Tool registry (definitions + execution functions)
2. **New file: `src/tools/read_file.ts`** — Read file tool
3. **New file: `src/tools/write_file.ts`** — Write file tool
4. **New file: `src/tools/run_shell.ts`** — Shell command tool
5. **New file: `src/tools/web_search.ts`** — Web search tool
6. **Modified: `src/agent.ts`** — Wire tools into config, replace placeholder with real execution
7. **Modified: `src/types.ts`** — Add `ToolExecutor` type if needed

## Updated File Tree

```
ai-agent/
├── src/
│   ├── agent.ts              # Modified — wire up tools
│   ├── context.ts            # No changes
│   ├── providers/            # No changes (they already handle tool formats)
│   │   ├── types.ts
│   │   ├── gemini.ts
│   │   ├── anthropic.ts
│   │   ├── fireworks.ts
│   │   └── index.ts
│   ├── tools/                # NEW — all tool implementations
│   │   ├── index.ts          # Tool registry
│   │   ├── read_file.ts
│   │   ├── write_file.ts
│   │   ├── run_shell.ts
│   │   └── web_search.ts
│   ├── logger.ts             # No changes
│   └── types.ts              # Minor additions
└── logs/
```

---

## Block 1: Tool Types & Registry (15 min)

### Types Addition (in types.ts)

Add to existing types:

```typescript
export interface ToolExecutor {
  (input: Record<string, unknown>): Promise<string>;
}

export interface RegisteredTool {
  definition: ToolDefinition;  // Schema the LLM sees
  execute: ToolExecutor;       // Function that runs it
}
```

### tools/index.ts — The Tool Registry

Central registry that maps tool names to their definitions and executors.

```typescript
import type { RegisteredTool, ToolDefinition } from "../types.js";
import { readFileTool } from "./read_file.js";
import { writeFileTool } from "./write_file.js";
import { runShellTool } from "./run_shell.js";
import { webSearchTool } from "./web_search.js";

// All registered tools
const tools: Map<string, RegisteredTool> = new Map();

// Register each tool
tools.set("read_file", readFileTool);
tools.set("write_file", writeFileTool);
tools.set("run_shell", runShellTool);
tools.set("web_search", webSearchTool);

// Get all tool definitions (for sending to LLM)
export function getToolDefinitions(): ToolDefinition[] {
  return [...tools.values()].map(t => t.definition);
}

// Execute a tool by name
export async function executeTool(
  name: string,
  input: Record<string, unknown>
): Promise<{ result: string; isError: boolean }> {
  const tool = tools.get(name);
  if (!tool) {
    return {
      result: `Error: Unknown tool "${name}". Available tools: ${[...tools.keys()].join(", ")}`,
      isError: true
    };
  }

  try {
    const result = await tool.execute(input);
    return { result, isError: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { result: `Error executing ${name}: ${message}`, isError: true };
  }
}
```

---

## Block 2: Tool Implementations (25 min)

### tools/read_file.ts

Read a file's contents from disk. The most basic tool — and the one that makes the agent useful immediately.

```typescript
import * as fs from "fs/promises";
import * as path from "path";
import type { RegisteredTool } from "../types.js";

const MAX_FILE_SIZE = 100_000; // ~100KB, roughly 25k tokens

export const readFileTool: RegisteredTool = {
  definition: {
    name: "read_file",
    description: "Read the contents of a file from disk. Returns the full text content. Use this to inspect files, read configuration, check source code, etc. For very large files, the output will be truncated.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The file path to read (relative to current working directory, or absolute)"
        }
      },
      required: ["path"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const filePath = input.path as string;
    if (!filePath) throw new Error("Missing required parameter: path");

    const resolved = path.resolve(filePath);
    const stat = await fs.stat(resolved);

    if (stat.isDirectory()) {
      throw new Error(`"${filePath}" is a directory. Use run_shell with "ls" to list directory contents.`);
    }

    if (stat.size > MAX_FILE_SIZE) {
      const content = await fs.readFile(resolved, "utf-8");
      const truncated = content.slice(0, MAX_FILE_SIZE);
      return `[File truncated — showing first ${MAX_FILE_SIZE} characters of ${stat.size}]\n\n${truncated}\n\n[... truncated]`;
    }

    return await fs.readFile(resolved, "utf-8");
  }
};
```

### tools/write_file.ts

Create or overwrite a file. Automatically creates parent directories.

```typescript
import * as fs from "fs/promises";
import * as path from "path";
import type { RegisteredTool } from "../types.js";

export const writeFileTool: RegisteredTool = {
  definition: {
    name: "write_file",
    description: "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Automatically creates parent directories if needed.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The file path to write to (relative or absolute)"
        },
        content: {
          type: "string",
          description: "The content to write to the file"
        }
      },
      required: ["path", "content"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const filePath = input.path as string;
    const content = input.content as string;

    if (!filePath) throw new Error("Missing required parameter: path");
    if (content === undefined || content === null) throw new Error("Missing required parameter: content");

    const resolved = path.resolve(filePath);

    // Create parent directories if needed
    await fs.mkdir(path.dirname(resolved), { recursive: true });

    await fs.writeFile(resolved, content, "utf-8");

    const bytes = Buffer.byteLength(content, "utf-8");
    return `Successfully wrote ${bytes} bytes to ${filePath}`;
  }
};
```

### tools/run_shell.ts

Execute shell commands. **This is the most powerful and most dangerous tool.** Needs safety guardrails.

```typescript
import { exec } from "child_process";
import { promisify } from "util";
import type { RegisteredTool } from "../types.js";

const execAsync = promisify(exec);

const TIMEOUT_MS = 30_000;     // 30 second timeout
const MAX_OUTPUT = 50_000;      // Truncate output at ~50KB

export const runShellTool: RegisteredTool = {
  definition: {
    name: "run_shell",
    description: "Execute a shell command and return its output (stdout + stderr). Has a 30-second timeout. Use for: listing files, running scripts, checking system info, git operations, installing packages, etc. Be careful with destructive commands.",
    inputSchema: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The shell command to execute (runs in bash/sh)"
        }
      },
      required: ["command"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const command = input.command as string;
    if (!command) throw new Error("Missing required parameter: command");

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: TIMEOUT_MS,
        maxBuffer: 1024 * 1024,  // 1MB buffer
        shell: "/bin/bash"
      });

      let output = "";
      if (stdout) output += stdout;
      if (stderr) output += (output ? "\n\n[stderr]:\n" : "") + stderr;

      if (!output.trim()) {
        output = "(command completed with no output)";
      }

      // Truncate if too long
      if (output.length > MAX_OUTPUT) {
        output = output.slice(0, MAX_OUTPUT) + `\n\n[... output truncated at ${MAX_OUTPUT} characters]`;
      }

      return output;
    } catch (error: any) {
      // exec errors include exit codes and partial output
      if (error.killed) {
        throw new Error(`Command timed out after ${TIMEOUT_MS / 1000} seconds`);
      }

      let msg = `Command exited with code ${error.code || "unknown"}`;
      if (error.stdout) msg += `\n\n[stdout]:\n${error.stdout.slice(0, MAX_OUTPUT)}`;
      if (error.stderr) msg += `\n\n[stderr]:\n${error.stderr.slice(0, MAX_OUTPUT)}`;
      return msg;  // Return as result, not thrown error — let LLM see the output
    }
  }
};
```

### tools/web_search.ts

Search the web. Uses a free API — either Brave Search (free tier, 2000 queries/month) or a simple DuckDuckGo scrape as a fallback. If no API key is set, uses a mock that returns helpful guidance.

```typescript
import type { RegisteredTool } from "../types.js";

export const webSearchTool: RegisteredTool = {
  definition: {
    name: "web_search",
    description: "Search the web for current information. Returns a list of results with titles, URLs, and snippets. Use when you need up-to-date information, facts you're unsure about, or anything beyond your training data.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The search query"
        }
      },
      required: ["query"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const query = input.query as string;
    if (!query) throw new Error("Missing required parameter: query");

    // Try Brave Search API if key is available
    const braveKey = process.env.BRAVE_SEARCH_API_KEY;
    if (braveKey) {
      return await braveSearch(query, braveKey);
    }

    // Fallback: return a helpful message about setting up search
    return [
      `Web search for: "${query}"`,
      "",
      "No search API configured. To enable web search:",
      "1. Get a free Brave Search API key at https://brave.com/search/api/",
      "   (2,000 free queries/month)",
      "2. Add BRAVE_SEARCH_API_KEY=your-key to .env",
      "",
      "For now, I'll answer based on my training data.",
    ].join("\n");
  }
};

async function braveSearch(query: string, apiKey: string): Promise<string> {
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", "5");

  const response = await fetch(url.toString(), {
    headers: {
      "Accept": "application/json",
      "Accept-Encoding": "gzip",
      "X-Subscription-Token": apiKey
    }
  });

  if (!response.ok) {
    throw new Error(`Brave Search API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as any;
  const results = data.web?.results || [];

  if (results.length === 0) {
    return `No results found for: "${query}"`;
  }

  const formatted = results.map((r: any, i: number) =>
    `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.description || "(no description)"}`
  ).join("\n\n");

  return `Search results for: "${query}"\n\n${formatted}`;
}
```

---

## Block 3: Wire Into Agent Loop (15 min)

### Changes to agent.ts

The agent loop structure from Sprint 0 already has the tool call handling. You need to:

1. **Import the tool registry:**
   ```typescript
   import { getToolDefinitions, executeTool } from "./tools/index.js";
   ```

2. **Add tool definitions to the agent config:**
   ```typescript
   const config: AgentConfig = {
     // ... existing config ...
     tools: getToolDefinitions(),  // Was [] in Sprint 0
   };
   ```

3. **Update the system prompt** to mention available tools:
   ```typescript
   const SYSTEM_PROMPT = `You are a personal AI assistant running as a local agent on the user's machine.

   You are helpful, concise, and direct. You think step by step when needed.

   You have access to these tools:
   - read_file: Read any file from disk
   - write_file: Create or update files
   - run_shell: Execute shell commands (ls, grep, git, etc.)
   - web_search: Search the web for current information

   Guidelines for tool use:
   - Use tools proactively when they'd help answer the question
   - For file questions, use read_file or run_shell with ls/cat
   - For system questions, use run_shell
   - Chain multiple tools when needed (e.g., search then read)
   - If a tool fails, explain the error and try an alternative approach
   - Always tell the user what you're doing when using tools

   Session started: ${new Date().toISOString()}
   Working directory: ${process.cwd()}`;
   ```

4. **Replace the tool placeholder** in the agent loop. Where Sprint 0 had:
   ```typescript
   // Sprint 0: tools not implemented yet
   context.addToolResult(
     toolCall.id,
     "Error: No tools are available yet."
   );
   ```

   Replace with:
   ```typescript
   const { result, isError } = await executeTool(toolCall.name, toolCall.input);

   logInfo("tool_result", {
     tool: toolCall.name,
     resultLength: result.length,
     isError,
     // Log first 200 chars of result for debugging
     resultPreview: result.slice(0, 200)
   });

   context.addToolResult(toolCall.id, result);
   ```

5. **Update the startup banner** to show tool count:
   ```
   🤖 Agent ready. Provider: gemini (gemini-2.5-flash)
      Available: gemini, anthropic, fireworks
      Tools: read_file, write_file, run_shell, web_search
      Commands: /switch <provider> | /model <name> | /clear | /status | /exit
   ```

---

## Environment Variables Update

Add to `.env`:

```bash
# OPTIONAL — Enables web_search tool (free, 2000 queries/month)
# Get a key at https://brave.com/search/api/
# BRAVE_SEARCH_API_KEY=your-brave-key-here
```

---

## Logging Requirements (New Events)

| Event Type | When | Key Fields |
|-----------|------|------------|
| `tool_call` | LLM requests a tool | `tool`, `input` |
| `tool_result` | Tool execution completes | `tool`, `resultLength`, `isError`, `resultPreview` |
| `tool_error` | Tool throws an exception | `tool`, `error` |

These supplement the existing Sprint 0 events (session_start, user_message, llm_request, llm_response, etc.)

---

## Testing Checklist

Test each tool individually, then test multi-tool chains:

### read_file
1. "What's in package.json?" → reads and summarizes the file
2. "Read a file that doesn't exist" → graceful error, LLM explains
3. "Read the src directory" → error saying it's a directory, suggests ls

### write_file
4. "Create a file called hello.txt with 'Hello World'" → creates file, confirms
5. "Write a Python script that prints the fibonacci sequence" → creates .py file

### run_shell
6. "What files are in this directory?" → runs ls, shows listing
7. "What's my current git status?" → runs git status
8. "How much disk space am I using?" → runs df -h or du

### web_search
9. "Search for the latest TypeScript version" → returns results (if API key set) or explains setup
10. "What's the weather?" → searches, returns results

### Multi-tool chains
11. "Find all TypeScript files and count the lines of code" → run_shell with find + wc
12. "Read package.json and tell me which dependencies are outdated" → read_file then run_shell with npm outdated
13. "Create a new file with a summary of my README.md" → read_file then write_file

### Error recovery
14. "Read /etc/shadow" → permission denied, LLM explains
15. "Run `sleep 60`" → timeout after 30s, LLM acknowledges

### Provider switching with tools
16. Switch to Fireworks/Anthropic with `/switch` → tools still work
17. Same question to different providers → both can use tools

---

## Safety Considerations

For Sprint 1 (personal development use), we keep safety simple:

1. **Timeout**: `run_shell` has a 30-second timeout. Commands that hang get killed.
2. **Output truncation**: Tool outputs over 50KB get truncated to avoid blowing the context window.
3. **File size limits**: `read_file` truncates files over 100KB.
4. **No confirmation prompts yet**: For Sprint 1 on a development machine, we trust the LLM. Sprint 6 adds a proper permission system with human-in-the-loop approval for destructive operations.
5. **Working directory**: All relative paths resolve from where you run `npm start`. The LLM can see the full filesystem but the system prompt tells it the working directory.

---

## What NOT to Build (Sprint 1 scope)

- ❌ No permission prompts for dangerous commands (Sprint 6)
- ❌ No sandboxing (Sprint 6)
- ❌ No tool streaming (tools return complete results, not streamed)
- ❌ No parallel tool execution (tools run sequentially)
- ❌ No custom tool loading / plugins (Sprint 3 with MCP)
- ❌ No memory or persistence (Sprint 2)

---

## Next Sprint Preview

Sprint 2 adds memory — the agent will remember things across sessions. It will write daily logs, maintain a MEMORY.md file of durable facts, and integrate with your Obsidian vault. The `write_file` tool from this sprint becomes the mechanism for writing memory files.