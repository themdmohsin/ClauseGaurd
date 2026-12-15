# Rental screening and negotiation setup

## Local development

1. Keep the existing `ANTHROPIC_API_KEY` in the ignored `.dev.vars` file. Rental extraction reuses the existing guarded, source-verified Claude handling. Normal review remains session-only.
2. Run `npm run negotiation:setup`. This generates `NEGOTIATION_ENCRYPTION_KEY` locally if it is absent, without printing it. The key must decode to 32 bytes and remain stable for existing rooms. Do not commit or put it in browser code. Changing it makes existing room ciphertext unreadable.
3. Build: `npm run build`.
4. Apply the new migration once:

   ```powershell
   node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_negotiation.sql
   ```

5. Restart `npm run dev -- --host 127.0.0.1`. Open <http://127.0.0.1:5173/>. D1 data persists in ignored `.wrangler/state/`; the key persists in ignored `.dev.vars`.

The local database, encryption key and migration were configured during implementation. Do not apply the same initial migration again to that database. Future schema changes need new migrations.

## Entry points

- `/negotiate`: upload/paste and review the source, then create a room without running an AI review. Both parties can draft wording manually. Optional extraction still requires consent.
- `/rental-check`: standalone extraction or manual term entry and deterministic screening.
- Review changes in the main workspace: reuse a balanced wording suggestion as the first proposal.

## Hosted setup

The existing `.openai/hosting.json` now requests D1 as `DB`. Sites provisions durable hosted storage and applies the committed `drizzle/` migrations during publication. Preserve the existing Site identity and public/private audience. Local and hosted databases are separate.

Set separate, stable hosted `NEGOTIATION_ENCRYPTION_KEY` and `NEGOTIATION_CLEANUP_TOKEN` server secrets, plus the existing `ANTHROPIC_API_KEY`, through Sites environment-variable tools before publication. The setup helper creates local values without printing them. Do not put secrets in the hosting manifest. No accounts, e-signature provider or additional external database are needed.

The connected account currently cannot obtain source-write access to the original Site (`project_not_found`, 404). Until owner/editor access is restored and the hosted secrets are set, only the local implementation is updated. The existing public site has not been upgraded by this task.

## Expiry and deletion

Room access is refused after 30 days, independently of browser timers. Expired room and rate-limit rows are purged during negotiation traffic; an expired room directly accessed is deleted immediately. On an idle site, physical deletion waits for cleanup or subsequent traffic. Hosting backup retention is managed by the provider.

For deletion on an idle hosted site, configure a daily hosting/scheduler job to POST to `/api/negotiations/cleanup` with `Authorization: Bearer <NEGOTIATION_CLEANUP_TOKEN>`. The endpoint rejects unauthenticated requests and returns only a purge acknowledgement, never agreement data. Store the token in the scheduler's secret configuration, not its URL or public code. The route and local key exist and are tested; a hosted daily schedule has **not** been installed because the current Site connection has no edit access. Until scheduled, this is enforced access expiry plus lazy purge, not a guarantee of physical deletion at exactly the 30-day instant. A daily schedule bounds the idle live-row purge delay to its next run.

The room creator can delete the live room immediately for both parties. There is no recovery or link-reset mechanism. Secret links are delivered once at creation; copy them before leaving the creation view. Only token hashes are stored. Tokens stay in URL fragments and are sent to same-origin APIs in Authorization headers, never query parameters. Anyone holding a link can act as its party. The creator initially receives both links; identity verification and signatures are expressly out of scope.

## Rental rule maintenance

`shared/rental/rules.ts` is the only rule registry. Every seed has `verified: false` and `lastChecked: null`. Reachable source pages were checked, but legal correctness, amendments and applicability have not been human-verified. Do not remove Unverified tags until a person reviews the actual section and records a date. R1/R4/R6 are lease-specific and become Needs check for leave-and-licence agreements. Completeness checks do not assert statutory requirements.

No LLM creates, removes or relabels findings. Source-verified extraction is followed by user review and plain-code evaluation. A counterproposal can be checked without an AI call by correcting the reviewed candidate values manually; optional re-extraction requires explicit consent to send the shared candidate to Claude. Inputs, provenance and the resulting findings are visible to both parties. An extracted quote only verifies source presence, not semantic correctness of the value or legal conclusion.

Known Bengaluru residential scope is frozen from the room's reviewed original inputs so a counterproposal cannot silently turn off the check by changing city or property use. Per-version checks include already-agreed changes at the time of proposal; they do not certify that every later combination is legally compliant. Read the assembled draft before confirming.

## Limits

- Original PDF formatting is not preserved; final text is downloadable and printable.
- Rooms are bounded to 24 clause anchors, 240 history events and 700 KB of encrypted plaintext. Existing wording versions and history are retained; limits fail explicitly rather than trimming history.
- D1 compare-and-swap versions reject stale actions. New wording clears old acceptance; any non-confirmation event clears final confirmations. Finalized rooms are read-only apart from creator deletion.
- Link routes use D1-backed rate limits. Creation is limited by client-IP bucket, with a shared anonymous fallback in local development. Other operations are also limited by hashed capability. No private IP address or raw token is stored in rate-limit rows.
- Neither rule findings nor the label “Agreed draft, not signed” establish identity, legal enforceability or legal compliance.
