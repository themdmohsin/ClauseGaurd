# ClauseGuard upgrade

## Recon

- Package manager: npm (`package-lock.json`); `npm run typecheck`, `npm test`, `npm run build`.
- Entry: `app/page.tsx` -> `app/workspace.tsx`; root `app/layout.tsx`.
- Existing flow: `Workspace` handles input/risk review; `AgreementTools` in `app/agreement-tools.tsx` owns chat/revisions/draft. React state `result` and `reviewTab` select views; no five-step router exists. Extend this state to the requested six-step navigation without discarding tools state.
- Extraction: `lib/extract-document.ts`, PDF.js 6.5.438 and local Tesseract.js 7.0.0. OCR is reviewed before consented analysis.
- Document/pages/findings are component state in Workspace. Chat/history/proposals/accepted edits/draft live in AgreementTools; no persistent document database.
- Worker: generated Vinext fetch entry `dist/server/index.js`; `vite.config.ts`, `worker/index.ts`; routes `app/api/{status,analyze,chat,revise}/route.ts`.
- Prompts: `SYSTEM_PROMPT` in `lib/analysis.ts`; `CHAT_PROMPT`, `REVISION_PROMPT` in `lib/collaboration.ts`.
- Validation: Zod 4 import API; schemas and `verifyReport`/`locateQuote` in analysis; `verifyCitations`, `verifyProposals`, `composeDraft` in collaboration.
- Finding fields: title, severity (high/medium/low), category, quote, page, explanation, implication, question.
- Styling: authored CSS (`app/clauseguard.css`, `app/tools.css`), Tailwind import; tokens `--green`, `--muted`, `--border`; Manrope and DM Sans.
- Routing: Vinext App Router already exists; use real `/evaluation` and `/dev/integrity-test` routes rather than adding hash routing.
- Test runner: native Node test runner (12 existing tests). Keep it, use `node --experimental-strip-types --test` for added tests; no Vitest dependency needed.
- Model: `claude-sonnet-4-6`, runtime `ANTHROPIC_MODEL` override preserved.
- User's video: rounded white cards, muted sage/grey canvas, pill navigation, green/black emphasis. Apply to the existing workspace without adding unrelated accounts or features.

## Execution notes

- Hosted source write credential returned `project_not_found` on 14 Dec 2026 despite public metadata being readable. Continue the authorized upgrade in the existing local checkout; retry hosted access after verification. Keep the existing Site identity.
- Evaluation results must be generated from real runs. Until then the results page displays its empty state, and benchmark claims remain explicitly unmeasured.

## Phase 9 and final acceptance (14 Dec 2026)

Evaluation page, accessible tables, recurrence bars, measured-data validation, honest empty state and documentation added. README claims were adjusted from the proposed copy so they do not imply an unperformed benchmark. Default model constant is shared by worker and harness without changing its value. Final review also separated upload/paste integrity state, applied sanitising to direct API requests, required the complete terms-response shape and bounded editable days/rates. A new review resets stepper scrolling.

### Verification

This table records the initial upgrade acceptance. The live-API follow-up below supersedes its credential blocker for local analysis and term extraction.

| Acceptance item | Outcome and evidence |
|---|---|
| Typecheck, tests, build | PASS: 36 unit/regression tests; 7 in-process integration/render tests; production build. Logs: `work/phase-final-checks.log`. |
| Original PDF/TXT/paste/scanned flow | PARTIAL: actual browser PDF/TXT extraction, source highlighting and original illustrative chat/revision/draft flow passed. Real API flow and newly rechecked scanned-file path await working credentials/browser permissions. |
| White-text injection | PASS for real browser Step 1: one hidden item, instruction pill and working source highlight. Step 2 model behaviour is unmeasured; prompt/attempt verification is covered by offline tests. |
| Tiny-print clause | PASS in real browser detector; 2 pt reason and integration-finding construction are implemented. Model-driven downstream revision walkthrough remains unverified. |
| Off-page / covered / clean PDF | PASS in actual six-sample browser run, after the display-list correction. |
| Invisible Unicode text | PASS: decoded message shown; browser DOM read confirmed no suspicious code points remained in the document viewer. |
| Scanned PDF with invisible OCR layer | NOT RUN as a new end-to-end fixture; image pages using only invisible text rendering are explicitly excluded by scanner. Do not infer a benchmark from this implementation rule. |
| Standard / Quick review counts | PASS in controlled integration: three concurrent real handlers + SDK serialization and merge produced 3/3 labels; unit tests cover single-pass label. Browser live-model badge walkthrough is pending. |
| Numbers sample and scenario arithmetic | PASS in real route-handler integration with a clearly stubbed provider: 120000, 3 milestones, 90 days, rate 0, unlimited liability, IP signing. First milestone / 30000 paid -> 0 more. Shared maths tests cover all fee/cap branches. This is not live model-extraction evidence. |
| Edited / Reset / live scenario controls | Implemented and typechecked; full browser input walkthrough pending because local key is rejected and isolated preview origin was declined. |
| Chat / revision nonce boundaries | PASS: unit and handler integration tests; no sensitive worker logging used. |
| `/dev/integrity-test` | PASS: 6/6 observed in browser. Download permission was declined by automatic browser approval; results export was not recreated through another mechanism. |
| Dry-run plan and cost | PASS; API guard test proves calls require --yes. No paid benchmark run. Dataset endpoint returned 403. |
| Evaluation absent / present data | PASS absent-state browser check. Present-data sections, zero-eligible ASR handling and fixture warning verified by server-render integration tests, not a populated-results browser screenshot. No fake `public/eval-results.json` exists. |
| Frontend secrets | PASS: no `sk-ant` string in dist/client; exact local credential absent from all 102 generated build files. Credentials, datasets and caches remain ignored. |
| Publication | BLOCKED: current Sites connection lists zero owned/editable Sites; original project metadata is public-readable but write-credential requests return project_not_found. Original public deployment was not changed. |

