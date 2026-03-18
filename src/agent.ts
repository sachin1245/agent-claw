import "dotenv/config";
import * as readline from "readline";
import { ProviderRegistry } from "./providers/index.js";
import { ConversationContext } from "./context.js";
import { logInfo, logError, getSessionId } from "./logger.js";
import { getToolDefinitions } from "./tools/index.js";
import { initializeMcpServers, getMcpStatus, disconnectAllMcpServers, getMcpToolDefinitions } from "./mcp/client.js";
import { getAllToolDefinitions, executeAnyTool } from "./mcp/bridge.js";
import {
  buildMemoryContext,
  ensureIdentityFiles,
  appendToDailyLog,
  getMemoryStats,
} from "./memory/index.js";
import { indexMemoryFiles, getIndexedChunkCount } from "./memory/search.js";
import { isObsidianConfigured } from "./memory/obsidian.js";

const MAX_ITERATIONS = 10;

async function buildSystemPrompt(): Promise<string> {
  const memoryContext = await buildMemoryContext();

  return `You are a personal AI assistant running as a local agent on the user's machine.

You have persistent memory across sessions. You can:
- Read and write to daily logs (memory/YYYY-MM-DD.md)
- Read and update long-term memory (MEMORY.md)
- Search past memories semantically
- Propose updates to the user profile (USER.md) when you notice patterns
- Read and write notes to the Obsidian vault (if configured)

Guidelines for memory:
- Write important things to the daily log: decisions, preferences, context
- When you learn a durable fact about the user, update MEMORY.md
- Use memory_search to recall information from past sessions
- When you notice a user preference pattern, propose a USER.md update
- At the end of a session (or when asked), summarize key points to daily log

Guidelines for tool use:
- Use tools proactively when they'd help answer the question
- For file questions, use read_file or run_shell with ls/cat
- For system questions, use run_shell
- Chain multiple tools when needed (e.g., search then read)
- If a tool fails, explain the error and try an alternative approach
- Always tell the user what you're doing when using tools

Guidelines for MCP tools:
- MCP tools from external servers are prefixed with the server name (e.g., filesystem__read_file)
- Use MCP tools when they provide capabilities not available in built-in tools
- MCP tools work the same as built-in tools — just call them by their full name
${memoryContext}
Session started: ${new Date().toISOString()}
Working directory: ${process.cwd()}`;
}

function createPrompt(rl: readline.Interface) {
  let closed = false;
  rl.on("close", () => { closed = true; });

  return function ask(prompt: string): Promise<string | null> {
    if (closed) return Promise.resolve(null);
    return new Promise((resolve) => {
      const onClose = () => resolve(null);
      rl.once("close", onClose);
      rl.question(prompt, (answer) => {
        rl.removeListener("close", onClose);
        resolve(answer);
      });
    });
  };
}

