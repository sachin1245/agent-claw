# AI Agent — Personal AI Assistant System (Built from Scratch)

> A learning project built to deeply understand how systems like **OpenClaw**, **NemoClaw**, and **Perplexity Computer** work — by building one from zero, with no frameworks.

## Architecture

```mermaid
graph TD
    User([User / CLI]) --> Agent[Agent Loop<br/>ReAct Pattern]

    Agent --> Providers{Provider Registry}
    Providers --> Gemini[Gemini<br/>gemini-2.5-flash]
    Providers --> Anthropic[Anthropic<br/>claude-sonnet]
    Providers --> Fireworks[Fireworks<br/>9 models]

    Agent --> Tools[Tool System<br/>10 built-in + MCP]
    Tools --> FileTools[read_file<br/>write_file]
    Tools --> ShellTool[run_shell]
    Tools --> WebTool[web_search]
    Tools --> MemTools[memory_read<br/>memory_write<br/>memory_search]
    Tools --> ObsTools[obsidian_read<br/>obsidian_write]
    Tools --> ProfileTool[user_profile_update]
    Tools --> MCPBridge[MCP Bridge<br/>External Tools]

    Agent --> Memory[Memory System<br/>5 layers]
    Memory --> L1[Context Window]
    Memory --> L2[Memory Files<br/>SOUL.md · USER.md · MEMORY.md]
    Memory --> L3[Obsidian Vault<br/>Shared Brain]
    Memory --> L4[Vector DB<br/>SQLite + Embeddings]
    Memory --> L5[RAG<br/>Hybrid Search]

    L4 --> Embed[Gemini<br/>text-embedding-004]

    Agent --> MCPClient[MCP Client<br/>External Servers]
    MCPClient --> ExtServers[Filesystem Server<br/>+ Any MCP Server]

    MCPServer[MCP Memory Server<br/>Standalone Process] --> Memory
    ClaudeDesktop([Claude Desktop<br/>Cursor / MCP Inspector]) --> MCPServer

    style Agent fill:#1a1a2e,stroke:#e94560,color:#fff
    style Providers fill:#16213e,stroke:#0f3460,color:#fff
    style Tools fill:#16213e,stroke:#0f3460,color:#fff
    style Memory fill:#16213e,stroke:#0f3460,color:#fff
    style MCPClient fill:#0a3d62,stroke:#3c6382,color:#fff
    style MCPServer fill:#0a3d62,stroke:#3c6382,color:#fff
    style MCPBridge fill:#0a3d62,stroke:#3c6382,color:#fff
```

## Features

### Multi-Provider with Runtime Switching
- **3 providers**: Gemini (free), Anthropic, Fireworks (9 models)
- Switch providers at runtime with `/switch gemini|anthropic|fireworks`
- Switch models within a provider with `/model <model-name>`
- Provider-agnostic tool calling — same tools work across all providers

### 10 Built-in Tools + MCP
| Tool | Description |
|------|-------------|
| `read_file` | Read files from the local filesystem |
| `write_file` | Create or overwrite files |
| `run_shell` | Execute shell commands |
| `web_search` | Search the web via API |
| `memory_read` | Read from memory files (daily logs, MEMORY.md) |
| `memory_write` | Write to daily logs and long-term memory |
| `memory_search` | Semantic search across all past memories |
| `obsidian_read` | Read notes from Obsidian vault |
| `obsidian_write` | Write notes with wikilinks, tags, frontmatter |
| `user_profile_update` | Propose updates to the evolving user profile |

The agent can also consume tools from any connected MCP server. For example, connecting the official filesystem MCP server adds 14 more tools (read_file, write_file, list_directory, search_files, etc.) — all namespaced as `filesystem__<tool>` to avoid collisions.

### MCP Integration

The agent speaks the **Model Context Protocol** in both directions:

**MCP Memory Server** — a standalone process that exposes the agent's memory system to external apps:
- **5 tools**: memory_search, memory_write, memory_read, obsidian_write, obsidian_read
- **5 resources**: memory://today, memory://yesterday, memory://long-term, identity://soul, identity://user
- **3 prompts**: summarize-session, search-memory, review-decisions
- Works with Claude Desktop, Cursor, MCP Inspector, or any MCP client

**MCP Client** — connects to external MCP servers at startup:
- Configured via `mcp-config.json` (same format as Claude Desktop)
- Discovers tools automatically and merges them with built-in tools
- Tools namespaced as `serverName__toolName` to prevent collisions

**Claude Desktop setup:**
```json
{
  "mcpServers": {
    "ai-agent-memory": {
      "command": "/path/to/npx",
      "args": ["tsx", "/path/to/ai-agent/src/mcp/server.ts"],
      "env": {
        "GEMINI_API_KEY": "your-key",
        "OBSIDIAN_VAULT_PATH": "/path/to/vault"
      }
    }
  }
}
```

