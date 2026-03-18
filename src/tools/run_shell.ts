import { exec } from "child_process";
import { promisify } from "util";
import type { RegisteredTool } from "../types.js";

const execAsync = promisify(exec);

const TIMEOUT_MS = 30_000;     // 30 second timeout
const MAX_OUTPUT = 50_000;      // Truncate output at ~50KB

export const runShellTool: RegisteredTool = {
  definition: {
    name: "run_shell",
    description: "Execute a shell command and return its output (stdout + stderr). Has a 30-second timeout. Use for: listing files, running scripts, checking system info, git operations, installing packages, etc. Be careful with destructive commands.",
    inputSchema: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The shell command to execute (runs in bash/sh)"
        }
      },
      required: ["command"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const command = input.command as string;
    if (!command) throw new Error("Missing required parameter: command");

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: TIMEOUT_MS,
        maxBuffer: 1024 * 1024,  // 1MB buffer
        shell: "/bin/bash"
      });

      let output = "";
      if (stdout) output += stdout;
      if (stderr) output += (output ? "\n\n[stderr]:\n" : "") + stderr;

      if (!output.trim()) {
        output = "(command completed with no output)";
      }

      // Truncate if too long
      if (output.length > MAX_OUTPUT) {
        output = output.slice(0, MAX_OUTPUT) + `\n\n[... output truncated at ${MAX_OUTPUT} characters]`;
      }

      return output;
    } catch (error: any) {
      // exec errors include exit codes and partial output
      if (error.killed) {
        throw new Error(`Command timed out after ${TIMEOUT_MS / 1000} seconds`);
      }

      let msg = `Command exited with code ${error.code || "unknown"}`;
      if (error.stdout) msg += `\n\n[stdout]:\n${error.stdout.slice(0, MAX_OUTPUT)}`;
      if (error.stderr) msg += `\n\n[stderr]:\n${error.stderr.slice(0, MAX_OUTPUT)}`;
      return msg;  // Return as result, not thrown error — let LLM see the output
    }
  }
};
