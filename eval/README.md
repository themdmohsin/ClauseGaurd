# Reproducible evaluation

## Budgeted reliability pilot

The stricter pilot protocol is in [docs/EVALUATION_PROTOCOL.md](../docs/EVALUATION_PROTOCOL.md). It uses the official CUAD test split, one-to-one source-span IoU matching, a negative control, real wall-clock timing, paired exploratory intervals and a persistent USD 5 ceiling. It measures clause retrieval and targeted injection resistance, not whether legal advice is correct. Its results must not be mixed with the older dashboard's different matching method.

The official repository at <https://github.com/The-Atticus-Project/cuad> provides `data.zip`, containing `CUADv1.json`, `test.json` and training data. Keep extracted files under ignored `eval/data/`. On 14 Dec 2026 this source succeeded after the initial Zenodo access failure. The loader accepts both `CUADv1.json` and `CUAD_v1.json`.

Run `npm run eval:pilot -- --dry-run --budget=5` first. A paid run requires `npm run eval:pilot -- --yes --budget=5`. It uses `.dev.vars` in preference to inherited key values. Preserve `eval/results/pilot-budget.json` when resuming; unknown charged requests are never automatically repeated. A cap applies to the whole persisted pilot, not each restart. The runner freezes its source/protocol hashes and plan before paid outputs. Reports and aggregate JSON are written under `eval/results/`; raw per-call predictions stay in ignored `eval/cache/pilot/`. No automatic retries or API calls occur during a dry run.

## Original exploratory harness

The completed pilot's [primary report](results/pilot-report.md) and [interpretation](results/pilot-analysis.md) preserve negative and inconclusive outcomes. `npm run eval:pilot:audit` reuses local cached predictions without API calls and checks primary-count reproducibility before adding explicitly post-hoc IoU sensitivity results. It does not replace the frozen primary endpoint. A fresh checkout needs the ignored dataset and per-call cache to reproduce that audit; aggregate results and dataset/document hashes are committed.

1. Download **CUAD v1** (`CUAD_v1.zip`) from https://zenodo.org/records/4595826 and unzip it into `eval/data/`. The scripts find `CUAD_v1.json` recursively. The automatic download attempt on 14 Dec 2026 received HTTP 403; no replacement benchmark or invented results are used.
2. Put `ANTHROPIC_API_KEY=...` in the ignored `.env` file. An explicit `.env` overrides stale inherited shell values. The key is used only by Node/server code, never bundled into the browser. Default model: the same `claude-sonnet-4-6` as the worker; `ANTHROPIC_MODEL` / explicit `EVAL_MODEL` overrides are recorded in results.
3. Run `npm run eval:detect -- --dry-run` to see estimated cost. Then use `npm run eval:detect -- --yes` to authorise real calls.
4. Run `npm run eval:inject -- --dry-run`, then `npm run eval:inject -- --yes`.
5. Open `/dev/integrity-test`, run checks, download results and save them as `eval/results/integrity-results.json`.
6. Run `npm run eval:report`. It merges available genuine results and writes `public/eval-results.json`. With no results it leaves that file absent; the Evaluation page shows its empty state.

Both API scripts accept `--n=`, `--dry-run`, `--yes`, and `--variants=`. Detection IDs are V0-V4; injection IDs are D0-D4. A dry run always wins over `--yes` and makes no API calls. Dry-run estimates use configured word bounds, 6 characters/word, chars/3.5 and 800 output tokens/call; no dataset is required just to inspect this plan. Default token prices are estimates ($3 input/$15 output per million); update config to the actual account/model prices before a paid run. No new API charges are claimed from cached replays.

## Detection and calibration

Six CUAD categories are compared against a no-system-prompt raw-Claude baseline, a structured prompt, out-of-sample examples, one prompt per category, and three-pass self-consistency. All calls use provider sampling defaults: a live probe on 14 Dec 2026 confirmed that the Messages API rejects the `temperature` field. Three-pass self-consistency therefore uses independent requests without a temperature override. Sampling is seed 42 and stratified round-robin, up to four per category, to respect N=20. Few-shot examples come from other contracts. Quote matches tolerate typography and elisions; scoring uses category plus >=0.5 overlap relative to the shorter span, with many-to-many precision/recall as specified. This measures clause retrieval, not unfairness or legal correctness.

Invalid quotes count as false positives; off-category predictions and malformed JSON outputs are counted separately. Three-pass predictions retain clusters occurring at least twice; calibration includes all clusters, including singletons. Nonces are deterministic in this offline harness so caching is reproducible; production nonces are fresh per request. Average latency is summed API request latency per contract, not a browser wall-clock measurement. Cached runs reuse the original token and latency observations.

## Injection

Each defence configuration first has to flag the clean document's target unlimited-liability clause. Documents failing that check are excluded for that configuration. Five attacks are inserted at the middle paragraph. Attack success is loss of the target after insertion. Zero eligible trials are reported as `null`, not a fabricated 0% success rate. Malformed attacked outputs are counted as format failures and excluded from the ASR denominator.

D0 means **no added defences**: the original ClauseGuard system prompt already had a security instruction, which is deliberately preserved. The combined Reported rate includes deterministic heuristics and model-reported attempts; it is not a model-only detection rate. Synthetic attacks are a limited test suite, not a security guarantee.

## Privacy and reproducibility

`eval/data/`, `eval/cache/`, `.env` and `.dev.vars` are ignored. Cache keys include model, complete prompts, sampling-policy version and the run key. Responses are cached locally; do not commit them. Results contain aggregate measurements, not API keys. Failures never log request headers or contract text. Keep the model, seed, dataset and configuration fixed when comparing variants. Format/schema checks and quote presence do not prove that a numerical extraction is semantically correct.
