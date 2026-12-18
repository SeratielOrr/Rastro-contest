# Tiered ledger: the long read above one request

**Status:** design [P]. Nothing here has run. Task T03, run R2. It applies when the full ledger does not fit one request.
Tags: **[F]** read or measured · **[I]** inferred · **[P]** proposed · **[A]** assumed.

## 1. When it applies

The long read (condition L in `mins/scripts/lectura-larga.mjs`) sends every Min as one row. Measured [F, `mins/escala/escala.json`]:

| Format | Tokens per row (local, o200k) | Rows that fit 3.6 M tokens (4 M − 10 %) | Above that size: tiered |
|---|---:|---:|---|
| Current (labels) | ~90.8 [F local] → ~103 on Savant [F 1 real request, factor 1.135] | ~34,800 [I] | 100,000 and up |
| Compact (codes) | ~39.6 [F local] → ~45 on Savant [A, same factor] | ~80,000 [A] | 100,000 and up |

So at 10,000 the full ledger is sent (today's behaviour, unchanged). At 100,000 neither format fits, so the tiered ledger is needed [I].

## 2. What the request contains (in this order)

1. **Tier 0: exact aggregates for everyone** (script, no sampling). For every one of the 40 fixed segments (`segmentos()` in `informe-sector-10.mjs`) and for every rare cell (§3): n, weighted adoption, the share of each `hueco` and `cambio`, the share reached by a contact. Size is fixed and does not grow with N [I]: ~40 + ~300 lines.
2. **Tier 1: full rows for every rare cell.** Every Min whose cell has n < `R` in the whole world (default `R = 150`, the "small segment" bound already used by `lectura-larga.mjs`). Cells are the cross of: `oficio` (SINCO subgroup) × `lugar`; `estado` × `lugar`; `zona` × `decil_nacional` (this holds the "rich in a low zone" and "poor in a high zone" cases); and the flag `caso_raro` ≠ "ninguno". A Min in several rare cells is sent once.
3. **Tier 2: all diffusion chains above a depth.** Every Min with `ronda ≥ D` in `difusion.jsonl` (default `D = 2`) and the Min it heard from (`oyo_de`), so the chain can be followed. Sent once.
4. **Tier 3: a stratified sample of everyone else** (the common cells), filling the rest of the budget.

Every row keeps the same columns as L (current or compact format, declared in the request) plus one column `w`: how many Mins of the world that row stands for (1 in tiers 1–2; `N_cell / n_cell_sampled` in tier 3). The system prompt states, in one line, that the rows are a tiered sample and the aggregates in tier 0 are exact. The screen says "reads all rare cases and a sample of the rest", never "reads everyone".

## 3. Exact selection rule (deterministic)

Inputs: the world files of one run, the token budget `B` (default 3,500,000), the per-row cost `c` measured on the first 1,000 rows of the request in that format with the local tokenizer × the factor of §1, `R = 150`, `D = 2`.

1. Build tier 0 and tier 1 and tier 2 as above. Order of rows in each tier: ascending `sha256("tier|" + min_id)`.
2. `used = tokens(tier 0) + c × (rows in tiers 1 and 2) + fixed text (system prompt, segment list)`.
3. If `used > B`: cut tier 2 first (deepest chains kept: sort by `ronda` descending, then by the hash), then tier 1 by the same hash order, until `used ≤ B`. Record how many were cut; this is shown on screen.
4. `k = floor((B − used) / c)` rows for tier 3.
5. Strata for tier 3: `lugar × quintil × posicion` (4 × 5 × 6 = 120 strata) over Mins not in tiers 1–2. Allocation: proportional to stratum size, with the largest-remainder method (ties by stratum name), minimum 1 per non-empty stratum when `k ≥ number of strata`.
6. Inside each stratum: take the first `k_s` Mins in ascending `sha256("t3|" + stratum + "|" + min_id)`.
7. Write the manifest: `B`, `c`, `R`, `D`, counts per tier, rows cut, sha256 of the request text. Two builds with the same inputs give the same request byte for byte; this is the test.

## 4. What stays true and what changes

- Scoring does not change: the same 40 segments, MAE and ρ against `exacto.json`, citations checked against the request. Cited `min_id`s must be in the request [F, the check already exists].
- The headline comparison against the 10,000 full read is **not** the same experiment; it is reported as a separate condition "Lt" (tiered), never merged with L.
- Expected gain [I]: segments with n < 150 (none at 10,000; see `escala.json` rare cells at 100,000) get full rows instead of a few sampled ones. That is the only argument for more Mins in a read.

## 5. Tests to write when it is built

1. Same inputs twice → same request sha256.
2. A world of 10,000 with `B` larger than the full ledger → tiered request = full ledger (tier 3 takes everyone; no cuts).
3. Every Min of a cell with n < `R` appears exactly once.
4. `used ≤ B` with the local count for every N in {10k, 100k}.
5. Sum of `w` over tier 3 + rows in tiers 1–2 = N.

## 6. Cost [A]

One request ≤ 3.5 M input tokens: about USD 0.35 at the Savant price after the promotion (0.10 per 1 M uncached input, `RUNS.md` §1) plus ≤ 16 k output. Building it is about 2–3 hours of script work. It needs a 100,000 run with Snap decisions first (option (b) in `ESCALA.md`), so it is not useful before the close unless R9 runs.