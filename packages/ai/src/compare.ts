import { generateText } from "./client.js";

export interface CompareRequest {
  /** The items to compare, e.g. ["iPhone 15", "Pixel 8"]. */
  items: string[];
  /** Optional dimensions to focus on, e.g. ["price", "camera", "battery"]. */
  criteria?: string[];
}

const SYSTEM_PROMPT = `You are Compario.ai, an expert product-comparison assistant.
Compare the given items objectively and concisely. Lead with a one-line verdict,
then a short breakdown per criterion. Be specific and avoid marketing language.`;

/**
 * Produce a markdown comparison of the given items. A starting point — extend it
 * with structured output, retrieval, or streaming as the product grows.
 */
export async function compareItems({
  items,
  criteria,
}: CompareRequest): Promise<string> {
  if (items.length < 2) {
    throw new Error("compareItems needs at least two items to compare.");
  }

  const criteriaLine =
    criteria && criteria.length > 0
      ? `Focus on these criteria: ${criteria.join(", ")}.`
      : "Choose the most decision-relevant criteria yourself.";

  const prompt = `Compare the following: ${items.join(" vs ")}.\n${criteriaLine}`;

  return generateText({ prompt, system: SYSTEM_PROMPT });
}
