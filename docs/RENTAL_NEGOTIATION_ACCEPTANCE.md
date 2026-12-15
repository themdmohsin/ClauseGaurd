# Rental and negotiation acceptance

15 December 2026. Existing React/Vinext/Cloudflare stack and existing styles retained. No new dependencies. Source plan was written before implementation in `RENTAL_NEGOTIATION_PLAN.md`.

## Delivered

- Standalone `/negotiate`: local PDF/TXT/OCR or pasted source, user source review, opt-in server room creation without a prior Claude review. Optional wording suggestions can be reused from the existing Review changes view.
- Standalone `/rental-check` plus a normal-review step: fixed 26-field sourced extraction, user corrections/provenance, deterministic server rules, source links, deposit arithmetic and the specified missing-clause checks. `/rental-rules` lists the registry. All seeds remain unverified; no added legal rules, automatic compliance certification or Model Tenancy Act deposit cap.
- D1-backed encrypted negotiation, random separate party capabilities, only token hashes stored, no role cookies/accounts, fragment links and bearer headers, 30-day access expiry, creator deletion, persistent rate limits and compare-and-swap versions.
- Original/proposed differences, exact wording versions, public reasons/comments, history, identical-wording acceptance by both, rejection retaining original, stale-acceptance rejection, reset final confirmation after mutations, deterministic final composition, download and print controls.
- Each proposal/counter receives a code-generated law snapshot from its reviewed candidate inputs. Optional re-extraction uses the same protected Claude pipeline. Known Bengaluru residential scope cannot be silently switched off in a counterparty's inputs. Recipients see the shared inputs and provenance, not the initiator's private review.

## Verification

| Requirement | Evidence |
|---|---|
| Seed rules | All R1-R6 and six missing checks covered, including exact 12-month boundary, year-to-year/yearly rent, auto-renewal, licence caveats, negative penalty wording, monthly/annual rent conversion and zero-rent division guard. |
| Extraction | Live local Claude extraction returned lease, residential, Bengaluru, INR 20,000 rent, INR 200,000 deposit and 18 months in about ten seconds; no unsupported quote fields. A separate browser extraction and reviewed rule run also passed. |
| Provider compatibility | The provider rejects more than 24 optional fields and more than 16 nullable/union fields. Rental extraction therefore follows the existing financial extractor: JSON-only prompt, complete server Zod validation, completion check and source verification. Nullable/missing semantics were preserved instead of weakening the schema. |
| Normal review/revisions | Actual browser Quick review returned eight findings; existing balanced wording suggestions were generated and reused as the negotiation starting point. Normal AI prompts now explicitly defer statutory claims to the sourced rule check. Existing handler tests pass. |
| Two-party browser workflow | Two independent party sessions (separate bearer tokens and client state in two IAB tabs) created a room, countered notice from 30 to 45 days, cleared old acceptance, accepted identical revision 2, proposed another clause from Party B, rejected that clause from Party A, added a comment, confirmed from both roles and downloaded. No real person was contacted; the agreement and names were fictional. |
| Final download | Both browser downloads succeeded: `clauseguard-agreed-draft.txt` and its duplicate. Independent file comparison showed identical 1,087-character output, the agreed 45-day clause, the original rejected entry clause and the exact agreed-draft/not-signed heading. |
| Persistence | After stopping and restarting the development server, the creator session refreshed successfully and still showed the finalized agreed draft. |
| Privacy / authorization | Real route handlers tested against SQLite with all network disabled: private analysis/chat fields rejected at creation; recipient projection excludes private fields, token hashes and other party links; wrong token returns 404; recipient deletion returns 403; both token hashes checked against ciphertext-only persistence. |
| Concurrency / lifecycle | Parallel mutations yield one success and one 409; wrong wording/revision cannot be accepted; overlapping anchors rejected; pending proposals block finalization; expiry blocks access and removes rows; finalized rooms are read-only. |
| Rate limit / cleanup | SQLite-backed limit test rejects excess requests. Protected cleanup rejects unauthenticated access; valid cleanup purges expired rows. Live local cleanup returned HTTP 200 after reloading the new server secret. |
| Secrets | Actual local Claude key, encryption key and cleanup token were absent from all 139 generated files in the final build scan. No secret values are in source or the hosting manifest. |
| Automated checks | 59 unit/regression tests and 16 integration/render tests passed; TypeScript and production build pass. Migration baseline metadata is generated from Drizzle and schema-equivalent to the already-applied immutable SQL. |

## Remaining setup and limits

- **Public deployment is not updated.** The existing Sites project is public-readable, but the current connection's source-write request returns `project_not_found` (404), with no owner/editor role. The same project identity and audience were preserved. Restore owner/editor access before publishing.
- Hosted D1 is requested as `DB`; local D1 is migrated and configured. The hosting platform must provision/apply the committed migration during publication and receive separate stable `NEGOTIATION_ENCRYPTION_KEY` and `NEGOTIATION_CLEANUP_TOKEN` secrets plus its Claude key.
- The protected purge endpoint exists, but no daily hosted schedule has been installed. Configure it for deletion on an idle site. Until then, access still expires after 30 days and physical purge happens on subsequent negotiation traffic; this is not a physical-deletion-at-the-exact-deadline claim.
- Legal source links were fetched, not professionally verified. All `verified` values remain false and `lastChecked` values null. Human legal review of correctness/amendments/applicability is still required. No legal-accuracy improvement is asserted.
- Manual corrected values are explicitly human-provided assertions. A verified quotation proves its presence, not semantic extraction correctness. Per-version checks are not a guarantee about every later combination of clauses. Both parties must review the assembled text.
- No live chat, accounts, e-signatures, payments, legally binding signature verification or PDF-layout preservation. Print controls/styles are implemented and visually inspected as page controls; an actual physical print or browser Save-PDF dialog was not completed.
- Localhost links work on the same computer. Cross-device public sharing requires the hosted deployment and setup above.
