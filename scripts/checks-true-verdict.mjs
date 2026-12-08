#!/usr/bin/env node
/**
 * True verdict: name the exact check context blocking a pull request.
 *
 * This exists because "0 failing check runs" is not the same as "not blocked".
 * A sweep that filters `conclusion === "failure"` reports zero failures on a PR
 * whose real blocker is an `action_required` context from a review App. That
 * mistake produced a wrong diagnosis on this estate: eight PRs
 * (gencreator#361, starlight-command-center#141/#144, agentic-ops-hub#484/#615,
 * starlight-kernel#30, starlight-design-intelligence#73/#74) were recorded as
 * "polluted rollup / false red". Run against them, this script reports
 * `polluted: 0` and names the real blocker -- `Starlight Review=action_required`.
 * The hypothesis of stale-context false reds was refuted by this tool.
 *
 * It takes the LATEST context per name (by completed_at/started_at) so a
 * superseded suite cannot shadow a newer one, then lists every context whose
 * verdict is not success/neutral/skipped. `polluted` is only true when the PR
 * is UNSTABLE and there is genuinely nothing blocking -- which, so far, never
 * happened.
 *
 * Usage:
 *   node scripts/checks-true-verdict.mjs --repo owner/name --pr 123
 *   node scripts/checks-true-verdict.mjs --repo owner/name --scan 30
 *
 * Exit codes: 0 nothing blocking or polluted, 1 polluted PR found, 2 usage/API error.
 */
const API = 'https://api.github.com';
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!token) { console.error('GH_TOKEN or GITHUB_TOKEN is required'); process.exit(2); }

const args = process.argv.slice(2);
const arg = (name, fallback = null) => { const i = args.indexOf(name); return i === -1 ? fallback : args[i + 1]; };
const repo = arg('--repo');
const prArg = arg('--pr');
const scanArg = arg('--scan');
if (!repo) { console.error('--repo owner/name is required'); process.exit(2); }

async function api(path) {
  const res = await fetch(API + path, {
    headers: { accept: 'application/vnd.github+json', authorization: 'Bearer ' + token, 'x-github-api-version': '2022-11-28' },
  });
  if (!res.ok) throw new Error(path + ' -> ' + res.status + ' ' + res.statusText);
  return res.json();
}

const GREEN = new Set(['success', 'neutral', 'skipped']);

function latestByName(contexts) {
  const best = new Map();
  for (const c of contexts) {
    const name = c.name || c.context || '(unnamed)';
    const stamp = c.completed_at || c.started_at || c.updated_at || c.created_at || '';
    const prev = best.get(name);
    if (!prev || stamp > prev.stamp) {
      best.set(name, { name, stamp, verdict: c.conclusion || c.state || 'pending' });
    }
  }
  return [...best.values()];
}

async function inspect(number) {
  const pr = await api('/repos/' + repo + '/pulls/' + number);
  const sha = pr.head.sha;
  const runs = await api('/repos/' + repo + '/commits/' + sha + '/check-runs?per_page=100');
  const status = await api('/repos/' + repo + '/commits/' + sha + '/status');
  const contexts = runs.check_runs.concat(
    status.statuses.map((s) => ({ name: s.context, state: s.state, completed_at: s.updated_at })),
  );
  const latest = latestByName(contexts);
  const blocking = latest.filter((c) => !GREEN.has(c.verdict));
  const rollup = pr.mergeable_state;
  return {
    number,
    draft: pr.draft,
    rollup,
    contexts: latest.length,
    blocking: blocking.map((c) => c.name + '=' + c.verdict),
    polluted: rollup === 'unstable' && blocking.length === 0,
  };
}

async function main() {
  const list = prArg
    ? [Number(prArg)]
    : (await api('/repos/' + repo + '/pulls?state=open&per_page=' + (Number(scanArg) || 30)))
        .filter((p) => !p.draft)
        .map((p) => p.number);
  const results = [];
  for (const n of list) {
    try { results.push(await inspect(n)); }
    catch (error) { results.push({ number: n, error: String(error.message || error) }); }
  }
  const polluted = results.filter((r) => r.polluted);
  console.log(JSON.stringify({ repo, scanned: results.length, polluted: polluted.length, results }, null, 2));
  if (polluted.length) {
    console.error('\n' + polluted.length + ' PR(s) read red only because of stale contexts: ' + polluted.map((r) => '#' + r.number).join(', '));
    process.exit(1);
  }
  console.error('\nNo polluted PRs found.');
}

main().catch((error) => { console.error(error); process.exit(2); });