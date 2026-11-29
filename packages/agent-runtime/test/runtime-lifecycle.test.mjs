import test from 'node:test';
import assert from 'node:assert/strict';
import { MockLanguageModelV4 } from 'ai/test';
import { tool } from 'ai';
import { z } from 'zod';
import { AgentConcurrencyError, createAgentRuntime } from '../dist/index.js';

const scope = {
  brand_id: 'brand_starlight_intelligence',
  product_id: 'product_gencreator',
  agent_id: 'agent_studio',
  workflow_id: 'workflow_plan_week',
};

/** A gateway generation record, as `gateway.getGenerationInfo` returns it. */
function pricedGeneration(id, totalCost, generationTime = 100) {
  return {
    id,
    totalCost,
    generationTime,
    // Time to first token. Distinct from generationTime on purpose, so a record that reads the
    // wrong field is visible in a test.
    latency: 40,
    promptTokens: 10,
    completionTokens: 5,
    model: 'anthropic/claude-sonnet-5.5',
    providerName: 'anthropic',
  };
}

/**
 * A model that answers with text and reports the given token counts.
 *
 * The usage shape is the provider-level V4 shape: nested totals, not flat counts. A flat
 * `{ inputTokens: 11 }` is silently ignored by the SDK, which would make every token assertion
 * below pass against zero.
 */
function mockModel(text, usage) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: 'stop' },
      usage: usage ?? { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
      warnings: [],
    }),
  });
}

/** A model that always fails. */
function failingModel(message = 'provider exploded') {
  return new MockLanguageModelV4({
    doGenerate: async () => {
      throw new Error(message);
    },
  });
}

/**
 * The provider-level usage shape.
 *
 * The SDK dereferences `usage.inputTokens.total`, so a call that reports nothing must still
 * return the objects with `total: undefined`. An absent `usage` object throws inside the SDK
 * before the runtime ever sees it, which is why "no usage" is expressed this way.
 */
function providerUsage(inputTokens, outputTokens) {
  return { inputTokens: { total: inputTokens }, outputTokens: { total: outputTokens } };
}

/**
 * Two model calls in one run: a tool call, then the answer.
 *
 * Usage and generation metadata are per call, which is what makes "the SDK reported usage for
 * one call only" and "one call produced no generation id" expressible at all.
 */
function twoStepModel({ first = {}, second = {} }) {
  let turn = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      turn += 1;
      if (turn === 1) {
        return {
          content: [
            {
              type: 'tool-call',
              toolCallId: 'c1',
              toolName: 'lookup',
              // Provider-level V4 requires the tool input as a JSON-encoded STRING. An object
              // here is an invalid tool call: the SDK records a parse error, the tool never runs,
              // and a test that only counts tokens cannot tell the difference.
              input: JSON.stringify({ q: 'x' }),
            },
          ],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          // Always present: the SDK dereferences it, and `total: undefined` is how a provider
          // reports "no usage for this call".
          usage: first.usage ?? providerUsage(),
          ...(first.generationId
            ? { providerMetadata: { gateway: { generationId: first.generationId } } }
            : {}),
          warnings: [],
        };
      }
      return {
        content: [{ type: 'text', text: 'done' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: second.usage ?? providerUsage(),
        ...(second.generationId
          ? { providerMetadata: { gateway: { generationId: second.generationId } } }
          : {}),
        warnings: [],
      };
    },
  });
}

const lookupTool = {
  lookup: tool({
    description: 'look something up',
    inputSchema: z.object({ q: z.string() }),
    execute: async () => 'ok',
  }),
};

const route = { kind: 'frontier', tier: 'balanced' };

test('a runtime that has not run has no attribution to report', async () => {
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: mockModel('unused'),
  });
  await assert.rejects(() => runtime.attribution(), /No completed run to attribute/);
});

test('a completed run produces all eleven required dimensions', async () => {
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: mockModel('done', { inputTokens: { total: 11 }, outputTokens: { total: 7 } }),
  });
  const result = await runtime.agent.generate({ prompt: 'hello' });
  assert.equal(result.text, 'done');

  const record = await runtime.attribution();
  for (const key of [
    'brand_id',
    'product_id',
    'agent_id',
    'workflow_id',
    'provider',
    'model',
    'input_tokens',
    'output_tokens',
    'estimated_cost',
    'latency_ms',
    'outcome_status',
  ]) {
    assert.ok(key in record, `missing required dimension: ${key}`);
  }
  assert.equal(record.input_tokens, 11);
  assert.equal(record.output_tokens, 7);
  assert.equal(record.outcome_status, 'completed');
});

