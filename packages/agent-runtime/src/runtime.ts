/**
 * The composition an app calls.
 *
 * One call yields a model, tools and attribution, so no app assembles the three itself. That is
 * the whole point: the estate measured five apps each re-deriving the same layers, which is how
 * model ids drifted, how tool exposure grew ungoverned, and how nothing ever emitted a cost
 * record.
 */

import {
  isStepCount,
  ToolLoopAgent,
  type LanguageModel,
  type LanguageModelCallEndEvent,
  type ToolSet,
} from 'ai';
import type { AgentRunAttribution, AgentRunScope } from '@starlight-intelligence/core';
import { resolveModel, resolveModelId, type AgentModelRoute } from './model.js';
import { loadMcpTools, mcpToolApproval, type McpServerSpec, type McpToolPolicy } from './tools.js';
import { buildAttribution, generationIdOf, tokenSplits, type GatewayGenerationInfo } from './attribution.js';

export interface AgentRuntimeOptions {
  /** Which model this surface uses. A tier or an explicit Gateway id. */
  route: AgentModelRoute;
  /**
   * A model instance to use instead of resolving one from the route.
   *
   * The route still names the model for attribution. This override exists so a caller that
   * already holds a model instance (a wrapper, a local model, a test double) can supply it
   * without the runtime resolving a second one against the Gateway.
   */
  model?: LanguageModel;
  /** Who this run is for. Required; attribution without scope is not attribution. */
  scope: AgentRunScope;
  /** MCP servers this surface may draw tools from. */
  mcp?: readonly McpServerSpec[];
  /** Which tools are exposed, and the approved baseline to detect drift against. */
  toolPolicy?: McpToolPolicy;
  /** System instructions for the agent. */
  instructions?: string;
  /** Maximum tool-calling steps. */
  maxSteps?: number;
  /**
   * Existing local tools, merged with the MCP tools.
   *
   * Typed as the AI SDK's own `ToolSet`, so an invalid tool definition is a compile error at
   * the call site rather than a failure inside the SDK at run time.
   */
  tools?: ToolSet;
  /**
   * How a generation's cost and timing are looked up.
   *
   * Defaults to the Gateway, which is what production uses. Overridable so a caller can supply
   * accounting it already holds, and so a test can exercise attribution without the network.
   */
  lookup?: (generationId: string) => Promise<GatewayGenerationInfo | undefined>;
}

/**
 * State for the run in progress.
 *
 * A runtime can be reused, so this state belongs to a RUN, not to the runtime. It is created
 * fresh when a run starts and replaced by the next run, so a second run can never inherit the
 * first run's tokens or its failure state.
 */
interface RunState {
  /** Whether a run has begun. A run that fails before its first model call still began. */
  started: boolean;
  /** Whether the run has reached a terminal state. */
  finished: boolean;
  /** Model calls made in this run. A multi-step run has more than one. */
  steps: number;
  /** Generation id of every model call that carried one, in order. */
  generationIds: string[];
  inputTokens: number;
  outputTokens: number;
  /**
   * Model calls that reported no input tokens, and no output tokens.
   *
   * Usage completeness is per dimension, so these are counted separately: a call that reported
   * input but not output must not turn the run's output count into a zero.
   */
  callsWithoutInputUsage: number;
  callsWithoutOutputUsage: number;
  outcome: AgentRunAttribution['outcome_status'];
}

function newRunState(): RunState {
  return {
    started: false,
    finished: false,
    steps: 0,
    generationIds: [],
    inputTokens: 0,
    outputTokens: 0,
    callsWithoutInputUsage: 0,
    callsWithoutOutputUsage: 0,
    outcome: 'completed',
  };
}

/**
 * Map the SDK's finish reason onto the record's terminal state.
 *
 * A run that stopped because it hit the output limit, or because a content filter fired, did
 * not complete successfully. Reporting those as `completed` would tell a ledger the run
 * finished when it did not.
 */
function outcomeForFinishReason(
  finishReason: string | undefined,
): AgentRunAttribution['outcome_status'] {
  switch (finishReason) {
    case 'abort':
    case 'aborted':
      return 'aborted';
    case 'error':
    case 'fail':
      return 'failed';
    case 'cancelled':
    case 'cancel':
      return 'cancelled';
    case 'length':
    case 'content-filter':
      return 'failed';
    default:
      return 'completed';
  }
}

/**
 * The agent this runtime owns. Typed from the real class so `run()` inherits the SDK's own
 * options and result types instead of a hand-written copy of them.
 */
type Agent = ToolLoopAgent<never, ToolSet, any, never>;

/** The options `run()` accepts: exactly what the SDK's own `generate()` accepts. */
export type AgentRunOptions = Parameters<Agent['generate']>[0];

/** The result `run()` returns: exactly what the SDK's own `generate()` returns. */
export type AgentRunOutput = Awaited<ReturnType<Agent['generate']>>;

