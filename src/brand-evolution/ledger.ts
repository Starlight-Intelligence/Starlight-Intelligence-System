import {
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { canonicalJson, compareAscii, sha256Canonical } from "./canonical-json.js";
import type {
  AdmissionStatus,
  EvolutionEventType,
  EvolutionLedgerEvent,
  EvolutionLedgerEventInput,
  EvolutionTeam,
} from "./types.js";

const EVENT_TYPES = [
  "admission-requested",
  "admission-decided",
  "candidate-produced",
  "budget-consumed",
  "check-completed",
  "gate-decided",
  "experiment-closed",
] as const satisfies readonly EvolutionEventType[];

const EVENT_KEYS = [
  "experimentId",
  "sequence",
  "eventType",
  "clock",
  "actorId",
  "missionDigest",
  "registryDigest",
  "evaluatorPackDigest",
  "engineDigest",
  "payload",
  "previousReceiptHash",
  "payloadHash",
  "receiptHash",
] as const;

function isSha256(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{2,95}$/.test(value);
}

function exactPayload(
  payload: Record<string, unknown>,
  required: readonly string[],
  lineNumber: number,
): void {
  const observed = Object.keys(payload);
  const missing = required.filter((key) => !Object.prototype.hasOwnProperty.call(payload, key));
  const extras = observed.filter((key) => !required.includes(key));
  if (missing.length > 0 || extras.length > 0) {
    throw new Error(`LEDGER_PAYLOAD_SHAPE_INVALID:${lineNumber}:missing=${missing.join(",")}:extras=${extras.sort(compareAscii).join(",")}`);
  }
}

function stringList(value: unknown, lineNumber: number, allowEmpty = false): string[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0) || value.some((item) => typeof item !== "string" || item.length === 0)) {
    throw new Error(`LEDGER_PAYLOAD_STRING_LIST_INVALID:${lineNumber}`);
  }
  if (new Set(value).size !== value.length) throw new Error(`LEDGER_PAYLOAD_STRING_LIST_DUPLICATE:${lineNumber}`);
  return value as string[];
}

