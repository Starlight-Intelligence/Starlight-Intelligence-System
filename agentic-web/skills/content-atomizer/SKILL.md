---
name: content-atomizer
description: Turn one pillar piece (essay, talk, demo, release) into a channel-ready set of atoms — posts, thread, newsletter section, short-video script, page update — each in the brand's voice and each passing the copy gate. Use when someone says "repurpose", "atomize", "turn this into posts", or plans a launch across channels.
---

# Content atomizer

## Result

A content pack in `content/<date>-<slug>/`: the pillar, a distribution matrix, and one file per atom with its channel, cited claims, CTA and gate result.

## Triggers

- A finished pillar piece and a distribution goal.
- A launch that needs the same message across several channels.

## Read and write scope

- Reads: the manifest, the pillar, `agentic-web/content/templates/`.
- Writes: the content pack directory only. Never schedules or posts.

## Procedure

1. Load the manifest. Pick the voice mode that fits (for Starlight: horizon for launches, operator for product updates, academy for teaching).
2. Extract from the pillar: one core idea, three supporting points, every factual claim mapped to a claim id, and one action for the reader.
3. Fill `templates/distribution-matrix.md`: channel, format, audience, hook, CTA, cited claims, owner, date.
4. Draft each atom from `templates/atom.md`. One idea per atom. The hook names what the reader gets.
5. Gate every atom: `bcm copy <manifest> <atom.md> --cite <ids> --publish`.
6. Write the pack index with gate results and open review items.

## Done when

Every atom file records a PASS from `bcm copy --publish`, and the matrix has an owner and date for each row.

## Boundaries

- No engagement bait, fake urgency or invented numbers.
- Never publish or schedule. Hand the pack to a human or a publishing tool the owner approved.
- Do not reuse another brand's audience language or canon.