test('a second run does not inherit the first run tokens', async () => {
  // The runtime is reusable. The second run's record must describe the SECOND run, not the sum
  // of both. A runtime that accumulated across runs would report 10 input tokens here.
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: mockModel('done', { inputTokens: { total: 5 }, outputTokens: { total: 3 } }),
  });

  await runtime.agent.generate({ prompt: 'first' });
  const first = await runtime.attribution();
  assert.equal(first.input_tokens, 5);

  await runtime.agent.generate({ prompt: 'second' });
  const second = await runtime.attribution();
  assert.equal(second.input_tokens, 5, 'the second run must not add the first run tokens');
  assert.equal(second.output_tokens, 3);
});

test('a failed run is not reported as completed', async () => {
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: failingModel(),
  });
  await assert.rejects(() => runtime.agent.generate({ prompt: 'boom' }));
  const record = await runtime.attribution();
  assert.equal(record.outcome_status, 'failed');
});

test('a run that fails before its first model call still produces a record', async () => {
  // The contract asks for every production run. A provider that never answered still ran, and
  // it gets a failed record rather than no record at all.
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: failingModel(),
  });
  await assert.rejects(() => runtime.agent.generate({ prompt: 'boom' }));
  const record = await runtime.attribution();
  assert.equal(record.outcome_status, 'failed');
  assert.equal(record.cost_known, false);
});

test('a successful run after a failed one is not reported as failed', async () => {
  // The failure state must not survive into the next run. A runtime that kept the previous
  // run's outcome would report 'failed' here.
  let attempt = 0;
  const flaky = new MockLanguageModelV4({
    doGenerate: async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('provider exploded');
      return {
        content: [{ type: 'text', text: 'recovered' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: { total: 4 }, outputTokens: { total: 2 } },
        warnings: [],
      };
    },
  });

  const runtime = await createAgentRuntime({ route, scope, model: flaky });
  await assert.rejects(() => runtime.agent.generate({ prompt: 'boom' }));
  assert.equal((await runtime.attribution()).outcome_status, 'failed');

  await runtime.agent.generate({ prompt: 'again' });
  const second = await runtime.attribution();
  assert.equal(second.outcome_status, 'completed');
  assert.equal(second.input_tokens, 4);
});

