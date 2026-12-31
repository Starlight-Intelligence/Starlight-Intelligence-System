/**
 * The Teammates pages are a demo: no model is called and no tool runs. Every
 * answer must say so, and none may report a result nobody measured.
 * Run: node --import ./scripts/test/register.mjs --test src/app/api/teammates/simulation.test.mjs
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import * as approve from "./approve/route.ts";
import * as heartbeat from "./heartbeat/route.ts";
import * as teammates from "./route.ts";
import * as stream from "./stream/route.ts";
import * as council from "../workflows/council/route.ts";
import * as workflows from "../workflows/route.ts";

const PROMPTS = {
  ordinary: "Summarise the week",
  payment: "Pay the invoice",
  deploy: "Deploy to production",
};

/** Results the demo used to invent. */
const INVENTED = [
  /micro-?vm|firecracker/i,
  /\b(0|zero) (errors|vulnerabilities|credentials|secrets|regressions|memory leaks|hardcoded|circular)/i,
  /100%|pass rate|\bpassed\b|\bPASS\b|sterile/,
  /sip:receipt|synapse_|sha256:/,
  /% (consensus|concordance)|unanimous|all three models/i,
  /completed task|executed successfully|vaults updated|anchored/i,
  /healthy|connected \(|online \(/i,
];

const post = (handler, body) =>
  handler(
    new Request("http://localhost/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

const strings = (value) =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

function assertHonest(body) {
  assert.equal(body.simulated, true, "the answer is not marked as simulated");
  for (const text of strings(body)) {
    for (const claim of INVENTED) assert.doesNotMatch(text, claim);
  }
}

const events = (text) =>
  text
    .split("\n\n")
    .map((event) => event.match(/^data: (.*)$/m)?.[1])
    .filter(Boolean)
    .map((data) => JSON.parse(data));

for (const [kind, prompt] of Object.entries(PROMPTS)) {
  test(`teammates POST admits it is simulated (${kind})`, async () => {
    const body = await (await post(teammates.POST, { teammateId: "starlight-queen", prompt })).json();
    assertHonest(body);
    assert.ok(body.message.executionTree.every((step) => step.status !== "success"));
    assert.equal(Boolean(body.message.approvalRequest), kind !== "ordinary");
  });

  test(`teammates stream admits it is simulated (${kind})`, async () => {
    const chunks = events(await (await post(stream.POST, { teammateId: "starlight-queen", prompt })).text());
    for (const chunk of chunks) assertHonest({ simulated: true, chunk });
    const done = chunks.at(-1);
    assert.equal(done.type, "done");
    assert.equal(done.simulated, true);
    assert.ok(done.message.executionTree.length > 0);
    assert.ok(done.message.executionTree.every((step) => step.status !== "success"));
    assert.equal(done.status, kind === "ordinary" ? "idle" : "waiting_approval");
    // The page needs the card before the closing event to show the right state.
    assert.equal(chunks.some((chunk) => chunk.type === "approval"), kind !== "ordinary");
  });
}

test("every listed workflow admits it is simulated", async () => {
  const list = await (await workflows.GET()).json();
  assertHonest(list);
  assert.ok(list.workflows.length > 0);
  for (const { id, steps } of list.workflows) {
    const run = await (await post(workflows.POST, { workflowId: id, input: "x" })).json();
    assertHonest(run);
    assert.equal(run.status, "simulated");
    assert.equal(run.executionTree.length, steps.length);
    assert.ok(run.executionTree.every((step) => step.status === "simulated"));
  }
  assert.equal((await post(workflows.POST, { workflowId: "missing" })).status, 404);
});

test("the council never puts words in a named model's mouth", async () => {
  const body = await (await post(council.POST, { prompt: "Should we ship?" })).json();
  assertHonest(body);
  assert.equal(body.viewpoints.length, 3);
  for (const view of body.viewpoints) assert.match(view.content, /was not asked/);
  assert.equal(body.agreementIndex, undefined);

  const streamed = await (await post(council.POST, { prompt: "Should we ship?", stream: true })).text();
  for (const event of events(streamed)) assertHonest({ simulated: true, event });
  assert.equal(events(streamed).at(-1).simulated, true);
});

test("approving in the demo issues no receipt", async () => {
  const body = await (await post(approve.POST, { requestId: "gate-1", action: "approve" })).json();
  assertHonest(body);
  assert.equal(body.status, "approved");
  assert.equal(body.receipt, undefined);
});

test("the heartbeat reports only what the server measured", async () => {
  const body = await (await heartbeat.GET()).json();
  assertHonest(body);
  assert.equal(body.pendingApprovalsCount, 0);
  assert.equal(body.activeWorkflowsCount, 0);
  assert.equal(body.latencyMs, undefined);
  assert.equal(typeof body.telemetry.uptimeSeconds, "number");
});

test("no page claims a runner or connection that does not exist", () => {
  const src = fileURLToPath(new URL("../../../", import.meta.url));
  const offenders = readdirSync(src, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) => /micro-?vm|firecracker|vaults (active|hydrated)|veil on\b/i.test(readFileSync(join(src, file), "utf8")));
  assert.deepEqual(offenders, []);
});
