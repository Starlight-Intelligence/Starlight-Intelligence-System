---
name: product-forge
description: Take a product idea from one-line intent to a scoped spec, offer, pricing hypothesis and go-to-market plan using the business-layer templates, and register the result as an offer and claims in the brand manifest. Use when someone proposes a new product, tier, course, service or retreat, or asks to "package", "price" or "launch" an offer.
---

# Product forge

## Result

Three documents and one manifest diff: a product spec, an offer card placed in the offer architecture, a GTM plan, and a proposed `offers[]` entry plus `claims.registry` entries with honest states.

## Triggers

- A new product, tier, service, course or event idea.
- A request to price, package or launch something.

## Read and write scope

- Reads: the manifest, `agentic-web/business/*.md`.
- Writes: new docs under `business/products/<slug>/` and a proposed manifest change on a branch. Never merges the manifest change.

## Procedure

1. Write the problem in the customer's words and name the person who has it. If you cannot name them, stop and ask.
2. Place the idea in `offer-architecture.md`: which ladder rung, what it upgrades from, what it leads to.
3. Fill `product-spec.template.md`: outcome, scope, non-goals, success metric, evidence plan, risks.
4. Price with `offer-architecture.md` §pricing: value anchor, two reference prices, and the test that would change the price.
5. Fill `gtm-playbook.md`: audience, channel, message, launch sequence, success threshold, kill criterion.
6. Propose the manifest diff: the offer with `state: in_development` and each new claim with state and qualifier. Run `bcm check`.

## Done when

The spec names a measurable success metric and a kill criterion, `bcm check` passes on the proposed manifest, and the PR is open for the owner's review.

## Boundaries

- Not financial, legal or tax advice. Flag entity, VAT and consumer-law questions for a professional.
- Never mark an offer `verified_live` before it can be bought.
- Do not promise outcomes the evidence plan cannot measure.