test('a multi-step run accumulates every step and reports one outcome', async () => {
  // Two model calls in one run. The record must cover both steps, not just the last one.
  let executed = 0;
  let toolResultReachedTheModel = false;
  let turn = 0;
  const toolCalling = new MockLanguageModelV4({
    doGenerate: async options => {
      turn += 1;
      if (turn === 1) {
        return {
          content: [
            {
              type: 'tool-call',
              toolCallId: 'c1',
              toolName: 'lookup',
              input: JSON.stringify({ q: 'x' }),
            },
          ],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage: providerUsage(10, 2),
          warnings: [],
        };
      }
      // The second call sees the first call's tool output in its prompt. That is the only
      // evidence that the tool actually RAN: a blocked or invalid tool call still produces two
      // model calls with the same token totals.
      toolResultReachedTheModel = JSON.stringify(options.prompt ?? []).includes('"ok"');
      return {
        content: [{ type: 'text', text: 'done' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: providerUsage(20, 5),
        warnings: [],
      };
    },
  });

  const runtime = await createAgentRuntime({
    route,
    scope,
    model: toolCalling,
    tools: {
      lookup: tool({
        description: 'look something up',
        inputSchema: z.object({ q: z.string() }),
        execute: async () => {
          executed += 1;
          return 'ok';
        },
      }),
    },
  });

  const { result } = await runtime.run({ prompt: 'hi' });
  assert.equal(executed, 1, 'the tool must actually execute');
  assert.ok(toolResultReachedTheModel, 'the tool result must reach the model');
  assert.equal(result.text, 'done');

  const record = await runtime.attribution();
  assert.equal(record.input_tokens, 30, 'both steps token counts are summed');
  assert.equal(record.output_tokens, 7);
  assert.equal(record.outcome_status, 'completed');
  assert.equal(record.input_tokens_known, true);
  assert.equal(record.output_tokens_known, true);
});

test('an aborted run is recorded as aborted, and the runtime is usable again', async () => {
  // The SDK does not call `onError` for an abort, and does not forward `onAbort` to a
  // non-streaming `generate()`. Without the rejection itself being observed, the run never
  // reaches a terminal state: attribution reports "still in flight" for the rest of the
  // runtime's life.
  let started;
  const startedPromise = new Promise(resolve => {
    started = resolve;
  });
  const model = new MockLanguageModelV4({
    doGenerate: async options => {
      if (!options.abortSignal) {
        return {
          content: [{ type: 'text', text: 'answered' }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage: providerUsage(3, 2),
          warnings: [],
        };
      }
      started();
      await new Promise((_resolve, reject) => {
        options.abortSignal.addEventListener(
          'abort',
          () => reject(options.abortSignal.reason ?? new Error('aborted')),
          { once: true },
        );
      });
    },
  });

  const runtime = await createAgentRuntime({ route, scope, model });
  const controller = new AbortController();
  const pending = runtime.run({ prompt: 'hi', abortSignal: controller.signal });
  await startedPromise;
  controller.abort();

  await assert.rejects(pending);

  const aborted = await runtime.attribution();
  assert.equal(aborted.outcome_status, 'aborted');

  // The abort must not disqualify the runtime. Starting another run is the operation that used
  // to poison attribution permanently.
  const second = await runtime.run({ prompt: 'again' });
  assert.equal(second.attribution.outcome_status, 'completed');
  assert.equal((await runtime.attribution()).outcome_status, 'completed');
});

test('an aborted direct agent.generate() does not leave the runtime unattributable', async () => {
  // The raw agent is still exposed for streaming. `run()` cannot see that promise, so the
  // terminal state has to come from the SDK's step-error hook instead. The raw path is not
  // guaranteed the concurrency guard, but it must not poison the runtime.
  let started;
  const startedPromise = new Promise(resolve => {
    started = resolve;
  });
  const model = new MockLanguageModelV4({
    doGenerate: async options => {
      if (!options.abortSignal) {
        return {
          content: [{ type: 'text', text: 'answered' }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage: providerUsage(3, 2),
          warnings: [],
        };
      }
      started();
      await new Promise((_resolve, reject) => {
        options.abortSignal.addEventListener(
          'abort',
          () => reject(options.abortSignal.reason ?? new Error('aborted')),
          { once: true },
        );
      });
    },
  });

  const runtime = await createAgentRuntime({ route, scope, model });
  const controller = new AbortController();
  const pending = runtime.agent.generate({ prompt: 'hi', abortSignal: controller.signal });
  await startedPromise;
  controller.abort();
  await assert.rejects(pending);

  assert.equal((await runtime.attribution()).outcome_status, 'aborted');

  await runtime.agent.generate({ prompt: 'again' });
  assert.equal((await runtime.attribution()).outcome_status, 'completed');
});

test('a second concurrent run is refused by name, and the refusal is recoverable', async () => {
  // Two runs on one runtime interleave their model calls, so neither can be attributed. The
  // runtime fails fast instead of blending them, and recovers once the run in flight settles.
  let release;
  const released = new Promise(resolve => {
    release = resolve;
  });
  let entered;
  const enteredPromise = new Promise(resolve => {
    entered = resolve;
  });
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      entered();
      await released;
      return {
        content: [{ type: 'text', text: 'done' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: providerUsage(4, 2),
        warnings: [],
      };
    },
  });

  const runtime = await createAgentRuntime({ route, scope, model });
  const first = runtime.run({ prompt: 'first' });
  await enteredPromise;

  await assert.rejects(
    () => runtime.run({ prompt: 'second' }),
    error =>
      error instanceof AgentConcurrencyError &&
      /one run at a time on this runtime/.test(error.message),
  );

  release();
  const settled = await first;
  assert.equal(settled.attribution.outcome_status, 'completed');

  // Recoverable: the guard is state for the run in flight, not a latch.
  const after = await runtime.run({ prompt: 'third' });
  assert.equal(after.attribution.outcome_status, 'completed');
});

test('a model call with no generation id makes the run cost unknown', async () => {
  // Two completed model calls, only the first carrying a gateway generation id. The second
  // cannot be priced, so the run's cost is unknown: the first call's 0.10 is not the run's cost.
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: twoStepModel({
      first: { usage: providerUsage(10, 5), generationId: 'gen_a' },
      second: { usage: providerUsage(10, 5) },
    }),
    tools: lookupTool,
    lookup: async id => (id === 'gen_a' ? pricedGeneration(id, 0.1) : undefined),
  });

  const { attribution: record } = await runtime.run({ prompt: 'hi' });
  assert.equal(record.estimated_cost, 0, 'a partial figure must not be presented as the cost');
  assert.equal(record.cost_known, false, 'two calls priced once is not a known cost');
});

test('SDK usage from one call does not stand in for the run totals', async () => {
  // The gateway priced both calls at 10 input / 5 output each. The SDK reported usage for the
  // first call only, so its 10 / 5 is a partial sum, not the run's total.
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: twoStepModel({
      first: { usage: providerUsage(10, 5), generationId: 'gen_a' },
      second: { generationId: 'gen_b' },
    }),
    tools: lookupTool,
    lookup: async id => pricedGeneration(id, 0.1),
  });

  const { attribution: record } = await runtime.run({ prompt: 'hi' });
  assert.equal(record.input_tokens, 20, 'the complete input total comes from the gateway');
  assert.equal(record.output_tokens, 10, 'the complete output total comes from the gateway');
  assert.equal(record.input_tokens_known, true);
  assert.equal(record.output_tokens_known, true);
  assert.equal(record.cost_known, true, 'both calls were priced');
});