function validatePayload(
  eventType: EvolutionEventType,
  payload: Record<string, unknown>,
  lineNumber: number,
): void {
  if (eventType === "admission-requested") {
    exactPayload(payload, ["missionId", "team"], lineNumber);
    if (!isId(payload.missionId)) throw new Error(`LEDGER_PAYLOAD_MISSION_ID_INVALID:${lineNumber}`);
    if (payload.team === null || typeof payload.team !== "object" || Array.isArray(payload.team)) {
      throw new Error(`LEDGER_PAYLOAD_TEAM_INVALID:${lineNumber}`);
    }
    const team = payload.team as Record<string, unknown>;
    exactPayload(team, ["coordinator", "maker", "checker", "sentinel", "steward"], lineNumber);
    if (Object.values(team).some((actorId) => !isId(actorId))) {
      throw new Error(`LEDGER_PAYLOAD_TEAM_ACTOR_INVALID:${lineNumber}`);
    }
    return;
  }
  if (eventType === "admission-decided") {
    exactPayload(payload, ["status", "dispatchable", "reasonCodes", "admissionDigest"], lineNumber);
    if (!["admitted", "rejected", "requires-human"].includes(payload.status as string)) {
      throw new Error(`LEDGER_PAYLOAD_ADMISSION_STATUS_INVALID:${lineNumber}`);
    }
    if (typeof payload.dispatchable !== "boolean" || payload.dispatchable !== (payload.status === "admitted")) {
      throw new Error(`LEDGER_PAYLOAD_DISPATCHABLE_INVALID:${lineNumber}`);
    }
    stringList(payload.reasonCodes, lineNumber, true);
    if (!isSha256(payload.admissionDigest)) throw new Error(`LEDGER_PAYLOAD_ADMISSION_DIGEST_INVALID:${lineNumber}`);
    return;
  }
  if (eventType === "candidate-produced") {
    exactPayload(payload, ["candidateId", "artifactDigests"], lineNumber);
    if (!isId(payload.candidateId)) throw new Error(`LEDGER_PAYLOAD_CANDIDATE_ID_INVALID:${lineNumber}`);
    const digests = stringList(payload.artifactDigests, lineNumber);
    if (digests.some((digest) => !isSha256(digest))) throw new Error(`LEDGER_PAYLOAD_ARTIFACT_DIGEST_INVALID:${lineNumber}`);
    return;
  }
  if (eventType === "budget-consumed") {
    const budgetKeys = ["candidates", "checkerRuns", "toolCalls", "durationMs", "artifactBytes", "costUsdMicros", "peakParallelWorkers"];
    exactPayload(payload, budgetKeys, lineNumber);
    if (budgetKeys.some((key) => !Number.isSafeInteger(payload[key]) || (payload[key] as number) < 0)) {
      throw new Error(`LEDGER_PAYLOAD_BUDGET_INVALID:${lineNumber}`);
    }
    return;
  }
  if (eventType === "check-completed") {
    exactPayload(payload, ["decisionId", "verdict", "resultDigest"], lineNumber);
    if (!isId(payload.decisionId)) throw new Error(`LEDGER_PAYLOAD_DECISION_ID_INVALID:${lineNumber}`);
    if (!["keep", "discard", "blocked", "requires-human"].includes(payload.verdict as string)) {
      throw new Error(`LEDGER_PAYLOAD_VERDICT_INVALID:${lineNumber}`);
    }
    if (!isSha256(payload.resultDigest)) throw new Error(`LEDGER_PAYLOAD_RESULT_DIGEST_INVALID:${lineNumber}`);
    return;
  }
  if (eventType === "gate-decided") {
    exactPayload(payload, ["gateId", "decision", "gateDigest"], lineNumber);
    if (!isId(payload.gateId)) throw new Error(`LEDGER_PAYLOAD_GATE_ID_INVALID:${lineNumber}`);
    if (payload.decision !== "approved" && payload.decision !== "denied") {
      throw new Error(`LEDGER_PAYLOAD_GATE_DECISION_INVALID:${lineNumber}`);
    }
    if (!isSha256(payload.gateDigest)) throw new Error(`LEDGER_PAYLOAD_GATE_DIGEST_INVALID:${lineNumber}`);
    return;
  }
  exactPayload(payload, ["outcome", "decisionId"], lineNumber);
  if (!["kept", "discarded", "blocked", "requires-human"].includes(payload.outcome as string)) {
    throw new Error(`LEDGER_PAYLOAD_OUTCOME_INVALID:${lineNumber}`);
  }
  if (payload.decisionId !== null && !isId(payload.decisionId)) {
    throw new Error(`LEDGER_PAYLOAD_CLOSE_DECISION_ID_INVALID:${lineNumber}`);
  }
}

function validateEvent(value: unknown, lineNumber: number): EvolutionLedgerEvent {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`LEDGER_EVENT_NOT_OBJECT:${lineNumber}`);
  }
  const event = value as Record<string, unknown>;
  const missing = EVENT_KEYS.filter((key) => !Object.prototype.hasOwnProperty.call(event, key));
  const extras = Object.keys(event).filter((key) => !EVENT_KEYS.includes(key as typeof EVENT_KEYS[number]));
  if (missing.length > 0 || extras.length > 0) {
    throw new Error(`LEDGER_EVENT_SHAPE_INVALID:${lineNumber}:missing=${missing.join(",")}:extras=${extras.sort(compareAscii).join(",")}`);
  }
  if (typeof event.experimentId !== "string" || !/^[a-z0-9][a-z0-9-]{2,95}$/.test(event.experimentId)) {
    throw new Error(`LEDGER_EXPERIMENT_ID_INVALID:${lineNumber}`);
  }
  if (!Number.isSafeInteger(event.sequence) || (event.sequence as number) < 1) {
    throw new Error(`LEDGER_SEQUENCE_INVALID:${lineNumber}`);
  }
  if (!EVENT_TYPES.includes(event.eventType as EvolutionEventType)) throw new Error(`LEDGER_EVENT_TYPE_INVALID:${lineNumber}`);
  if (
    typeof event.clock !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(event.clock) ||
    Number.isNaN(Date.parse(event.clock))
  ) {
    throw new Error(`LEDGER_CLOCK_INVALID:${lineNumber}`);
  }
  if (typeof event.actorId !== "string" || !/^[a-z0-9][a-z0-9-]{2,95}$/.test(event.actorId)) {
    throw new Error(`LEDGER_ACTOR_INVALID:${lineNumber}`);
  }
  for (const key of ["missionDigest", "registryDigest", "evaluatorPackDigest", "engineDigest", "payloadHash", "receiptHash"] as const) {
    if (!isSha256(event[key])) throw new Error(`LEDGER_DIGEST_INVALID:${lineNumber}:${key}`);
  }
  if (event.previousReceiptHash !== null && !isSha256(event.previousReceiptHash)) {
    throw new Error(`LEDGER_PREVIOUS_HASH_INVALID:${lineNumber}`);
  }
  if (event.payload === null || typeof event.payload !== "object" || Array.isArray(event.payload)) {
    throw new Error(`LEDGER_PAYLOAD_INVALID:${lineNumber}`);
  }
  validatePayload(event.eventType as EvolutionEventType, event.payload as Record<string, unknown>, lineNumber);
  return event as unknown as EvolutionLedgerEvent;
}

