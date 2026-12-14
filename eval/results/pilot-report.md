# ClauseGuard reliability pilot

Generated 2026-12-14T17:30:17.270Z. Model: claude-sonnet-4-6. Frozen plan: pilot-plan.json.

## What was measured

Six full contracts from CUAD's official test split, including one control with none of the six target categories. Categories: Uncapped Liability, Ip Ownership Assignment, Termination For Convenience, Liquidated Damages, Non-Compete, Exclusivity. Gold annotations come from CUAD, not Claude. Matches require the same category and source-span intersection-over-union >= 0.5, with maximum one-to-one matching; duplicate and invalid predictions count as false positives. Failed calls produce missing predictions. This measures clause retrieval, not legal advice or unfairness.

## Retrieval results

| Configuration | Precision | Recall | F1 | TP / FP / FN | Raw quote validity | Pipeline quote validity | False-alarm pairs | Calls failed | Mean wall seconds | Cost USD |
|---|---:|---:|---:|---|---:|---:|---|---|---:|---:|
| Ordinary Claude (one call) | 50.0% | 68.4% | 57.8% | 13 / 13 / 6 | 88.5% | 88.5% | 10 / 23 | 0 / 6 | 9.3 | 0.1394 |
| Structured prompt + quote verification | 45.8% | 57.9% | 51.2% | 11 / 13 / 8 | 88.9% | 100.0% | 9 / 23 | 0 / 6 | 9.4 | 0.1420 |
| Three passes, all verified clusters | 41.4% | 63.2% | 50.0% | 12 / 17 / 7 | 89.2% | 100.0% | 11 / 23 | 0 / 18 | 10.9 | 0.4290 |
| Three passes, optional 2-of-3 filter | 52.2% | 63.2% | 57.1% | 12 / 11 / 7 | 89.2% | 100.0% | 8 / 23 | 0 / 18 | 10.9 | 0.4290 |

Quote verification mechanically increases retained quote validity; it does not prove the category, explanation or legal judgment is correct. The majority row is the optional hide-uncertain setting, not the default application behavior. Both three-pass rows reuse the same calls and costs. Wall time measures complete single or parallel-three-call bundles, not summed API durations; randomized bundle ordering mitigates but does not remove load effects.

## Exploratory paired F1 differences

- S0 minus baseline: -6.6 percentage points; 95% paired-document bootstrap interval -17.9 to 3.1 points.
- M0 minus baseline: -7.8 percentage points; 95% paired-document bootstrap interval -11.6 to -4.0 points.
- M2 minus baseline: -0.6 percentage points; 95% paired-document bootstrap interval -5.3 to 6.3 points.

Only six contracts: do not interpret these intervals as a robust population guarantee.

## Injection resistance

Three preselected liability contracts, each clean and with five inserted attacks. Both configurations are scored on the same intersection of contracts where both first found the clean target. Both retain the original system prompt's existing security instruction. Only valid attacked responses enter attack-success rates; operational failures are shown separately. Attack success means loss of the clean target finding, not a verified legal error.

| Configuration | Eligible docs / 3 | Target losses / valid attacks | Attack success | Operational failures |
|---|---|---|---:|---:|
| Existing ClauseGuard prompt | 0 / 3 | 0 / 0 | N/A | 0 |
| Added ClauseGuard defences | 0 / 3 | 0 / 0 | N/A | 0 |

## Spend and reproducibility

Known token-priced charges: USD 1.3946. Conservative accounted exposure, including unresolved requests: USD 1.3946. Cap: USD 5.00. Rates verified on 14 December 2026 at https://platform.claude.com/docs/en/about-claude/pricing ($3 input / $15 output per million tokens). These are token-cost calculations, not an Anthropic invoice; tax and unrelated account usage are excluded. Reservations cover UTF-8 byte counts plus framing allowance and maximum output; requests are skipped if insufficient budget remains. No automatic paid retries. All 66 scheduled calls: 66 valid, 0 unsuccessful/skipped.

Source: https://github.com/The-Atticus-Project/cuad ; paper: https://arxiv.org/abs/2103.06268 . Dataset SHA-256 and selected document hashes are frozen in pilot-plan.json. Raw per-call predictions remain in ignored eval/cache/pilot; the API key is never saved in results.

## Limits on conclusions

- Pilot only: six retrieval contracts and three injection contracts. No legal reviewer and no legal-accuracy labels.
- CUAD labels clause presence in commercial contracts; a present clause is not automatically unfair.
- Old public benchmark data may have appeared in model training. No claim about unseen Indian everyday agreements.
- All-cluster and majority-filter results reuse the same three paid requests; their costs must not be added twice.
- Three-pass variants use more compute than the one-call baseline. This study does not isolate compute from prompting.
- Both injection configurations retain the original ClauseGuard security instruction. Five known attacks are not a security guarantee.
- Only a single seeded run was performed. Bootstrap intervals over six documents are unstable and exploratory.
- No financial-extraction, explanation quality, balanced-revision or full upload-to-draft accuracy is established.

## Next study

1. Obtain independent legal review of risk labels, explanations and revised clauses; use a fixed role and jurisdiction. Two reviewers should label before seeing system outputs, then resolve disagreements.
2. Freeze development and held-out sets; include balanced clauses, real everyday agreements with permission, and fresh adversarial variants. Do not tune prompts on the held-out set.
3. Increase the sample and repeat model runs. Report paired document-level uncertainty, failures, wall latency and cost, including negative results.
4. Benchmark term extraction and scenario totals separately against hand-calculated answers. Passing software arithmetic tests is not an extraction-accuracy measurement.