/** One run: the model's result and the record it produced. */
export interface AgentRunResult<TResult = AgentRunOutput> {
  result: TResult;
  attribution: AgentRunAttribution;
}

/**
 * Thrown when a second run is started on a runtime that is already running one.
 *
 * Named and exported so a caller can tell "this runtime is busy" from "the model failed". It is
 * recoverable: once the run in flight settles, the runtime accepts a new run.
 */
export class AgentConcurrencyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AgentConcurrencyError';
  }
}

/**
 * Map a rejection onto the record's terminal state.
 *
 * The SDK does not report aborts to `onError`, and does not forward `onAbort` to a non-streaming
 * `generate()`, so the rejection itself is the only signal for an aborted run. Abort detection
 * follows the SDK's own rule: an error whose name is `AbortError`, `ResponseAborted` or
 * `TimeoutError`, possibly wrapped as the `cause` of a provider error.
 */
function isAbortLike(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current != null && depth < 5; depth += 1) {
    const name = (current as { name?: unknown }).name;
    if (name === 'AbortError' || name === 'ResponseAborted' || name === 'TimeoutError') {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

export interface AgentRuntime {
  /**
   * Run the agent and get the run's attribution with it.
   *
   * This is the method to call. It owns the run's lifecycle, so an aborted, failed or successful
   * run always ends in a terminal state and always leaves an attributable record, and the runtime
   * is usable again afterwards. One run at a time: a second concurrent run throws
   * `AgentConcurrencyError` immediately instead of blending two runs' state.
   *
   * A rejected run still produces its record: `run()` rethrows, and `attribution()` then reports
   * the terminal state (`aborted` for an abort, `failed` otherwise).
   */
  run(options: AgentRunOptions): Promise<AgentRunResult>;
  /**
   * The agent itself, for streaming and for SDK features `run()` does not wrap.
   *
   * Attribution and the concurrency guard are guaranteed only for runs started through `run()`.
   * This path cannot poison the runtime: a run that fails here still ends its state, and the next
   * run starts clean.
   */
  agent: Agent;
  /** The resolved model, for surfaces that need it. */
  model: LanguageModel;
  /** The Gateway model id that was resolved. */
  modelId: string;
  /** Fingerprints of the MCP tools in use, for persisting the next approved baseline. */
  toolFingerprints: Record<string, string>;
  /** True when drift detection was deliberately skipped for this runtime's MCP tools. */
  toolsUnreviewed: boolean;
  /**
   * The attribution record for the run that just finished.
   *
   * It covers every model call in the run, not only the last one, and it reports the run's
   * real terminal state.
   */
  attribution(): Promise<AgentRunAttribution>;
  /** Release MCP connections. */
  close(): Promise<void>;
}

/**
 * Build an agent runtime.
 *
 * `run()` is the method to call: it owns the run's lifecycle and returns the run's record with
 * the result. `attribution()` reads the record from the run that just finished; it is a function
 * rather than a property because the record is assembled after the run, when the gateway has
 * billed it.
 */
export async function createAgentRuntime(options: AgentRuntimeOptions): Promise<AgentRuntime> {
  const modelId = resolveModelId(options.route);
  const model = options.model ?? resolveModel(options.route);

  let toolFingerprints: Record<string, string> = {};
  const mcpTools = options.mcp
    ? await loadMcpTools(options.mcp, options.toolPolicy ?? { allowlist: [] })
    : undefined;
  if (mcpTools) toolFingerprints = mcpTools.fingerprints;

  const tools: ToolSet = {
    ...(options.tools ?? {}),
    ...(mcpTools?.tools ?? {}),
  };

  // Run state belongs to a RUN. `beginRun()` replaces it, so nothing survives from the previous
  // run: not its tokens, not its outcome, not its generation ids.
  let current: RunState = newRunState();
  // Monotonic start of the run in progress, for `latency_ms`.
  let runStartedAt = 0;
  // The record built when a run settles, so `attribution()` and `run()` cannot disagree and the
  // gateway is not asked to price the same generations twice.
  let settledRecord: AgentRunAttribution | undefined;
  // True while a run started through `run()` has not settled. Owned here because `run()` owns the
  // promise, which is the one place the runtime can see a rejection.
  let inFlight = false;

  function beginRun(): RunState {
    current = newRunState();
    current.started = true;
    settledRecord = undefined;
    runStartedAt = performance.now();
    return current;
  }

  function finish(outcome: AgentRunAttribution['outcome_status']): void {
    current.outcome = outcome;
    current.finished = true;
  }

  const agent: Agent = new ToolLoopAgent({
    model,
    ...(options.instructions ? { instructions: options.instructions } : {}),
    tools,
    stopWhen: isStepCount(options.maxSteps ?? 8),
    toolApproval: mcpToolApproval(Object.keys(mcpTools?.tools ?? {})),
    // A run is starting. `run()` has already begun it; a direct `agent.generate()` has not, so
    // this is where the raw path gets its boundary. A run that is still in flight here is a
    // second overlapping run on the raw path: its calls blend into the run already in progress,
    // which is the documented reason to use `run()`.
    onStart() {
      if (current.finished || !current.started) beginRun();
    },
    // Fires once per model call, so a multi-step run contributes one generation id per step.
    onLanguageModelCallEnd({ providerMetadata, usage }: LanguageModelCallEndEvent) {
      const generationId = generationIdOf(providerMetadata);
      // A model call without a gateway generation id cannot be priced later. It is still counted
      // as a model call, so the cost completeness check knows the run is not fully priced.
      if (generationId !== undefined) current.generationIds.push(generationId);
      current.steps += 1;
      // Per dimension, per call. One call's silence must not be read as another call's zero.
      if (usage?.inputTokens === undefined) current.callsWithoutInputUsage += 1;
      else current.inputTokens += usage.inputTokens;
      if (usage?.outputTokens === undefined) current.callsWithoutOutputUsage += 1;
      else current.outputTokens += usage.outputTokens;
    },
    // The run finished. Its finish reason is the terminal state.
    onEnd({ finishReason }: { finishReason?: string }) {
      finish(outcomeForFinishReason(finishReason));
    },
    // A step that started failed before producing a result. `generate()` reports an abort or a
    // timeout here and NOT through onError, which is why this hook is the one that makes a
    // direct `agent.generate()` abort observable.
    onStepError({ error }: { error: unknown }) {
      if (!current.finished) finish(isAbortLike(error) ? 'aborted' : 'failed');
    },
    // A non-abort failure outside a step (a bad prompt, a failed prepareCall). The SDK skips this
    // for aborts, so it only ever adds a failure the step hook did not already record.
    onError() {
      if (!current.finished) finish('failed');
    },
  });

  async function attribution(): Promise<AgentRunAttribution> {
    if (settledRecord) return settledRecord;
    // A run that failed before its first model call still happened, and the contract asks for
    // every production run. It gets a record with no cost rather than no record at all.
    if (!current.started) {
      throw new Error(
        'No completed run to attribute. Call the agent before reading attribution().',
      );
    }
    if (!current.finished) {
      throw new Error(
        'The run is still in flight. Await the run before reading attribution().',
      );
    }
    // Usage is only reported when every call reported that dimension. A partial sum presented as
    // the run's total is the defect this replaces; `buildAttribution` needs to know which
    // dimensions are complete to fall back to the gateway per dimension.
    const usage =
      current.steps > 0
        ? {
            inputTokens: current.inputTokens,
            outputTokens: current.outputTokens,
            totalTokens: current.inputTokens + current.outputTokens,
            inputTokenDetails: {
              noCacheTokens: undefined,
              cacheReadTokens: undefined,
              cacheWriteTokens: undefined,
            },
            outputTokenDetails: { textTokens: undefined, reasoningTokens: undefined },
          }
        : undefined;
    const record = await buildAttribution({
      scope: options.scope,
      model: modelId,
      ...(usage ? { usage } : {}),
      usageCoverage: {
        input: current.steps > 0 && current.callsWithoutInputUsage === 0,
        output: current.steps > 0 && current.callsWithoutOutputUsage === 0,
      },
      // Every generation in the run, so the cost is the sum of the run's steps, and how many
      // model calls there were, so a call with no id is not mistaken for a call that never ran.
      generationIds: current.generationIds,
      modelCalls: current.steps,
      latencyMs: performance.now() - runStartedAt,
      outcomeStatus: current.outcome,
      ...(options.lookup ? { lookup: options.lookup } : {}),
    });
    settledRecord = record;
    return record;
  }

  async function run(runOptions: AgentRunOptions): Promise<AgentRunResult> {
    if (inFlight) {
      throw new AgentConcurrencyError(
        'one run at a time on this runtime; create a runtime per concurrent run',
      );
    }
    beginRun();
    inFlight = true;
    try {
      const result = await agent.generate(runOptions);
      // `onEnd` already recorded the finish reason. If the SDK ended without calling it, the run
      // still ended successfully, and 'completed' is the honest state.
      if (!current.finished) finish('completed');
      return { result, attribution: await attribution() };
    } catch (error) {
      // The rejection is the authoritative end of the run. It is the only signal for an abort,
      // which the SDK deliberately excludes from every error callback.
      if (!current.finished) {
        finish(isAbortLike(error) || runOptions.abortSignal?.aborted ? 'aborted' : 'failed');
      }
      throw error;
    } finally {
      inFlight = false;
    }
  }

  return {
    run,
    agent,
    model,
    modelId,
    toolFingerprints,
    toolsUnreviewed: mcpTools?.unreviewed === true,
    attribution,
    async close(): Promise<void> {
      await mcpTools?.close();
    },
  };
}

export { tokenSplits };
export * from './model.js';
export * from './tools.js';
export * from './attribution.js';
