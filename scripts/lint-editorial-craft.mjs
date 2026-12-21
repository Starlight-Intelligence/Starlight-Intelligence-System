#!/usr/bin/env node
/**
 * Estate 4-Gate Structural Anti-Slop & Editorial Craft Linter.
 *
 * Detects structural AI-copy tells and public compliance leaks that shallow
 * buzzword lists miss:
 *   1. Excessive "X, not Y" / "rather than" contrast formulas.
 *   2. Defensive public disclaimers & internal QA-label leakage.
 *   3. Stale Oracle employment/service claims (void per TRUTH.md §1).
 *   4. Hardcoded unverified vanity download counters in static JSON/data.
 *
 * Usage:
 *   node scripts/lint-editorial-craft.mjs [--report] [--json] [--threshold=1] <path...>
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.mdx', '.md', '.json'])
const IGNORE_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'dist',
  'build',
  'coverage',
  '.worktrees',
  '.hermes-worktrees',
  '.claude-worktrees',
  '.codex-worktrees',
])

const DISCLAIMER_PATTERNS = [
  { id: 'disclaimer-may-not-open', re: /\bmay not open\b/i, label: 'Defensive uncertainty ("may not open")' },
  { id: 'disclaimer-not-open-yet', re: /\bnot open yet\b/i, label: 'Defensive refusal ("not open yet")' },
  { id: 'disclaimer-not-currently-open', re: /\bnot currently open\b/i, label: 'Defensive refusal ("not currently open")' },
  { id: 'disclaimer-not-currently-paid', re: /\bnot currently a paid\b/i, label: 'Defensive caveat ("not currently a paid")' },
  { id: 'disclaimer-no-announced-date', re: /\bno announced launch date\b/i, label: 'Dampener ("no announced launch date")' },
  { id: 'disclaimer-no-date-no-price', re: /\bno date and no price\b/i, label: 'Dampener ("no date and no price")' },
  { id: 'disclaimer-worked-example', re: /\bworked example,\s*not a measurement\b/i, label: 'Internal QA caveat ("worked example, not a measurement")' },
  { id: 'disclaimer-generated-draft', re: /\bGENERATED_DRAFT\b/, label: 'Internal state leak ("GENERATED_DRAFT")' },
  { id: 'disclaimer-signed-credential', re: /\bnot a signed credential\b/i, label: 'Internal QA caveat ("not a signed credential")' },
  { id: 'disclaimer-no-tricks', re: /\bno tricks,\s*no pressure\b/i, label: 'Apologetic opt-in ("no tricks, no pressure")' },
  { id: 'disclaimer-most-weeks', re: /\bone email most weeks\b/i, label: 'Weak cadence ("one email most weeks")' },
]

const ORACLE_PATTERNS = [
  { id: 'stale-oracle-cloud-ai', re: /\bOracle Cloud AI\b/i, label: 'Stale Oracle Cloud AI positioning (TRUTH.md §1)' },
  { id: 'stale-oracle-emea', re: /\bOracle EMEA\b/i, label: 'Stale Oracle EMEA affiliation (TRUTH.md §1)' },
]

const VANITY_PATTERNS = [
  {
    id: 'unverified-downloads-count',
    re: /["']?downloadsCount["']?\s*:\s*(?:\d[\d_,]*|["'][\d,+.KkMm]+["'])/,
    label: 'Hardcoded unverified downloadsCount stat',
  },
]

// Matches classic LLM negation cadences:
//   "A format, not a platform" / "systems, not lessons" / "X rather than Y"
const NEGATION_FORMULA_RE = /,\s*not\s+(?!(?:only|yet|if|when|while|because|until|unless|to|for|from|in|on|at|with|by|about|into|of|that|so|sure|always|necessarily|everyone|everything|all|even|here|there|now|today)\b)[a-z]|\bnot (?:a|an)\b|\brather than\b/gi

const REGEX_PREV_KEYWORDS = new Set(['return', 'case', 'throw', 'typeof', 'void', 'delete', 'await', 'yield', 'else', 'do', 'in', 'of', 'new'])
const REGEX_PREV_CHARS = new Set(['(', ',', '=', '[', '!', '&', '|', '?', ':', ';', '{', '}', '+', '-', '*', '%', '^', '~', '<', '>', '\n', ''])

function canPrecedeRegex(out) {
  let i = out.length - 1
  while (i >= 0 && (out[i] === ' ' || out[i] === '\t' || out[i] === '\r')) i--
  if (i < 0) return true
  const ch = out[i]
  if (REGEX_PREV_CHARS.has(ch)) return true
  if (/[a-zA-Z0-9_$]/.test(ch)) {
    let start = i
    while (start > 0 && /[a-zA-Z0-9_$]/.test(out[start - 1])) start--
    return REGEX_PREV_KEYWORDS.has(out.slice(start, i + 1))
  }
  return false
}

/**
 * Strip code comments from JS/TS/JSX source while preserving string literals,
 * template literals, JSX attribute strings, and regex literals so protocol-relative
 * URLs or slashes in strings/patterns never hide trailing violations.
 */
