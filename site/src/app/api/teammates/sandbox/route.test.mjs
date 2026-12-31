/**
 * The site has no isolated runner, so this route must never run what it is sent.
 * Run: node --import ./scripts/test/register.mjs --test src/app/api/teammates/sandbox/route.test.mjs
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { GET, POST } from "./route.ts";

const post = (body) =>
  POST(
    new Request("http://localhost/api/teammates/sandbox", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

const scripts = {
  javascript: (file) => `require("node:fs").writeFileSync(${JSON.stringify(file)}, "ran")`,
  bash: (file) => `echo ran > '${file}'`,
};

for (const [language, script] of Object.entries(scripts)) {
  for (const provider of ["microvm", "local"]) {
    test(`POST never runs submitted ${language} (provider ${provider})`, async () => {
      const dir = mkdtempSync(join(tmpdir(), "sandbox-route-"));
      try {
        const marker = join(dir, "marker");
        const response = await post({ code: script(marker), language, provider });
        assert.equal(existsSync(marker), false, "the submitted code ran on this machine");
        assert.equal(response.status, 503);
        const body = await response.json();
        assert.equal(body.success, false);
        assert.equal(body.providerUsed, "none");
        assert.match(body.output, /turned off/);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
}

test("GET offers no runner", async () => {
  const body = await (await GET()).json();
  assert.equal(body.status, "disabled");
  assert.deepEqual(body.supportedProviders, []);
  assert.deepEqual(body.supportedLanguages, []);
});

test("no page or API route can start a process on the web server", () => {
  const app = fileURLToPath(new URL("../../../", import.meta.url));
  const offenders = readdirSync(app, { recursive: true })
    .filter((file) => /\.[cm]?[jt]sx?$/.test(file) && !/\.test\./.test(file))
    .filter((file) => /["'](node:)?(child_process|vm|worker_threads)["']/.test(readFileSync(join(app, file), "utf8")));
  assert.deepEqual(offenders, []);
});
