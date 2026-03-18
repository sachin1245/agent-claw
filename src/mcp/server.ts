import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), "../.."));

import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools } from "./server-tools.js";
import { registerResources } from "./server-resources.js";
import { registerPrompts } from "./server-prompts.js";

const server = new McpServer({
  name: "ai-agent-memory",
  version: "1.0.0",
});

registerTools(server);
registerResources(server);
registerPrompts(server);

const transport = new StdioServerTransport();
await server.connect(transport);

// Log to stderr — stdout is the JSON-RPC protocol channel
console.error("Memory MCP server started");
