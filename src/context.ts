import { ChatMessage } from "./types.js";

export class ConversationContext {
  private messages: ChatMessage[] = [];

  addUserMessage(content: string): void {
    this.messages.push({ role: "user", content });
  }

  addAssistantMessage(content: string): void {
    this.messages.push({ role: "assistant", content });
  }

  addToolResult(id: string, result: string): void {
    this.messages.push({ role: "tool_result", content: result, toolUseId: id });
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
