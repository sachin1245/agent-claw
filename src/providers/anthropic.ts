import Anthropic from "@anthropic-ai/sdk";
import { LLMProvider } from "./types.js";
import { ChatMessage, LLMResponse, ToolCall, ToolDefinition } from "../types.js";

export class AnthropicProvider implements LLMProvider {
  name = "anthropic";
  model = "claude-sonnet-4-20250514";
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  isAvailable(): boolean {
    return !!process.env.ANTHROPIC_API_KEY;
  }

  async chat(
    messages: ChatMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
    options: { maxTokens: number; stream: boolean }
  ): Promise<LLMResponse> {
    const anthropicMessages = this.convertMessages(messages);
    const anthropicTools = tools.length > 0 ? this.convertTools(tools) : undefined;

    if (options.stream) {
      return this.chatStream(anthropicMessages, systemPrompt, anthropicTools, options.maxTokens);
    } else {
      return this.chatSync(anthropicMessages, systemPrompt, anthropicTools, options.maxTokens);
    }
  }

  private async chatStream(
    messages: Anthropic.MessageParam[],
    systemPrompt: string,
    tools: Anthropic.Tool[] | undefined,
    maxTokens: number
  ): Promise<LLMResponse> {
    const params: Anthropic.MessageCreateParams = {
      model: this.model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages,
      ...(tools ? { tools } : {}),
    };

    const stream = this.client.messages.stream(params).on("text", (text) => {
      process.stdout.write(text);
    });

    const message = await stream.finalMessage();

    // Print newline after streaming
    const hasText = message.content.some((b) => b.type === "text");
    if (hasText) {
      process.stdout.write("\n");
    }

    return this.parseResponse(message);
  }

  private async chatSync(
    messages: Anthropic.MessageParam[],
    systemPrompt: string,
    tools: Anthropic.Tool[] | undefined,
    maxTokens: number
  ): Promise<LLMResponse> {
    const params: Anthropic.MessageCreateParams = {
      model: this.model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages,
      ...(tools ? { tools } : {}),
    };

    const message = await this.client.messages.create(params);
    return this.parseResponse(message as Anthropic.Message);
  }

  private parseResponse(message: Anthropic.Message): LLMResponse {
    let text: string | null = null;
    const toolCalls: ToolCall[] = [];

    for (const block of message.content) {
      if (block.type === "text") {
        text = (text ?? "") + block.text;
      } else if (block.type === "tool_use") {
        toolCalls.push({
          id: block.id,
          name: block.name,
          input: block.input as Record<string, unknown>,
        });
      }
    }

    return {
      text,
      toolCalls,
      stopReason: this.mapStopReason(message.stop_reason),
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
      provider: this.name,
      model: this.model,
    };
  }

  private convertMessages(messages: ChatMessage[]): Anthropic.MessageParam[] {
    const result: Anthropic.MessageParam[] = [];

    for (const msg of messages) {
      if (msg.role === "system") continue; // Handled via system parameter

      if (msg.role === "user") {
        result.push({ role: "user", content: msg.content });
      } else if (msg.role === "assistant") {
        const content: Anthropic.ContentBlockParam[] = [];
        if (msg.content) {
          content.push({ type: "text", text: msg.content });
        }
        if (msg.toolCalls) {
          for (const tc of msg.toolCalls) {
            content.push({
              type: "tool_use",
              id: tc.id,
              name: tc.name,
              input: tc.input,
            });
          }
        }
        result.push({
          role: "assistant",
          content: content.length > 0 ? content : msg.content,
        });
      } else if (msg.role === "tool_result") {
        result.push({
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: msg.toolUseId!,
              content: msg.content,
            },
          ],
        });
      }
    }

    return result;
  }

  private convertTools(tools: ToolDefinition[]): Anthropic.Tool[] {
    return tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Anthropic.Tool["input_schema"],
    }));
  }

  private mapStopReason(
    reason: string | null
  ): LLMResponse["stopReason"] {
    switch (reason) {
      case "end_turn":
        return "end_turn";
      case "tool_use":
        return "tool_use";
      case "max_tokens":
        return "max_tokens";
      default:
        return "end_turn";
    }
  }
}
