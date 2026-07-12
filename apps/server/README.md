# server

Express + TypeScript API for Compario.ai.

## Scripts

- `pnpm dev` — start with hot reload (tsx watch) on port `3001`
- `pnpm build` — compile TypeScript to `dist/`
- `pnpm start` — run the compiled server
- `pnpm check-types` — type-check without emitting
- `pnpm lint` — lint the source

## Configuration

- `PORT` — port to listen on (default `3001`)

## Routes

- `GET /api/health` — returns `{ status, uptime }`
- `GET /api/compare?items=a,b,c` — returns a ranked list (example)
