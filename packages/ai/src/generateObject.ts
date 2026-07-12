import type OpenAI from "openai";
import { z } from "zod";
import { getClient, DEFAULT_MODEL } from "./client.js";

export interface GenerateObjectOptions<Schema extends z.ZodType> {
  /** The user prompt. */
  prompt: string;
  /** Optional system prompt to steer tone and behaviour. */
  system?: string;
  /** Optional model override. Defaults to `DEFAULT_MODEL`. */
  model?: string;
  /** Zod schema the model's output must conform to. */
  schema: Schema;

  /** Optional tools to provide to the model. */
  tools?: any;
  /** Optional tool execution functions. Map of tool name to function. */
  toolExecutors?: Record<string, (args: any) => Promise<any>>;
}

/**
 * Structured-output completion: asks the model for JSON matching `schema`,
 * then validates and parses the response with zod.
 *
 * Not every OpenAI-compatible backend honours the strict
 * `response_format: "json_schema"` mode (several ignore it outright). This
 * uses the more broadly-supported `json_object` mode, embeds the schema in
 * the prompt so the model knows the exact shape to produce, and defensively
 * strips a markdown code fence before parsing — some models wrap JSON in
 * ```json fences even in `json_object` mode.
 */
export async function generateObject<Schema extends z.ZodType>({
  prompt,
  system,
  model = DEFAULT_MODEL,
  schema,
  tools,
  toolExecutors
}: GenerateObjectOptions<Schema>): Promise<z.infer<Schema>> {
  const schemaInstruction = `Respond with ONLY a single JSON object (no markdown, no code fences, no commentary) matching this JSON Schema:\n${JSON.stringify(z.toJSONSchema(schema))}`;

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: system ? `${system}\n\n${schemaInstruction}` : schemaInstruction,
    },
    { role: "user", content: prompt },
  ];

  let completion = await getClient().chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages,
    tools
  });

  let message = completion.choices[0]?.message;

  // Execute tool calls if requested by the model
  while (message?.tool_calls && message.tool_calls.length > 0) {
    messages.push({
      role: "assistant",
      content: message.content ?? null,
      tool_calls: message.tool_calls,
    });

    for (const toolCall of message.tool_calls) {
      if (toolCall.type === "function") {
        const name = toolCall.function.name;
        let args: any = {};
        try {
          args = JSON.parse(toolCall.function.arguments);
        } catch {
          // If arguments JSON parsing fails, pass an empty object
        }

        const executor = toolExecutors?.[name];
        let result: any;
        if (!executor) {
          result = { error: `Tool '${name}' is not supported. Please use the available tools.` };
          console.warn(`No executor found for tool: ${name}`);
        } else {
          try {
            result = await executor(args);
          } catch (err) {
            result = { error: `Failed to execute tool '${name}': ${err instanceof Error ? err.message : String(err)}` };
            console.error(`Error executing tool ${name}:`, err);
          }
        }

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: typeof result === "string" ? result : JSON.stringify(result),
        });
      }
    }


    completion = await getClient().chat.completions.create({
      model,
      response_format: { type: "json_object" },
      messages,
      tools
    });

    message = completion.choices[0]?.message;
  }

  const content = message?.content;
  if (!content) {
    throw new Error("Model did not return any content.");
  }

  let json: unknown;
  try {
    json = JSON.parse(stripCodeFence(content));
  } catch {
    throw new Error(`Model response was not valid JSON: ${content.slice(0, 200)}`);
  }

  return schema.parse(json);
}

function stripCodeFence(content: string): string {
  const match = content.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match?.[1] ?? content.trim();
}

