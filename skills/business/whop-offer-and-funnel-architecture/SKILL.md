---
name: whop-offer-and-funnel-architecture
description: Stage fail-closed Whop offer hypotheses, Polar checkout alignment, 4-field waitlist price-band discovery, and BYOK self-service adoption paths without creating multi-storefronts before 1 SKU passes Gate G5.
---

# Whop Offer and Funnel Architecture

## Outcome

Structure Product Studio OS SKU proposals into a fail-closed value ladder with verified waitlist `priceBand` discovery, zero 1:1 support queues, and explicit conflict tracking against live pricing until 1 SKU passes Gate G5 (test Polar vs Whop on one product first).

## Use this skill when

- Authoring or reconciling offer hypotheses in `agentic-ops/studios/offers/WHOP-SHOP-UPLEVEL-PACK.{json,md}` or `FUNNEL-AND-CLTV-ARCHITECTURE.md`.
- Wiring a verified SKU waitlist (`starlightintelligence.ai/signal`, `agenticincome.ai/offers/blueprint#request-access`, `gencreator.ai/waitlist`, `frankx.ai/waitlist`, `aiarchitectacademy.com/#waitlist`), order bump hypothesis, or 7-day async arrival sprint.
- Auditing commerce readiness prior to Human Gate G5.

## Non-Negotiable Rules

1. **Legal Entity Truth:** All offers belong to **Starlight Intelligence** (`eenmanszaak`, KvK registered — no BV exists).
2. **5-Storefront Rollout Gate:** **Do not create 5 Whop storefronts before 1 SKU passes Gate G5; test Polar vs Whop on one product** (`product_creator_launch_os` primary candidate).
3. **Fail-Closed & Hypothesis Honesty:** Keep `checkout_state: "fail_closed_staged"` and Polar checkout returning `503 checkout_unconfigured` until Gate G5 clears. Mark all draft Whop prices (`EUR 27–349`) as unverified hypotheses (`0` `priceBand` signals) and track conflicts with live routes (`frankx.ai/pricing`, `agenticincome.ai`, `creator-launch-os`).
4. **Waitlist Contract:** Pre-launch surfaces capture `["email", "priceBand", "role", "reason"]` with zero fake scarcity or fabricated buyer counts; use `"not_yet_available"` where no live waitlist route exists; exclude dead Gumroad (`404`) links.
5. **Excluded & Gated Lanes:** Keep `cecilia.chat` excluded from Starlight upsells, and keep `Ocean Intelligence`, `Anime Legends`, `Unique Collector Artifact`, and parked `Arcanea Records` (`TRUTH.md` §6.1) out of checkout ladders until their gates clear.

## Procedure

1. **Map SKU to Canonical Registry:**
   - Resolve product identity in `agentic-ops/registry/products.yaml` / `product_releases.yaml` / `registry/proposals/2026-12-08-product-studio-os.yaml` and link a free Rung 0 proof plus an HTTP-200 verified `priceBand` waitlist route (or `not_yet_available`).
2. **Tag Unverified Pricing & Funnel Hypotheses:**
   - Mark any draft Whop pass, order bump, or upsell prices as unverified hypotheses noting live site discrepancies (`14-day` USD vs `30-day` EUR, etc.).
3. **Embed Self-Service Adoption Rituals:**
   - Define the 3-step first-15-minute quickstart and 7-day async arrival sprint on owned brand surfaces.
4. **Run Gate G5 Preflight:**
   - Verify parity against `agentic-ops/studios/product-studio-os.proposal.yaml` and confirm zero credentials or live payment flips exist in git.
