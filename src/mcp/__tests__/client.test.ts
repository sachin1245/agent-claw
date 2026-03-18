import { describe, it, expect } from "vitest";
import {
  getMcpToolDefinitions,
  executeMcpTool,
  getMcpStatus,
} from "../client.js";

describe("MCP Client Manager", () => {
  describe("getMcpToolDefinitions", () => {
    it("returns empty array when no servers are connected", () => {
      const tools = getMcpToolDefinitions();
      expect(tools).toEqual([]);
    });
  });

  describe("executeMcpTool", () => {
    it("returns error for invalid tool name (no __ separator)", async () => {
      const result = await executeMcpTool("invalidname", {});
      expect(result.isError).toBe(true);
      expect(result.result).toContain("Invalid MCP tool name");
    });

    it("returns error for disconnected server", async () => {
      const result = await executeMcpTool("nonexistent__tool", {});
      expect(result.isError).toBe(true);
      expect(result.result).toContain("not connected");
    });
  });

  describe("getMcpStatus", () => {
    it("returns no-servers message when none configured", () => {
      const status = getMcpStatus();
      expect(status).toContain("No MCP servers");
    });
  });
});
