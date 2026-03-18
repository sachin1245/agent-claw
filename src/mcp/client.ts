import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";
import { logInfo, logError } from "../logger.js";
import type { ToolDefinition } from "../types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");

interface McpServerConfig {
  command: string;
  args: string[];
  env?: Record<string, string>;
  disabled?: boolean;
}

interface ConnectedServer {
  name: string;
  client: Client;
  transport: StdioClientTransport;
  tools: ToolDefinition[];
}

const connections: Map<string, ConnectedServer> = new Map();

export async function initializeMcpServers(): Promise<void> {
  const configPath = path.join(PROJECT_ROOT, "mcp-config.json");

  let config: { mcpServers: Record<string, McpServerConfig> };
  try {
    const raw = await fs.readFile(configPath, "utf-8");
    config = JSON.parse(raw);
  } catch {
    return;
  }

  for (const [name, serverConfig] of Object.entries(config.mcpServers)) {
    if (serverConfig.disabled) continue;

    try {
      await connectToServer(name, serverConfig);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logError("mcp_server_failed", { serverName: name, error: msg });
      console.error(`  ⚠ MCP server "${name}" failed to connect: ${msg}`);
    }
  }
}

async function connectToServer(
  name: string,
  config: McpServerConfig
): Promise<void> {
  const transport = new StdioClientTransport({
    command: config.command,
    args: config.args,
    env: { ...process.env, ...config.env } as Record<string, string>,
  });

  const client = new Client({
    name: "ai-agent",
    version: "1.0.0",
  });

  await client.connect(transport);

  const toolsResult = await client.listTools();
  const tools: ToolDefinition[] = (toolsResult.tools || []).map((t) => ({
    name: `${name}__${t.name}`,
    description: `[${name}] ${t.description || ""}`,
    inputSchema: (t.inputSchema as Record<string, unknown>) ?? {
      type: "object",
      properties: {},
    },
  }));

  connections.set(name, { name, client, transport, tools });
  logInfo("mcp_server_connected", {
    serverName: name,
    toolCount: tools.length,
  });
}

export function getMcpToolDefinitions(): ToolDefinition[] {
  const allTools: ToolDefinition[] = [];
  for (const conn of connections.values()) {
    allTools.push(...conn.tools);
  }
  return allTools;
}

export async function executeMcpTool(
  namespacedName: string,
  input: Record<string, unknown>
): Promise<{ result: string; isError: boolean }> {
  const sepIndex = namespacedName.indexOf("__");
  if (sepIndex === -1) {
    return {
      result: `Error: Invalid MCP tool name "${namespacedName}"`,
      isError: true,
    };
  }

  const serverName = namespacedName.slice(0, sepIndex);
  const toolName = namespacedName.slice(sepIndex + 2);

  const conn = connections.get(serverName);
  if (!conn) {
    return {
      result: `Error: MCP server "${serverName}" not connected`,
      isError: true,
    };
  }

  logInfo("mcp_tool_call", { serverName, tool: toolName, input });

  try {
    const result = await conn.client.callTool({
      name: toolName,
      arguments: input,
    });

    const textParts = (result.content as Array<{ type: string; text?: string }>)
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "");

    const output = textParts.join("\n") || "(empty result)";
    const isError = result.isError === true;

    logInfo("mcp_tool_result", {
      serverName,
      tool: toolName,
      resultLength: output.length,
      isError,
    });

    return { result: output, isError };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logError("mcp_tool_result", {
      serverName,
      tool: toolName,
      error: msg,
      isError: true,
    });
    return {
      result: `Error calling MCP tool "${toolName}": ${msg}`,
      isError: true,
    };
  }
}

export function getMcpStatus(): string {
  if (connections.size === 0) {
    return "No MCP servers configured. Add servers to mcp-config.json";
  }

  return [...connections.entries()]
    .map(([name, conn]) => `  ${name}: ${conn.tools.length} tools`)
    .join("\n");
}

export async function disconnectAllMcpServers(): Promise<void> {
  for (const [name, conn] of connections) {
    try {
      await conn.client.close();
      logInfo("mcp_server_disconnected", { serverName: name, reason: "shutdown" });
    } catch {
      // Ignore errors during shutdown
    }
  }
  connections.clear();
}
