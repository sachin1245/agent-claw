export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool_result";
  content: string;
  // For tool results: the tool call ID and tool name
  toolUseId?: string;
  toolName?: string;
  // For assistant messages: tool calls the model made
  toolCalls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface LLMResponse {
  text: string | null;
  toolCalls: ToolCall[];
  stopReason: "end_turn" | "tool_use" | "max_tokens" | "error";
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  provider: string;
  model: string;
}

export interface AgentConfig {
  defaultProvider: string;
  systemPrompt: string;
  maxTokens: number;
  tools: ToolDefinition[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolExecutor {
  (input: Record<string, unknown>): Promise<string>;
}

export interface RegisteredTool {
  definition: ToolDefinition;
  execute: ToolExecutor;
}

export interface LogEntry {
  timestamp: string;
  level: "info" | "debug" | "warn" | "error";
  sessionId: string;
  eventType: string;
  event: Record<string, unknown>;
  context?: Record<string, unknown>;
}
