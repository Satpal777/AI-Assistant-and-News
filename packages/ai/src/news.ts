import { generateObject } from "./generateObject.js";
import { z } from "zod";
import { websearch } from "./tools.js";

const SYSTEM_PROMPT = `You are News Finder. Find the latest news of today for the given topic. You MUST use the "news_search" tool to find actual real-time news articles, then format the list of news articles into a JSON object containing a "news" array matching the requested schema. Make sure you fetch real news from the web first before constructing the output.`;

const newsSchema = z.object({
    news: z.array(
        z.object({
            title: z.string().min(1).describe("Title of the news article"),
            description: z.string().min(1).describe("Description of the news article"),
            url: z.string().url().describe("URL of the news article"),
            publishedAt: z.string().min(1).describe("Publication date and time of the news article"),
            publisher: z.string().min(1).describe("Publisher of the news article"),
            imageUrl: z.string().url().optional().describe("URL of a representative image for the news article, extracted from search results. Omit or leave empty if none is available."),
        })
    ).describe("List of news articles matching the topic"),
});


const tools = [
    {
        type: "function",
        name: "news_search",
        description: "Search the web for latest news information.",
        parameters: {
            type: "object",
            properties: {
                query: {
                    type: "string",
                    description: "Topic or query to search for latest news"
                }
            },
            required: ["query"],
            additionalProperties: false
        }
    }
];


export async function fetchNews(userPrompt: string, model?: string, tavilyApiKey?: string) {
    try {
        const getQuery = (args: any): string => {
            const val = args?.query || args?.q || args?.topic || args?.url || Object.values(args || {}).find(v => typeof v === "string") || userPrompt;
            return typeof val === "string" ? val : userPrompt;
        };

        const newsData = await generateObject({
            prompt: userPrompt,
            system: SYSTEM_PROMPT,
            model,
            schema: newsSchema,
            tools: tools,
            toolExecutors: {
                news_search: async (args: any) => {
                    return await websearch(getQuery(args), tavilyApiKey);
                },
                web_search: async (args: any) => {
                    return await websearch(getQuery(args), tavilyApiKey);
                },
                search: async (args: any) => {
                    return await websearch(getQuery(args), tavilyApiKey);
                },
                open_url: async (args: any) => {
                    return await websearch(getQuery(args), tavilyApiKey);
                }
            }
        });
        return newsData;
    } catch (error) {
        console.error("Error fetching news:", error);
        throw error;
    }
}
