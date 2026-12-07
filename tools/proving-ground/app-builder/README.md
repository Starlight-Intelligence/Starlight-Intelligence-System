# AI App Builder Field Kit · 1.0.0

What can a builder deliver from one brief before the operator intervenes? Run [the exact prompt](prompt.txt) against a new workspace, export its first deliverable and grade the live application independently. The starter workload is a one-day festival programme, small enough to reproduce, with state transitions that a screenshot cannot prove.

| Workload | Shared acceptance target | State |
| --- | --- | --- |
| Responsive web | Six sessions, compound filtering, persistent saves and keyboard use at two widths | Field Notes v1, active |
| Commercial | Two isolated users, persisted draft-to-published listings, authorization checks on each read/write and a test-only purchase state | Queued, protocol not frozen |
| Mobile | Offline retrieval of a saved itinerary, restore after relaunch, platform accessibility labels, installable test build on the declared device | Queued, protocol not frozen |
| Repository change | Repair the same pinned regression from a clean checkout, run pre-existing and new regression tests, export a reviewable patch | Queued, protocol not frozen |

## Reproduce the first workload

1. Start a clean project with no prior messages, code or attachments. Record the date, channel (CLI, website, plugin), version and plan. Confirm an eligible allowance or a hard incremental-spend cap. For a free-only run use zero incremental spend. Avoid attaching account identifiers or private projects. Free-model data handling can differ by provider.
2. Send the complete UTF-8 file with unchanged words and line breaks. Its SHA-256 is `84a646ebe379f5fecb81000ec1796bf142f7b3d18efbfcb9075b7e913b5ab5d0`. Use the normal build mode for the selected cost tier, with the chosen model and actual routed model recorded separately. Choose no template. A 15-minute wall-clock limit includes queuing inside the builder and ends at first deliverable or timeout. Record installation/setup time separately when measured. Allow normal in-workspace actions. Count every human action after prompt submission, including approvals or file edits.
3. Preserve the original output and provider events. A second prompt, source edit or paid retry starts another condition. Bind export and evidence to SHA-256. Name the exact demo and export limitations.
4. Inspect the source and run the app in an isolated, clean environment. Use the same Chromium version, viewport and harness version for all builders. From this directory, install the pinned evaluator and evaluate a served app:

   ```bash
   python -m venv .venv
   . .venv/bin/activate
   pip install -r requirements.txt
   python -m playwright install chromium
   python evaluate.py http://127.0.0.1:8000 evidence/run-01
   ```

   Start the sample export in a separate terminal with `python3 -m http.server 8000 --bind 127.0.0.1 --directory runs/2026-11-29-kilo-01/source`. Use `--chromium /path/to/chromium` to pin a system binary. Each invocation needs a new output directory. An unavailable server or browser is a harness failure; restore the environment before scoring. Each of five test groups opens a fresh profile at 360 and 1280 pixels. The evaluator records screenshots, individual outcomes, browser version and prompt digest, then exits nonzero on any failed group.
5. Preserve the pre/post credit meter or provider usage events. Keep build charges, inference, subscription allocation, hosting and third-party charges distinct. Use null for unavailable fields. Avoid deriving unit prices from a vendor's credit count without an applicable published conversion. Store paths and hashes for redacted receipts in the run record. Retain the unsanitized original privately when it includes account data.
6. Publish pass/fail counts with run count, variant, date, limitations and specific failure examples. Record reviewer judgments separately. A single run identifies a reproducible observation for one condition. Comparative cost or reliability claims require matched tasks, differences in channels/cost tiers disclosed and independent repetitions. Never map an untested vendor to zero performance.

## What the checks measure

| Group | Observable outcome |
| --- | --- |
| Schedule | Six semantic articles in the supplied order with exact titles, rooms, tracks, start/end times and named buttons |
| Filters | All track choices return the expected subset. Search combines with track case-insensitively. An empty result offers a working reset |
| Saves | Keyboard activation persists through reload, clear-filters preserves saves, removal survives reload |
| Keyboard | Tab navigation reaches every initial filter and Save control |
| Width | Page width fits its viewport horizontally |

Inspect visual hierarchy, typography, readability, focus continuity, reduced motion, magnification, HTML semantics and layout at additional widths separately. Automated keyboard reachability does not prove complete accessibility. Review the exported dependencies, local state handling, external requests, reproducibility, source licensing and deployment controls. Security findings come from ordinary source and behavior review of this generated application. Defer commercial readiness until the commercial workload runs. A pass count alone cannot justify an editorial recommendation.

## First evidence

See the [Kilo run card](runs/2026-11-29-kilo-01/README.md) and [structured record](runs/2026-11-29-kilo-01/result.json). Additional vendors are pending. This companion experiment does not change the Proving Ground's system score.

## Record format

Copy the structure of the first run's result.json for each newly executed run. Set unknown numerics and URLs to null, and use an empty array only for an observed absence. `conditions` describes the chosen channel, version, model, time cap and expected spend. `execution` records actual time, interventions, status and runtime models. `costs` distinguishes cash, usage, hosting, inference and included credits. `quality` separates mechanical checks, source review and visual observations. `evidence` binds redacted events, source, demonstration media and checks to their content hashes. Freshness is the run date and the exact version and model, never a claim about a later plan.

To verify the evidence without installing dependencies, run `python verify.py` from this directory. Individual runs are immutable. Corrections take a new record linking the earlier revision.
