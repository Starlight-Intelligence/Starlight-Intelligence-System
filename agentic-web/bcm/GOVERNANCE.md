# BCM governance and RFC process

BCM is a draft. Until v1.0 the editors are Starlight Intelligence, and the process is deliberately light.

## How a change lands

1. **Open an issue** titled `BCM RFC: <one line>`. State the problem, the agents or publishers it affects, and what breaks if nothing changes.
2. **Write the RFC** as a pull request adding `agentic-web/bcm/rfcs/NNNN-<slug>.md` from the template below. Include the schema diff, fixtures that pass and fail, and test changes.
3. **Prove it runs.** `node --test agentic-web/bcm/test/bcm.test.mjs` passes, and every new rule has a fixture that triggers it.
4. **Review window:** 14 days for additive changes, 30 days for breaking ones.
5. **Decision:** the editors merge, request changes, or decline with written reasons. A declined RFC can be reopened with new evidence.

Adopting BCM into the SIP substrate (`SIP.md`) is a separate, substrate-tier decision and goes through `/starlight-board` first.

## Compatibility rules

- Adding an optional member: minor version.
- Adding a semantic rule at warning level: minor version.
- Adding an error-level rule, a required member, or removing anything: major version.
- Rule and finding IDs (S*, C*) are never reused.

## RFC template

```markdown
# RFC NNNN: <title>

- Status: draft | accepted | declined | superseded
- Author:
- Affects: schema | semantic rules | copy gate | discovery | signing

## Problem
## Proposal
## Schema diff
## New or changed rules (IDs)
## Fixtures
## Compatibility
## Alternatives considered
```

## Implementations

List your publisher or agent implementation by PR to this file.

| Implementation | Kind | Level / obligations | Link |
|---|---|---|---|
| Starlight reference CLI | checker, signer, copy gate | L1 to L3, obligations 4 to 7 | [`bcm.mjs`](bcm.mjs) |
| starlightintelligence.ai | publisher | L2 (pending deploy) | [`web-kit/`](../web-kit/) |
