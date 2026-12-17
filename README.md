# ClauseGuard

ClauseGuard helps tenants and other agreement reviewers trace a concern back to the wording that raised it. Upload a PDF or text file, inspect quoted clauses, and propose language both parties can review.

| What you want to do | Where to start |
| --- | --- |
| Explore a sample agreement | Open a labelled review example. Examples work without an API key. |
| Review your own document | Upload text or a PDF. Use browser OCR for an English scan, then inspect the quotations alongside the analysis. |
| Check a Bengaluru residential rental | Use the rental screening workflow for the agreement. |
| Agree on revised wording | Start a two-party negotiation and assemble a draft from the clauses both parties accept. |

## Stack

TypeScript and React with Next.js App Router conventions, using Vinext/Vite for the Sites Cloudflare Worker deployment. Styling uses CSS and Tailwind. Claude calls use the official Anthropic SDK and Zod structured output validation. PDF.js extracts text locally in the browser. This build is configured for Sites, rather than the initially suggested Vercel deployment.

## Local development

Use Node 22.13+ (Node 24 recommended).

```powershell
npm install
if (-not (Test-Path .dev.vars)) { Copy-Item .env.example .dev.vars }
```

Open `.dev.vars` in your editor and set `ANTHROPIC_API_KEY` to your key. The file is ignored by Git. Do not paste a key into the browser, source files, or chat. `ANTHROPIC_MODEL` defaults to `claude-sonnet-4-6`; choose a supported structured-output model available to your account if needed.

```powershell
npm run dev
```

Open the Local URL printed by the server. Choose **Try a sample agreement** to explore without a key. The sample report is hand-authored; it is never represented as an API result. For a real review, add the complete agreement, choose your perspective, and confirm that its extracted text may be sent to Anthropic.

## Hosted Claude configuration

Configure `ANTHROPIC_API_KEY` using Sites runtime environment variables, then deploy a saved version to apply the environment revision. `.env` or `.dev.vars` files do not configure hosted secrets. An optional `ANTHROPIC_MODEL` selects the model. No secret is exposed through `/api/status`.

## Checks

```powershell
npm run test
npm run typecheck
npm run build
```

## Review design

- `lib/analysis.ts`: versioned prompt, schemas, risk rubric, quote verification and source offset mapping.
- `app/api/analyze/route.ts`: backend-only SDK call, bounded body reading, input validation, timeouts, response validation, and safe error messages.
- `app/workspace.tsx`: local extraction, consent, demo, reports and source highlighting.
- `tests/analysis.test.ts`: hallucinated quote rejection, page validation, whitespace handling, input limits, and demo integrity.
- `lib/collaboration.ts`: chat schemas, citation verification, revision prompts, replacement verification, and deterministic draft composition.
- `app/api/chat/route.ts` and `app/api/revise/route.ts`: backend Claude conversation and drafting endpoints.
- `app/agreement-tools.tsx`: conversation, document-version selector, revision selection, editable draft, TXT export and browser print / Save PDF.
- `lib/extract-document.ts`: PDF text extraction and in-browser English OCR via Tesseract.js.
- `tests/collaboration.test.ts`: source citation validation, overlap/ambiguity rejection, unchanged-text preservation, and context limits.

The full extracted text is sent in each review pass (one, three or five requests), allowing cross-clause context within the first-version limits. No silent truncation or partial review is allowed. Missing information is separate from sourced findings. A quotation must match its cited page after whitespace normalization; otherwise the finding is omitted and a warning is shown. This verifies provenance, not the accuracy of the interpretation.

## Limits and data handling

- 5 MB files, 30 pages, 60,000 extracted characters; 100-character minimum.
- Text-based PDFs, UTF-8 TXT, and English scanned PDFs. At most 10 OCR pages within the 30-page document limit. Image-containing or sparse pages use OCR when enabled; unreadable/blank or password-protected PDFs are rejected with no silent omissions. Handwriting, complex tables and reliable visual layout interpretation remain limitations.
- Extracted text may differ from the PDF layout; users should compare it to the original.
- Normal review has no document database, agreement browser persistence, or agreement content logging. Documents, chats, suggestions and drafts stay in React memory until reload or a new review. Opt-in negotiation separately stores encrypted shared agreement text and its shared negotiation history in D1; private analysis, attention levels, chat and calculations are excluded. OCR may cache only its language resources locally. Exported files are saved on the user's device.
- Agreement text and selected context are sent to Anthropic on analysis, chat and revision requests after consent. Chat includes recent conversation context; revisions include selected findings and drafting preferences. Anthropic's API terms and retention policies apply; no claim of zero third-party retention is made.
- The API includes best-effort, in-memory per-isolate limits of 10 attempts/hour and one concurrent request per identity. These reset on worker restart and are **not a global spending cap**. Before public access, add durable distributed rate limiting, authentication enforcement, abuse protection, and an API account spending cap.
- This is informational assistance, not legal advice or a guarantee that every risk is identified. Model output can be wrong. No enforceability assessment or legal research is performed.

