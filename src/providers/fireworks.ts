import OpenAI from "openai";
import { LLMProvider } from "./types.js";
import { ChatMessage, LLMResponse, ToolCall, ToolDefinition } from "../types.js";

// Models available on Fireworks.ai (serverless)
export const FIREWORKS_MODELS: Record<string, string> = {
  "deepseek-v3.2": "accounts/fireworks/models/deepseek-v3p2",
  "deepseek-v3.1": "accounts/fireworks/models/deepseek-v3p1",
  "kimi-k2":       "accounts/fireworks/models/kimi-k2-instruct-0905",
  "kimi-k2.5":     "accounts/fireworks/models/kimi-k2p5",
  "glm-5":         "accounts/fireworks/models/glm-5",
  "glm-4":         "accounts/fireworks/models/glm-4p7",
  "gpt-oss-120b":  "accounts/fireworks/models/gpt-oss-120b",
  "cogito-671b":   "accounts/cogito/models/cogito-671b-v2-p1",
  "mixtral-8x22b": "accounts/fireworks/models/mixtral-8x22b-instruct",
};

export class FireworksProvider implements LLMProvider {
  name = "fireworks";
  model = "accounts/fireworks/models/deepseek-v3p2";
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.FIREWORKS_API_KEY!,
      baseURL: "https://api.fireworks.ai/inference/v1",
    });
  }

  isAvailable(): boolean {
    return !!process.env.FIREWORKS_API_KEY;
  }

  listModels(): string[] {
    return Object.keys(FIREWORKS_MODELS);
  }

  setModel(alias: string): void {
    const modelId = FIREWORKS_MODELS[alias];
    if (!modelId) {
      const available = Object.keys(FIREWORKS_MODELS).join(", ");
      throw new Error(`Unknown model "${alias}". Available: ${available}`);
    }
    this.model = modelId;
  }

  async chat(
    messages: ChatMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
    options: { maxTokens: number; stream: boolean }
  ): Promise<LLMResponse> {
    const openaiMessages = this.convertMessages(messages, systemPrompt);
    const openaiTools = tools.length > 0 ? this.convertTools(tools) : undefined;

    if (options.stream) {
      return this.chatStream(openaiMessages, openaiTools, options.maxTokens);
    } else {
      return this.chatSync(openaiMessages, openaiTools, options.maxTokens);
    }
  }

  private async chatStream(
    messages: OpenAI.ChatCompletionMessageParam[],
    tools: OpenAI.ChatCompletionTool[] | undefined,
    maxTokens: number
  ): Promise<LLMResponse> {
    const params: OpenAI.ChatCompletionCreateParamsStreaming = {
      model: this.model,
      max_tokens: maxTokens,
      messages,
      stream: true,
      ...(tools ? { tools } : {}),
    };

    const stream = await this.client.chat.completions.create(params);

    let fullText = "";
    const toolCallMap = new Map<number, { id: string; name: string; args: string }>();
    let finishReason: string | null = null;
    let usage: { prompt_tokens?: number; completion_tokens?: number } = {};

    for await (const chunk of stream) {
      const choice = chunk.choices[0];
      if (!choice) continue;

      // Accumulate text
      if (choice.delta?.content) {
        process.stdout.write(choice.delta.content);
        fullText += choice.delta.content;
      }

      // Accumulate tool calls
      if (choice.delta?.tool_calls) {
        for (const tc of choice.delta.tool_calls) {
          const existing = toolCallMap.get(tc.index);
          if (existing) {
            if (tc.function?.arguments) {
              existing.args += tc.function.arguments;
            }
          } else {
            toolCallMap.set(tc.index, {
              id: tc.id ?? `call_${Date.now()}`,
              name: tc.function?.name ?? "unknown",
              args: tc.function?.arguments ?? "",
            });
          }
        }
      }

      if (choice.finish_reason) {
        finishReason = choice.finish_reason;
      }

      // Some providers include usage in the final chunk
      if (chunk.usage) {
        usage = chunk.usage;
      }
    }

    if (fullText) {
      process.stdout.write("\n");
    }

    const toolCalls = this.parseToolCalls(toolCallMap);

    return {
      text: fullText || null,
      toolCalls,
      stopReason: this.mapFinishReason(finishReason, toolCalls),
      usage: {
        inputTokens: usage.prompt_tokens ?? 0,
        outputTokens: usage.completion_tokens ?? 0,
      },
      provider: this.name,
      model: this.model,
    };
  }

  private async chatSync(
    messages: OpenAI.ChatCompletionMessageParam[],
    tools: OpenAI.ChatCompletionTool[] | undefined,
    maxTokens: number
  ): Promise<LLMResponse> {
    const params: OpenAI.ChatCompletionCreateParamsNonStreaming = {
      model: this.model,
      max_tokens: maxTokens,
      messages,
      ...(tools ? { tools } : {}),
    };

    const response = await this.client.chat.completions.create(params);
    const choice = response.choices[0];

    const text = choice?.message?.content ?? null;
    const toolCalls: ToolCall[] = [];

    if (choice?.message?.tool_calls) {
      for (const tc of choice.message.tool_calls) {
        if (tc.type === "function") {
          toolCalls.push({
            id: tc.id,
            name: tc.function.name,
            input: JSON.parse(tc.function.arguments || "{}"),
          });
        }
      }
    }

    return {
      text,
      toolCalls,
      stopReason: this.mapFinishReason(choice?.finish_reason ?? null, toolCalls),
      usage: {
        inputTokens: response.usage?.prompt_tokens ?? 0,
        outputTokens: response.usage?.completion_tokens ?? 0,
      },
      provider: this.name,
      model: this.model,
    };
  }

  private convertMessages(
    messages: ChatMessage[],
    systemPrompt: string
  ): OpenAI.ChatCompletionMessageParam[] {
    const result: OpenAI.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
    ];

    for (const msg of messages) {
      if (msg.role === "system") continue;

      if (msg.role === "user") {
        result.push({ role: "user", content: msg.content });
      } else if (msg.role === "assistant") {
        const assistantMsg: OpenAI.ChatCompletionAssistantMessageParam = {
          role: "assistant",
          content: msg.content || null,
        };
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          assistantMsg.tool_calls = msg.toolCalls.map((tc) => ({
            id: tc.id,
            type: "function" as const,
            function: { name: tc.name, arguments: JSON.stringify(tc.input) },
          }));
        }
        result.push(assistantMsg);
      } else if (msg.role === "tool_result") {
        result.push({
          role: "tool",
          tool_call_id: msg.toolUseId!,
          content: msg.content,
        });
      }
    }

    return result;
  }

  private convertTools(tools: ToolDefinition[]): OpenAI.ChatCompletionTool[] {
    return tools.map((t) => ({
      type: "function" as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));
  }

  private parseToolCalls(
    map: Map<number, { id: string; name: string; args: string }>
  ): ToolCall[] {
    return Array.from(map.values()).map((tc) => ({
      id: tc.id,
      name: tc.name,
      input: JSON.parse(tc.args || "{}"),
    }));
  }

  private mapFinishReason(
    reason: string | null,
    toolCalls: ToolCall[]
  ): LLMResponse["stopReason"] {
    if (toolCalls.length > 0) return "tool_use";
    switch (reason) {
      case "stop":
        return "end_turn";
      case "length":
        return "max_tokens";
      case "tool_calls":
        return "tool_use";
      default:
        return "end_turn";
    }
  }
}
