import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { searchMemory } from "../memory/search.js";
import {
  appendToDailyLog,
  readDailyLog,
  readYesterdayLog,
  readLongTermMemory,
  writeLongTermMemory,
} from "../memory/files.js";
import { readVaultNote, writeVaultNote } from "../memory/obsidian.js";

export function registerTools(server: McpServer): void {
  // 1. memory_search
  server.registerTool(
    "memory_search",
    {
      description:
        "Search memory files using semantic similarity. Finds relevant information from daily logs and long-term memory based on meaning, not just keywords.",
      inputSchema: {
        query: z.string().describe("What to search for"),
        maxResults: z
          .number()
          .optional()
          .default(5)
          .describe("Maximum results to return"),
      },
    },
    async ({ query, maxResults }) => {
      const results = await searchMemory(query, maxResults);
      const formatted = results
        .map(
          (r, i) =>
            `${i + 1}. [${r.sourceFile}] (score: ${r.score.toFixed(3)})\n${r.text}`
        )
        .join("\n\n");

      return {
        content: [{ type: "text" as const, text: formatted || "No results found." }],
      };
    }
  );

  // 2. memory_write
  server.registerTool(
    "memory_write",
    {
      description:
        "Write to memory. Appends to today's daily log or replaces long-term memory (MEMORY.md).",
      inputSchema: {
        target: z
          .enum(["daily_log", "long_term"])
          .describe("Where to write"),
        content: z.string().describe("Content to write"),
      },
    },
    async ({ target, content }) => {
      if (target === "daily_log") {
        await appendToDailyLog(content);
        return {
          content: [{ type: "text" as const, text: "Appended to today's daily log." }],
        };
      } else {
        await writeLongTermMemory(content);
        return {
          content: [{ type: "text" as const, text: "Updated MEMORY.md." }],
        };
      }
    }
  );

  // 3. memory_read
  server.registerTool(
    "memory_read",
    {
      description:
        "Read memory files. Can read today's log, yesterday's log, long-term memory, or a specific date (YYYY-MM-DD).",
      inputSchema: {
        target: z
          .string()
          .describe(
            'What to read: "today", "yesterday", "long_term", or a date string like "2026-03-15"'
          ),
      },
    },
    async ({ target }) => {
      let text: string;
      switch (target) {
        case "today":
          text = await readDailyLog();
          break;
        case "yesterday":
          text = await readYesterdayLog();
          break;
        case "long_term":
          text = await readLongTermMemory();
          break;
        default:
          text = await readDailyLog(target);
          break;
      }
      return {
        content: [
          { type: "text" as const, text: text || "(No content found)" },
        ],
      };
    }
  );

  // 4. obsidian_write
  server.registerTool(
    "obsidian_write",
    {
      description: "Write a note to the Obsidian vault.",
      inputSchema: {
        title: z.string().describe("Note title (used as filename)"),
        content: z.string().describe("Note content in Markdown"),
        tags: z
          .array(z.string())
          .optional()
          .describe("Optional tags to add as YAML frontmatter"),
      },
    },
    async ({ title, content, tags }) => {
      let body = content;
      if (tags && tags.length > 0) {
        const frontmatter = `---\ntags:\n${tags.map((t) => `  - ${t}`).join("\n")}\n---\n\n`;
        body = frontmatter + content;
      }
      const filePath = await writeVaultNote(title, body);
      return {
        content: [
          { type: "text" as const, text: `Written to: ${filePath}` },
        ],
      };
    }
  );

  // 5. obsidian_read
  server.registerTool(
    "obsidian_read",
    {
      description:
        "Read a note from the Obsidian vault. Searches recursively by name.",
      inputSchema: {
        name: z
          .string()
          .describe("Note name to read (without .md extension)"),
      },
    },
    async ({ name }) => {
      const note = await readVaultNote(name);
      return {
        content: [
          {
            type: "text" as const,
            text: note ?? `Note "${name}" not found in vault.`,
          },
        ],
      };
    }
  );
}
