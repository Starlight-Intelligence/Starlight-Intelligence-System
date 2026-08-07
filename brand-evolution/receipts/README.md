# Evolution verification receipts

Receipts are append-only evidence records. A later receipt may supersede an earlier
one, but historical files remain present and must say when they are no longer current.

A verification receipt records observed commands and results; it does not grant
runtime authority. Never include local machine paths, secrets, private keys, or
claims that were not independently checked. Release evidence must bind an immutable
Git commit, the exact distributed engine manifest, a reviewed public key, and a
signature from that key.

The 2026-08-07 implementation receipt is retained as a superseded pre-hardening
snapshot. The security-hardening receipt is the current local evidence record.
