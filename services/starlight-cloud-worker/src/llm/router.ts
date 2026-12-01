/**
 * Task-class cost router for `starlight-route`.
 *
 * Given a chat request, name the kind of work it is and return the routes to try, cheapest
 * tier first. The gateway walks that ladder and stops at the first route that answers.
 *
 * What this does and does not know:
 * - It orders by tier, not by measured price. Prices move and none are hard-coded here; set
 *   `STARLIGHT_PRICES_JSON` to get a cost estimate on each response.
 * - It escalates when a route fails (rate limit, capacity, 5xx). It cannot tell that a cheap
 *   model answered badly. A caller that needs a floor sets `starlight_min_tier`.
 * - The ladders are defaults, not eval-derived rules. starlight-evals `routing-table.json`
 *   hardens a rule only after two concordant rounds, and the Workers AI catalog run of
 *   2026-11-30 is one probe per model. Every response reports the class, the ladder and the
 *   route that answered, so the eval loop has receipts to derive the next table from.
 *
 * Built on SIP v1.1.1
 */

/** Same classes as starlight-evals `routing-table.json`, plus `general`. */
export const TASK_CLASSES = [
  'bulk-classification',
  'grounding-extraction',
  'constrained-output',
  'codegen',
  'interactive-agentic',
  'deep-reasoning',
  'general',
] as const;
export type TaskClass = (typeof TASK_CLASSES)[number];

/** Cheapest to most expensive. A ladder never goes down a tier. */
export const TIERS = ['edge-small', 'edge-large', 'frontier-fast', 'frontier-balanced', 'frontier-heavy'] as const;
export type Tier = (typeof TIERS)[number];

export type Stakes = 'low' | 'irreversible';

/** Route ids defined in ai-gateway.ts `ROUTES`, grouped by tier. Order inside a tier is the try order. */
export const TIER_ROUTES: Record<Tier, string[]> = {
  'edge-small': ['edge-fast'],
  'edge-large': ['edge-deepseek', 'edge-glm', 'edge-reason'],
  'frontier-fast': ['frontier-fast', 'google'],
  'frontier-balanced': ['frontier-balanced'],
  'frontier-heavy': ['frontier-heavy'],
};

/** Every route some ladder can select, cheapest tier first. */
export const ROUTABLE_ROUTES: string[] = ['edge-fast', 'edge-code', ...TIERS.flatMap(t => TIER_ROUTES[t]).filter(r => r !== 'edge-fast')];

/**
 * The tier each class starts at. The ladder is that tier and every tier above it.
 * `codegen` starts with the code model before the general edge-large routes.
 */
const START_TIER: Record<TaskClass, Tier> = {
  'bulk-classification': 'edge-small',
  'grounding-extraction': 'edge-large',
  'constrained-output': 'edge-large',
  codegen: 'edge-large',
  general: 'edge-large',
  'interactive-agentic': 'frontier-fast',
  'deep-reasoning': 'frontier-balanced',
};

/** Irreversible work is never routed down: balanced frontier and above only. */
const IRREVERSIBLE_FLOOR: Tier = 'frontier-balanced';

export interface RouteHints {
  /** `starlight_task` in the body or `X-Starlight-Task` header. */
  task?: unknown;
  /** `starlight_stakes` in the body or `X-Starlight-Stakes` header. */
  stakes?: unknown;
  /** `starlight_min_tier` in the body or `X-Starlight-Min-Tier` header. */
  minTier?: unknown;
  /** True when the request asks for a JSON response format. */
  jsonMode?: boolean;
}

export interface RoutePlan {
  taskClass: TaskClass;
  /** `explicit`: the caller named it. `heuristic`: inferred from the text. `default`: nothing matched. */
  source: 'explicit' | 'heuristic' | 'default';
  stakes: Stakes;
  startTier: Tier;
  /** Route ids to try, in order. */
  ladder: string[];
}

export class RouteHintError extends Error {}

