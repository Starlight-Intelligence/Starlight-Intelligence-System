#!/usr/bin/env node
import { closeSync, openSync, readFileSync, realpathSync, writeSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { admitMission, compileEvolutionPlan, missionDigest } from "./admission.js";
import { assertExistingPathInside, canonicalJson } from "./canonical-json.js";
import { evaluateExperiment, proposePromotion } from "./evaluator.js";
import { appendEvolutionEvent, verifyEvolutionLedger } from "./ledger.js";
import {
  EVOLUTION_ENGINE_DIGEST,
  EVOLUTION_ENGINE_ID,
  EVOLUTION_ENGINE_MODULE_DIGESTS,
  EVOLUTION_ENGINE_VERSION,
} from "./integrity.js";
import { loadEvolutionContext } from "./registry.js";
import type {
  BrandEvolutionMission,
  CompiledEvolutionPlan,
  EvolutionLedgerEventInput,
  ExperimentResult,
} from "./types.js";

const COMMAND_OPTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  validate: ["--root", "--out"],
  "engine-manifest": ["--root", "--out"],
  portfolio: ["--root", "--out"],
  "digest-mission": ["--root", "--mission", "--out"],
  admit: ["--root", "--mission", "--out"],
  compile: ["--root", "--mission", "--out"],
  evaluate: ["--root", "--plan", "--result", "--out"],
  propose: ["--root", "--plan", "--result", "--out"],
  "ledger-append": ["--root", "--ledger", "--event", "--expected-head", "--out"],
  "ledger-verify": ["--root", "--ledger", "--expected-head", "--out"],
});

function parseOptions(command: string, args: string[]): ReadonlyMap<string, string> {
  const allowed = COMMAND_OPTIONS[command];
  if (!allowed) throw new Error(`Unknown command: ${command}`);
  const options = new Map<string, string>();
  for (let index = 1; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];
    if (!name.startsWith("--") || !allowed.includes(name)) {
      throw new Error(`Unknown option for ${command}: ${name}`);
    }
    if (options.has(name)) throw new Error(`Duplicate option: ${name}`);
    if (!value || value.startsWith("--")) throw new Error(`Missing value for ${name}`);
    options.set(name, value);
  }
  return options;
}

function requiredOption(options: ReadonlyMap<string, string>, name: string): string {
  const value = options.get(name);
  if (!value) throw new Error(`Missing required ${name}`);
  return value;
}

function inside(root: string, candidate: string): string {
  const base = resolve(root);
  const target = resolve(base, candidate);
  if (target !== base && !target.startsWith(`${base}${sep}`)) throw new Error(`Path escapes --root: ${candidate}`);
  return target;
}

