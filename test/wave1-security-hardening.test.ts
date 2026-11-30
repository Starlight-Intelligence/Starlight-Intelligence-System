import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkOperatorAuth } from "../console/src/lib/operator-auth.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const HOOK = path.join(ROOT, ".claude/hooks/mcp-health-check.cjs");

function runHookFailure(server: string, dir: string) {
  const input = JSON.stringify({
    tool_name: "mcp__demo__call",
    tool_input: { server },
    error: "HTTP 503 service unavailable",
  });
  return spawnSync(process.execPath, [HOOK], {
    input,
    encoding: "utf8",
    env: {
      ...process.env,
      CLAUDE_HOOK_EVENT_NAME: "PostToolUseFailure",
      ECC_MCP_HEALTH_STATE_PATH: path.join(dir, "state.json"),
      ECC_MCP_CONFIG_PATH: path.join(dir, "none.json"),
      ECC_MCP_RECONNECT_COMMAND: `echo {server} >> ${path.join(dir, "reconnect.log")}`,
    },
  });
}

test("mcp-health-check refuses shell metacharacters in server name", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "mcp-hc-"));
  const pwned = path.join(dir, "pwned");
  const res = runHookFailure(`x; touch ${pwned}`, dir);
  assert.equal(existsSync(pwned), false, "injected command must not run");
  assert.match(res.stderr, /unsafe characters/);
});

test("mcp-health-check still reconnects for a safe server name", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "mcp-hc-"));
  runHookFailure("demo-server_1", dir);
  assert.equal(readFileSync(path.join(dir, "reconnect.log"), "utf8").trim(), "demo-server_1");
});

test("operator auth fails closed when token env is missing", () => {
  const r = checkOperatorAuth("Bearer anything", undefined);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.status, 503);
  const empty = checkOperatorAuth("Bearer ", "");
  assert.equal(!empty.ok && empty.status, 503);
});

test("operator auth rejects missing or wrong token", () => {
  assert.equal(checkOperatorAuth(null, "s3cret").ok, false);
  assert.equal(checkOperatorAuth("Bearer wrong!", "s3cret").ok, false);
  assert.equal(checkOperatorAuth("s3cret", "s3cret").ok, false);
});

test("operator auth accepts correct bearer token", () => {
  assert.equal(checkOperatorAuth("Bearer s3cret", "s3cret").ok, true);
});

test("live cloud worker suite exits with a clear message when STARLIGHT_API_KEY is absent", () => {
  const env = { ...process.env };
  delete env.STARLIGHT_API_KEY;
  const res = spawnSync(process.execPath, [path.join(ROOT, "scripts/test-cloud-worker-live.mjs")], {
    encoding: "utf8",
    env,
    timeout: 15000,
  });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /STARLIGHT_API_KEY is not set/);
});
