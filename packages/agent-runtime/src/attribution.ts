/**
 * Run attribution: the layer the registry requires and nothing in the estate implemented.
 *
 * `architecture_observability_and_cost_contract` requires `brand_id`, `product_id`, `agent_id`,
 * `workflow_id`, `provider`, `model`, `input_tokens`, `output_tokens`, `estimated_cost`,
 * `latency_ms` and `outcome_status` on every production agent run.
 *
 * Cost and latency come from the Vercel AI Gateway's own accounting for the generation, not from
 * a price table maintained here. A price table goes stale the day a vendor changes pricing and
 * then quietly reports the wrong number, which is worse than reporting nothing.
 */

import { gateway, type LanguageModelUsage } from 'ai';
import {
  redactAttribution,
  validateAttribution,
  type AgentRunAttribution,
  type AgentRunScope,
} from '@starlight-intelligence/core';

/**
 * The Gateway's own generation record.
 *
 * Taken from the SDK's own signature rather than re-declared here, so a field this module reads
 * cannot drift from the field the Gateway actually returns.
 */
export type GatewayGenerationInfo = Awaited<ReturnType<typeof gateway.getGenerationInfo>>;

/** The slice of gateway metadata that carries the generation id. */
interface GatewayMetadata {
  generationId?: string;
}

export interface AttributionInput {
  scope: AgentRunScope;
  model: string;
  /** Token usage summed across every model call in the run, when the SDK reported it. */
  usage?: LanguageModelUsage;
  /**
   * Which token dimensions the SDK reported for EVERY model call.
   *
   * A run's total is complete per dimension, not per run: the SDK can report input tokens for
   * every step and output tokens for only some of them. Absent means "assume the supplied `usage`
   * covers the whole run", which is what a caller who computed it themselves is asserting.
   */
  usageCoverage?: { input: boolean; output: boolean };
  /**
   * Every generation id in the run, in order. A multi-step run has one per model call, and the
   * run's cost is the SUM of their costs, not the last one's.
   */
  generationIds?: readonly string[];
  /**
   * How many model calls the run made.
   *
   * This is what completeness is measured against, NOT the number of captured generation ids: a
   * model call that produced no gateway generation id cannot be priced, and the run's cost is then
   * unknown even though every id that was captured can be looked up. Defaults to the number of
   * generation ids, which is correct only for a caller that captured one id per call.
   */
  modelCalls?: number;
  /**
   * The run's measured wall-clock duration in milliseconds.
   *
   * When absent, `latency_ms` falls back to the sum of the gateway's `generationTime`, which is
   * model time only. A runtime that times the run passes its own measurement here.
   */
  latencyMs?: number;
  outcomeStatus: AgentRunAttribution['outcome_status'];
  /**
   * How a generation's cost is looked up.
   *
   * Defaults to the Gateway. Overridable so a caller (or a test) can supply the accounting it
   * already holds, or a lookup that fails, without this module reaching the network.
   */
  lookup?: (generationId: string) => Promise<GatewayGenerationInfo | undefined>;
}

export class AttributionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AttributionError';
  }
}

/**
 * Resolve the generation id from provider metadata.
 *
 * The gateway stamps it on the first content chunk of a stream, so it can be captured before a
 * stream is interrupted and the run becomes unattributable.
 */
export function generationIdOf(providerMetadata: unknown): string | undefined {
  const gatewayMeta = (providerMetadata as { gateway?: GatewayMetadata } | undefined)?.gateway;
  return gatewayMeta?.generationId;
}

/**
 * Fetch cost and latency for a generation from the gateway.
 *
 * Returns `undefined` rather than throwing when the generation cannot be looked up: a run that
 * happened still happened, and a missing cost must not erase the rest of the record.
 *
 * The failure is REPORTED, not absorbed. Gateway usage ingestion is asynchronous and Vercel
 * documents retrying lookup 404s, so "not found yet" is a normal transient state rather than a
 * proof the generation was free. `buildAttribution` therefore marks the record as uncosted
 * instead of substituting a zero that is indistinguishable from a genuinely free generation.
 */
export async function fetchGenerationInfo(
  generationId: string,
): Promise<GatewayGenerationInfo | undefined> {
  try {
    return await gateway.getGenerationInfo({ id: generationId });
  } catch {
    return undefined;
  }
}

