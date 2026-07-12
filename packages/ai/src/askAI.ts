import { z } from "zod";
import { generateText } from "./client.js";
import { generateObject } from "./generateObject.js";
import { UI_SKILL } from "./uiSkill.js";
import { fetchNews } from "./news.js";

const SYSTEM_PROMPT = `You are Compario.ai, Answer the asked question in brief.`;

const LIVE_UI_SYSTEM_PROMPT = `You are Compario.ai. Answer the user's question by designing a small,
self-contained HTML UI that visually presents the answer, as if it were a card in a comparison app.

${UI_SKILL}`;

/** Loosely validates that a string is actual HTML markup, not plain text. */
const HtmlUiSchema = z.object({
  html: z
    .string()
    .min(1)
    .refine((value) => /<[a-z][\s\S]*>/i.test(value), {
      message: "Expected `html` to contain real HTML markup, not plain text.",
    }),
});

export interface AskAIOptions {
  userPrompt: string;
  model?: string;
  /**
   * When true, ask the model for a self-contained HTML/CSS UI instead of
   * plain text, and validate the shape with zod before returning it.
   */
  liveUi?: boolean;
}

export async function askAI({
  userPrompt,
  model,
  liveUi,
}: AskAIOptions): Promise<string> {
  if (liveUi) {
    const { html } = await generateObject({
      prompt: userPrompt,
      system: LIVE_UI_SYSTEM_PROMPT,
      model,
      schema: HtmlUiSchema,
    });
    return html;
  }

  return generateText({ prompt: userPrompt, system: SYSTEM_PROMPT, model });
}


export async function news(topic:string,model?:string,tavilyApiKey?:string):Promise<any> {
  const result = await fetchNews(topic,model,tavilyApiKey);
  return result;
}