### Remaining external requirements

- The replacement local key now authenticates. Live analysis and term extraction passed in the follow-up below; chat and revision still need a real-provider walkthrough.
- Edit access to the original ClauseGuard Site through the correct connected owner/editor account for publication.
- Follow-up: the official CUAD source was acquired and the authorised USD 5 pilot below was completed. Broader legal-risk evaluation and independent labels remain outstanding. The older Evaluation page stays empty because its matching method differs from this pilot's.
- Browser approval rejected the detector-results download and access to the separate isolated localhost test origin. No alternate browser surface or indirect export was used to bypass either rejection. API tests instead ran wholly in process with all real network disabled.

## Phase 0

Recon complete. Application source unchanged; original checks recorded in `work/phase-0-checks.log`.

## Phase 1
Shared pure TypeScript library, global sanitized spans, compatible tuple wrapper and terms maths added. Quote matching prefers exact punctuation before stripping wrapping quotes; UTF-16 mapping handles emoji. Unquoted non-null AI terms are also rejected. Existing case-sensitive test updated for the specified case-tolerant matching. Node runner retained; 22 tests, typecheck and build pass. tsx and pdf-lib are development-only. No UI/chart dependencies added.


## Phase 2
Local rendered-page integrity scan, sanitised PDF/TXT/paste/OCR state, Unicode report, extracted-text highlights and demo loader added. Existing input limit (30 pages) preserved. Rendering is capped at 6 MP for memory safety. Pages with only invisible OCR rendering over an image are excluded from hidden-text flags. Full browser detector verification is scheduled after Phase 7 samples. Typecheck, 22 tests and build pass.


## Phase 3
Original analysis system prompt moved unchanged to shared/prompts/base.ts; builder preserves the legacy JSON turn when added defences are disabled. Fresh nonce tags, security rules and reminders used in analysis/chat/revision. Metadata is also explicitly untrusted. Source-verified injection attempts and banner added; integrity metadata bounded to 3000 characters. Model response schema excludes UI-only provenance/confidence. Prompt builder unit tests replace sensitive worker logging. Typecheck, 26 tests and build pass.


## Phase 4
Parallel 1/3/5 passes, clamped temperature, progress and partial-failure handling added. Merge uses source overlap/category and successful-pass denominator; local integrity findings appear first without model confidence. Optional badges and hide-uncertain control added. Raised per-isolate analysis allowance from one concurrent/10 hourly to five concurrent/30 hourly to support requested multi-pass reviews; these remain best-effort limits. Typecheck, 28 tests and build pass. Zenodo dataset metadata request returned HTTP 403; no benchmark results fabricated.


## Phase 5
Added extract_terms route with existing consent, bounds, rate/error guards and unchanged Claude model. Terms prompt follows the supplied schema; JSON object parsing and source/range/enum validation reject unsupported values. SDK typings no longer declare temperature, so the requested legacy parameter is forwarded via object spread; runtime support awaits a valid local credential. Local key returned 401 in a minimal provider probe (no key logged). Typecheck, 29 tests and build pass.


