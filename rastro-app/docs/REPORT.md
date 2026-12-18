# Report room and claim checker (T08)

Rule of the room: **numbers by script, reading by Savant, verification by script.** Savant never writes a number. It writes structured claims that point to segment ids, metric keys, objection and change ids, Min ids and project quotes. `report-check` verifies each one. The room prints the exact value next to each claim from `exact.json` and `stats.json`.

## Files

| File | What it does |
|---|---|
| `spec/v1/contratos/sector-claims.schema.json` | The reading: `{format: "sector-claims-1", run, claims[]}`. Claim types: `level`, `compare`, `gap`, `change`, `rare`, `chain`, `link`, `advice`. Ids and enums only. `say` is linted for digits and `%`. |
| `src/report/segments.ts` | Segment catalogue built from the rows (ids `SEC01`, `DIV03`, `INC01`, `PLC04`, …, ordered by text, so the same world gives the same ids). Metrics and their `exact.json` keys. |
| `src/report/stats.ts` | Bootstrap 95 % interval per segment and metric (whole-population resampling, age-weighted), two-sided permutation p for segment vs rest, Holm within each metric, small-n mark (n < 30). Seeded sfc32 generator (sha256 of seed and label); never `Math.random()`. |
| `src/report/check.ts` | The checks (below). |
| `src/report/room.ts` | The room model: header, exact tables with intervals, verified claims, withheld list, "What is not proven". |
| `src/report/load.ts` | Reads a run bundle (T05's `run-bundle-1`). Falls back to the Bolsillo fixture proposal and project pack until T09 writes `proposal.json` with an objection catalogue and quotes. |
| `src/report/fixtures/bolsillo/` | **Fixture**: hand-made proposal (objection and change catalogue, quotes) and project pack (`anuncio-A.txt`, which is `texto_fuente` of `mins/propuestas/usadas/savant-A.json`). |
| `src/server/routes/report.ts` | `GET /api/report/:id` (room model) and `/api/report/:id/claims`. `{match, handle}` module for T05's route loader. |
| `web/views/report.js`, `report.css` | The `/report` view for T06's shell. `?run=<id>`; `&b=<id>` adds the A/B table. Includes an "Export as one HTML file" button. |
| `scripts/report-check.mjs` | CLI checker. |
| `scripts/sector-read.mjs` | The only file here that uses the network. It builds the one-request input and calls the reader. |

## Checks (`PLAN.md` §4.2, `CRITERIA.md` B4)

| Claim | Verified only if |
|---|---|
| any | It matches the schema; `say` has no digit, `%` or "percent"; the claim id is unique. |
| `level` | `relative` equals the noise test: `above`/`below` when the segment-vs-rest difference passes (bootstrap CI excludes 0 and Holm p < 0.05), otherwise `typical`. |
| `compare` | The direction agrees with `exact.json`, and the difference passes the noise test (pair bootstrap and permutation p, Holm over the verified `compare` claims). |
| `gap` / `change` | The objection or change is among the 2 most common in the segment. Every cited Min exists, belongs to the segment and has that gap or change. |
| `rare` | Two segments of different dimensions. The cell has 8 to 120 Mins (C1). The objection is among its top 2. Every cited Min is in both segments and has the gap. |
| `chain` | The first Min saw the ad (round 0). Each step is a delivery in `diffusion.jsonl`. The last Min adopts (intent ≥ 0.5). |
| `link` | The quote is verbatim at `file:line` and at least 8 characters long. The objection exists. The cited Mins are in the named segments and have that objection. |
| `advice` | The change exists. Every `because` claim exists, is not an advice and is **verified**. At least one supports the same change, or a gap that the change addresses. Every named segment appears in a `because` claim. |
| pairwise | Two `compare` claims with opposite directions for the same pair and metric are both withheld. |

A withheld claim is never repaired. It is counted and listed with its reasons, and the room shows "n of m claims verified".

## Commands

```sh
node scripts/report-check.mjs runs/<id> [reading.json] [--write] [--json]   # default reading: runs/<id>/readings/sector-read.json
node scripts/report-check.mjs runs/<id> --stats                             # writes runs/<id>/stats.json (seed = bundle seed)
node scripts/sector-read.mjs runs/<id> [--rows N] [--name label]            # offline: writes readings/<name>.input.txt, no call
node scripts/sector-read.mjs runs/<id> --send --account "SubQ 3" --effort medium [--cap N] # one call; answer + receipt saved in the bundle
```

`report-check` exits non-zero (2) only on malformed input (missing run, invalid JSON, wrong run id or format). It never exits non-zero because claims were withheld.

`sector-read` accepts only the accounts "SubQ 3" and "SubQ 2", never "SubQ". Keys are read into memory by `experimento/scripts/api.mjs`. The answer is cached by fingerprint in `mins/raw/`, so the same input never calls twice. No call is made after `fase4.limite` (Mon 14 Dec 01:59 CST). There is no call cap by default (Alan, 13 Dec: Savant is unlimited on SubQ 2 and SubQ 3). `--cap N` sets one. Tokens are recorded in each receipt. The answer is saved as returned, in `readings/<name>.json`, with the receipt (model, request and response sha256, usage, finish reason) in `receipts/<name>.json`. For the room to show a reading, its file must be `readings/sector-read.json`.

## Statistics

`stats.json` is computed by script with the bundle's seed: 1,000 bootstrap draws and 2,000 permutations, about 10 s for 10,000 Mins. Two runs with the same seed give byte-identical output (tested). Until it is written into the bundle, the room computes it on the fly.

## Prompt log (development reads on `bolsillo-a-1.0`, a 1,500-Min subsample plus ancestors = 1,623 rows, account SubQ 3)

| Version | Change | Verified |
|---|---|---|
| v1 | first prompt; diffusion as a flat list | 34 / 45 (75.6 %): chains 3/9 (invented links), rare 0/2, gap 6/8 |
| v2 | diffusion grouped by sender with arrows | 36 / 42 (85.7 %): chains 4/4; Mins cited outside their segment |
| v3 | "find the row before you cite"; list of rare cells (ids and sizes only) | 29 / 30 (96.7 %) |
| v3, full run, effort low | 10,000 Mins, 837,670 input tokens | 10 / 10, but only `level` claims |
| v3, full run, `--effort medium` | 10,000 Mins, 837,670 input tokens, 13,686 output | 31 / 33 (93.9 %), every type |

The checker never changed between versions. The flagship read (R5, run by T19) should use v3 on the full run with `--effort medium`.