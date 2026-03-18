import { describe, it, expect, vi } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTools } from "../server-tools.js";

describe("registerTools", () => {
  it("registers 5 tools on the server", () => {
    const server = new McpServer({ name: "test", version: "0.0.1" });
    const spy = vi.spyOn(server, "registerTool");
    registerTools(server);
    expect(spy).toHaveBeenCalledTimes(5);

    const toolNames = spy.mock.calls.map(c => c[0]);
    expect(toolNames).toContain("memory_search");
    expect(toolNames).toContain("memory_write");
    expect(toolNames).toContain("memory_read");
    expect(toolNames).toContain("obsidian_write");
    expect(toolNames).toContain("obsidian_read");
  });
});