## Agreement chat and proposed drafts

After analysis, use **Ask your agreement** for document-grounded questions. Exact quotations are verified against the selected document; unmatched citations are omitted with a warning. The prompt avoids inventing computed monetary totals; a currency-amount check withholds answers containing common currency figures absent from the selected text. This is a bounded check, not complete financial or semantic validation. Original and proposed-draft questions use separate conversation context. Editing/regenerating a draft clears prior draft-specific context. Chat is limited to 2,000 characters per question and 30,000 characters of recent history. The chat/revision endpoints share best-effort per-isolate limits of 30 attempts/hour and one concurrent request per identity, separate from analysis limits. These are not durable distributed limits.

Use **Balanced draft** to choose flagged issues and add preferences. Claude proposes replacement passages with effects for both parties, trade-offs, and open questions. Each original passage must uniquely match a page; ambiguous, unchanged and overlapping edits are omitted. Only selected replacements are applied, from the end of each page backwards, preserving all other extracted text exactly. This avoids regenerating the entire agreement with the model. It does not validate legal substance or ensure consistency of all cross-references.

Generated agreements are editable, labelled **proposed drafts for review**, and downloadable as TXT with a separate change summary. Browser print / Save PDF is available. PDF formatting, signatures and images are not preserved. Commercial changes are negotiation suggestions; both parties must review and agree before use. Unselected risks may remain. Export requires acknowledging these limits, never an assertion that the draft is legally safe.

## Free scanned-page OCR

PDF.js renders pages locally and Tesseract.js 7 recognises English text in a browser worker. OCR worker/core files and English language data are served from this Site, copied from pinned npm packages by `scripts/sync-pdf-worker.mjs` before dev/build. The OCR process makes no paid API calls and sends no scan to an OCR service. Claude analysis/chat/drafting still consume the owner's API usage.

Recognised pages must be reviewed and confirmed before analysis. Users can correct the text. Low recognition confidence is shown as a warning. The first OCR use downloads language and WASM assets; processing time depends on the device. Reproduce the browser test with `node tests/create-scanned-fixture.mjs`, then upload `work/fixtures/scanned-agreement.pdf`. Microsoft Windows.Media.Ocr requires a native packaged Windows app and is not a cross-platform website OCR option.

## Evaluation still required

Representative evaluation across agreement types remains necessary. Track material risk recall, false positives on balanced terms, quotation accuracy, cross-clause reasoning, role sensitivity, revision fairness and resistance to embedded document instructions. Deterministic tests do not establish legal or model accuracy. Live smoke checks exercise original-document chat, verified clause revisions, and proposed-draft chat with fictional contracts; these checks do not constitute a legal audit.

A budgeted technical pilot was completed on 14 December 2026: 66 valid calls, six official-test CUAD retrieval contracts and three injection contracts, costing USD 1.3946 at published token rates. It **did not demonstrate improved overall retrieval reliability**: primary F1 was 57.8% for ordinary Claude, 51.2% for structured prompting plus quote verification, 50.0% for the default three-pass union and 57.1% for the optional majority filter. The primary injection comparison had no common eligible clean targets, so attack-success rates are N/A. See the [interpretation and post-hoc sensitivity audit](eval/results/pilot-analysis.md), [primary report](eval/results/pilot-report.md) and [frozen protocol](docs/EVALUATION_PROTOCOL.md). These are compact benchmark tasks, not legal-accuracy measurements or full website latency results. They are intentionally separate from the older Evaluation dashboard, which describes a different scoring method.

Official API references: https://platform.claude.com/docs/en/build-with-claude/structured-outputs and https://platform.claude.com/docs/en/about-claude/models/overview
# ClauseGaurd


## What makes ClauseGuard different from asking a chatbot

Pasting an agreement into a general AI chat gives one answer with little visibility into reliability or text hidden in the original PDF. ClauseGuard adds four capabilities to the review workflow:

