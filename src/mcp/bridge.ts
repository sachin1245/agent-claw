import { getToolDefinitions, executeTool } from "../tools/index.js";
import { getMcpToolDefinitions, executeMcpTool } from "./client.js";
import type { ToolDefinition } from "../types.js";

export function getAllToolDefinitions(): ToolDefinition[] {
  return [...getToolDefinitions(), ...getMcpToolDefinitions()];
}

export async function executeAnyTool(
  name: string,
  input: Record<string, unknown>
): Promise<{ result: string; isError: boolean }> {
  // Check built-in tools first
  const builtInNames = getToolDefinitions().map((t) => t.name);
  if (builtInNames.includes(name)) {
    return executeTool(name, input);
  }

  // Check MCP tools (namespaced with __)
  if (name.includes("__")) {
    return executeMcpTool(name, input);
  }

  return {
    result: `Error: Unknown tool "${name}". Available: ${[...builtInNames, ...getMcpToolDefinitions().map((t) => t.name)].join(", ")}`,
    isError: true,
  };
}
