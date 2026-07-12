import { askAI, news } from "./askAI.js";

/** Standard, consistent shape for a single model's result. */
export interface ModelAnswer {
  model: string;
  ok: boolean;
  /** How `answer` should be rendered: as plain text, or as an HTML/CSS UI. */
  format?: "text" | "html";
  answer?: string;
  error?: string;
}

export interface QueryModelsOptions {
  /** The prompt sent to every model. */
  prompt: string;
  /** The models to query in parallel. */
  models: string[];
  /**
   * When true, ask every model for a validated, self-contained HTML/CSS UI
   * instead of plain text — the response's `answer` field will contain HTML.
   */
  liveUi?: boolean;
}

/**
 * Ask the same prompt across multiple models in parallel, normalizing
 * successes and failures into one consistent per-model shape.
 */
export async function queryModels({
  prompt,
  models,
  liveUi,
}: QueryModelsOptions): Promise<ModelAnswer[]> {
  return Promise.all(
    models.map(async (model): Promise<ModelAnswer> => {
      try {
        const answer = await askAI({ userPrompt: prompt, model, liveUi });
        return { model, ok: true, format: liveUi ? "html" : "text", answer };
      } catch (err) {
        return {
          model,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );
}

export async function queryNews({
  topic,
  models,
  tavilyApiKey,
}: { topic: string; models: string[]; tavilyApiKey?: string }): Promise<ModelAnswer[]> {
  return Promise.all(
    models.map(async (model): Promise<ModelAnswer> => {
      try {
        if (!topic || topic.trim().length === 0) {
          throw new Error("Topic must be a non-empty string.");
        }
        if (!model || model.trim().length === 0) {
          throw new Error("Model must be a non-empty string.");
        }

        const answer = await news(topic, model, tavilyApiKey);
        return { model, ok: true, answer };
      } catch (err) {
        return {
          model,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );
}
