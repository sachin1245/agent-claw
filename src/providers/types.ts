import { ChatMessage, LLMResponse, ToolDefinition } from "../types.js";

export interface LLMProvider {
  name: string;
  model: string;
  isAvailable(): boolean;

  // Optional: providers with multiple models expose these
  listModels?(): string[];
  setModel?(alias: string): void;

  chat(
    messages: ChatMessage[],
    systemPrompt: string,
    tools: ToolDefinition[],
    options: {
      maxTokens: number;
      stream: boolean;
    }
  ): Promise<LLMResponse>;
}
