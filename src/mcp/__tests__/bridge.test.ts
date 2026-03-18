import { describe, it, expect, vi } from "vitest";

// Mock the MCP client module before importing bridge
vi.mock("../client.js", () => ({
  getMcpToolDefinitions: vi.fn(() => [
    {
      name: "test__echo",
      description: "[test] Echo input",
      inputSchema: { type: "object", properties: {} },
    },
  ]),
  executeMcpTool: vi.fn(async () => ({
    result: "echoed",
    isError: false,
  })),
}));

// Mock the tools/index.js so we don't need the full tool registry
vi.mock("../../tools/index.js", () => ({
  getToolDefinitions: vi.fn(() => [
    {
      name: "read_file",
      description: "Read a file",
      inputSchema: { type: "object", properties: {} },
    },
  ]),
  executeTool: vi.fn(async () => ({
    result: "file contents",
    isError: false,
  })),
}));

const { getAllToolDefinitions, executeAnyTool } = await import("../bridge.js");

describe("Tool Bridge", () => {
  it("getAllToolDefinitions merges built-in and MCP tools", () => {
    const all = getAllToolDefinitions();
    expect(all.length).toBe(2);
    expect(all.map((t) => t.name)).toContain("read_file");
    expect(all.map((t) => t.name)).toContain("test__echo");
  });

  it("executeAnyTool routes built-in tools correctly", async () => {
    const result = await executeAnyTool("read_file", { path: "/tmp/x" });
    expect(result.isError).toBe(false);
    expect(result.result).toBe("file contents");
  });

  it("executeAnyTool routes MCP tools correctly", async () => {
    const result = await executeAnyTool("test__echo", { text: "hi" });
    expect(result.isError).toBe(false);
    expect(result.result).toBe("echoed");
  });

  it("executeAnyTool returns error for unknown tools", async () => {
    const result = await executeAnyTool("nonexistent", {});
    expect(result.isError).toBe(true);
    expect(result.result).toContain("Unknown tool");
  });
});
