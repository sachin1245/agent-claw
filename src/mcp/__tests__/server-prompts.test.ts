import { describe, it, expect, vi } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerPrompts } from "../server-prompts.js";

describe("registerPrompts", () => {
  it("registers 3 prompts on the server", () => {
    const server = new McpServer({ name: "test", version: "0.0.1" });
    const spy = vi.spyOn(server, "registerPrompt");
    registerPrompts(server);
    expect(spy).toHaveBeenCalledTimes(3);
  });
});
