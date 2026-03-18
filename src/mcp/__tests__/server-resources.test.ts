import { describe, it, expect, vi } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerResources } from "../server-resources.js";

describe("registerResources", () => {
  it("registers 5 resources on the server", () => {
    const server = new McpServer({ name: "test", version: "0.0.1" });
    const spy = vi.spyOn(server, "registerResource");
    registerResources(server);
    expect(spy).toHaveBeenCalledTimes(5);
  });
});
