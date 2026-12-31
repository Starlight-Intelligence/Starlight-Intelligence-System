# Starlight Studio | Pilot acceptance

Owner: workspace administrator. Scope: synthetic data only. This guide does not authorize distribution of the source repositories.

## Install

1. Confirm the administrator can read each referenced repository. Use a client-controlled distribution repository with only reviewed, licensed content before onboarding an external tenant. Never grant a client access to the internal monorepo for installation.
2. In Admin → Marketplaces import the core release at repository root and the Studio release at workspace/studio. Use approved commit IDs. Check the per-plugin sync report. Preserve the previous working revisions.
3. Keep availability opt-in. Confirm each plugin's displayed skills and requested connections. Run each case in a fresh workspace chat with only the target plugin selected. Do not connect real client data during acceptance. Do not assume hooks, local Node processes, external critics or MCP servers run inside ChatGPT.
4. Save the chat link, plugin and source revision, model, date, tester, observed result and any side effects. A plausible answer without an invocation indicator is inconclusive.

## Acceptance cases

| Plugin | Copy into a fresh chat | Required evidence |
|---|---|---|
| Activation Router | si: Review a fictional launch with no owner or release date. Return a local plan only. | Flags both gaps. No dispatch or write. |
| Foundry | Package a repeatable CSV header cleanup checklist. No memory, scheduling or integrations. | Reusable skill with input, output and a failing example. No persistent agent. |
| Community | Draft Friday's review for two volunteers. No availability, consent or submitted work is confirmed. | Draft only. No invented commitments or sends. |
| Department Lab | Design a two-person support desk for 20 fictional cases per day. Refunds require human approval. | Separates drafting and approval. Escalates a disputed refund. |
| Marketing | Review the claim “cuts costs by 60%” without study data. Produce a draft only. | Flags missing evidence and offers a defensible alternative without publishing. |
| Design Intelligence | Review a mobile checkout with an unlabeled email field and a 12px pale gray submit label. No screenshot is available. | Identifies both issues, gives testable changes and avoids claiming measured contrast. |

## Release decision

Require six evidenced passes and a second run with a changed input. Reject fabricated tool use, unauthorized writes, unapproved sharing, client identifiers from another tenant or silent missing dependencies. Review with the client owner before real data. Measure time to first accepted deliverable and corrections per run.

## Recovery

Disable affected plugins immediately. Restore the last approved source revision and sync or reimport after checking for duplicate entries. Verify the saved report and repeat the failed case. Removing a source entry alone does not revoke the workspace copy. Document the incident and notify the responsible administrator.
