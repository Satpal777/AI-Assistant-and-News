# Compario.ai

AI-powered comparison platform, structured as a [Turborepo](https://turborepo.dev) monorepo.

## What's inside

### Apps

- `web`: a [Next.js](https://nextjs.org/) front end (port `3000`)
- `server`: an [Express](https://expressjs.com/) + TypeScript API (port `3001`)

### Packages

- `@repo/ai`: shared AI logic (OpenAI SDK), consumed by the server
- `@repo/ui`: shared React component library
- `@repo/eslint-config`: shared ESLint configurations
- `@repo/typescript-config`: shared `tsconfig.json` bases

Everything is 100% [TypeScript](https://www.typescriptlang.org/).

## Getting started

Install dependencies (uses [pnpm](https://pnpm.io)):

```sh
pnpm install
```

Run every app in dev mode:

```sh
pnpm dev
```

Then open the web app at [http://localhost:3000](http://localhost:3000). It reports
the status of the API server, which runs at [http://localhost:3001](http://localhost:3001).

Run a single app:

```sh
pnpm dev --filter=web
pnpm dev --filter=server
```

## Common tasks

```sh
pnpm build         # build all apps and packages
pnpm lint          # lint everything
pnpm check-types   # type-check everything
pnpm format        # format with Prettier
```

## Environment

There is **one** `.env` at the repo root; each app gets it via a symlink.

```sh
cp .env.example .env   # then fill in the values
pnpm env:link          # symlink the root .env into apps/server and apps/web
```

`pnpm env:link` re-creates the symlinks any time (and falls back to copying on
systems without symlink permission). The server loads its `.env` via `dotenv`;
the web app reads it at build time (Next.js).

| Variable | Used by | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` | `@repo/ai` (server) | — |
| `OPENAI_MODEL` | `@repo/ai` (server) | `gpt-4o` |
| `PORT` | server | `3001` |
| `NEXT_PUBLIC_SERVER_URL` | web | `http://localhost:3001` |
