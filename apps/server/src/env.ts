import { config } from "dotenv";

// Load the app's .env (a symlink to the repo-root .env — run `pnpm env:link`).
// Imported first in index.ts so process.env is populated before any other
// module (e.g. @repo/ai) reads it.
config();
