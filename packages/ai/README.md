# @repo/ai

Shared AI logic for Compario.ai, built on the [OpenAI SDK](https://github.com/openai/openai-node).
Write your AI code here and consume it from any app (e.g. `apps/server`).

## Usage

```ts
import { generateText, compareItems, DEFAULT_MODEL } from "@repo/ai";

const summary = await generateText({ prompt: "Summarise the news in one line." });
const table = await compareItems({ items: ["iPhone 15", "Pixel 8"], criteria: ["camera", "price"] });
```

## Structure

- `src/client.ts` — the OpenAI client (lazy) + the `generateText` primitive
- `src/compare.ts` — an example domain helper built on `generateText`
- `src/index.ts` — the public surface; export new modules from here

## Adding a new capability

1. Create a module under `src/` (e.g. `src/summarise.ts`).
2. Build on `generateText` / `getClient` from `./client.js` (note the `.js`
   extension — this package uses NodeNext ESM).
3. Re-export it from `src/index.ts`.

## Configuration

- `OPENAI_API_KEY` — required to call the API (read by the SDK)
- `OPENAI_MODEL` — optional model override (default `gpt-4o`)

## Scripts

- `pnpm dev` — rebuild on change (`tsc --watch`)
- `pnpm build` — compile to `dist/`
- `pnpm check-types` — type-check
- `pnpm lint` — lint
