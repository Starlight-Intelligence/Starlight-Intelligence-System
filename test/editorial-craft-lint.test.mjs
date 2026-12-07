import assert from 'node:assert/strict'
import test from 'node:test'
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
