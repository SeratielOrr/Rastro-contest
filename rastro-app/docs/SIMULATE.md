# Simulate: run the Mins on any proposal

Step 5 of the new-user flow. Rastro takes your `proposal.json` (from `/project`) and runs the simulated people of Mexico on it. Each Min gets a profile with your offer's text and price. Snap decides how each one reacts, whether they would try it, which of **your project's** objections stops them and which of **your** changes would help. The pipeline then spreads the ad through the network, computes the exact report and checks the run's health.

## Four modes, always labelled

| Mode | What runs | Calls | Label on screen |
|---|---|---|---|
| Replay | Copies a bundled run (`bolsillo-a`, `bolsillo-b`, …) | 0 | "Replay: a bundled run, no model" |
| Formula | Formula and money lock only; reaction from the rules (form F); no gap or change | 0 | "Formula: no model, intention from rules only" |
| Quick | 300 Mins, a sample stratified by place × income quintile (20 strata, proportional, first by sha256 in each) | about 1,000 | "Quick: 300 Mins" |
| Full | All 10,000 Mins of the seed-419 world | about 30,100 | "Full: 10,000 Mins" |

## Command line

```sh
node mins/runner/run.mjs --proposal rastro-app/runs/user/<id>/proposal.json --mode quick --dry-run   # exact calls, hit rate, minutes, cost; spends nothing
node mins/runner/run.mjs --proposal <proposal.json|bolsillo> --mode quick|full|formula [--n N] [--cap N] [--accounts "SubQ 2,SubQ 3"] [--reader "SubQ 3"]
node mins/runner/run.mjs --mode replay --replay bolsillo-a
node --test mins/runner/tests/runner.test.mjs          # spec, no-network end to end, cap/resume, free proposal, equivalence
```

