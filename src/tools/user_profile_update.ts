import type { RegisteredTool } from "../types.js";
import { readIdentityFile, writeIdentityFile } from "../memory/files.js";

export const userProfileUpdateTool: RegisteredTool = {
  definition: {
    name: "user_profile_update",
    description:
      "Propose or apply an update to the user's profile (USER.md). " +
      "First call WITHOUT confirmed=true to propose the change — present the proposal to the user and ask for approval. " +
      "Then call again WITH confirmed=true only after the user explicitly approves.",
    inputSchema: {
      type: "object",
      properties: {
        observation: {
          type: "string",
          description: "What pattern you noticed",
        },
        proposed_addition: {
          type: "string",
          description: "What to add to USER.md",
        },
        section: {
          type: "string",
          enum: ["Identity", "Preferences", "Context"],
          description: "Which section to add to",
        },
        confirmed: {
          type: "boolean",
          description: "Set to true only after the user has explicitly approved the proposal",
        },
      },
      required: ["observation", "proposed_addition", "section"],
    },
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const observation = input.observation as string;
    const proposedAddition = input.proposed_addition as string;
    const section = input.section as string;
    const confirmed = input.confirmed as boolean;

    if (!observation || !proposedAddition || !section) {
      throw new Error("Missing required parameters: observation, proposed_addition, section");
    }

    // Phase 1: Propose — return the proposal for the LLM to present
    if (!confirmed) {
      return (
        `📝 Profile Update Proposal:\n` +
        `  Observation: ${observation}\n` +
        `  Section: ## ${section}\n` +
        `  Adding: ${proposedAddition}\n\n` +
        `Ask the user to approve this change before calling again with confirmed=true.`
      );
    }

    // Phase 2: Apply — user has confirmed
    const current = await readIdentityFile("USER.md");
    const sectionHeader = `## ${section}`;
    const lines = current.split("\n");
    const sectionIdx = lines.findIndex(l => l.trim() === sectionHeader);

    if (sectionIdx === -1) {
      const updated = current.trimEnd() + `\n\n${sectionHeader}\n- ${proposedAddition}\n`;
      await writeIdentityFile("USER.md", updated);
    } else {
      let insertIdx = sectionIdx + 1;
      while (insertIdx < lines.length && !lines[insertIdx].startsWith("## ") && lines[insertIdx].trim() !== "") {
        insertIdx++;
      }
      lines.splice(insertIdx, 0, `- ${proposedAddition}`);

      const updatedContent = lines
        .join("\n")
        .replace(/Last updated:.*/, `Last updated: ${new Date().toISOString().split("T")[0]}`);
      await writeIdentityFile("USER.md", updatedContent);
    }

    return `Profile updated: added "${proposedAddition}" to ${section} section.`;
  },
};