function insideForCreate(root: string, candidate: string): string {
  const target = inside(root, candidate);
  const realRoot = realpathSync(root);
  const realParent = realpathSync(dirname(target));
  const relation = relative(realRoot, realParent);
  if (relation === ".." || relation.startsWith(`..${sep}`)) {
    throw new Error(`Parent path escapes --root through a link: ${candidate}`);
  }
  return join(realParent, basename(target));
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot read JSON at ${path}: ${message}`);
  }
}

function writeExclusive(path: string, value: unknown): void {
  let fd: number;
  try {
    fd = openSync(path, "wx", 0o600);
  } catch {
    throw new Error(`Output already exists or cannot be created: ${path}`);
  }
  try {
    writeSync(fd, `${canonicalJson(value)}\n`, undefined, "utf8");
  } finally {
    closeSync(fd);
  }
}

function emit(value: unknown, outputPath?: string): void {
  if (outputPath) writeExclusive(outputPath, value);
  process.stdout.write(`${canonicalJson(value)}\n`);
}

function help(): void {
  process.stdout.write(`Starlight Evolution Engine

Commands:
  validate [--root <repo>]
  engine-manifest [--out <json>] [--root <workspace>]
  portfolio [--root <repo>]
  digest-mission --mission <json> [--root <repo>]
  admit --mission <json> [--out <json>] [--root <repo>]
  compile --mission <json> [--out <json>] [--root <repo>]
  evaluate --plan <json> --result <json> [--out <json>] [--root <repo>]
  propose --plan <json> --result <json> [--out <json>] [--root <repo>]
  ledger-append --ledger <jsonl> --event <json> --expected-head <sha256|null> [--root <workspace>]
  ledger-verify --ledger <jsonl> [--expected-head <sha256|null>] [--root <workspace>]

The CLI has no --force flag, never executes candidate instructions, and never applies a promotion.
Exit codes: 0=keep/success, 2=rejected/blocked, 3=requires-human, 4=discard.
`);
}

export function runCli(argv = process.argv.slice(2)): void {
  const [command = "help"] = argv;
  if (command === "help" || command === "--help" || command === "-h") return help();
  const options = parseOptions(command, argv);
  const root = resolve(options.get("--root") ?? ".");
  const context = loadEvolutionContext();
  const outputArg = options.get("--out");
  const outputPath = outputArg ? insideForCreate(root, outputArg) : undefined;

  if (command === "validate") {
    emit({
      valid: true,
      registryId: context.registry.registryId,
      registryVersion: context.registry.registryVersion,
      registryDigest: context.registryDigest,
      activeBrands: context.registry.targets.filter((target) => target.targetType === "brand" && target.status === "active").length,
      incubators: context.registry.targets.filter((target) => target.targetType === "brand" && target.status === "incubator").length,
      foundations: context.registry.targets.filter((target) => target.targetType === "foundation").length,
      evaluatorPacks: [...context.packs.keys()].sort(),
      warnings: context.warnings,
    }, outputPath);
    return;
  }
  if (command === "engine-manifest") {
    emit({
      schemaVersion: "1.0.0",
      engineId: EVOLUTION_ENGINE_ID,
      engineVersion: EVOLUTION_ENGINE_VERSION,
      engineDigest: EVOLUTION_ENGINE_DIGEST,
      authorityRootMode: "installed-package-only",
      modules: EVOLUTION_ENGINE_MODULE_DIGESTS,
      releaseAttestation: "unconfigured-pre-release",
    }, outputPath);
    return;
  }
  if (command === "portfolio") {
    emit({
      registryDigest: context.registryDigest,
      targets: context.registry.targets.map((target) => ({
        id: target.id,
        name: target.name,
        targetType: target.targetType,
        status: target.status,
        policyId: target.policyId,
        evaluatorPackId: target.evaluatorPackId,
        team: target.team,
      })),
      packs: [...context.packs.values()].map((pack) => ({
        packId: pack.packId,
        version: pack.version,
        digest: context.packDigests.get(pack.packId),
      })),
    }, outputPath);
    return;
  }

  if (command === "digest-mission") {
    const missionPath = assertExistingPathInside(root, requiredOption(options, "--mission"));
    emit({ missionDigest: missionDigest(readJson(missionPath) as BrandEvolutionMission) }, outputPath);
    return;
  }
  if (command === "admit" || command === "compile") {
    const mission = readJson(assertExistingPathInside(root, requiredOption(options, "--mission")));
    if (command === "admit") {
      const decision = admitMission(mission, context);
      emit(decision, outputPath);
      if (decision.status === "rejected") process.exitCode = 2;
      if (decision.status === "requires-human") process.exitCode = 3;
    } else {
      const plan = compileEvolutionPlan(mission, context);
      emit(plan, outputPath);
      if (plan.admission.status === "rejected") process.exitCode = 2;
      if (plan.admission.status === "requires-human") process.exitCode = 3;
    }
    return;
  }
  if (command === "evaluate" || command === "propose") {
    const planPath = assertExistingPathInside(root, requiredOption(options, "--plan"));
    const resultPath = assertExistingPathInside(root, requiredOption(options, "--result"));
    const plan = readJson(planPath) as CompiledEvolutionPlan;
    const result = readJson(resultPath) as ExperimentResult;
    const decision = evaluateExperiment(plan, result, context, root);
    const value = command === "evaluate" ? decision : proposePromotion(plan, result, context, root);
    emit(value, outputPath);
    if (decision.verdict === "blocked") process.exitCode = 2;
    if (decision.verdict === "requires-human") process.exitCode = 3;
    if (decision.verdict === "discard") process.exitCode = 4;
    return;
  }
  if (command === "ledger-verify") {
    const expectedHead = options.get("--expected-head");
    if (expectedHead && expectedHead !== "null" && !/^[a-f0-9]{64}$/.test(expectedHead)) {
      throw new Error("--expected-head must be a SHA-256 digest or null");
    }
    emit(
      verifyEvolutionLedger(
        insideForCreate(root, requiredOption(options, "--ledger")),
        expectedHead === undefined ? undefined : expectedHead === "null" ? null : expectedHead,
      ),
      outputPath,
    );
    return;
  }
  if (command === "ledger-append") {
    const ledgerPath = insideForCreate(root, requiredOption(options, "--ledger"));
    const event = readJson(
      assertExistingPathInside(root, requiredOption(options, "--event")),
    ) as EvolutionLedgerEventInput;
    const expectedHead = requiredOption(options, "--expected-head");
    if (expectedHead !== "null" && !/^[a-f0-9]{64}$/.test(expectedHead)) {
      throw new Error("--expected-head must be a SHA-256 digest or null");
    }
    emit(appendEvolutionEvent(ledgerPath, event, expectedHead === "null" ? null : expectedHead), outputPath);
    return;
  }
  throw new Error(`Unhandled command: ${command}`);
}

function main(): void {
  try {
    runCli();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
const modulePath = resolve(fileURLToPath(import.meta.url));
if (invokedPath === modulePath) main();
