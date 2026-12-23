---
name: brand-copy-gate
description: Gate any customer-facing copy against the brand's Brand Context Manifest before it ships — avoided phrases, prohibited unqualified claims, missing qualifiers, protected terms and AI disclosure. Use before publishing or handing off a post, page, email, release note or ad, and whenever someone asks "is this on-brand" or "can we say this".
---

# Brand copy gate

## Result

A PASS or FAIL verdict from `bcm copy`, each finding fixed or explicitly waived by a human, and the final copy with the claims it relies on listed.

## Triggers

- Copy is about to leave the building: publish, schedule, send, or hand to a client.
- A draft makes a capability, performance, pricing or availability claim.

## Read and write scope

- Reads: the manifest (via brand-context-reader) and the draft.
- Writes: the revised draft only. Never edits the manifest.

## Procedure

1. List every factual claim in the draft. Map each to a registered claim id. Unmapped claims are `unknown`: cut them or ask the owner to register them.
2. Run the gate: `node agentic-web/bcm/bcm.mjs copy <manifest> <draft.md> --cite <ids> [--publish]`. Use `--publish` when the copy will go public.
3. Fix each error: C1 remove or register the claim; C2 add the qualifier verbatim; C3 cut the phrase or cite a `verified_live` claim; C4 rewrite without the avoided phrase; C7 stop; C9 add the disclosure label.
4. Apply warnings where they improve the copy (C5 preferred wording, C6 protected-term case). C8 means a human reviews before release.
5. Re-run until PASS. Report the cited claim ids with the final copy.

## Done when

`bcm copy` exits 0 on the final text with the same `--cite` and `--publish` flags the release will use, and the report names who reviewed it when C8 fired.

## Boundaries

- Does not judge taste or strategy. It enforces the manifest; a human owns the message.
- Never waive an error-level finding on your own. Escalate to `agentPolicy.escalation`.
- Never add a claim to the registry to make copy pass. That is the brand owner's call with evidence.
