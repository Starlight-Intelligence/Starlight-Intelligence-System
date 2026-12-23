---
name: agent-ready-site
description: Make a brand's website readable and actionable for AI agents by publishing the agentic-web kit — Brand Context Manifest, A2A Agent Card, llms.txt, AI Catalog entry, Content Signals and head links — and proving each with a check. Use when launching or auditing a site for agents, or when someone asks to make a domain "agent-ready" or "visible to AI".
---

# Agent-ready site

## Result

A site that serves the kit in `agentic-web/web-kit/`, adapted to the brand, with a check transcript that each file resolves, validates and agrees with the others.

## Triggers

- New brand site, relaunch, or an audit request for AI or agent visibility.
- A manifest changed and the public copy needs to follow.

## Read and write scope

- Reads: `agentic-web/web-kit/`, the brand's manifest, the site's public directory.
- Writes: files under the site's public or static directory only, on a branch with a pull request.

## Procedure

1. Copy the kit into the site's static root: `.well-known/brand-context.json`, `.well-known/agent-card.json`, `.well-known/ai-catalog.json`, `llms.txt`, the Content-Signal line in `robots.txt`, and the `head.html` links.
2. Replace every Starlight value with the brand's own. The serving host must be in `brand.domains`.
3. Keep `agentPolicy.contentSignals` and the robots.txt `Content-Signal` line identical.
4. Pin design tokens: `node agentic-web/bcm/bcm.mjs hash <tokens.json>` into `design.tokens.sha256`.
5. Validate: `node agentic-web/bcm/bcm.mjs check <manifest> --origin https://{host}`. Aim for L2; L3 needs a signature.
6. Audit the build before launch: `node agentic-web/audit/audit.mjs https://{host} --via http://localhost:{port}`. Fix from the top of its list.
7. After deploy, fetch each URL and confirm a 200 with the right content type, and that the served manifest bytes match the repository file. Run the audit again on the live URL and keep the report.

## Done when

The post-deploy fetch shows every file at 200, `bcm check --origin` passes at L2 or higher, and the robots.txt signals match the manifest.

## Boundaries

- The ARD and AI Catalog formats are drafts; re-check the current field names before publishing and say which draft you followed.
- Do not publish an A2A card for an agent endpoint that does not run. Remove the card or mark the interface as planned in the manifest claims.
- Never deploy to production without the owner's go-ahead.
