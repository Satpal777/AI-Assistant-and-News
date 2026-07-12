import OpenAI from "openai";

let client: OpenAI | undefined;

/**
 * Lazily-created OpenAI client. Reads `OPENAI_API_KEY` from the environment,
 * so importing this module never requires a key — only calling the API does.
 */
export function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({
      baseURL:"https://ollama.com/v1",
      apiKey: process.env.OPENAI_API_KEY ?? "",
    });
  }
  return client;
}

/** Default model. Override per call, or globally via `OPENAI_MODEL`. */
export const DEFAULT_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o";

export interface GenerateTextOptions {
  /** The user prompt. */
  prompt: string;
  /** Optional system prompt to steer tone and behaviour. */
  system?: string;
  /** Optional model override. Defaults to `DEFAULT_MODEL`. */
  model?: string;
}

/**
 * One-shot text completion. This is the primitive most other helpers build on —
 * write your AI logic here or in sibling modules and export it from `index.ts`.
 */
export async function generateText({
  prompt,
  system,
  model = DEFAULT_MODEL,
}: GenerateTextOptions): Promise<string> {
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt },
  ];
  if (system) {
    messages.unshift({ role: "system", content: system });
  }

  console.log(messages, model);

  const completion = await getClient().chat.completions.create({
    model,
    messages,
  });

  return completion.choices[0]?.message?.content ?? "";
}
