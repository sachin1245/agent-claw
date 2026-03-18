# Sprint 0: Agent Loop — Implementation Spec (v2)

> **For Claude Code**: This spec defines exactly what to build. Read the whole thing first, then implement block by block. Ask for clarification before guessing.

## Goal

Build a minimal agent loop that: receives messages from stdin, assembles context, calls an LLM with streaming (supporting multiple providers), parses tool calls vs text, and displays streaming output in the terminal.

**Win condition**: User types a message → sees streaming response in terminal → can have a multi-turn conversation. Can switch between Gemini (free) and Claude (optional) with a command.

## Key Decision: Multi-Provider from Day 1

Instead of hardcoding one LLM provider, we build a provider abstraction. This mirrors production systems like Perplexity Computer (20+ models) and gives us:
- **Gemini as primary** — Google's free tier (1,000 req/day, 60 req/min, Gemini 2.5 Flash)
- **Fireworks as optional** — $5 free credits, access to OSS models (DeepSeek V3, Kimi K2, GLM-5, Llama, Qwen)
- **Claude as optional** — Anthropic pay-as-you-go API (only if user has an API key)
- **OpenAI as optional** — same, pay-as-you-go (only if user has an API key)

The agent checks which API keys exist in `.env` and makes those providers available. Gemini is the default because it's free.

## Project Setup

```
ai-agent/
├── package.json
├── tsconfig.json
├── .env                  # API keys (only GEMINI_API_KEY required)
├── src/
│   ├── agent.ts          # Main agent loop
│   ├── context.ts        # Context window assembly
│   ├── providers/
│   │   ├── types.ts      # Provider interface
│   │   ├── gemini.ts     # Google Gemini provider (primary, free)
│   │   ├── fireworks.ts  # Fireworks.ai provider (OSS models, $5 free)
│   │   ├── anthropic.ts  # Anthropic Claude provider (optional)
│   │   └── index.ts      # Provider registry & factory
│   ├── logger.ts         # Structured JSON logging
│   └── types.ts          # Shared TypeScript types
└── logs/                 # Log output directory
```

### Dependencies

```json
{
  "name": "ai-agent",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "start": "tsx src/agent.ts",
    "dev": "tsx watch src/agent.ts"
  },
  "dependencies": {
    "@google/genai": "^1.0.0",
    "@anthropic-ai/sdk": "^0.39.0",
    "dotenv": "^16.4.0",
    "openai": "^6.32.0"
  },
  "devDependencies": {
    "tsx": "^4.0.0",
    "typescript": "^5.4.0",
    "@types/node": "^20.0.0"
  }
}
```

### Environment Variables (.env)

```bash
# REQUIRED — Gemini is free, get a key at https://aistudio.google.com/apikey
GEMINI_API_KEY=your-gemini-key-here

# OPTIONAL — $5 free credits, OSS models (DeepSeek, Kimi K2, GLM-5, Llama, Qwen)
# FIREWORKS_API_KEY=your-fireworks-key-here

# OPTIONAL — Only if you want Claude too (pay-as-you-go from console.anthropic.com)
# ANTHROPIC_API_KEY=your-anthropic-key-here

# OPTIONAL — Only if you want OpenAI too (pay-as-you-go from platform.openai.com)
# OPENAI_API_KEY=your-openai-key-here

# Default provider (gemini | anthropic | openai)
DEFAULT_PROVIDER=gemini
```

### TypeScript Config

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "resolveJsonModule": true,
    "declaration": true
  },
  "include": ["src/**/*"]
}
```

---

## Block 1: Types, Logger & Provider Interface (20 min)

### types.ts

Core types shared across the project.

```typescript
export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool_result";
  content: string;
  // For tool results:
  toolUseId?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface LLMResponse {
  text: string | null;          // The text content (if any)
  toolCalls: ToolCall[];        // Tool calls requested (if any)
  stopReason: "end_turn" | "tool_use" | "max_tokens" | "error";
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  provider: string;             // Which provider handled this
  model: string;                // Which model was used
}

