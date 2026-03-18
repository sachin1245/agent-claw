import * as fs from "fs/promises";
import * as path from "path";
import type { RegisteredTool } from "../types.js";

export const writeFileTool: RegisteredTool = {
  definition: {
    name: "write_file",
    description: "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Automatically creates parent directories if needed.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "The file path to write to (relative or absolute)"
        },
        content: {
          type: "string",
          description: "The content to write to the file"
        }
      },
      required: ["path", "content"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const filePath = input.path as string;
    const content = input.content as string;

    if (!filePath) throw new Error("Missing required parameter: path");
    if (content === undefined || content === null) throw new Error("Missing required parameter: content");

    const resolved = path.resolve(filePath);

    // Create parent directories if needed
    await fs.mkdir(path.dirname(resolved), { recursive: true });

    await fs.writeFile(resolved, content, "utf-8");

    const bytes = Buffer.byteLength(content, "utf-8");
    return `Successfully wrote ${bytes} bytes to ${filePath}`;
  }
};
