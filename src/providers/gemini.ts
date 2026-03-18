import { GoogleGenAI } from "@google/genai";
import { LLMProvider } from "./types.js";
import { ChatMessage, LLMResponse, ToolCall, ToolDefinition } from "../types.js";

export class GeminiProvider implements LLMProvider {
  name = "gemini";
  model = "gemini-2.5-flash";
  private client: GoogleGenAI;

  constructor() {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  }

  isAvailable(): boolean {
    return !!process.env.GEMINI_API_KEY;
  }

  async chat(
    messages: ChatMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
    options: { maxTokens: number; stream: boolean }
  ): Promise<LLMResponse> {
    const geminiMessages = this.convertMessages(messages);
    const geminiTools = tools.length > 0 ? this.convertTools(tools) : undefined;

    const config: Record<string, unknown> = {
      systemInstruction: systemPrompt,
      maxOutputTokens: options.maxTokens,
    };
    if (geminiTools) {
      config.tools = geminiTools;
    }

    if (options.stream) {
      return this.chatStream(geminiMessages, config);
    } else {
      return this.chatSync(geminiMessages, config);
    }
  }

  private async chatStream(
    contents: unknown[],
    config: Record<string, unknown>
  ): Promise<LLMResponse> {
    const response = await this.client.models.generateContentStream({
      model: this.model,
      contents: contents as any,
      config: config as any,
    });

    let fullText = "";
    const toolCalls: ToolCall[] = [];
    let usageMetadata: any = null;
    let finishReason: string | undefined;

    for await (const chunk of response) {
      // Extract text from parts directly — chunk.text returns a warning
      // string when the chunk contains functionCall parts instead of text
      const parts = chunk.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if ((part as any).text) {
          const text = (part as any).text as string;
          process.stdout.write(text);
          fullText += text;
        }
      }

      // Check for function calls in this chunk
      if (chunk.functionCalls) {
        for (const fc of chunk.functionCalls) {
          toolCalls.push({
            id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name: fc.name!,
            input: (fc.args as Record<string, unknown>) ?? {},
          });
        }
      }

      // Capture usage metadata (typically on the last chunk)
      if (chunk.usageMetadata) {
        usageMetadata = chunk.usageMetadata;
      }

      // Capture finish reason from candidates
      if (chunk.candidates?.[0]?.finishReason) {
        finishReason = chunk.candidates[0].finishReason;
      }
    }

    // Print newline after streaming
    if (fullText) {
      process.stdout.write("\n");
    }

    return {
      text: fullText || null,
      toolCalls,
      stopReason: this.mapFinishReason(finishReason, toolCalls),
      usage: {
        inputTokens: usageMetadata?.promptTokenCount ?? 0,
        outputTokens: usageMetadata?.candidatesTokenCount ?? 0,
      },
      provider: this.name,
      model: this.model,
    };
  }

  private async chatSync(
    contents: unknown[],
    config: Record<string, unknown>
  ): Promise<LLMResponse> {
    const response = await this.client.models.generateContent({
      model: this.model,
      contents: contents as any,
      config: config as any,
    });

    // Extract text from parts directly — response.text returns a warning
    // string when the response contains functionCall parts
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const textParts = parts.filter((p: any) => p.text).map((p: any) => p.text as string);
    const text = textParts.length > 0 ? textParts.join("") : null;
    const toolCalls: ToolCall[] = [];

    if (response.functionCalls) {
      for (const fc of response.functionCalls) {
        toolCalls.push({
          id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          name: fc.name!,
          input: (fc.args as Record<string, unknown>) ?? {},
        });
      }
    }

    const finishReason = response.candidates?.[0]?.finishReason;
    const usageMetadata = response.usageMetadata;

    return {
      text,
      toolCalls,
      stopReason: this.mapFinishReason(finishReason, toolCalls),
      usage: {
        inputTokens: usageMetadata?.promptTokenCount ?? 0,
        outputTokens: usageMetadata?.candidatesTokenCount ?? 0,
      },
      provider: this.name,
      model: this.model,
    };
  }

  private convertMessages(messages: ChatMessage[]): unknown[] {
    const geminiMessages: unknown[] = [];

    for (const msg of messages) {
      if (msg.role === "system") continue; // Handled via systemInstruction

      if (msg.role === "user") {
        geminiMessages.push({
          role: "user",
          parts: [{ text: msg.content }],
        });
      } else if (msg.role === "assistant") {
        const parts: unknown[] = [];
        // Add text part if present
        if (msg.content) {
          parts.push({ text: msg.content });
        }
        // Add function call parts if the model made tool calls
        if (msg.toolCalls) {
          for (const tc of msg.toolCalls) {
            parts.push({
              functionCall: { name: tc.name, args: tc.input },
            });
          }
        }
        if (parts.length > 0) {
          geminiMessages.push({ role: "model", parts });
        }
      } else if (msg.role === "tool_result") {
        // Batch consecutive tool_results into a single user turn
        const last = geminiMessages[geminiMessages.length - 1] as any;
        const frPart = {
          functionResponse: {
            name: msg.toolName ?? msg.toolUseId ?? "unknown",
            response: { result: msg.content },
          },
        };
        if (last?.role === "user" && last.parts?.[0]?.functionResponse) {
          // Append to existing functionResponse turn
          last.parts.push(frPart);
        } else {
          geminiMessages.push({ role: "user", parts: [frPart] });
        }
      }
    }

    return geminiMessages;
  }

  private convertTools(
    tools: ToolDefinition[]
  ): Array<{ functionDeclarations: unknown[] }> {
    return [
      {
        functionDeclarations: tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.inputSchema,
        })),
      },
    ];
  }

  private mapFinishReason(
    reason: string | undefined,
    toolCalls: ToolCall[]
  ): LLMResponse["stopReason"] {
    if (toolCalls.length > 0) return "tool_use";
    switch (reason) {
      case "STOP":
        return "end_turn";
      case "MAX_TOKENS":
        return "max_tokens";
      default:
        return "end_turn";
    }
  }
}
