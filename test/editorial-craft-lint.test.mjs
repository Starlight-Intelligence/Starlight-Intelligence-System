import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { scanFileContent } from '../scripts/lint-editorial-craft.mjs'

test('detects defensive disclaimers, stale Oracle claims, vanity counts, and excessive negation cadence', () => {
  const slopSample = `
export default function BadPage() {
  return (
    <main>
      <h1>Studio is not open yet. Join the waitlist.</h1>
      <p>A format, not a platform. The product is the system you run, not a folder of lessons.</p>
      <p>Oracle Cloud AI infrastructure for teams. No tricks, no pressure.</p>
    </main>
  )
}
`
  const result = scanFileContent('app/bad/page.tsx', slopSample, { negationThreshold: 1 })
  const rules = new Set(result.findings.map((f) => f.rule))

  assert.ok(rules.has('disclaimer-not-open-yet'))
  assert.ok(rules.has('disclaimer-no-tricks'))
  assert.ok(rules.has('stale-oracle-cloud-ai'))
  assert.ok(rules.has('excessive-not-x-formula'))
  assert.equal(result.negationCount, 2)
})

test('detects hardcoded unverified downloadsCount in JSON data', () => {
  const jsonSample = JSON.stringify({
    id: 'test-magnet',
    stats: { downloadsCount: 4250, rating: 4.9, pageCount: 48 },
  })
  const result = scanFileContent('data/lead-magnets.json', jsonSample)
  assert.equal(result.findings.length, 1)
  assert.equal(result.findings[0].rule, 'unverified-downloads-count')
})

test('ignores negation words inside TypeScript comments while still checking public strings', () => {
  const commentedCode = `
// Not a real API call, rather than mocking fetch
export function CleanComponent() {
  return <p>Build sovereign systems with clarity and speed.</p>
}
`
  const result = scanFileContent('components/Clean.tsx', commentedCode, { negationThreshold: 0 })
  assert.equal(result.findings.length, 0)
  assert.equal(result.negationCount, 0)
})

test('passes sharp modern copy with at most one deliberate contrast', () => {
  const cleanPage = `
export default function FrontierPage() {
  return (
    <main>
      <h1>AI, freedom, and imagination for people building what comes next.</h1>
      <p>Every Friday: frontier AI shifts, one deep system teardown, and one runnable agent skill.</p>
      <p>Built for independent architects, founders, and creative studios.</p>
    </main>
  )
}
`
  const result = scanFileContent('app/newsletter/page.tsx', cleanPage, { negationThreshold: 1 })
  assert.equal(result.findings.length, 0)
})

test('counts bare-noun contrasts after comma-not without an article', () => {
  const sample = `
export default function Page() {
  return <p>Systems, not lessons. Evidence, not promises.</p>
}
`
  const result = scanFileContent('app/bare/page.tsx', sample, { negationThreshold: 1 })
  assert.equal(result.negationCount, 2)
  assert.ok(result.findings.some((f) => f.rule === 'excessive-not-x-formula'))
})

test('preserves protocol-relative URLs and regex literals when stripping comments', () => {
  const sample = `
const pattern = /https?:\\/\\/example\\.com/;
export function LinkBanner() {
  return <a href="//example.com">A format, not a platform. A system, not a course.</a>
}
`
  const result = scanFileContent('components/Banner.tsx', sample, { negationThreshold: 1 })
  assert.equal(result.negationCount, 2)
  assert.ok(result.findings.some((f) => f.rule === 'excessive-not-x-formula'))
})

test('limits downloadsCount vanity check to hardcoded numeric/string values', () => {
  const validTs = `
export interface Stats { downloadsCount: number }
export const stats = { downloadsCount: await getVerifiedDownloadCount() }
`
  assert.equal(scanFileContent('lib/stats.ts', validTs).findings.length, 0)

  const hardcodedString = JSON.stringify({ stats: { downloadsCount: '4,250+' } })
  const res = scanFileContent('data/lead-magnets.json', hardcodedString)
  assert.equal(res.findings.length, 1)
  assert.equal(res.findings[0].rule, 'unverified-downloads-count')
})

test('runs CLI entrypoint correctly from paths containing spaces', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sis lint space '))
  try {
    const srcScript = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../scripts/lint-editorial-craft.mjs',
    )
    const copiedScript = path.join(tmpDir, 'lint-editorial-craft.mjs')
    const fixtureFile = path.join(tmpDir, 'slop.json')
    fs.copyFileSync(srcScript, copiedScript)
    fs.writeFileSync(fixtureFile, JSON.stringify({ downloadsCount: 4250 }), 'utf8')

    let exitCode = 0
    let stdout = ''
    try {
      stdout = execFileSync(process.execPath, [copiedScript, fixtureFile], {
        encoding: 'utf8',
      })
    } catch (err) {
      exitCode = err.status ?? 1
      stdout = `${err.stdout ?? ''}${err.stderr ?? ''}`
    }
    assert.equal(exitCode, 1)
    assert.match(stdout, /unverified-downloads-count|Hardcoded unverified downloadsCount/)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})
