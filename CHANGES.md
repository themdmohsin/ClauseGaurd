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

