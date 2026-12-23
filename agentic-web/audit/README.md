# Agent-ready brand audit

Give it a URL. It reads the public site the way an AI agent does and answers three questions, with the evidence for each: can an agent tell **who** this is, **trust** what it reads, and **act** on it?

You get a score out of 100, the quote or file behind every check, and a list of fixes ordered by the points each one adds. Zero dependencies, Node 20+.

> **Status:** v0.1. The score is a starting point for a conversation, not a certification.

## Run it

```bash
node agentic-web/audit/audit.mjs example.com                        # read it here
node agentic-web/audit/audit.mjs example.com --out reports          # HTML, markdown, JSON and evidence
node agentic-web/audit/audit.mjs --from reports/example.com/evidence.json --format md   # score again, offline
node agentic-web/audit/audit.mjs https://example.com --via http://localhost:3000        # audit a build before launch
node agentic-web/audit/audit.mjs example.com --min 65               # exit 1 below 65, for CI
```

With `--out`, a site that has no brand file also gets `brand-context.draft.json`, a starter manifest to edit. `--help` lists every option and exit code. Behind an HTTPS proxy, set `NODE_USE_ENV_PROXY=1` (Node 22.21 or later).

## Use it from an agent

`mcp.mjs` is an MCP server over stdio. It speaks the 2026-07-28 revision and the older `initialize` handshake.

```json
{ "mcpServers": { "agent-ready-audit": { "command": "node", "args": ["/path/to/agentic-web/audit/mcp.mjs"] } } }
```

| Tool | What it does |
|---|---|
| `audit_site` | Audits one public URL and returns the report as text and as structured data |
| `list_checks` | Returns every check, its weight and how to pass it, without a request |

Set `AUDIT_CONTACT` to a URL or email to let site owners reach you.

## How the score works

| Pillar | Weight | Checks |
|---|---|---|
| **Identify** | 40 | Readable without JavaScript, answer agents allowed, one name, Organization markup, description, own profiles, canonical address, sitemap, honest 404s, llms.txt |
| **Trust** | 30 | Contact route, terms and privacy, valid structured data, security.txt, stated terms for AI use, a brand file, files that agree |
| **Act** | 30 | Readable offers and prices, plain links to the next step, named controls, a declared agent interface, markdown on request |

- **Pass, partly or missing** earns full, half or no credit. "Not applicable" and "could not check" leave the arithmetic.
- **No score is better than a wrong one.** A bot challenge, an unreadable homepage or less than 70% coverage gives no score, with the reason.
- **Young conventions count for little.** llms.txt, brand files, agent catalogs and the like hold at most 25 of the 100 points. A test enforces it.
- **Our own format gets no favors.** A Brand Context Manifest, a Brand Context Protocol `brand.md` and an AdCP `brand.json` earn the same credit. The manifest is validated with [`bcm/`](../bcm/); the other two are only recognized.
- **Blocking training crawlers costs nothing.** That is the owner's choice. Blocking the agents that fetch a page to answer a person does cost points.
- **Claims without a link beside them are listed, never scored.** A word list finds them, so a person has to read them.
- **Same evidence, same score.** `score()` is a pure function of the saved evidence file.

## What it asks of a site

At most 26 GET requests, one at a time, one second apart by default. It obeys robots.txt and crawl-delay, names itself `agent-ready-audit` in the user agent, and never signs in or submits a form. It refuses private and internal addresses, also after a redirect or a DNS change. Behind a proxy, the proxy resolves names, so the DNS part of that guard is the proxy's job.

## What it cannot see

- Content that only appears after scripts run. That is deliberate: many agents never see it either.
- Whether an assistant answers correctly about the brand today. No model is asked.
- Prices, contacts and policies on pages the homepage does not link, or on another host.
- Quality of brand.md, brand.json and commerce profiles. They are recognized, not validated.

Do not publish another brand's score without asking them. Evidence files hold copies of their pages, so keep those private too.

## Test

```bash
node --test agentic-web/audit/test/audit.test.mjs
```
