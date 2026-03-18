import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    "summarize-session",
    {
      description:
        "Summarize today's work session and optionally write to Obsidian",
      argsSchema: {
        focus: z
          .string()
          .optional()
          .describe("Focus area for summary"),
      },
    },
    ({ focus }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: focus
              ? `Summarize today's session, focusing on ${focus}. Read today's daily log first, then write a summary to Obsidian.`
              : `Summarize today's work session. Read today's daily log first, then write a summary to Obsidian with appropriate wikilinks and tags.`,
          },
        },
      ],
    })
  );

  server.registerPrompt(
    "search-memory",
    {
      description: "Search memory with a query and explain results",
      argsSchema: {
        query: z.string().describe("What to search for in memory"),
      },
    },
    ({ query }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `Search my memory for "${query}" and explain what you find. Use the memory_search tool, then summarize the relevant results.`,
          },
        },
      ],
    })
  );

  server.registerPrompt(
    "review-decisions",
    {
      description: "Review recent decisions from memory and Obsidian",
    },
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `Review my recent decisions. Check today's and yesterday's daily logs, then look for decision notes in Obsidian. Summarize key decisions and any open questions.`,
          },
        },
      ],
    })
  );
}
