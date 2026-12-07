---
name: whop-offer-and-funnel-architecture
description: Design and stage fail-closed Whop passes, Polar checkout specs, 4-field waitlist price-band discovery, order bumps, upsell paths, and BYOK self-service adoption rituals across all 8 Starlight studios.
---

# Whop Offer and Funnel Architecture

## Outcome

Structure every Product Studio OS SKU into a cohesive 5-rung value ladder (`Free OSS -> Waitlist w/ priceBand -> DIY Kit EUR 19-199 -> All-Access EUR 349 -> Done-For-You Isolated Tenant`) with staged Whop passes, zero 1:1 support queues, and strict fail-closed checkout controls until Gate G5 passes.

## Use this skill when

- Authoring or upleveling offer specs in `agentic-ops/studios/offers/WHOP-SHOP-UPLEVEL-PACK.{json,md}` or `FUNNEL-AND-CLTV-ARCHITECTURE.md`.
- Wiring a new SKU waitlist, order bump, upsell path, Whop onboarding mini-course, or 7-day async arrival sprint.
- Auditing commerce readiness prior to Human Gate G5.

## Non-Negotiable Rules

1. **Legal Entity Truth:** All offers belong to **Starlight Intelligence** (`eenmanszaak`, KvK registered — no BV exists).
2. **Fail-Closed Until Gate G5:** Keep `checkout_state: "fail_closed_staged"` and Polar checkout returning `503 checkout_unconfigured` until waitlist `priceBand` evidence, Visual QA `>= 26/30`, sandbox webhook-to-refund verification, and Frank's explicit G5 approval exist.
3. **Waitlist Contract:** Pre-launch surfaces capture `["email", "priceBand", "role", "reason"]` with zero fake scarcity or fabricated buyer counts.
4. **Zero 1:1 Support Queue:** Every pass includes BYOK self-service onboarding (`START-HERE.md`, 3–6 module embedded Whop mini-course, recorded office hours) and an explicit **30-day automatic no-questions & duplicate-charge refund** guarantee.
5. **Excluded & Gated Lanes:** Keep `cecilia.chat` excluded from Starlight upsells, and keep `Ocean Intelligence`, `Anime Legends`, and `Unique Collector Artifact` out of checkout ladders until their gates clear.

## Procedure

1. **Map SKU to Value Ladder Rung:**
   - Pair every paid Whop pass (`EUR 27–199`) with a free Rung 0 entry gift and an explicit Rung 1 `priceBand` waitlist route.
2. **Attach Order Bump & Upsell Path:**
   - Add one complementary checkout order bump (`+EUR 19–49`) and a logical post-purchase 1-click upsell toward `Multi-Agent Ops (EUR 199)` or `Starlight All-Access (EUR 349)`.
3. **Embed Self-Service Adoption Rituals:**
   - Define the 3-step first-15-minute quickstart, 7-day async arrival sprint, and community channel (`gencreator.community`, `aiarchitect.community`, `vibeclubs.ai`, `arcanean.org`, `starlightintelligence.org`).
4. **Run Gate G5 Preflight:**
   - Verify catalog ID parity against `studios/product-studio-os.catalog.yaml` and confirm zero credentials or live payment flips exist in git.
