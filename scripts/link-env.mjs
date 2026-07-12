// Symlinks the root .env into each app so every workspace shares one env file.
// Falls back to copying when the OS/user can't create symlinks (e.g. Windows
// without Developer Mode). Re-run any time: `pnpm env:link`.
import {
  copyFileSync,
  existsSync,
  lstatSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, ".env");

// Apps that should see the root env. Web reads .env at build time; the server
// reads it at runtime via dotenv.
const targets = ["apps/server/.env", "apps/web/.env"];

if (!existsSync(source)) {
  console.error("Missing .env at repo root. Copy .env.example to .env first.");
  process.exit(1);
}

for (const rel of targets) {
  const link = resolve(root, rel);
  if (existsSync(link) || isSymlink(link)) {
    rmSync(link, { force: true });
  }
  const target = relative(dirname(link), source);
  try {
    symlinkSync(target, link, "file");
    console.log(`linked  ${rel} -> ${target}`);
  } catch (err) {
    copyFileSync(source, link);
    console.log(`copied  ${rel} (symlink unavailable: ${err.code})`);
  }
}

function isSymlink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}