type EvolutionLedgerEventWithoutReceiptHash = EvolutionLedgerEventInput & {
  previousReceiptHash: string | null;
  payloadHash: string;
};

function receiptHash(event: EvolutionLedgerEventWithoutReceiptHash): string {
  return sha256Canonical(event);
}

export interface LedgerVerification {
  valid: true;
  count: number;
  lastReceiptHash: string | null;
  experimentIds: string[];
  headMatchedExternalExpectation: boolean;
}

interface LedgerBinding {
  missionDigest: string;
  registryDigest: string;
  evaluatorPackDigest: string;
  engineDigest: string;
}

interface LedgerLifecycle {
  team: EvolutionTeam;
  admissionStatus: AdmissionStatus | null;
  gateApproved: boolean;
  candidateCount: number;
  checkVerdict: "keep" | "discard" | "blocked" | "requires-human" | null;
  closed: boolean;
  lastClockMs: number;
}

interface LedgerInternalState {
  count: number;
  lastReceiptHash: string | null;
  experiments: Set<string>;
  bindings: Map<string, LedgerBinding>;
  lifecycles: Map<string, LedgerLifecycle>;
}

function emptyLedgerState(): LedgerInternalState {
  return {
    count: 0,
    lastReceiptHash: null,
    experiments: new Set(),
    bindings: new Map(),
    lifecycles: new Map(),
  };
}

