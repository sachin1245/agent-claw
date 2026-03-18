import type { RegisteredTool } from "../types.js";
import { appendToDailyLog, writeLongTermMemory } from "../memory/files.js";

export const memoryWriteTool: RegisteredTool = {
  definition: {
    name: "memory_write",
    description:
      "Write to memory. Appends to today's daily log (with timestamp), or replaces long-term memory (MEMORY.md). For daily_log, use for session events and temporary context. For long_term, read MEMORY.md first, then send the full updated content.",
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          enum: ["daily_log", "long_term"],
          description: '"daily_log" to append to today\'s log, "long_term" to update MEMORY.md',
        },
        content: {
          type: "string",
          description: "What to write",
        },
      },
      required: ["target", "content"],
    },
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const target = input.target as string;
    const content = input.content as string;
    if (!target) throw new Error("Missing required parameter: target");
    if (!content) throw new Error("Missing required parameter: content");

    if (target === "daily_log") {
      await appendToDailyLog(content);
      return "Appended to today's daily log.";
    }

    if (target === "long_term") {
      await writeLongTermMemory(content);
      return `Updated MEMORY.md (${content.length} characters).`;
    }

    throw new Error(`Invalid target: "${target}". Use "daily_log" or "long_term".`);
  },
};
