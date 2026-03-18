import * as fs from "fs/promises";
import * as path from "path";
import type { RegisteredTool } from "../types.js";

const MAX_FILE_SIZE = 100_000; // ~100KB, roughly 25k tokens

export const readFileTool: RegisteredTool = {
  definition: {
    name: "read_file",
    description: "Read the contents of a file from disk. Returns the full text content. Use this to inspect files, read configuration, check source code, etc. For very large files, the output will be truncated.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The file path to read (relative to current working directory, or absolute)"
        }
      },
      required: ["path"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const filePath = input.path as string;
    if (!filePath) throw new Error("Missing required parameter: path");

    const resolved = path.resolve(filePath);
    const stat = await fs.stat(resolved);

    if (stat.isDirectory()) {
      throw new Error(`"${filePath}" is a directory. Use run_shell with "ls" to list directory contents.`);
    }

    if (stat.size > MAX_FILE_SIZE) {
      const content = await fs.readFile(resolved, "utf-8");
      const truncated = content.slice(0, MAX_FILE_SIZE);
      return `[File truncated — showing first ${MAX_FILE_SIZE} characters of ${stat.size}]\n\n${truncated}\n\n[... truncated]`;
    }

    return await fs.readFile(resolved, "utf-8");
  }
};