### 5-Layer Memory with Embeddings + Temporal Decay
1. **Context Window** — current conversation (managed by provider)
2. **Memory Files** — `SOUL.md` (personality), `USER.md` (evolving profile), `MEMORY.md` (facts)
3. **Obsidian Vault** — shared brain with wikilinks and tags
4. **Vector DB** — SQLite with Gemini `text-embedding-004` embeddings
5. **RAG** — hybrid search combining vector similarity, keyword matching, and temporal decay

### Obsidian Vault as Shared Brain
- Read and write notes directly to your Obsidian vault
- Full support for wikilinks, tags, and YAML frontmatter
- Use Obsidian as a persistent, human-readable knowledge base

### Structured JSONL Logging
- Every session logged to `logs/YYYY-MM-DD.jsonl`
- Structured entries for debugging, replay, and analysis

## Quick Start

```bash
# 1. Clone
git clone https://github.com/<your-username>/ai-agent.git
cd ai-agent

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env — add at least one API key (Gemini is free)

# 4. Run
npm start

# Or with hot-reload for development
npm run dev
```

### Run as MCP Server

```bash
# Run the memory MCP server (for Claude Desktop / Cursor)
npm run mcp-server

# Test with MCP Inspector
npx @modelcontextprotocol/inspector npx tsx src/mcp/server.ts
```

### Runtime Commands
| Command | Description |
|---------|-------------|
| `/switch <provider>` | Switch LLM provider |
| `/model <model>` | Switch model within provider |
| `/status` | Show current provider, model, MCP servers, and session info |
| `/memory` | Show memory stats (indexed chunks, file sizes) |
| `/mcp` | Show connected MCP servers and their tool counts |
| `/clear` | Clear conversation history |
| `/quit` | Exit the agent |

## Sprint Progress

- [x] **Sprint 0 — Agent Loop**: ReAct pattern, multi-provider architecture, streaming, runtime switching
- [x] **Sprint 1 — Tool Calling**: Provider-agnostic tool system, 4 core tools, error-as-data pattern, multi-tool chaining
- [x] **Sprint 2 — Memory + Obsidian**: 5-layer memory, vector embeddings, hybrid search, Obsidian integration, 10 tools total
- [x] **Sprint 3 — MCP**: Memory MCP server (tools + resources + prompts), MCP client for external servers, Claude Desktop integration
- [ ] **Sprint 4 — Multi-Agent**: Specialized sub-agents, supervisor routing, agent-to-agent communication via MCP
- [ ] **Sprint 5 — Platform Integration**: Telegram/Slack connectors, Streamable HTTP transport for remote access
- [ ] **Sprint 6 — Safety & Autonomy**: Tool approval prompts, human-in-the-loop, sandboxing
- [ ] **Sprint 7 — Production**: Deployment, monitoring, error recovery

## Architecture Decisions

- **No frameworks** — every layer built by hand to understand the internals
- **Provider-agnostic tools** — `ToolDefinition` + `ToolExecutor` interfaces decouple tools from any specific LLM
- **Error-as-data** — tool failures return error strings to the LLM instead of crashing, enabling self-correction
- **Free-first** — Gemini free tier for both inference and embeddings keeps the project accessible
- **SQLite for vectors** — no external vector DB; `better-sqlite3` handles embeddings, keyword search, and temporal decay in one file
- **MCP for interoperability** — memory tools exposed as MCP server for Claude Desktop/Cursor; external tools consumed via MCP client
- **Absolute paths everywhere** — all fs operations use `import.meta.url`-derived paths so the MCP server works when spawned from any directory
- **Tool namespacing** — MCP tools prefixed with `serverName__` to prevent collisions with built-in tools

## Built With

- **TypeScript** + **Node.js** — type-safe agent runtime
- **[@google/genai](https://www.npmjs.com/package/@google/genai)** — Gemini inference + embeddings
- **[@anthropic-ai/sdk](https://www.npmjs.com/package/@anthropic-ai/sdk)** — Claude inference
- **[OpenAI SDK](https://www.npmjs.com/package/openai)** — Fireworks AI (OpenAI-compatible)
- **[better-sqlite3](https://www.npmjs.com/package/better-sqlite3)** — vector DB + hybrid search
- **[@modelcontextprotocol/sdk](https://www.npmjs.com/package/@modelcontextprotocol/sdk)** — MCP server + client
- **[zod](https://www.npmjs.com/package/zod)** — schema validation (MCP tool schemas)
- **[Obsidian](https://obsidian.md)** — shared brain / knowledge base

## License

MIT
