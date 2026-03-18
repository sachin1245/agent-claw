import type { RegisteredTool } from "../types.js";

export const webSearchTool: RegisteredTool = {
  definition: {
    name: "web_search",
    description: "Search the web for current information. Returns a list of results with titles, URLs, and snippets. Use when you need up-to-date information, facts you're unsure about, or anything beyond your training data.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The search query"
        }
      },
      required: ["query"]
    }
  },

  async execute(input: Record<string, unknown>): Promise<string> {
    const query = input.query as string;
    if (!query) throw new Error("Missing required parameter: query");

    // Try Brave Search API if key is available
    const braveKey = process.env.BRAVE_SEARCH_API_KEY;
    if (braveKey) {
      return await braveSearch(query, braveKey);
    }

    // Fallback: return a helpful message about setting up search
    return [
      `Web search for: "${query}"`,
      "",
      "No search API configured. To enable web search:",
      "1. Get a free Brave Search API key at https://brave.com/search/api/",
      "   (2,000 free queries/month)",
      "2. Add BRAVE_SEARCH_API_KEY=your-key to .env",
      "",
      "For now, I'll answer based on my training data.",
    ].join("\n");
  }
};

async function braveSearch(query: string, apiKey: string): Promise<string> {
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", "5");

  const response = await fetch(url.toString(), {
    headers: {
      "Accept": "application/json",
      "Accept-Encoding": "gzip",
      "X-Subscription-Token": apiKey
    }
  });

  if (!response.ok) {
    throw new Error(`Brave Search API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as any;
  const results = data.web?.results || [];

  if (results.length === 0) {
    return `No results found for: "${query}"`;
  }

  const formatted = results.map((r: any, i: number) =>
    `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.description || "(no description)"}`
  ).join("\n\n");

  return `Search results for: "${query}"\n\n${formatted}`;
}
