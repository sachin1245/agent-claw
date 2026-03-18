import type { RegisteredTool } from "../types.js";
import { readVaultNote, isObsidianConfigured } from "../memory/obsidian.js";

export const obsidianReadTool: RegisteredTool = {
  definition: {
    name: "obsidian_read",
    description:
      "Read a note from the Obsidian vault by name. Searches recursively if the note isn't in the root folder.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Note name (without .md extension)",
        },
      },
      required: ["name"],
    },
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    if (!isObsidianConfigured()) {
      return "Obsidian is not configured. Set OBSIDIAN_VAULT_PATH in .env to enable.";
    }

    const name = input.name as string;
    if (!name) throw new Error("Missing required parameter: name");

    const content = await readVaultNote(name);
    if (content === null) {
      return `Note "${name}" not found in the Obsidian vault.`;
    }
    return content;
  },
};
