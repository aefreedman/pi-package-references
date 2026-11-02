import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager } from "@earendil-works/pi-coding-agent";
import { getModel } from "@earendil-works/pi-ai/compat";
import { AssistantMessageEventStream } from "@earendil-works/pi-ai";

// Runs against either the built checkout or an independently installed tarball.
export async function checkHost(packageRoot, temporaryRoot) {
  const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const installed = JSON.parse(await readFile(new URL("../package.json", import.meta.resolve("@earendil-works/pi-coding-agent")), "utf8"));
  assert.equal(installed.version, manifest.devDependencies["@earendil-works/pi-coding-agent"]);
  for (const name of ["@earendil-works/pi-ai", "@earendil-works/pi-tui"]) {
    const dependency = JSON.parse(await readFile(new URL("../package.json", import.meta.resolve(name)), "utf8"));
    assert.equal(dependency.version, manifest.devDependencies[name]);
  }
  const api = await import(pathToFileURL(path.join(packageRoot, "dist/index.js")).href);
  const owner = path.join(temporaryRoot, "owner");
  await mkdir(path.join(owner, "references"), { recursive: true });
  await writeFile(path.join(owner, "package.json"), JSON.stringify({ name: "@fixture/host-owner", version: "1.0.0" }));
  await writeFile(path.join(owner, "references/guide.md"), "first\nsecond\nthird");
  const scope = SessionManager.inMemory(temporaryRoot);
  await api.registerPackageReferenceOwnerV1(scope, {
    contractVersion: 1, packageName: "@fixture/host-owner", packageVersion: "1.0.0", packageRoot: owner,
    registeredBy: "extensions/index.ts", publicMounts: [{ prefix: "references/", directory: "references", extensions: [".md"] }],
  });
  const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
  const dispatched = [];
  const loader = new DefaultResourceLoader({
    cwd: temporaryRoot, agentDir: path.join(temporaryRoot, "agent"), settingsManager,
    additionalExtensionPaths: [path.join(packageRoot, "extensions/index.ts")],
    noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true,
    extensionFactories: [(pi) => pi.on("tool_call", (event) => { dispatched.push(structuredClone(event.input)); })],
  });
  await loader.reload();
  assert.deepEqual(loader.getExtensions().errors, []);
  const runtime = await ModelRuntime.create({ authPath: path.join(temporaryRoot, "auth.json"), modelsPath: null, refreshOnCreate: false });
  await runtime.setRuntimeApiKey("openai", "synthetic-not-a-real-key");
  const { session } = await createAgentSession({ cwd: temporaryRoot, agentDir: path.join(temporaryRoot, "agent"),
    resourceLoader: loader, settingsManager, sessionManager: scope, modelRuntime: runtime,
    model: getModel("openai", "gpt-4o"), thinkingLevel: "off", noTools: "builtin" });
  try {
    assert.deepEqual(session.getActiveToolNames(), ["read_package_reference"]);
    let input;
    let call = 0;
    session.agent.streamFunction = () => {
      const stream = new AssistantMessageEventStream();
      const message = { role: "assistant", api: "openai-completions", provider: "fixture", model: "fixture",
        timestamp: Date.now(), content: call++ % 2 === 0 ? [{ type: "toolCall", id: `call-${call}`, name: "read_package_reference", arguments: input }] : [{ type: "text", text: "done" }],
        stopReason: call % 2 === 1 ? "toolUse" : "stop", usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } };
      stream.push({ type: "done", reason: message.stopReason, message });
      stream.end();
      return stream;
    };
    const base = { packageName: "@fixture/host-owner", path: "references/guide.md" };
    async function run(args, reachesExecute, expected) {
      input = args;
      const before = dispatched.length;
      await session.prompt("synthetic host call");
      const result = session.messages.filter((m) => m.role === "toolResult").at(-1);
      assert.ok(result, "host must finalize a tool result");
      assert.equal(dispatched.length - before, reachesExecute ? 1 : 0, JSON.stringify(args));
      assert.match(result.content.map((c) => c.text ?? "").join("\n"), expected);
      return result;
    }
    assert.equal((await run(base, true, /first\nsecond\nthird/)).isError, false);
    assert.equal((await run({ ...base, offset: "2", limit: "1" }, true, /^second$/)).isError, false);
    assert.deepEqual(dispatched.at(-1), { ...base, offset: 2, limit: 1 });
    await run({ ...base, offset: null, limit: null }, true, /first\nsecond\nthird/);
    assert.deepEqual(dispatched.at(-1), base);
    // Pi's documented loose integer conversion truncates fractions and accepts boolean strings.
    await run({ ...base, offset: 1.5, limit: "1" }, true, /^first$/);
    assert.deepEqual(dispatched.at(-1), { ...base, offset: 1, limit: 1 });
    await run({ ...base, limit: "false" }, true, /^$/);
    assert.deepEqual(dispatched.at(-1), { ...base, limit: 0 });
    for (const args of [{ path: base.path }, { ...base, limit: -1 }, { ...base, offset: 0 }, { ...base, limit: "invalid" }, { ...base, path: [base.path] }]) {
      assert.equal((await run(args, false, /./)).isError, true);
    }
    for (const [patch, code] of [[{ path: "../private.md" }, "invalid_resource_path"], [{ path: "/private.md" }, "invalid_resource_path"], [{ path: "private.md" }, "resource_not_public"], [{ packageName: "@fixture/missing" }, "package_missing"], [{ limit: Number.MAX_SAFE_INTEGER + 1 }, "invalid_resource_path"]]) {
      const result = await run({ ...base, ...patch }, true, new RegExp(code));
      assert.equal(result.isError, true);
      assert.equal(JSON.stringify(result).includes(owner), false);
    }
    return installed.version;
  } finally { session.dispose(); }
}
