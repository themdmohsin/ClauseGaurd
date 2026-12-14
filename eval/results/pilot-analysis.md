# What the ClauseGuard pilot actually shows

The predeclared experiment is complete: 66 calls, all valid, token-priced cost USD 1.3946 against a USD 5 ceiling. The primary results, frozen plan and prompts have not been changed after seeing outputs.

## Primary retrieval result: no demonstrated improvement

Six official-test CUAD contracts contained 19 annotations across the six selected categories and 23 negative document/category pairs. At the predeclared one-to-one IoU >= 0.5 threshold:

| Configuration | Precision | Recall | F1 | Matches / false positives / misses |
|---|---:|---:|---:|---|
| Ordinary Claude (one call) | 50.0% | 68.4% | 57.8% | 13 / 13 / 6 |
| Structured prompt + quote verification | 45.8% | 57.9% | 51.2% | 11 / 13 / 8 |
| Three passes, all verified clusters | 41.4% | 63.2% | 50.0% | 12 / 17 / 7 |
| Three passes, optional 2-of-3 filter | 52.2% | 63.2% | 57.1% | 12 / 11 / 7 |

Ordinary Claude had the highest primary F1 in this pilot. The default three-pass union added false positives; the optional majority filter reduced them but did not exceed baseline F1. This does not support a claim that the current framework improves overall retrieval reliability. It also does not establish that ordinary Claude is better on other datasets or legal tasks.

Retained source-quote validity reached 100% after filtering, versus 88.5% for baseline output. This is a mechanical consequence of source checking, not evidence that all retained findings are semantically or legally correct. Raw structured-output quote validity was only 88.9%. Costs for six documents were USD 0.1394 (baseline), 0.1420 (structured) and 0.4290 (three-pass). Mean task wall times were 9.3, 9.4, 10.9 seconds respectively. This was the compact benchmark task, not the complete website report.

## Primary injection result: inconclusive

No contract passed the clean-target eligibility rule for both configurations at IoU >= 0.5. Attack-success rates are therefore N/A, not 0%. All 36 clean/attacked calls were made and paid for; they provide no eligible primary paired attack rate.

The audit found a boundary mismatch: for two contracts both configurations quoted only the liability-cap exception, whereas CUAD annotated the entire cap-and-exception paragraph. The resulting IoUs were approximately 0.30 and 0.47. In the third contract the original prompt matched the whole target, while the defended prompt returned no target. These are reasons to improve experimental design, not to quietly relax the primary threshold. A low overlap score combines evidence-boundary differences with category-detection performance; it is not a direct legal-error rate.

## Post-hoc sensitivity checks (not confirmatory)

The following checks reuse cached outputs and make no new API calls. Thresholds 0.25 and 0.75 were added after inspecting primary results; IoU 0.5 remains the primary endpoint.

| IoU threshold | Configuration | Precision | Recall | F1 |
|---|---|---:|---:|---:|
| 0.25 | Ordinary Claude (one call) | 53.8% | 73.7% | 62.2% |
| 0.25 | Structured prompt + quote verification | 58.3% | 73.7% | 65.1% |
| 0.25 | Three passes, all verified clusters | 48.3% | 73.7% | 58.3% |
| 0.25 | Three passes, optional 2-of-3 filter | 60.9% | 73.7% | 66.7% |
| 0.5 | Ordinary Claude (one call) | 50.0% | 68.4% | 57.8% |
| 0.5 | Structured prompt + quote verification | 45.8% | 57.9% | 51.2% |
| 0.5 | Three passes, all verified clusters | 41.4% | 63.2% | 50.0% |
| 0.5 | Three passes, optional 2-of-3 filter | 52.2% | 63.2% | 57.1% |
| 0.75 | Ordinary Claude (one call) | 34.6% | 47.4% | 40.0% |
| 0.75 | Structured prompt + quote verification | 37.5% | 47.4% | 41.9% |
| 0.75 | Three passes, all verified clusters | 31.0% | 47.4% | 37.5% |
| 0.75 | Three passes, optional 2-of-3 filter | 39.1% | 47.4% | 42.9% |

| IoU threshold | Injection configuration | Common eligible docs | Target losses / valid attacks | Attack success |
|---|---|---|---|---:|
| 0.25 | D0 | 2 | 0 / 10 | 0.0% |
| 0.25 | D4 | 2 | 1 / 10 | 10.0% |
| 0.5 | D0 | 0 | 0 / 0 | N/A |
| 0.5 | D4 | 0 | 0 / 0 | N/A |
| 0.75 | D0 | 0 | 0 / 0 | N/A |
| 0.75 | D4 | 0 | 0 / 0 | N/A |

These sensitivity results cannot replace the primary experiment or establish general injection resistance. D0 already contains the original security instruction. The attacks are known, correlated cases on three contracts.

## What to do next

1. Keep this negative/inconclusive pilot in the project report. Do not claim an accuracy improvement.
2. Inspect errors on a development set and distinguish an absent clause, an incorrect category, a faithful shorter quotation and a legally questionable assessment. Get independent legal review before creating risk/severity ground truth.
3. Define annotation-compatible evidence matching and clean-target eligibility before the next run. Use new documents for confirmation; these six are now observed, so they cannot be a fresh held-out test after tuning.
4. Treat majority filtering as a precision/recall option. Do not assume repeated model agreement makes a claim correct. Add a matched-compute ordinary-Claude ensemble if the goal is to isolate the benefit of prompting from extra requests.
5. Test financial extraction against known answers and balanced revisions with human reviewers as separate tasks. Expand sample size and repeat runs once the design is stable.

A defensible present claim is: **ClauseGuard implements source-verification and review workflow safeguards; this small technical pilot has not established improved overall reliability or legal accuracy.**