const CODE_RE = /```|\b(function|class|def|import|const|return|stack trace|traceback|refactor|unit test|failing test|compile|typescript|python|sql)\b/i;
const JSON_RE = /\b(json|schema|yaml|csv|exactly \d+ (words|items|lines)|output only|strict format)\b/i;
const CLASSIFY_RE = /\b(classify|categori[sz]e|label|tag|sentiment|spam|route this|which category|yes or no)\b/i;
const GROUNDING_RE = /\b(summari[sz]e|extract|according to|from the (passage|document|text|transcript)|quote|cite|tl;dr)\b/i;
const REASONING_RE = /\b(prove|proof|trade-?offs?|architecture|strategy|design decision|root cause|step by step|derive|compare the options)\b/i;
const LONG_CONTEXT_CHARS = 24_000;

function isTaskClass(v: unknown): v is TaskClass {
  return typeof v === 'string' && (TASK_CLASSES as readonly string[]).includes(v);
}
function isTier(v: unknown): v is Tier {
  return typeof v === 'string' && (TIERS as readonly string[]).includes(v);
}

/** Name the class of work from the user text alone. System prompts are not read: they describe the app, not the task. */
export function classifyTask(messages: Array<{ role: string; content: string }>, jsonMode = false): { taskClass: TaskClass; source: 'heuristic' | 'default' } {
  const user = messages.filter(m => m.role === 'user').map(m => m.content);
  const last = user.at(-1) ?? '';
  const total = messages.reduce((n, m) => n + m.content.length, 0);
  // Order matters: the most specific signal wins, and a format constraint outranks the topic.
  if (jsonMode || JSON_RE.test(last)) return { taskClass: 'constrained-output', source: 'heuristic' };
  if (CODE_RE.test(last)) return { taskClass: 'codegen', source: 'heuristic' };
  if (REASONING_RE.test(last)) return { taskClass: 'deep-reasoning', source: 'heuristic' };
  if (CLASSIFY_RE.test(last) && last.length < 2_000) return { taskClass: 'bulk-classification', source: 'heuristic' };
  if (GROUNDING_RE.test(last) || total > LONG_CONTEXT_CHARS) return { taskClass: 'grounding-extraction', source: 'heuristic' };
  if (user.length >= 4) return { taskClass: 'interactive-agentic', source: 'heuristic' };
  return { taskClass: 'general', source: 'default' };
}

/** Build the ladder for a request. Throws RouteHintError on a hint that is present but not a known value. */
export function planRoute(messages: Array<{ role: string; content: string }>, hints: RouteHints = {}): RoutePlan {
  const given = (v: unknown) => v !== undefined && v !== null && v !== '';
  if (given(hints.task) && !isTaskClass(hints.task)) {
    throw new RouteHintError(`Unknown starlight_task. Use one of: ${TASK_CLASSES.join(', ')}.`);
  }
  if (given(hints.stakes) && hints.stakes !== 'low' && hints.stakes !== 'irreversible') {
    throw new RouteHintError('Unknown starlight_stakes. Use low or irreversible.');
  }
  if (given(hints.minTier) && !isTier(hints.minTier)) {
    throw new RouteHintError(`Unknown starlight_min_tier. Use one of: ${TIERS.join(', ')}.`);
  }

  const classified = isTaskClass(hints.task)
    ? { taskClass: hints.task, source: 'explicit' as const }
    : classifyTask(messages, hints.jsonMode === true);
  const stakes: Stakes = hints.stakes === 'irreversible' ? 'irreversible' : 'low';

  let start = TIERS.indexOf(START_TIER[classified.taskClass]);
  if (isTier(hints.minTier)) start = Math.max(start, TIERS.indexOf(hints.minTier));
  if (stakes === 'irreversible') start = Math.max(start, TIERS.indexOf(IRREVERSIBLE_FLOOR));

  const ladder: string[] = [];
  for (const tier of TIERS.slice(start)) {
    const routes = [...TIER_ROUTES[tier]];
    if (tier === 'edge-large' && classified.taskClass === 'codegen') routes.unshift('edge-code');
    for (const r of routes) if (!ladder.includes(r)) ladder.push(r);
  }
  return { ...classified, stakes, startTier: TIERS[start], ladder };
}

/** `{ "<upstream model id>": { "input": <USD per 1M tokens>, "output": <USD per 1M tokens> } }` */
export type PriceTable = Record<string, { input: number; output: number }>;

export function parsePriceTable(raw: unknown): PriceTable {
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    const out: PriceTable = {};
    for (const [model, p] of Object.entries(parsed ?? {})) {
      const row = p as any;
      if (Number.isFinite(row?.input) && Number.isFinite(row?.output) && row.input >= 0 && row.output >= 0) {
        out[model] = { input: row.input, output: row.output };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Cost of one answer in USD, or null when the price or the usage is not known. Never guessed. */
export function estimateCostUsd(model: string, usage: { prompt_tokens: number | null; completion_tokens: number | null } | null, prices: PriceTable): number | null {
  const price = prices[model];
  if (!price || !usage || usage.prompt_tokens === null || usage.completion_tokens === null) return null;
  const usd = (usage.prompt_tokens * price.input + usage.completion_tokens * price.output) / 1_000_000;
  return Math.round(usd * 1e8) / 1e8;
}