1. **Integrity check.** Rendered pages are compared with the text layer to flag white, covered, tiny or off-page text. Hidden Unicode characters are scanned and removed before analysis. Pattern signals and AI-noticed attempts are reported; nonce-delimited prompts instruct the model to treat document content as untrusted data. Detection is heuristic and can miss cases.
2. **Review consistency.** Quick, Standard and Thorough run 1, 3 or 5 review passes. Source-overlap clusters show how many successful passes found each issue. Recurrence is not a calibrated probability; the evaluation harness checks whether it predicts correctness.
3. **Reproducible evaluation.** The harness compares prompt variants with a raw-Claude baseline on lawyer-labelled CUAD clauses and tests an injection attack suite. The Evaluation page displays saved measurements. No benchmark accuracy or attack-resistance result is claimed before those runs are actually completed.
4. **Deterministic numbers.** Claude extracts sourced payment and termination terms. Code calculates cancellation payments, late fees and liability scenarios, with editable inputs and reset. Matching a source quote does not prove its numerical interpretation is correct.

## Six-step flow

1. Add agreement: PDF, scanned PDF, TXT or pasted text; local hidden-text and invisible-character checks. Correct OCR text before analysis.
2. Find risks: consented multi-pass analysis, source quotations, recurrence badges and injection warnings. Hidden-file findings are labelled separately from AI findings.
3. Run the numbers: first opening extracts terms once; Re-read terms refreshes them. Inputs are editable and scenarios recompute locally; Skip this step and Continue lead to chat.
4. Ask questions: separate original/draft context and verified citations.
5. Review changes: select issues, request balanced proposals and choose accepted replacements (up to 20 selected issues per request).
6. Proposed agreement: deterministic composition, editable text, change summary and print/Save PDF. Unselected risks can remain.

## Upgrade scripts and routes

```powershell
npm run make:samples
npm run eval:detect -- --dry-run
npm run eval:inject -- --dry-run
npm run eval:report
```

`/dev/integrity-test` checks the six generated fictional samples locally and offers a results download. `/evaluation` reads `public/eval-results.json`; without genuine saved results it displays an empty state. Follow [eval/README.md](eval/README.md) to install the CUAD data and run the optional paid benchmark. Explicit `--yes` is required for API scripts; `--dry-run` always prevents API calls. Dataset/cache and local credentials are ignored by Git.

The shared default model remains `claude-sonnet-4-6`. Multi-pass runs send the document 3 or 5 times and incur corresponding provider usage. Per-worker analysis limits permit up to 5 concurrent passes and 30 attempts/hour; chat, terms and drafting share a separate best-effort budget. These are not durable distributed quotas. Normal review has no persistent document history. Optional negotiation has its own encrypted shared history and two capability links; no user-account system is added.

`npm run test:api` runs the real API handlers against an in-process stub provider, with real network disabled, plus server-render checks for saved evaluation results. These integration tests do not establish live Claude availability or model accuracy. The development-only loader and synthetic provider live in tests/support and are not imported by the application.

## Bengaluru rental screening and two-party negotiation

Open `/rental-check` for standalone rental extraction/manual review and deterministic rules; the same check is available after normal analysis. Scope is residential Bengaluru leases and leave-and-licence agreements; otherwise no rules are applied. All supplied seeds remain visibly **Unverified** pending human review. Lease-specific rules become Needs check for licences. The Model Tenancy Act deposit proposal is not applied as Karnataka law. The single registry is `shared/rental/rules.ts`. No model decides a legal-rule label.

Open `/negotiate` to upload/paste an agreement and start without an AI review, or start from balanced wording suggestions in Review changes. Opt-in D1 rooms use AES-GCM encrypted text, separate hashed capability tokens, role-specific links in URL fragments, optimistic concurrency, persistent rate limits, 30-day access expiry and creator deletion. Both parties may propose, counter, accept, reject and comment. Countering resets acceptance. Only both accepting identical wording can mark it agreed; both must then confirm the resolved draft. Code replaces exact anchored spans. Rejected clauses retain original text. The result is labelled **Agreed draft, not signed**, with text download and print. Link possession does not verify identity.

Each proposal/counter has a shared reviewed-input law snapshot. Updated extraction is optional: the parties can correct candidate values manually without Claude. A known Bengaluru residential scope cannot silently be disabled by the other party. Private AI findings, attention levels, chat, notes and calculations never enter the room schema or recipient response.

See [setup and retention](docs/NEGOTIATION_SETUP.md), [implementation plan](docs/RENTAL_NEGOTIATION_PLAN.md) and [acceptance evidence](docs/RENTAL_NEGOTIATION_ACCEPTANCE.md). Run `npm run negotiation:setup`, build and apply the D1 migration once before starting local negotiation. Preserve encryption keys. Hosted use needs owner/editor access, server secrets, D1 migration and a daily cleanup job. Links expire at 30 days even without that job; idle stored rows are otherwise purged on subsequent traffic. The protected cleanup endpoint is `/api/negotiations/cleanup`.

## Repository references

- [app/agreement-entry.tsx](app/agreement-entry.tsx)
- [app/api/analyze/route.ts](app/api/analyze/route.ts)
- [CHANGES.md](CHANGES.md)