export function stripCodeComments(content, ext) {
  if (!['.ts', '.tsx', '.js', '.jsx', '.mjs'].includes(ext)) return content

  const len = content.length
  let out = ''
  let i = 0

  while (i < len) {
    const ch = content[i]
    const next = content[i + 1]

    // JSX comment: {/* ... */}
    if (ch === '{' && next === '/' && content[i + 2] === '*') {
      out += '   '
      i += 3
      while (i < len && !(content[i] === '*' && content[i + 1] === '/' && content[i + 2] === '}')) {
        out += content[i] === '\n' ? '\n' : ' '
        i++
      }
      if (i < len) {
        out += '   '
        i += 3
      }
      continue
    }

    // String or template literal: preserves escapes and internal // or /*
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      out += ch
      i++
      while (i < len) {
        const c = content[i]
        out += c
        i++
        if (c === '\\' && i < len) {
          out += content[i]
          i++
          continue
        }
        if (c === quote) break
      }
      continue
    }

    // Line comment: // ...
    if (ch === '/' && next === '/') {
      out += '  '
      i += 2
      while (i < len && content[i] !== '\n') {
        out += ' '
        i++
      }
      continue
    }

    // Block comment: /* ... */
    if (ch === '/' && next === '*') {
      out += '  '
      i += 2
      while (i < len && !(content[i] === '*' && content[i + 1] === '/')) {
        out += content[i] === '\n' ? '\n' : ' '
        i++
      }
      if (i < len) {
        out += '  '
        i += 2
      }
      continue
    }

    // Regex literal: /pattern/flags
    if (ch === '/' && next !== '/' && next !== '*' && canPrecedeRegex(out)) {
      out += ch
      i++
      let inClass = false
      while (i < len) {
        const c = content[i]
        if (c === '\n') break
        out += c
        i++
        if (c === '\\' && i < len && content[i] !== '\n') {
          out += content[i]
          i++
          continue
        }
        if (c === '[') inClass = true
        else if (c === ']' && inClass) inClass = false
        else if (c === '/' && !inClass) break
      }
      continue
    }

    out += ch
    i++
  }

  return out
}

