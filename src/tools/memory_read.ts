import type { RegisteredTool } from "../types.js";
import { readDailyLog, readYesterdayLog, readLongTermMemory } from "../memory/files.js";

export const memoryReadTool: RegisteredTool = {
  definition: {
    name: "memory_read",
    description:
      "Read from memory. Can read today's log, yesterday's log, long-term memory (MEMORY.md), or a specific memory file by date (YYYY-MM-DD).",
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description:
            'What to read: "today", "yesterday", "long_term", or a date like "2026-03-15"',
        },
      },
      required: ["target"],
    },
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const target = input.target as string;
    if (!target) throw new Error("Missing required parameter: target");

    switch (target) {
      case "today": {
        const content = await readDailyLog();
        return content || "(No entries in today's log yet)";
      }
      case "yesterday": {
        const content = await readYesterdayLog();
        return content || "(No log from yesterday)";
      }
      case "long_term": {
        const content = await readLongTermMemory();
        return content || "(MEMORY.md is empty)";
      }
      default: {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(target)) {
          throw new Error(
            `Invalid target: "${target}". Use "today", "yesterday", "long_term", or a date like "2026-03-15".`
          );
        }
        const content = await readDailyLog(target);
        return content || `(No log found for ${target})`;
      }
    }
  },
};