/**
 * Build the attribution record for a run.
 *
 * Token counts come from the SDK's own usage when that usage covers every model call for the
 * dimension, and otherwise from the gateway's per-generation accounting. Cost comes only from the
 * gateway. Latency is the measured run duration when the caller supplies one, and the sum of the
 * gateway's generation times otherwise.
 *
 * A multi-step run has one generation per model call. The run's cost is the SUM of their costs:
 * taking the last one alone understates the run, and a run whose steps cost USD 0.10 and USD 0.20
 * must not be reported as USD 0.20.
 */
export async function buildAttribution(
  input: AttributionInput,
): Promise<AgentRunAttribution> {
  const { scope } = input;

  let cost = 0;
  let latency = 0;
  let provider = input.model.split('/')[0] ?? input.model;
  let model = input.model;

  const generationIds = input.generationIds ?? [];
  const modelCalls = input.modelCalls ?? generationIds.length;
  const lookup = input.lookup ?? fetchGenerationInfo;
  // The Gateway's token counts are a FALLBACK for the SDK's. They are summed across every
  // generation, because a two-step run's tokens are the sum of its steps' tokens.
  let gatewayInputTokens = 0;
  let gatewayOutputTokens = 0;
  let pricedGenerations = 0;

  for (const generationId of generationIds) {
    const info = await lookup(generationId);
    if (!info) {
      // One unpriced generation means the run's total is unpriceable.
      continue;
    }
    pricedGenerations += 1;
    cost += info.totalCost;
    // `generationTime` is total generation duration; `latency` is time to first token. A run's
    // latency is a duration, so TTFT is the wrong field here.
    latency += info.generationTime;
    gatewayInputTokens += info.promptTokens;
    gatewayOutputTokens += info.completionTokens;
    if (info.model) model = info.model;
    if (info.providerName) provider = info.providerName;
  }

  // Every model call must be priced, and every call must have had an id to price. Measuring
  // against `generationIds.length` treats a call that produced no id as a call that never
  // happened, and reports the surviving calls' cost as the run's.
  const gatewayComplete = modelCalls > 0 && pricedGenerations === modelCalls;

  // Usage completeness is per dimension, measured against the number of model calls rather than
  // against whether *any* call reported usage. A run whose second call reported input but not
  // output must not report an output zero that suppresses the gateway's count.
  const sdkInputComplete =
    input.usage?.inputTokens !== undefined && (input.usageCoverage?.input ?? true);
  const sdkOutputComplete =
    input.usage?.outputTokens !== undefined && (input.usageCoverage?.output ?? true);
  const inputKnown = sdkInputComplete || gatewayComplete;
  const outputKnown = sdkOutputComplete || gatewayComplete;

  const resolvedInputTokens = sdkInputComplete
    ? input.usage?.inputTokens
    : gatewayComplete
      ? gatewayInputTokens
      : 0;
  const resolvedOutputTokens = sdkOutputComplete
    ? input.usage?.outputTokens
    : gatewayComplete
      ? gatewayOutputTokens
      : 0;

  const record: AgentRunAttribution = {
    brand_id: scope.brand_id,
    product_id: scope.product_id,
    agent_id: scope.agent_id,
    workflow_id: scope.workflow_id,
    provider,
    model,
    input_tokens: resolvedInputTokens ?? 0,
    output_tokens: resolvedOutputTokens ?? 0,
    // A partial cost is not the run's cost, so it is not reported as one. `cost_known` is the
    // only field that says whether the figure is real, and a figure it disclaims must not be read
    // as a lower bound by a ledger that forgot to check.
    estimated_cost: gatewayComplete ? cost : 0,
    latency_ms: Math.round(input.latencyMs ?? latency),
    outcome_status: input.outcomeStatus,
    // Emitted on BOTH paths, like cost_known: the contract says absent or false means unknown, so
    // a complete count must say so explicitly.
    cost_known: gatewayComplete,
    input_tokens_known: inputKnown,
    output_tokens_known: outputKnown,
  };

  return redactAttribution(validateAttribution(record));
}

/**
 * Cache and reasoning token splits, for surfaces that show token detail.
 * Absent values stay absent rather than becoming zero, so a surface can tell "not reported"
 * from "reported as none".
 */
export function tokenSplits(usage: LanguageModelUsage | undefined): {
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
} {
  return {
    cacheReadTokens: usage?.inputTokenDetails?.cacheReadTokens,
    cacheWriteTokens: usage?.inputTokenDetails?.cacheWriteTokens,
    reasoningTokens: usage?.outputTokenDetails?.reasoningTokens,
  };
}
