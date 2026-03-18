import { GoogleGenAI } from "@google/genai";

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set — embeddings disabled");
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

export async function embed(text: string): Promise<number[]> {
  const ai = getClient();
  const result = await ai.models.embedContent({
    model: "text-embedding-004",
    contents: text,
  });

  if (!result.embeddings || result.embeddings.length === 0) {
    throw new Error("No embeddings returned from Gemini API");
  }

  return result.embeddings[0].values!;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const results: number[][] = [];
  for (const text of texts) {
    results.push(await embed(text));
  }
  return results;
}

export function isEmbeddingAvailable(): boolean {
  return !!process.env.GEMINI_API_KEY;
}