## Phase 6
Six-step navigation added using existing React state; chat/revision/draft state remains mounted. Run the numbers uses sourced editable terms with reset and deterministic cancellation/late-payment/liability cards. Extraction starts only when this step is opened with consent. Skip and Continue lead to chat. Video-inspired rounded sage dashboard styling applied with existing CSS/icons; no chart libraries. Typecheck, 29 tests and build pass. Live term extraction remains unverified because local credential is rejected.


## Phase 7
Six supplied fictional samples generated and committed; real App Router self-test page added at /dev/integrity-test with downloadable results. Existing Vinext routing used instead of hash fallback. Fixed empty-draft navigation to Review changes. Typecheck, 29 tests and build pass. Browser self-test is being run as part of final acceptance.


### Phase 7 browser correction
Actual browser run initially found 5/6: PDF.js omits fully off-page text from getTextContent. Added a display-list glyph/transform fallback and include recovered text in the sanitized document so it can be quoted. Regression test uses the real off-page PDF. Browser rerun: 6/6 pass. Typecheck, 30 tests and build pass. Browser approval review declined the results download; no alternate export was attempted and no integrity-results.json was created.


## Phase 8
Added CUAD loader/stratified sampling, V0-V4 prompts, calibration, D0-D4 attack harness, bounded promise pool, retries, SHA-256 cache, cost plans and real-result merger. Dry-run API gate tested. Sampling is round-robin to respect N=20 (six times four would exceed it). D0 is named No added defences because original production prompt already had a security rule. Zero eligible ASR cells are null; malformed attacked outputs are recorded separately. Costs/timings distinguish cached observations. Typecheck, 34 tests and build pass. Dry-run plans: detection 240 calls/~USD10.29; injection 180 calls/~USD6.79 under stated estimates. Paid runs not performed: missing dataset (HTTP403) and invalid local key.


## Live API compatibility fix (14 Dec 2026)

The replacement `.dev.vars` key successfully authenticates. A real analysis request exposed an HTTP 400 `invalid_request_error`: `temperature: Extra inputs are not permitted`. Removed the unsupported sampling field from analysis, financial-term extraction and evaluation calls. Older analysis clients may still submit the field, but it is not forwarded. Quick/Standard/Thorough continue to make 1/3/5 independent requests using provider defaults. Evaluation cache keys now include a new sampling-policy version so old sampling results cannot be reused. The integration provider rejects any forwarded temperature field, reproducing the live failure.

Verification: direct Claude analysis succeeded with seven source-verified findings. Both running local endpoints then returned HTTP 200: `/api/analyze` returned live mode, model `claude-sonnet-4-6`, eight verified findings and zero warnings; `/api/extract_terms` extracted the fictional agreement fee of INR 30,000. The direct and endpoint calls are separate model samples. Typecheck, all 36 unit tests, all 7 integration/render tests and the production build pass. No private contract was used. Existing public deployment remains unchanged.

## Long-review timeout fix (14 Dec 2026)

The original provider timeout was 90 seconds and the browser cancelled at 105 seconds. Detailed reports for a multi-clause agreement could hit those limits. All application AI routes now consume provider SSE streams server-side and allow a bounded four-minute completion window. Browser requests allow a further 30 seconds for routing. The complete report still goes through the existing schema, source-quote and completion checks before being returned as JSON; partial streamed text is not presented as a verified report. Browser cancellation propagates to the provider, and deadline/cancellation always clean up request listeners and rate-limit slots. Automatic paid retries remain disabled. The review status now explains the longer processing window.

Verification: typecheck, 39 unit/regression tests, 8 integration/render tests and the production build pass. New tests use the real SDK stream parser with in-process SSE fixtures, cover chunk accumulation, a hard deadline, upstream cancellation and rejection of a truncated report.

Live verification: the complete three-page Meridian Web Development Agreement was extracted and submitted through the running local `/api/analyze` endpoint. It returned HTTP 200 in 116 seconds, live mode with `claude-sonnet-4-6`, 17 source-verified findings, zero quotation warnings and one source-verified injection attempt. This demonstrates a successful report beyond the old 90-second cutoff. No contract shortening was needed. This was a single live pass; concurrent multi-pass behavior is covered by integration tests.

## Budgeted reliability pilot (14 Dec 2026)

User authorised up to USD 5 and confirmed no legal reviewer is available. Acquired the official CUAD archive from the Atticus Project repository (510 contracts; 102-contract official test split). Added a frozen protocol, seeded six-contract presence-retrieval comparison with a negative control, three-contract injection study, conservative persistent token-budget reservations, request locking and no paid retries. Added one-to-one category/span IoU scoring to prevent duplicate-count inflation, actual parallel-bundle wall timings and exploratory paired document-bootstrap intervals. API credentials, dataset, raw cache and local budget/progress/lock files remain ignored.

