import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { GET, POST } from "../src/app/api/teammates/sandbox/route.ts";

for (const handler of [GET, POST]) {
  test(`${handler.name} returns a terminal response without inspecting the request`, async () => {
    const unreadable = new Proxy({}, {
      get() { assert.fail("A retired handler must not access the request"); },
    });
    for (const input of [unreadable, undefined]) {
      const result = await handler(input);
      assert.equal(result.status, 410);
      assert.equal(result.headers.get("cache-control"), "no-store");
      assert.deepEqual(await result.json(), { error: "sandbox_retired", available: false });
    }
  });
}

test("the public reference no longer advertises a runner", async () => {
  for (const path of ["api/docs/route.ts", "docs/teammates/TeammatesDocsClient.tsx", "docs/teammates/page.tsx"]) {
    const source = await readFile(new URL("../src/app/" + path, import.meta.url), "utf8");
    assert.doesNotMatch(source, /\/api\/teammates\/sandbox|executeSandbox|MicroVM Runner/i);
  }
});
