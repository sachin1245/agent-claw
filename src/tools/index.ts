import type { RegisteredTool, ToolDefinition } from "../types.js";
import { readFileTool } from "./read_file.js";
import { writeFileTool } from "./write_file.js";
import { runShellTool } from "./run_shell.js";
import { webSearchTool } from "./web_search.js";
import { memoryReadTool } from "./memory_read.js";
import { memoryWriteTool } from "./memory_write.js";
import { memorySearchTool } from "./memory_search.js";
import { obsidianReadTool } from "./obsidian_read.js";
import { obsidianWriteTool } from "./obsidian_write.js";
import { userProfileUpdateTool } from "./user_profile_update.js";

// All registered tools
const tools: Map<string, RegisteredTool> = new Map();

// Register each tool
tools.set("read_file", readFileTool);
tools.set("write_file", writeFileTool);
tools.set("run_shell", runShellTool);
tools.set("web_search", webSearchTool);
tools.set("memory_read", memoryReadTool);
tools.set("memory_write", memoryWriteTool);
tools.set("memory_search", memorySearchTool);
tools.set("obsidian_read", obsidianReadTool);
tools.set("obsidian_write", obsidianWriteTool);
tools.set("user_profile_update", userProfileUpdateTool);

// Get all tool definitions (for sending to LLM)
export function getToolDefinitions(): ToolDefinition[] {
  return [...tools.values()].map(t => t.definition);
}

// Execute a tool by name
export async function executeTool(
  name: string,
  input: Record<string, unknown>
): Promise<{ result: string; isError: boolean }> {
  const tool = tools.get(name);
  if (!tool) {
    return {
      result: `Error: Unknown tool "${name}". Available tools: ${[...tools.keys()].join(", ")}`,
      isError: true
    };
  }

  try {
    const result = await tool.execute(input);
    return { result, isError: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { result: `Error executing ${name}: ${message}`, isError: true };
  }
}
