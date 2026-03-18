import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  readDailyLog,
  readYesterdayLog,
  readLongTermMemory,
  readIdentityFile,
} from "../memory/files.js";

export function registerResources(server: McpServer): void {
  server.registerResource(
    "todays-log",
    "memory://today",
    {
      description: "Today's session log — timestamped entries from the current day",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: (await readDailyLog()) || "(No entries today yet)",
        },
      ],
    })
  );

  server.registerResource(
    "yesterdays-log",
    "memory://yesterday",
    {
      description: "Yesterday's session log",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: (await readYesterdayLog()) || "(No entries from yesterday)",
        },
      ],
    })
  );

  server.registerResource(
    "long-term-memory",
    "memory://long-term",
    {
      description: "Long-term memory (MEMORY.md) — durable facts and context",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: (await readLongTermMemory()) || "(Empty)",
        },
      ],
    })
  );

  server.registerResource(
    "agent-soul",
    "identity://soul",
    {
      description: "Agent identity and personality (SOUL.md)",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: (await readIdentityFile("SOUL.md")) || "(Not configured)",
        },
      ],
    })
  );

  server.registerResource(
    "user-profile",
    "identity://user",
    {
      description: "User profile (USER.md)",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: (await readIdentityFile("USER.md")) || "(Not configured)",
        },
      ],
    })
  );
}