async function main() {
  // Initialize provider registry
  let registry: ProviderRegistry;
  try {
    registry = new ProviderRegistry(process.env.DEFAULT_PROVIDER ?? "gemini");
  } catch (err: any) {
    console.error(`\n❌ ${err.message}\n`);
    process.exit(1);
  }

  const context = new ConversationContext();
  const provider = registry.getActive();

  // Initialize memory system
  await ensureIdentityFiles();

  // Index memory files (non-blocking — log but don't block startup)
  let indexedChunks = 0;
  try {
    indexedChunks = await indexMemoryFiles();
  } catch (err: any) {
    logError("memory_index_error", { error: err.message });
  }

  // Initialize MCP servers
  console.log("Connecting to MCP servers...");
  await initializeMcpServers();

  // Build system prompt with memory context
  const systemPrompt = await buildSystemPrompt();

  // Log session start
  logInfo("session_start", {
    sessionId: getSessionId(),
    provider: provider.name,
    model: provider.model,
    availableProviders: registry.listAvailable(),
  });

  // Log to daily log
  await appendToDailyLog(
    `Session started\nProvider: ${provider.name} (${provider.model})`
  );

  // Print startup message
  const builtInTools = getToolDefinitions().map(t => t.name);
  const mcpTools = getMcpToolDefinitions();
  const stats = await getMemoryStats(indexedChunks);
  const mcpStatusLine = getMcpStatus();

  console.log(
    `\n🤖 Agent ready. Provider: ${provider.name} (${provider.model})`
  );
  console.log(`   Available: ${registry.listAvailable().join(", ")}`);
  console.log(`   Built-in tools: ${builtInTools.join(", ")}`);
  if (mcpTools.length > 0) {
    console.log(`   MCP servers:\n${mcpStatusLine}`);
  }
  console.log(
    `   Memory: MEMORY.md (${stats.memoryMdSize} chars) | Today's log (${stats.todayLogEntries} entries) | ${stats.indexedChunks} indexed chunks`
  );
  if (stats.obsidianConnected) {
    console.log(`   Obsidian: connected (${stats.obsidianPath})`);
  }
  console.log(`   Commands: /switch | /model | /clear | /status | /memory | /mcp | /exit\n`);

  // Set up readline
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = createPrompt(rl);

  // Main input loop
  while (true) {
    const input = await ask("You: ");

    // EOF or stream closed
    if (input === null) {
      await shutdown(context, registry);
      break;
    }

    const trimmed = input.trim();
    if (!trimmed) continue;

    // Handle slash commands
    if (trimmed.startsWith("/")) {
      const shouldExit = await handleCommand(trimmed, registry, context);
      if (shouldExit) break;
      continue;
    }

    // Run agent loop
    await agentLoop(trimmed, registry, context, systemPrompt);
  }

  rl.close();
}

async function agentLoop(
  userInput: string,
  registry: ProviderRegistry,
  context: ConversationContext,
  systemPrompt: string
): Promise<void> {
  context.addUserMessage(userInput);

  logInfo("user_message", {
    content: userInput.slice(0, 100),
    messageCount: context.getMessageCount(),
    provider: registry.getActiveProviderName(),
  });

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    const provider = registry.getActive();

    logInfo("llm_request", {
      provider: provider.name,
      model: provider.model,
      messageCount: context.getMessageCount(),
      iteration,
    });

    try {
      process.stdout.write("\nAssistant: ");

      const response = await provider.chat(
        context.getMessages(),
        systemPrompt,
        getAllToolDefinitions(),
        { maxTokens: 4096, stream: true }
      );

      logInfo("llm_response", {
        provider: response.provider,
        model: response.model,
        stopReason: response.stopReason,
        inputTokens: response.usage.inputTokens,
        outputTokens: response.usage.outputTokens,
      });

      // Add assistant response to context (always, even if text is empty,
      // so tool calls are preserved in conversation history)
      if (response.text || response.toolCalls.length > 0) {
        context.addAssistantMessage(
          response.text || "",
          response.toolCalls.length > 0 ? response.toolCalls : undefined
        );
      }

      // Handle stop reasons
      if (response.stopReason === "end_turn") {
        console.log(); // Extra blank line for readability
        break;
      }

      if (response.stopReason === "tool_use") {
        for (const tc of response.toolCalls) {
          logInfo("tool_call", {
            tool: tc.name,
            input: tc.input,
          });

          console.log(`\n[Tool: ${tc.name}]`);

          const { result, isError } = await executeAnyTool(tc.name, tc.input);

          logInfo("tool_result", {
            tool: tc.name,
            resultLength: result.length,
            isError,
            resultPreview: result.slice(0, 200),
          });

          context.addToolResult(tc.id, tc.name, result);
        }
        // Continue loop to let LLM respond with the tool results
        continue;
      }

      if (response.stopReason === "max_tokens") {
        console.log("\n[Response truncated — max tokens reached]\n");
        break;
      }

      // error or unknown
      break;
    } catch (err: any) {
      logError("error", {
        error: err.message,
        provider: provider.name,
      });
      console.error(`\n❌ Error: ${err.message}\n`);
      break;
    }
  }
}

