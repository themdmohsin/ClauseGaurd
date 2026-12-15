# Bengaluru rental check and two-party negotiation

15 December 2026. Reuse React/Vinext, existing CSS, Zod, guarded Claude calls, streaming completion and source-quote matching. Do not alter the ordinary review pipeline.

## Data and storage

- Rental terms are a fixed sourced schema. Claude extracts; users review/correct; deterministic rules produce findings from a single data registry. All seeded rules remain unverified. Missing/unsupported applicability never implies compliance.
- Negotiation is a versioned state machine over the original document, anchored clause proposals, immutable wording versions, two-party acceptance, public reasons/comments, history and final confirmations. No private analysis/chat/notes/calculations enter its strict input or response schema.
- Cloudflare D1 persists encrypted room aggregates and hashed capability tokens. AES-GCM uses an ignored server key and room/version-bound additional data. Compare-and-swap versions prevent stale actions and lost updates. Rooms expire after 30 days, expired rows are purged during room traffic, and the creator can delete. Document the cleanup behavior and hosting setup.
- Secret links use URL fragments; browser requests send tokens in Authorization headers. Tokens are generated with cryptographic randomness and only their hashes are stored. No accounts or signatures.

## Routes and files

- `shared/rental/*`: terms, rule registry, deterministic evaluator and tests.
- `lib/rental-extraction.ts`, `/api/rental/extract`, `/api/rental/check`: source-verified extraction and code-only evaluation.
- `shared/negotiation.ts`: proposal/history/acceptance transitions, exact anchored composition and tests.
- `lib/negotiation/*`, `db/schema.ts`, `drizzle/0000_negotiation.sql`: encryption, persistent access/rate limits, optimistic concurrency and server DTOs.
- `/api/negotiations`, `/api/negotiations/[id]`, `/actions`, `/law-preview`, `/download`: opt-in creation, bearer-auth access, state changes, candidate check and finalized download.
- `app/rental-check.tsx`, `app/negotiation-create.tsx`, `app/negotiation/[id]/*`, shared styling: reviewed inputs, source-linked findings, separate party views, text differences, history and print/download.

## Invariants and verification

Every proposal/counter has a shared deterministic law snapshot based on reviewed candidate terms. Both parties see input provenance. A proposal requires acceptance of the same revision and exact wording from both; countering clears earlier acceptance. Rejection retains original wording. Any substantive mutation clears final confirmations. Overlapping anchors are rejected. Finalization requires no pending proposals and two confirmations of the same room version; only code performs replacements. Finalized rooms are read-only except creator deletion.

Verify all supplied rules, missing values, leave/licence applicability, source rejection, stale/concurrent updates, token roles, expiry, encryption, private-data exclusion and deterministic composition. Run two independent browser sessions through proposals/counter/accept/reject/comment/final confirmation/download. Use fictional contracts only. Maintain existing tests/build. Report any unavailable hosting access or browser permissions; do not bypass them.

## Hosting reconnaissance

Existing Site is Cloudflare-hosted with no D1 binding yet. Add `d1: "DB"` to the existing hosting manifest and use the starter's existing local D1 configuration. Source migrations are already copied by the Sites build plugin. On this session, public metadata is readable but the source-write credential again returned `project_not_found` (404); continue in the authorised existing local/GitHub checkout and report publication as blocked if access is not restored.