function advanceLedgerState(
  event: EvolutionLedgerEvent,
  lineNumber: number,
  state: LedgerInternalState,
): void {
  const binding: LedgerBinding = {
    missionDigest: event.missionDigest,
    registryDigest: event.registryDigest,
    evaluatorPackDigest: event.evaluatorPackDigest,
    engineDigest: event.engineDigest,
  };
  const priorBinding = state.bindings.get(event.experimentId);
  const clockMs = Date.parse(event.clock);
  if (!priorBinding) {
    if (event.eventType !== "admission-requested") {
      throw new Error(`LEDGER_EXPERIMENT_MUST_START_WITH_ADMISSION_REQUESTED:${lineNumber}`);
    }
    state.bindings.set(event.experimentId, binding);
    state.lifecycles.set(event.experimentId, {
      team: event.payload.team,
      admissionStatus: null,
      gateApproved: false,
      candidateCount: 0,
      checkVerdict: null,
      closed: false,
      lastClockMs: clockMs,
    });
    if (event.actorId !== event.payload.team.coordinator) {
      throw new Error(`LEDGER_ACTOR_NOT_COORDINATOR:${lineNumber}:${event.experimentId}`);
    }
  } else {
    for (const key of Object.keys(binding) as Array<keyof LedgerBinding>) {
      if (priorBinding[key] !== binding[key]) {
        throw new Error(`LEDGER_BINDING_DRIFT:${lineNumber}:${event.experimentId}:${key}`);
      }
    }
    const lifecycle = state.lifecycles.get(event.experimentId)!;
    if (clockMs < lifecycle.lastClockMs) {
      throw new Error(`LEDGER_CLOCK_REVERSED:${lineNumber}:${event.experimentId}`);
    }
    if (lifecycle.closed) {
      throw new Error(`LEDGER_EVENT_AFTER_EXPERIMENT_CLOSED:${lineNumber}:${event.experimentId}`);
    }
    if (event.eventType === "admission-requested") {
      throw new Error(`LEDGER_DUPLICATE_ADMISSION_REQUEST:${lineNumber}:${event.experimentId}`);
    }
    if (lifecycle.admissionStatus === null && event.eventType !== "admission-decided") {
      throw new Error(`LEDGER_ADMISSION_DECISION_REQUIRED:${lineNumber}:${event.experimentId}`);
    }
    if (event.eventType === "admission-decided") {
      if (event.actorId !== lifecycle.team.checker) {
        throw new Error(`LEDGER_ACTOR_NOT_CHECKER:${lineNumber}:${event.experimentId}`);
      }
      if (lifecycle.admissionStatus !== null && !(lifecycle.admissionStatus === "requires-human" && lifecycle.gateApproved)) {
        throw new Error(`LEDGER_DUPLICATE_ADMISSION_DECISION:${lineNumber}:${event.experimentId}`);
      }
      lifecycle.admissionStatus = event.payload.status;
      lifecycle.gateApproved = false;
    } else if (event.eventType === "gate-decided") {
      if (event.actorId !== lifecycle.team.steward) {
        throw new Error(`LEDGER_ACTOR_NOT_STEWARD:${lineNumber}:${event.experimentId}`);
      }
      if (lifecycle.admissionStatus !== "requires-human") {
        throw new Error(`LEDGER_GATE_OUTSIDE_REQUIRES_HUMAN:${lineNumber}:${event.experimentId}`);
      }
      lifecycle.gateApproved ||= event.payload.decision === "approved";
    } else if (event.eventType === "experiment-closed") {
      if (event.actorId !== lifecycle.team.steward) {
        throw new Error(`LEDGER_ACTOR_NOT_STEWARD:${lineNumber}:${event.experimentId}`);
      }
      const expectedOutcome = lifecycle.checkVerdict === "keep" ? "kept"
        : lifecycle.checkVerdict === "discard" ? "discarded"
          : lifecycle.checkVerdict === "requires-human" ? "requires-human"
            : lifecycle.admissionStatus === "requires-human" ? "requires-human"
              : "blocked";
      if (event.payload.outcome !== expectedOutcome) {
        throw new Error(`LEDGER_CLOSE_OUTCOME_MISMATCH:${lineNumber}:${event.experimentId}`);
      }
      lifecycle.closed = true;
    } else {
      if (lifecycle.admissionStatus !== "admitted") {
        throw new Error(`LEDGER_ADMISSION_NOT_ADMITTED:${lineNumber}:${event.experimentId}`);
      }
      if (lifecycle.checkVerdict !== null) {
        throw new Error(`LEDGER_EVENT_AFTER_CHECK_COMPLETED:${lineNumber}:${event.experimentId}`);
      }
      if (event.eventType === "candidate-produced") {
        if (event.actorId !== lifecycle.team.maker) {
          throw new Error(`LEDGER_ACTOR_NOT_MAKER:${lineNumber}:${event.experimentId}`);
        }
        lifecycle.candidateCount += 1;
      }
      if (event.eventType === "budget-consumed" && event.actorId !== lifecycle.team.steward) {
        throw new Error(`LEDGER_ACTOR_NOT_STEWARD:${lineNumber}:${event.experimentId}`);
      }
      if (event.eventType === "check-completed") {
        if (event.actorId !== lifecycle.team.checker) {
          throw new Error(`LEDGER_ACTOR_NOT_CHECKER:${lineNumber}:${event.experimentId}`);
        }
        if (lifecycle.candidateCount === 0) {
          throw new Error(`LEDGER_CANDIDATE_REQUIRED_BEFORE_CHECK:${lineNumber}:${event.experimentId}`);
        }
        lifecycle.checkVerdict = event.payload.verdict;
      }
    }
    lifecycle.lastClockMs = clockMs;
  }
  state.experiments.add(event.experimentId);
}