test('a call that reported input but no output does not zero the output fallback', async () => {
  // Usage completeness is per dimension. The SDK covered input for both calls and output for
  // one, so input comes from the SDK (20) and output from the gateway (5 + 5).
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: twoStepModel({
      first: { usage: providerUsage(10, 5), generationId: 'gen_a' },
      second: { usage: providerUsage(10, undefined), generationId: 'gen_b' },
    }),
    tools: lookupTool,
    lookup: async id => pricedGeneration(id, 0.1),
  });

  const { attribution: record } = await runtime.run({ prompt: 'hi' });
  assert.equal(record.input_tokens, 20);
  assert.equal(record.input_tokens_known, true);
  assert.equal(record.output_tokens, 10, 'a reported input must not imply a known output of 0');
  assert.equal(record.output_tokens_known, true);
});

test('latency_ms measures the run, including the tool it executed', async () => {
  // The gateway's generation times here total 2 ms. The run spends 120 ms inside a tool. A
  // record that sums generation times reports 2 ms for a run that took at least 120 ms, which
  // is why `latency_ms` is elapsed run time and not model time.
  const runtime = await createAgentRuntime({
    route,
    scope,
    model: twoStepModel({
      first: { usage: providerUsage(10, 5), generationId: 'gen_a' },
      second: { usage: providerUsage(10, 5), generationId: 'gen_b' },
    }),
    tools: {
      lookup: tool({
        description: 'slow lookup',
        inputSchema: z.object({ q: z.string() }),
        execute: async () => {
          await new Promise(resolve => setTimeout(resolve, 120));
          return 'ok';
        },
      }),
    },
    lookup: async id => pricedGeneration(id, 0.1, 1),
  });

  const { attribution: record } = await runtime.run({ prompt: 'hi' });
  assert.ok(
    record.latency_ms >= 100,
    `expected the run's elapsed time, got ${record.latency_ms}ms`,
  );
});

test('attribution cannot be read while a run is still in flight', async () => {
  // Reading mid-run would report a partial record as if it were the run's result.
  //
  // The model signals when it is reached, which proves the run has actually STARTED (onStart
  // has fired) without depending on how many microtask ticks the SDK happens to take.
  let inModel;
  const modelCalled = new Promise(resolve => {
    inModel = resolve;
  });
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      inModel();
      await modelCalled;
      return {
        content: [{ type: 'text', text: 'done' }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
        warnings: [],
      };
    },
  });

  const runtime = await createAgentRuntime({ route, scope, model });
  const pending = runtime.agent.generate({ prompt: 'hi' });
  await modelCalled;

  await assert.rejects(() => runtime.attribution(), /still in flight/);
  await pending;
  await runtime.attribution();
});
