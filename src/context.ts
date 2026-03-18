import { ChatMessage, ToolCall } from "./types.js";

export class ConversationContext {
  private messages: ChatMessage[] = [];

  addUserMessage(content: string): void {
    this.messages.push({ role: "user", content });
  }

  addAssistantMessage(content: string, toolCalls?: ToolCall[]): void {
    this.messages.push({ role: "assistant", content, toolCalls });
  }

  addToolResult(id: string, name: string, result: string): void {
    this.messages.push({ role: "tool_result", content: result, toolUseId: id, toolName: name });
  }

  getMessages(): ChatMessage[] {
    return [...this.messages];
  }

  getMessageCount(): number {
    return this.messages.length;
  }

  clear(): void {
    this.messages = [];
  }
}
