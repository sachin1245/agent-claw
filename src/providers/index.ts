import { LLMProvider } from "./types.js";
import { GeminiProvider } from "./gemini.js";
import { AnthropicProvider } from "./anthropic.js";
import { FireworksProvider } from "./fireworks.js";

export class ProviderRegistry {
  private providers: Map<string, LLMProvider> = new Map();
  private activeProvider: string;

  constructor(defaultProvider: string) {
    // Instantiate all providers
    const allProviders: LLMProvider[] = [
      new GeminiProvider(),
      new AnthropicProvider(),
      new FireworksProvider(),
    ];

    // Register only available ones
    for (const provider of allProviders) {
      if (provider.isAvailable()) {
        this.providers.set(provider.name, provider);
      }
    }

    if (this.providers.size === 0) {
      throw new Error(
        `No LLM providers available. Set up at least one API key:\n` +
          `  GEMINI_API_KEY    — Free: https://aistudio.google.com/apikey\n` +
          `  FIREWORKS_API_KEY — $5 free: https://fireworks.ai\n` +
          `  ANTHROPIC_API_KEY — Pay-as-you-go: https://console.anthropic.com\n` +
          `Add the key to your .env file and try again.`
      );
    }

    // Use requested default, or fall back to first available
    if (this.providers.has(defaultProvider)) {
      this.activeProvider = defaultProvider;
    } else {
      this.activeProvider = this.providers.keys().next().value!;
    }
  }

  getActive(): LLMProvider {
    return this.providers.get(this.activeProvider)!;
  }

  getActiveProviderName(): string {
    return this.activeProvider;
  }

  switchTo(name: string): void {
    if (!this.providers.has(name)) {
      const available = this.listAvailable().join(", ");
      throw new Error(
        `Provider "${name}" is not available. Available: ${available}`
      );
    }
    this.activeProvider = name;
  }

  listAvailable(): string[] {
    return Array.from(this.providers.keys());
  }
}