function verifyEvolutionLedgerInternal(path: string): LedgerInternalState {
  if (!existsSync(path)) return emptyLedgerState();
  if (lstatSync(path).isSymbolicLink()) throw new Error("LEDGER_SYMLINK_FORBIDDEN");
  const text = readFileSync(path, "utf8");
  if (text.length === 0) return emptyLedgerState();
  if (!text.endsWith("\n")) throw new Error("LEDGER_TRUNCATED_NO_FINAL_NEWLINE");
  const lines = text.slice(0, -1).split("\n");
  const state = emptyLedgerState();
  for (const [index, line] of lines.entries()) {
    if (line.trim().length === 0) throw new Error(`LEDGER_BLANK_LINE:${index + 1}`);
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`LEDGER_MALFORMED_JSON:${index + 1}`);
    }
    const event = validateEvent(parsed, index + 1);
    if (event.sequence !== index + 1) throw new Error(`LEDGER_SEQUENCE_GAP:${index + 1}`);
    if (event.previousReceiptHash !== state.lastReceiptHash) throw new Error(`LEDGER_CHAIN_BROKEN:${index + 1}`);
    if (event.payloadHash !== sha256Canonical(event.payload)) throw new Error(`LEDGER_PAYLOAD_HASH_MISMATCH:${index + 1}`);
    const { receiptHash: observedHash, ...withoutHash } = event;
    if (observedHash !== receiptHash(withoutHash)) throw new Error(`LEDGER_RECEIPT_HASH_MISMATCH:${index + 1}`);
    advanceLedgerState(event, index + 1, state);
    state.lastReceiptHash = observedHash;
    state.count = index + 1;
  }
  return state;
}

export function verifyEvolutionLedger(path: string, expectedHeadReceiptHash?: string | null): LedgerVerification {
  const state = verifyEvolutionLedgerInternal(path);
  if (expectedHeadReceiptHash !== undefined && state.lastReceiptHash !== expectedHeadReceiptHash) {
    throw new Error(`LEDGER_EXTERNAL_HEAD_MISMATCH:expected=${expectedHeadReceiptHash}:observed=${state.lastReceiptHash}`);
  }
  return {
    valid: true,
    count: state.count,
    lastReceiptHash: state.lastReceiptHash,
    experimentIds: [...state.experiments].sort(compareAscii),
    headMatchedExternalExpectation: expectedHeadReceiptHash !== undefined,
  };
}

export function appendEvolutionEvent(
  path: string,
  input: EvolutionLedgerEventInput,
  expectedPreviousReceiptHash: string | null,
): EvolutionLedgerEvent {
  const lockPath = `${path}.lock`;
  let lockFd: number | undefined;
  try {
    lockFd = openSync(lockPath, "wx", 0o600);
  } catch {
    throw new Error("LEDGER_CONCURRENT_WRITER_OR_STALE_LOCK");
  }
  try {
    const state = verifyEvolutionLedgerInternal(path);
    if (state.lastReceiptHash !== expectedPreviousReceiptHash) {
      throw new Error(`LEDGER_EXTERNAL_HEAD_MISMATCH:expected=${expectedPreviousReceiptHash}:observed=${state.lastReceiptHash}`);
    }
    if (input.sequence !== state.count + 1) {
      throw new Error(`LEDGER_SEQUENCE_COLLISION:expected=${state.count + 1}:received=${input.sequence}`);
    }
    const payloadHash = sha256Canonical(input.payload);
    const withoutHash = {
      ...input,
      previousReceiptHash: state.lastReceiptHash,
      payloadHash,
    } as EvolutionLedgerEventWithoutReceiptHash;
    const event = {
      ...withoutHash,
      receiptHash: receiptHash(withoutHash),
    } as EvolutionLedgerEvent;
    validateEvent(event, state.count + 1);
    advanceLedgerState(event, state.count + 1, state);
    const fd = openSync(path, "a", 0o600);
    try {
      writeSync(fd, `${canonicalJson(event)}\n`, undefined, "utf8");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    return event;
  } finally {
    if (lockFd !== undefined) closeSync(lockFd);
    if (existsSync(lockPath)) unlinkSync(lockPath);
  }
}
