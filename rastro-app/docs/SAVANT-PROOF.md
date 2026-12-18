# Savant proof: the long read against its controls

The `/proof` room shows what Savant read in one request, what short-context readers got, and how each was graded, all copied from saved files.

## The control (LC-2)

The same model answers the same task five times under five conditions. Only the context changes:

- **L**: everything in one request (10,000 ledger rows, or the whole project pack).
- **S**: a random sample that fits 32,000 input tokens.
- **R**: BM25 retrieval up to 32,000 tokens. This is the primary comparison.
- **M**: map-reduce over 32,000-token pieces.
- **R+**: a filter built for the task. It is a reference only.

The three tasks have keys computed by script: **K1** rare cells (cite members, estimate adoption), **K2** delivery chains (exact path), **K3** planted contradictions in a project pack (verbatim quotes). Two controls check the reader and the grader. **A/A** gives the reader the same ledger twice and expects no differences. **Shuffled ledger** permutes the outcome columns, and the scores must fall to chance. Pass marks, the tier rule (A ≥ 2 tasks, B = 1, C = 0) and the sentence each tier allows are fixed in `mins/lc2/protocolo-lc2.json`. That file was committed before the first confirm call, and the room prints the commit, the time of that commit and the time of the first call. The tier counts only if both controls pass. The room also shows where L loses, the no-model baselines and the limits.

## Where the numbers come from

`scripts/proof-pack.mjs` reads `mins/lc2/resultados/<run>/` (results, receipts, key, plan, manifests), `mins/escala/escala.json` and any `runs/*/readings/sector-check.json`. It writes `evidence/lc2/proof.json`. Each number is `{v, at}`: `at` names its file and field. Sums list their terms; cost uses the M8 price formula. Row counts per condition come from rebuilding each request with the frozen harness (same fingerprint required).

## Re-run the grading

```sh
cd rastro-app
node scripts/proof-pack.mjs           # rebuild proof.json
node scripts/proof-pack.mjs --check   # proof:check
node --test tests/proof2.mjs          # every painted number = its file; tiers A, B, C; no results
npm run lc2:check                     # T02's grader tests and re-grade
```

`--check` re-grades every LC-2 run from `respuestas.jsonl` with the registered grader and requires the same `resultados.json`. It then rebuilds `proof.json` in memory, which must be byte-identical to the saved file, and compares every stored number with its source. Any difference makes it exit 1. No network is used.