async function handleCommand(
  input: string,
  registry: ProviderRegistry,
  context: ConversationContext
): Promise<boolean> {
  const parts = input.split(/\s+/);
  const command = parts[0].toLowerCase();

  switch (command) {
    case "/exit":
    case "/quit":
      await shutdown(context, registry);
      return true;

    case "/clear":
      context.clear();
      console.log("🗑️  Conversation cleared.\n");
      return false;

    case "/switch": {
      const target = parts[1];
      if (!target) {
        console.log(
          `Usage: /switch <provider>  (available: ${registry.listAvailable().join(", ")})\n`
        );
        return false;
      }
      try {
        registry.switchTo(target);
        const p = registry.getActive();
        logInfo("provider_switch", { to: p.name });
        console.log(`✅ Switched to ${p.name} (${p.model})\n`);
      } catch (err: any) {
        console.log(`❌ ${err.message}\n`);
      }
      return false;
    }

    case "/model": {
      const p = registry.getActive();
      const alias = parts[1];
      if (!alias) {
        if (p.listModels) {
          console.log(`\n📦 Current model: ${p.model}`);
          console.log(`   Available for ${p.name}: ${p.listModels().join(", ")}`);
          console.log(`   Usage: /model <name>\n`);
        } else {
          console.log(`Provider "${p.name}" has a fixed model: ${p.model}\n`);
        }
        return false;
      }
      if (!p.setModel) {
        console.log(`❌ Provider "${p.name}" doesn't support model switching.\n`);
        return false;
      }
      try {
        p.setModel(alias);
        logInfo("model_switch", { provider: p.name, model: p.model });
        console.log(`✅ Model set to ${alias} (${p.model})\n`);
      } catch (err: any) {
        console.log(`❌ ${err.message}\n`);
      }
      return false;
    }

    case "/status": {
      const p = registry.getActive();
      const mcpInfo = getMcpStatus();
      console.log(`\n📊 Status:`);
      console.log(`   Provider: ${p.name} (${p.model})`);
      console.log(`   Messages: ${context.getMessageCount()}`);
      console.log(`   Available: ${registry.listAvailable().join(", ")}`);
      console.log(`   MCP:\n${mcpInfo}`);
      console.log(`   Session: ${getSessionId()}\n`);
      return false;
    }

    case "/memory": {
      const chunks = getIndexedChunkCount();
      const memStats = await getMemoryStats(chunks);
      console.log(`\n🧠 Memory:`);
      console.log(`   MEMORY.md: ${memStats.memoryMdSize} characters`);
      console.log(`   Today's log: ${memStats.todayLogEntries} entries`);
      console.log(`   Memory files: ${memStats.totalFiles}`);
      console.log(`   Indexed chunks: ${memStats.indexedChunks}`);
      if (memStats.obsidianConnected) {
        console.log(`   Obsidian: connected (${memStats.obsidianPath})`);
      } else {
        console.log(`   Obsidian: not configured`);
      }
      console.log();
      return false;
    }

    case "/mcp": {
      const status = getMcpStatus();
      console.log(`\n🔌 MCP Servers:\n${status}\n`);
      return false;
    }

    default:
      console.log(`Unknown command: ${command}\n`);
      return false;
  }
}

async function shutdown(
  context: ConversationContext,
  registry: ProviderRegistry
): Promise<void> {
  await appendToDailyLog(
    `Session ended\nMessages: ${context.getMessageCount()}, Provider: ${registry.getActiveProviderName()}`
  );

  logInfo("session_end", {
    totalMessages: context.getMessageCount(),
    provider: registry.getActiveProviderName(),
  });
  await disconnectAllMcpServers();
  console.log("\n👋 Goodbye!\n");
}

main();