export function scanFileContent(filePath, rawContent, options = {}) {
  const threshold = Number.isFinite(options.negationThreshold) ? options.negationThreshold : 1
  const ext = path.extname(filePath).toLowerCase()
  const content = stripCodeComments(rawContent, ext)
  const lines = content.split(/\r?\n/)

  const findings = []
  const negations = []

  lines.forEach((line, idx) => {
    const lineNum = idx + 1

    for (const rule of DISCLAIMER_PATTERNS) {
      if (rule.re.test(line)) {
        findings.push({
          file: filePath,
          line: lineNum,
          category: 'disclaimer',
          rule: rule.id,
          message: rule.label,
          excerpt: line.trim().slice(0, 140),
        })
      }
    }

    for (const rule of ORACLE_PATTERNS) {
      if (rule.re.test(line)) {
        findings.push({
          file: filePath,
          line: lineNum,
          category: 'oracle_claim',
          rule: rule.id,
          message: rule.label,
          excerpt: line.trim().slice(0, 140),
        })
      }
    }

    for (const rule of VANITY_PATTERNS) {
      if (rule.re.test(line)) {
        findings.push({
          file: filePath,
          line: lineNum,
          category: 'vanity_stat',
          rule: rule.id,
          message: rule.label,
          excerpt: line.trim().slice(0, 140),
        })
      }
    }

    const negMatches = [...line.matchAll(NEGATION_FORMULA_RE)]
    for (const match of negMatches) {
      negations.push({
        file: filePath,
        line: lineNum,
        match: match[0],
        excerpt: line.trim().slice(0, 140),
      })
    }
  })

  if (negations.length > threshold) {
    findings.push({
      file: filePath,
      line: negations[0].line,
      category: 'negation_cadence',
      rule: 'excessive-not-x-formula',
      message: `${negations.length} negation-formula phrases found (max ${threshold} allowed per file)`,
      excerpt: negations.map((n) => `L${n.line}: ${n.excerpt}`).slice(0, 4).join(' | '),
    })
  }

  return {
    file: filePath,
    negationCount: negations.length,
    negations,
    findings,
  }
}

function collectFiles(targets) {
  const out = []
  for (const target of targets) {
    const resolved = path.resolve(target)
    if (!fs.existsSync(resolved)) {
      throw new Error(`Target path does not exist: ${target}`)
    }
    const stat = fs.statSync(resolved)
    if (stat.isFile()) {
      out.push(resolved)
      continue
    }
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          if (!IGNORE_DIRS.has(entry.name)) {
            walk(path.join(dir, entry.name))
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase()
          if (DEFAULT_EXTENSIONS.has(ext)) {
            out.push(path.join(dir, entry.name))
          }
        }
      }
    }
    walk(resolved)
  }
  return out
}

export function scanPaths(targets, options = {}) {
  const files = collectFiles(targets)
  const results = files.map((file) => scanFileContent(file, fs.readFileSync(file, 'utf8'), options))
  const allFindings = results.flatMap((r) => r.findings)
  const totalNegations = results.reduce((sum, r) => sum + r.negationCount, 0)
  return {
    filesScanned: files.length,
    totalNegations,
    totalViolations: allFindings.length,
    byCategory: {
      negation_cadence: allFindings.filter((f) => f.category === 'negation_cadence').length,
      disclaimer: allFindings.filter((f) => f.category === 'disclaimer').length,
      oracle_claim: allFindings.filter((f) => f.category === 'oracle_claim').length,
      vanity_stat: allFindings.filter((f) => f.category === 'vanity_stat').length,
    },
    findings: allFindings,
    filesWithNegations: results.filter((r) => r.negationCount > 0).map((r) => ({
      file: r.file,
      negationCount: r.negationCount,
    })),
  }
}

function parseArgs(argv) {
  const args = { report: false, json: false, threshold: 1, targets: [] }
  for (const token of argv) {
    if (token === '--report') args.report = true
    else if (token === '--json') args.json = true
    else if (token.startsWith('--threshold=')) args.threshold = Number(token.slice('--threshold='.length))
    else args.targets.push(token)
  }
  return args
}

const isMain = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isMain) {
  const args = parseArgs(process.argv.slice(2))
  if (args.targets.length === 0) {
    console.error('Usage: node scripts/lint-editorial-craft.mjs [--report] [--json] [--threshold=1] <path...>')
    process.exit(2)
  }
  const summary = scanPaths(args.targets, { negationThreshold: args.threshold })
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2))
  } else {
    console.log(
      `Editorial craft scan: ${summary.filesScanned} files | ${summary.totalViolations} violations | ${summary.totalNegations} negation phrases`,
    )
    console.log(
      `  Categories: disclaimer=${summary.byCategory.disclaimer}, negation_cadence=${summary.byCategory.negation_cadence}, oracle=${summary.byCategory.oracle_claim}, vanity=${summary.byCategory.vanity_stat}`,
    )
    for (const f of summary.findings) {
      console.log(`  [${f.category}] ${f.file}:${f.line} — ${f.message}\n    ${f.excerpt}`)
    }
  }
  if (!args.report && summary.totalViolations > 0) {
    process.exit(1)
  }
}
