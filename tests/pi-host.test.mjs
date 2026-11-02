import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkHost } from "./pi-host.mjs";

test("built extension loads and validates through the pinned Pi host", { timeout: 60000 }, async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "reference-host-"));
  try { await checkHost(fileURLToPath(new URL("..", import.meta.url)), root); }
  finally { await rm(root, { recursive: true, force: true }); }
});