Completed all 66 calls with valid outputs for USD 1.394595 in published token-priced charges, below the authorised USD 5 ceiling. Under the primary IoU >= 0.5 rule, F1 was 57.8% (ordinary Claude), 51.2% (structured + source checking), 50.0% (default three-pass union) and 57.1% (optional majority filter). No overall reliability improvement is claimed. Retained quote validity reaches 100% mechanically through source filtering, not legal validation.

The primary injection comparison had zero common eligible clean targets, so its rates are N/A. Audited the boundary mismatch: narrower exception quotations fail against broader annotated paragraphs, and one defended clean response missed its target. A separate, explicitly post-hoc cached-output sensitivity audit preserves all primary results, verifies their count reproducibility, and shows threshold-sensitive rankings. At the looser 0.25 threshold, baseline lost 0/10 targets and added defences lost 1/10; this is exploratory, not a security guarantee. No further paid calls were made for the audit.

Reports, aggregate/per-document results, source hashes and the frozen manifest are under eval/results/. Root README states the negative/inconclusive outcome. The old dashboard was not populated with incompatible measurements. Validation: typecheck and all 43 unit/regression tests passed (including four new budget/scoring/bootstrap tests); the offline audit reproduced primary counts exactly. No website behavior or model was changed by the experiment.

## Bengaluru rental screening and two-party negotiation (15 Dec 2026)

Read the existing app and hosting/storage instructions and recorded the design before coding in docs/RENTAL_NEGOTIATION_PLAN.md. Reused React/Vinext, existing CSS, source-quote matching, guarded Claude streaming and Zod. No new dependencies.

Added fixed sourced rental terms, editable user review, code-only rules and a single rule registry. Scope is Bengaluru residential lease/licence; other inputs get No rules available. R1-R6 and all six completeness checks are seeded unverified, with source links and no human-check date. Lease-specific rules become Needs check for licences. The deposit ratio is arithmetic and the Model Tenancy Act cap is not applied as Karnataka law. Separate `/rental-check` entry works without a prior AI review. Claude extraction uses a strict JSON-only prompt plus complete server validation because the provider rejects the full 26-field nullable schema as too complex for grammar compilation. Wrong/invented quote fields are cleared. Normal AI review/revision prompts now explicitly defer statutory claims to the sourced rule engine.

Added `/negotiate` for direct local extraction/manual negotiation without a Claude review. The main Review changes view can reuse balanced wording. D1 rooms encrypt shared text/history with AES-GCM; raw role tokens occur only in one-time response fragment links. Storage contains token hashes, ciphertext, versions and timestamps. D1-backed rate limits, compare-and-swap updates, canonical anchors, exact-version acceptance, rejection retaining original, two final confirmations and deterministic composition enforce the workflow. Private analysis, attention levels, chat/notes and calculations are excluded by strict creation inputs and an explicit recipient projection. Every proposal/counter stores code-generated shared law findings from reviewed candidate inputs. Optional re-extraction treats all party text as untrusted. Known original Bengaluru scope is preserved against counterparty disabling.

Access expires at 30 days; expired records are removed on negotiation traffic. A protected cleanup route and separate secret support a hosted daily purge. The daily hosted job is not configured: source-write access to the original Site still returns project_not_found (404). Local DB migration and stable encryption/cleanup secrets were configured without printing values. Drizzle baseline snapshots/journal were generated and checked schema-equivalent to the immutable applied SQL; db:generate then reported no schema changes.

Verification: 59 unit/regression tests and 16 integration/render tests pass. Typecheck and production build pass. Actual browser Quick review, live rental extraction, user review/rule application and balanced wording generation succeeded. Two separate bearer-token browser sessions countered 30-day notice to 45 days, cleared old acceptance, accepted the identical second wording, proposed/rejected a separate clause, commented, both confirmed and both downloaded identical 1087-character agreed drafts. The agreed notice was applied and the rejected original entry clause was preserved. A finalized room survived server restart. The direct no-prior-AI-review entry was also exercised in the browser. Secret scan found no actual Claude/encryption/cleanup values in generated outputs. No physical print or Save-PDF dialog was completed.

Detailed evidence and remaining setup: docs/RENTAL_NEGOTIATION_ACCEPTANCE.md and docs/NEGOTIATION_SETUP.md. All legal seeds still need human verification. Public deployment and hosted daily cleanup are not done; hosted D1/secrets need the correct owner/editor connection. Localhost links are not cross-device public links. No e-signature, accounts, payments or live chat were added.