Stages: world → fichas → calls → decisions → diffusion → exact → health → bundle → sector read (only with `--reader`, T08's `sector-read.mjs`). Work files go to `mins/runner/work/<run>/` (git-ignored); the bundle goes to `rastro-app/runs/<run>/` and `/report?run=<run>` renders it.

- **Cap.** Fixed before the start (default = the estimate). The ledger `calls.json` is written after every call, so a killed process still counts what it spent. At the cap the run stops with exit 3 and state `stopped_cap`.
- **Resume.** Run the same command. Every answer is cached by fingerprint in `mins/raw/`, so nothing already answered is asked again. A half-written cache file counts as missing.
- **Keys.** By account label (`SubQ 2`, `SubQ 3`; never `SubQ`) read into memory by `experimento/scripts/api.mjs`, or from an environment variable (`--key-env`). Never written or logged.
- **No-network tests.** `--fixture` is a fake decider (answers derived from the fingerprint) that writes to its own cache, never to `mins/raw`. `--plant price` makes the cheaper-price answer lower intention, so the price check must go red.

## Equivalence: generalising did not change the pipeline

With the Bolsillo proposal, ad A and the contest-run rules (1.1), the runner rebuilds `bolsillo-a` from cache with **the same sha256** for `decisiones.jsonl` (`62a98234…`), `exacto.json` (`c5439a3c…`), `difusion.jsonl`, `difusion-resumen.json` and `resumen.json`, and the bundle files `decisions.jsonl`, `diffusion.jsonl`, `exact.json` and `index/segments.json` equal `rastro-app/runs/bolsillo-a`. Test: `runner.test.mjs` → "equivalence". It needs the 30,000 cached answers in `mins/raw` and fails with that message if they are missing.

## Health checks (every run, in `bundle.json → health_checks` and `health.json`)

| Check | How |
|---|---|
| repeatable | Decisions, diffusion and exact report rebuilt a second time from the cache; both sha256 must match. |
| price_never_lowers | Formula intention at −10 % for every Min, and Snap re-asked with the −10 % profile for the first 100 Mins (counted in the cap). Any drop of the combined intention is a violation. `not_run` when the proposal asks for no money. **Kept strict and red on every real run** (decision on T13-2). When the formula and the lock are fine, the run summary, `health.json` and the panel show: "A few Mins answer a little lower when the model is asked again at a 10% lower price; this is re-ask noise in the model's answers, not the price rule, which never lowers intention." |
| price_mean_not_lower (**new**, registered in `mins/runner/registro-salud.json` before it was computed) | On the same 100 re-asked Mins: the mean change of combined intention at −10 %, paired bootstrap 95 % (2,000, fixed seed). Fails only if the whole interval is below 0. In `health.json` and on the panel; not in `bundle.json`, whose three checks are fixed by the T05 contract. Results: bolsillo-a +0.009 [0.004, 0.014] pass; Tandas +0.002 [−0.002, 0.006] pass; Plausible −0.003 [−0.005, −0.000] **fail**. |
| money_lock | Only if the proposal asks for money: who cannot afford it has intention 0. A free proposal must lock nobody (tested). |
| invalid_answers | Mins left out because an answer was invalid (never repaired). Shown in `health.json`; not in the bundle contract's three checks. |

## Sample size: what Quick (300) can and cannot say

Measured on bolsillo-a (`mins/runner/sensibilidad-quick.mjs` → `mins/runner/evidence/quick-vs-full.json`): overall adoption is 0.272 for Quick against 0.282 for Full. The ranking of the 40 fixed segments has Spearman ρ 0.75. In segments with n ≥ 30, the mean absolute error is 1.5 points (worst 4.6) and the mean 95 % bootstrap width is 17 points. The interval contains the Full value in 38 of 40 segments. **23 of the 40 segments have fewer than 30 Mins at 300**: most sectors, most occupation divisions, employers, the self-employed, Mexico City and one-person households. The report marks them `small` (T08, n < 30). Read them only from a Full run.

## R10: three projects, Quick, live

| Project | Bundle | Calls | Invalid | Adoption | Health |
|---|---|---|---|---|---|
| Bolsillo seam pack (no price) | `seams-quick` | 900 | 0 | 0.429 | repeatable ✓, price not_run (free), lock ✓ |
| Plausible Analytics (USD 9 → 162 MXN) | `plausible-quick` | 1,000 (one resume after a full disk) | 0 | 0.210 | repeatable ✓, price per Min ✗, mean ✗, lock ✓ |
| Tandas (29 MXN) | `tandas-quick` | 1,000 | 0 | 0.264 | repeatable ✓, price per Min ✗, mean ✓, lock ✓ |

Copies in `mins/runner/evidence/r10/`; `node scripts/bundle.mjs verify` passes for all three, and `/api/report/<id>` renders them.

## What is no longer Bolsillo-specific

- Offer name, promise, price and the ad text in every profile (from `card`).
- The objection and change catalogues the Mins choose from (from `objections` / `changes`, with the instructions of the registered critique unchanged).
- The money lock and the price check (only if the proposal asks for money). A price in USD or EUR is converted at a declared fixed rate (`--rate`).
- The exact report, which counts the proposal's own gaps and changes. The bundle's `proposal.json` carries the proposal's catalogues and quotes.

## What still is

- **Formula axes** (what the offer gives: money 0.5, effort 0.1; what it asks: 30 min/week, effort 0.4, risk 0.2; clarity 0.8, proof 0.85). These are Bolsillo's hand-written values with the new price, because the intake does not output them yet. Every run lists this in `warnings`.
- **World and network**: the seed-419 world of Mexico, and the ad channels of rules 1.1+ (Facebook, Instagram, TikTok, YouTube) assumed for every ad.
- **Profile lines** that came from the 235 campaign: the segment names ("Aprendices activos", …) and the "afinidad con la oferta" number. They are registered protocol text and were not changed.
- **The call to action** is a fixed "Probarlo" (the card has none). The decision questions are `decision_236` ("¿Probaría o contrataría la oferta?").
- **The gate** that admits the rules was measured on Bolsillo messages. A new proposal gets the health checks, not the gate.

## Bolsillo text written into `mins/scripts` (listed before any change)

`git grep -n -i "bolsillo\|149\|ahorro garantizado" -- mins/scripts`: 121 lines in 35 files. The ones on the Simulate path: `diez-mil.mjs` (the `CRITICA` catalogues and their labels; `bolsillo-10000` world path), `difusion-10.mjs` and `informe-sector-10.mjs` (`HUECOS`/`CAMBIOS` lists and the world path), `estado.mjs` → `mensaje()` (proposal from `mins/protocolo.json`, Bolsillo's 235 campaign), `propuesta.mjs` (`textoAnuncio` with the Bolsillo campaign), `lectura-larga.mjs` ("PROPUESTA: Bolsillo"), `fenotipo.mjs`/`trabajo.mjs`/`zona.mjs` (only the `bolsillo-10000` folder name). The runner imports these read-only and passes the proposal in. No existing script was edited.

**Parametrised copies** (in `mins/runner/pipeline.mjs`, each marked): decisions, diffusion and the exact-report rows from `mins/corridas-contest/scripts/corrida.mjs`. That script runs at top level, so it cannot be imported. `resumir` from `informe-sector-10.mjs` takes the proposal's catalogue (Bolsillo still uses the original). `red.mjs → correr` became `calls.mjs → runCalls`, because the original has a fixed cache folder and no cancel or cap per run.
## Job API (for the `/start` flow and `simulate-panel.js`)

Module `src/server/routes/jobs.ts` (T05 loader), manager `src/jobs/manager.ts` (one child process per job, state in `mins/runner/work/_jobs/`). **Until proposal T13-1 lands, `http.ts` answers 405 to the POST routes under `npm start`**; GET works. All JSON. Local origin only, like every other route. One job at a time.

| Method and path | Body | Returns |
|---|---|---|
| `GET /api/jobs` | — | `{ current: Job \| null, history: Job[] }` (last 10) |
| `POST /api/jobs/estimate` | `JobRequest` | `Estimate` (no calls are made; reads the cache only) |
| `POST /api/jobs` | `JobRequest` + `cap` | `202 Job`; `409` if a job is running; `400` on a bad request |
| `GET /api/jobs/:id` | — | `Job` |
| `POST /api/jobs/:id/cancel` | — | `Job` (state `cancelled`) |
| `POST /api/jobs/:id/resume` | optional `decider` | `Job` (re-runs from the cache; calls already made cost nothing) |

```ts
JobRequest = {
  proposal: { project: string }      // runs/user/<id>/proposal.json written by the intake (T09)
          | { file: string }         // a proposal.json or runner spec under the repo
          | { example: "bolsillo" }  // the contest proposal (ad A)
  mode: "replay" | "formula" | "quick" | "full",
  size?: number,                     // quick: 300 by default; full: 10,000
  replay?: string,                   // replay mode: bundled run id, e.g. "bolsillo-a"
  message?: "A" | "B",               // which headline of the card (default A)
  rules?: string,                    // default: the contest rules
  cap?: number,                      // model calls; default = the estimate. The job stops at the cap.
  decider?: { account: "SubQ 2" | "SubQ 3" } | { envName: string },   // otherwise the T09 model settings
  reader?: { account: "SubQ 2" | "SubQ 3" },                          // only then the sector read runs
}
Estimate = { mode, mode_label, mins, calls: { to_make, cached, health, total }, hit_rate,
             tokens_estimate, minutes_estimate, cost: { usd: number | null, note: string } }
Job = { id, state: "running" | "done" | "failed" | "cancelled" | "stopped_cap" | "interrupted",
        mode, mode_label, size, proposal: { name, source }, stage, stages: string[],
        calls: { done, total, cap }, elapsed_s, estimate_s, estimate: Estimate,
        bundle: string | null, report_url: string | null, health: object | null,
        error: string | null, started, finished }
```

`mode_label` is the text the screen must show: "Replay: a bundled run, no model", "Formula: no model, intention from rules only", "Quick: 300 Mins", "Full: 10,000 Mins".
A server restart marks a job whose process is gone as `interrupted` and resumes it from the cache, unless it needs a typed key (typed keys live only in memory; the user types it again). Tests: `tests/jobs.test.ts` (start, cap, resume, cancel, a killed process and a restarted manager, planted price violation, API validation), `tests/jobs-web.mjs` (panel).

## Panel

`web/views/simulate-panel.js` → `mountSimulate(el, { proposal, replay, decider, reader, onDone })`: mode, size, call cap, estimate before the start, progress (stage, calls of total, elapsed, time left), cancel, resume, health checks and a link to the report.
