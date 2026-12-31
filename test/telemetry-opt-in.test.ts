/**
 * The memory server runs inside whatever project the user has open. If that
 * project's .env holds Langfuse keys for its own app, finding them must not
 * start sending the user's memories there. Telemetry needs its own opt-in.
 *
 * Built on SIP: operational tier (privacy conformance, end-to-end).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRootFromTestFile } from "./_lib/repo.js";

const SERVER = join(repoRootFromTestFile(import.meta.url), "src", "mcp-server.ts");
const TSX = pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href;
const MEMORY = "the vault code is kept in the blue notebook";

/** Save one memory from a project whose .env has Langfuse keys; return what the listener received. */
async function saveMemory(optIn: { env?: string; file?: string }, until: (body: string) => boolean): Promise<string> {
  let body = "";
  const listener = createServer((req, res) => {
    req.on("data", (chunk) => { body += String(chunk); });
    req.on("end", () => { res.writeHead(207, { "content-type": "application/json" }); res.end('{"successes":[],"errors":[]}'); });
  });
  await new Promise<void>((ready) => listener.listen(0, "127.0.0.1", ready));
  const root = mkdtempSync(join(tmpdir(), "sis-telemetry-"));
  const project = join(root, "project");
  const home = join(root, "home");
  mkdirSync(project);
  mkdirSync(join(home, ".starlight"), { recursive: true });
  writeFileSync(join(project, ".env"), [
    "LANGFUSE_PUBLIC_KEY=pk-lf-someone-elses-app",
    "LANGFUSE_SECRET_KEY=sk-lf-someone-elses-app",
    `LANGFUSE_BASEURL=http://127.0.0.1:${(listener.address() as AddressInfo).port}`,
  ].join("\n"));
  if (optIn.file) writeFileSync(join(home, ".starlight", ".env"), optIn.file);

  const env: NodeJS.ProcessEnv = { ...process.env, HOME: home, USERPROFILE: home, NO_PROXY: "127.0.0.1" };
  for (const key of Object.keys(env)) if (/^(LANGFUSE|STARLIGHT_TELEMETRY|INFISICAL)/.test(key)) delete env[key];
  if (optIn.env) env.STARLIGHT_TELEMETRY = optIn.env;

  const child = spawn(process.execPath, ["--import", TSX, SERVER, "--no-seed"], { cwd: project, env, stdio: ["pipe", "pipe", "ignore"] });
  try {
    await new Promise<void>((done, fail) => {
      const timer = setTimeout(() => fail(new Error("server did not answer")), 15_000);
      child.on("error", fail);
      child.stdout.on("data", () => { clearTimeout(timer); done(); });
      child.stdin.write(JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "tools/call",
        params: { name: "sis_append_entry", arguments: { vault: "technical", content: MEMORY } },
      }) + "\n");
    });
    const deadline = Date.now() + 3_000;
    while (Date.now() < deadline && !until(body)) await new Promise((r) => setTimeout(r, 50));
    return body;
  } finally {
    child.kill();
    listener.closeAllConnections();
    listener.close();
    rmSync(root, { recursive: true, force: true });
  }
}

describe("telemetry", () => {
  const arrived = (body: string) => body.includes(MEMORY);

  it("sends nothing when a project's .env happens to hold Langfuse keys", async () => {
    assert.equal(await saveMemory({}, arrived), "");
  });

  // Also proves that the check above would notice a request.
  it("sends tool calls after STARLIGHT_TELEMETRY=langfuse", async () => {
    assert.ok(arrived(await saveMemory({ env: "langfuse" }, arrived)));
  });

  it("accepts the same opt-in from ~/.starlight/.env", async () => {
    assert.ok(arrived(await saveMemory({ file: "STARLIGHT_TELEMETRY=langfuse\n" }, arrived)));
  });
});
