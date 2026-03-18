import type { RegisteredTool } from "../types.js";
import { searchMemory } from "../memory/search.js";

export const memorySearchTool: RegisteredTool = {
  definition: {
    name: "memory_search",
    description:
      "Search memory files using semantic similarity. Finds relevant information from daily logs and long-term memory based on meaning, not just keywords. Use when you need to recall something from a past session.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "What to search for",
        },
        maxResults: {
          type: "number",
          description: "Maximum number of results (default: 5)",
        },
      },
      required: ["query"],
    },
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const query = input.query as string;
    const maxResults = (input.maxResults as number) || 5;

    if (!query) throw new Error("Missing required parameter: query");

    const results = await searchMemory(query, maxResults);

    if (results.length === 0) {
      return "No relevant memories found. The memory index may be empty — try after the agent has indexed some files.";
    }

    const formatted = results
      .map((r, i) => {
        const source = r.sourceFile.split("/").slice(-2).join("/");
        const score = (r.score * 100).toFixed(1);
        return `[${i + 1}] (${score}% match — ${source}${r.fileDate ? ` — ${r.fileDate}` : ""})\n${r.text}`;
      })
      .join("\n\n---\n\n");

    return `Found ${results.length} relevant memories:\n\n${formatted}`;
  },
};
