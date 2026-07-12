import { tavily } from "@tavily/core";

export function websearch(query: string, apiKey?: string) {
  const client = apiKey ? tavily({ apiKey }) : tavily({ apiKey: process.env.TAVILY_API_KEY });
  return client.search(query, { includeImages: true });
}

