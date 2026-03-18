import type { RegisteredTool } from "../types.js";
import { writeVaultNote, isObsidianConfigured } from "../memory/obsidian.js";

export const obsidianWriteTool: RegisteredTool = {
  definition: {
    name: "obsidian_write",
    description:
      "Write a note to the Obsidian vault. Creates linked notes with [[wikilinks]] and #tags. Notes are saved in the AI-Agent subfolder by default.",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Note title (becomes the filename)",
        },
        content: {
          type: "string",
          description: "Markdown content (can include [[wikilinks]] and #tags)",
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Tags for categorization (without # prefix)",
        },
      },
      required: ["title", "content"],
    },
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    if (!isObsidianConfigured()) {
      return "Obsidian is not configured. Set OBSIDIAN_VAULT_PATH in .env to enable.";
    }

    const title = input.title as string;
    const content = input.content as string;
    const tags = (input.tags as string[]) || [];

    if (!title) throw new Error("Missing required parameter: title");
    if (!content) throw new Error("Missing required parameter: content");

    const now = new Date().toISOString();
    const tagList = tags.length > 0 ? `\ntags: [${tags.join(", ")}]` : "";
    const frontmatter = `---\ncreated: ${now}${tagList}\n---\n\n`;
    const tagFooter = tags.length > 0 ? `\n\n${tags.map(t => `#${t}`).join(" ")}` : "";

    const fullContent = frontmatter + content + tagFooter + "\n";
    const savedPath = await writeVaultNote(title, fullContent);

    return `Note saved to Obsidian: ${savedPath}`;
  },
};