export interface AgentConfig {
  defaultProvider: string;
  systemPrompt: string;
  maxTokens: number;
  tools: ToolDefinition[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;  // JSON Schema
}

export interface LogEntry {
  timestamp: string;
  level: "info" | "debug" | "warn" | "error";
  sessionId: string;
  eventType: string;
  event: Record<string, unknown>;
  context?: Record<string, unknown>;
}
```

### providers/types.ts

The provider interface — every LLM provider must implement this.

```typescript
import { ChatMessage, LLMResponse, ToolDefinition } from "../types.js";

export interface LLMProvider {
  name: string;                   // "gemini", "anthropic", "openai"
  model: string;                  // The default model for this provider
  isAvailable(): boolean;         // Is API key configured?

  // Main method: send messages, get response, stream text to stdout
  chat(
    messages: ChatMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
    options: {
      maxTokens: number;
      stream: boolean;            // If true, write tokens to stdout as they arrive
    }
  ): Promise<LLMResponse>;
}
```

### logger.ts

Structured JSON logger. Requirements:
- Every log entry is a JSON object matching `LogEntry`
- Write to `logs/YYYY-MM-DD.jsonl` (append-only, one JSON object per line)
- Print human-readable summary to stderr
- Generate session ID (random UUID) on startup
- Export: `logInfo`, `logDebug`, `logWarn`, `logError`, `getSessionId`

---

## Block 2: Gemini & Anthropic Providers (25 min)

### providers/gemini.ts

The primary provider. Uses Google's `@google/genai` SDK.

**How to get the API key:**
1. Go to https://aistudio.google.com/apikey
2. Click "Create API Key"
3. Copy key to `.env` as `GEMINI_API_KEY`
4. Done — no credit card, no billing, 1000 free requests/day

Implementation requirements:
- Use `@google/genai` SDK
- Default model: `gemini-2.5-flash` (fast, free, great for development)
- Implement `LLMProvider` interface
- Support streaming (write tokens to stdout as they arrive)
- Convert our generic `ChatMessage` format to Gemini's format
- Convert our generic `ToolDefinition` to Gemini's function declaration format
- Parse function calls from response into our `ToolCall` format
- Extract usage metadata when available

Key Gemini SDK patterns:
```typescript
import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Streaming
const response = await client.models.generateContentStream({
  model: "gemini-2.5-flash",
  contents: geminiMessages,
  config: {
    systemInstruction: "system prompt here",
    maxOutputTokens: 4096,
  }
});

for await (const chunk of response) {
  const text = chunk.text;
  if (text) process.stdout.write(text);
}

// Non-streaming
const response = await client.models.generateContent({
  model: "gemini-2.5-flash",
  contents: geminiMessages,
  config: { systemInstruction: "...", maxOutputTokens: 4096 }
});
console.log(response.text);
```

**Note to Claude Code**: Check the actual `@google/genai` SDK types for the exact method signatures and response shapes. The SDK may use slightly different property names.

### providers/anthropic.ts

Optional secondary provider. Only loads if `ANTHROPIC_API_KEY` is set.

Implementation requirements:
- Use `@anthropic-ai/sdk`
- Default model: `claude-sonnet-4-20250514`
- Implement `LLMProvider` interface
- Support streaming via SDK's `.stream()` method
- Convert our generic messages to Anthropic's format (note: tool_result messages need special handling)
- Parse `tool_use` content blocks into our `ToolCall` format
- Extract usage from response

Key Anthropic SDK patterns:
```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

// Streaming
const stream = await client.messages.stream({
  model: "claude-sonnet-4-20250514",
  max_tokens: 4096,
  system: "system prompt",
  messages: anthropicMessages,
});

stream.on("text", (text) => process.stdout.write(text));
const message = await stream.finalMessage();
// message.stop_reason, message.content[], message.usage
```

### providers/index.ts

The provider registry. Requirements:
- Instantiate all provider classes on construction
- Only register providers where `isAvailable()` returns true
- Accept a default provider name, fall back to first available
- Throw helpful error if NO providers are available (with setup instructions)
- Export: `getActive()`, `switchTo(name)`, `listAvailable()`, `getActiveProviderName()`

---

## Block 3: Context, Agent Loop & CLI (25 min)

### context.ts

Manages conversation history using our generic `ChatMessage` type.
- `addUserMessage(content)`, `addAssistantMessage(content)`, `addToolResult(id, result)`
- `getMessages()`, `getMessageCount()`, `clear()`
- No truncation yet (Sprint 2)

### agent.ts

Main entry point. Requirements:

**System prompt:**
```
You are a personal AI assistant running as a local agent on the user's machine.
You are helpful, concise, and direct. You think step by step when needed.
Current capabilities: conversational responses, multi-turn conversations.
You do not yet have tools. When asked to do something beyond your capabilities,
explain what tools you'd need.
Session started: [timestamp]
```

**Agent loop function:**
1. Add user message to context
2. Call active provider with streaming
3. If `stop_reason === "end_turn"` → done, break
4. If `stop_reason === "tool_use"` → for Sprint 0, return error result and re-call LLM
5. Safety: max 10 iterations to prevent infinite loops
6. Log everything

**CLI commands (slash commands):**
- `/exit` or `/quit` — clean shutdown
- `/clear` — reset conversation
- `/switch <provider>` — switch LLM provider (e.g., `/switch anthropic`)
- `/status` — show current provider, model, message count, available providers

**Startup message:**
```
🤖 Agent ready. Provider: gemini (gemini-2.5-flash)
   Available: gemini, anthropic
   Commands: /switch <provider> | /clear | /status | /exit
```

---

## How to Get Your API Keys

### Gemini (required, free)
1. Go to https://aistudio.google.com/apikey
2. Sign in with your personal Google account
3. Click "Create API Key"
4. Copy the key to `.env` as `GEMINI_API_KEY`
5. Done — no credit card, no billing, 1000 free requests/day

### Fireworks (optional, $5 free credits)
1. Go to https://fireworks.ai
2. Sign up for an account
3. You get $5 free credits automatically
4. Generate an API key under Settings > API Keys
5. Copy to `.env` as `FIREWORKS_API_KEY`
6. Default model: DeepSeek V3. Available: Kimi K2, Kimi K2.5, GLM-5, Llama 3.3, Qwen3

### Claude (optional, pay-as-you-go)
1. Go to https://console.anthropic.com
2. Create a developer account (separate from claude.ai subscription)
3. Add a payment method, add $5 credit
4. Generate an API key under Settings > API Keys
5. Copy to `.env` as `ANTHROPIC_API_KEY`
6. Note: Your $100/mo Max plan is for Claude Code (building) — NOT for API calls

### OpenAI (optional, future sprint)
1. Go to https://platform.openai.com
2. Create a developer account (separate from ChatGPT subscription)
3. Add credits, generate API key
4. We'll add an `OpenAIProvider` in Sprint 1

---

## Logging Requirements

| Event Type | When | Key Fields |
|-----------|------|------------|
| `session_start` | Agent boots | `sessionId`, `provider`, `model`, `availableProviders` |
| `user_message` | User enters text | `content` (first 100 chars), `messageCount`, `provider` |
| `llm_request` | Before API call | `provider`, `model`, `messageCount`, `iteration` |
| `llm_response` | After response | `provider`, `model`, `stopReason`, token counts |
| `provider_switch` | /switch command | `to` (provider name) |
| `tool_call_requested` | LLM wants a tool | `tool`, `input` |
| `error` | Any error | `error`, `provider` |
| `session_end` | Agent shuts down | `totalMessages`, `provider` |

---

## Testing Checklist

1. **Gemini basic**: "Hello" → streaming response from Gemini
2. **Multi-turn**: Follow-up question → agent remembers context
3. **Provider switch**: `/switch anthropic` (if key set) → next message uses Claude
4. **Status**: `/status` → shows current provider and message count
5. **No key gracefully**: Remove all keys → useful error with setup instructions
6. **Stream visibility**: Tokens appear incrementally, not all at once
7. **Clear + Exit**: Commands work as expected
8. **Logging**: `logs/` directory has JSONL with provider info

---

## What NOT to Build (Sprint 0 scope)

- ❌ No real tools (Sprint 1)
- ❌ No memory/persistence (Sprint 2)
- ❌ No OpenAI provider yet (Sprint 1 stretch goal)
- ❌ No web server or HTTP (terminal only)
- ❌ No context window truncation
- ❌ No model selection within a provider (one default model each)

---

## Next Sprint Preview

Sprint 1 adds:
- Real tools (`read_file`, `write_file`, `run_shell`, `web_search`)
- The tool execution loop becomes meaningful
- Optional: OpenAI provider
- Optional: `/model` command to switch models within a provider