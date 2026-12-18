# Scale probe: 10,000 → 1,000,000 Mins (task T03, run R2)

**Status:** measured on Sun 13-Dec, 14:55–17:20 CST, no network, no model calls. Tags: **[F]** measured or read · **[I]** inferred · **[A]** assumed · **[P]** proposed.
Machine: Windows, 24 logical CPUs, 32 GB RAM, Node v24.12.0. Numbers in `mins/escala/escala.json`; raw per-run files in `mins/escala/medidas/`.

**How it was measured.** `mins/escala/probe.mjs --n N` copies the `mins/` and `rastro-app/src` scripts byte for byte into an isolated folder, scales the campaign segment counts by N / 10,000, runs the stages that built `mins/corridas-1.1` (mundo → genotipo → hogares → fenotipo → grupos → zona → trabajo) and then `medir-07`, `medir-10`, `medir-11`. Each stage is a separate process; peak memory is the OS peak working set (`process.resourceUsage().maxRSS`). It edits no existing file.

## 1. The table of `PLAN.md` §5 with measured values

| Quantity | 10,000 | 30,000 | 100,000 | 300,000 | 1,000,000 |
|---|---|---|---|---|---|
| Build, all stages, no network | **17 s** [F] | **75 s** [F] | **580 s** [F] (hogares 431 s) | stopped by the 100,000 cap in 0.4 s [F]; with the cap removed (prototype): **5,091 s** [F] (hogares 4,027 s, trabajo 826 s) | stopped by the cap [F]; with prototype fixes: mundo 305 s, genotipo 319 s, then hogares still running at G0 (est. ~12 h [I]) |
| Peak memory, largest stage | 277 MB [F] | 489 MB [F] | 1,180 MB [F] | 3,190 MB [F] | 6,012 MB through genotipo [F] |
| World files on disk (.jsonl) | 56.5 MB [F] | 164 MB [F] | 552 MB [F] | 1,657 MB [F] | mundo 841 MB + genotipos 989 MB [F] |
| Country checks (`medir-07` / `-10` / `-11`) | 22/22 · 13/13 · 7/10 [F] | 22/22 · 12/13 · 8/10 [F] | 22/22 · 12/13 · 8/10 [F] | not run (stopped, est. ~5 h [I]) · 12/13 · 8/10 [F] | — |
| Time of the three checks | 23 s [F] | 193 s [F] | **2,205 s** [F] (`medir-07` alone 2,000 s) | `medir-10` 2,224 s, `medir-11` 42 s [F] | — |
| Long-read tokens, current format (103.1 per row) | 1.03 M ✔ fits [F] | 3.09 M ✔ fits [I] | 10.3 M ✘ [I] | 30.9 M ✘ [I] | 103 M ✘ [I] |
| Long-read tokens, compact format (~45 per row) | 0.45 M [A] | 1.35 M [A] | 4.50 M ✘ [A] | 13.5 M ✘ [A] | 45 M ✘ [A] |
| Snap calls, one message (3 per Min) | 30,000 [F] | 90,000 | 300,000 | 900,000 | 3,000,000 |
| Snap wall time at ~580/min (bitácora tanda 7) | 0.9 h [F] | 2.6 h [I] | 8.6 h [I] | 25.9 h [I] | 86 h [I] |
| Snap wall time at the 1,200/min organisation limit | 0.4 h [I] | 1.3 h [I] | 4.2 h [I] | 12.5 h [I] | 41.7 h [I] |
| Snap cost after the promotion (3,006 tokens per Min × USD 0.04/M) | USD 1.20 [A] | 3.61 [A] | 12.02 [A] | 36.07 [A] | 120.24 [A] |

Commands (each also writes `mins/escala/medidas/<name>.json`): `node mins/escala/probe.mjs --n 10000 --etiqueta a` (and `b`), `--n 30000`, `--n 100000`, `--n 300000 --etiqueta con-tope --sin-medir`, `--n 300000 --sin-tope` (its `medir-07` was stopped by hand after 13 s; by the 10 k → 100 k curve it would take ~5 h), `--n 1000000 --sin-tope --flujo --max-old 20000 --sin-medir`. Tokens: `MINS_REGLAS=1.0 node mins/escala/ledger.mjs && python mins/escala/tokens.py`. Summary: `node mins/escala/resumen.mjs`.

**Determinism and equality [F].** Two builds of 10,000 give the same sha256 for all 23 files, and the 12 `.jsonl` files equal the ones committed in `mins/corridas-1.1` (world `mundo.jsonl` sha256 `654fc584…`). The `--sin-tope` and `--flujo` prototype copies also give 20 of 20 identical files at 10,000.

**Country checks at scale [F].** All `medir-07` checks pass at every size where they ran (10 k, 30 k, 100 k). The check that fails at 30,000 and 100,000 in `medir-10` and `medir-11` is check 0 ("does not change the 10,000 files of the previous version"); it compares with the committed 10,000 files, so it fails by construction at another size. Two real changes: (1) the three `medir-11` checks that miss at 10,000 (zone by decile 3.0 points, insecure colony 6.4, TikTok 5.4) all pass at 100,000, so at 10,000 they were sampling noise [I]; (2) the rare-case check **fails at 100,000**: 177 "rich in a low zone" households against 136 expected (CI 114–159) and 125 "poor in a high zone" against 87 (CI 69–105). At 10,000 the interval was too wide to see it; it fails again at 300,000 (prototype build). This is a real calibration excess of ~30–40 % in the rare cases [I], reported and not fixed here.

**Tokens [F/A].** One real request (L, 10,000 rows) used 1,031,333 input tokens. The same user text counts 908,119 tokens with the local `o200k_base` tokenizer, so Savant ≈ 1.136 × local [F, one point]. Current format: 269 characters and 90.8 local tokens per row → **103.1 per row on Savant [F]**. Compact format (codes, legend once, income in hundreds): 50 characters and 39.6 local tokens per row → **~45 per row on Savant [A]** until T02 sends one real request. Rows that fit one 4 M request with 10 % headroom: **~34,900 current [I], ~80,000 compact [A]**. So the compact format triples the reach but **does not reach 100,000**; above ~80,000 the tiered ledger is needed (`tiered-ledger.md`).

## 2. Reconciling with the `mins-1-0` scale section (`mins/1.0/ESCALA.md`, commit `3c323f86`)

Where we agree: 3 Snap calls per Min, 103.1 tokens per row, the long read does not fit at 100,000, the 100,000 cap in `makeWorld`, Snap cost of ~USD 12 at 100,000. My measurements win where we differ:
- They say genotipo, **hogares**, the work and zone layers are "almost linear… seconds or minutes even at 1,000,000". **Not true for hogares**: 5.7 s at 10,000, 41.5 s at 30,000, 431 s at 100,000 (75× for 10×). At 1,000,000 it is ~12 h by the same curve [I]. `trabajo` grows 28× for 10×; `medir-07` 122×.
- They measured "world and network, 100,000: 18.8 s, 534 MB" (`makeWorld` only). The full build to all layers is 580 s and 1.18 GB [F].
- They propose 1 M as "10 worlds of 100,000". That works for the world but not for the chain: each of the 10 still pays 431 s of hogares and 2,000 s of `medir-07`, and cross-world edges are lost.
- Their Snap rate is 489/min (20 in flight); the bitácora says ~580/min. I give both; the organisation limit is 1,200/min.

## 3. What breaks first (in order, with file and line)

1. **The 100,000 cap.** `rastro-app/src/world/generator.ts:34` (`spec.population > 100000` → "population inválida"). Same bound in the schema (`rastro-app/docs/operacion.md:114`). [F: 300,000 fails in 0.4 s]
2. **Call stack at 1 M.** `generator.ts:158` `data.direct.push(...direct)` spreads 600,000 arguments → "Maximum call stack size exceeded". [F]
3. **One string for the whole world.** `rastro-app/src/world/snapshot.ts:53` `hashWorld` builds `canonicalJSON` of everything → V8 string limit (~512 MB) at 1 M. [F]
4. **One string per output file.** `mins/scripts/comun.mjs:32` `escribirJSONL` (`join("\n")`) and `:25` `leerJSONL` (`readFileSync(...,"utf8")`) → "Invalid string length" for the 841 MB world file at 1 M. [F]
5. **Quadratic household matching.** `mins/scripts/hogares.mjs:84` (each older Min scans every household of ~30 ages, no candidate cap) and `:72` (adult children scan all households of each age before the cap is checked). [F: 431 s at 100,000]
6. **Quadratic checks.** `mins/scripts/medir-07.mjs:97` sorts all household incomes **inside** a per-person filter (`[...hogI].sort(...)` per Min); `:41–44` re-runs `procesar` for each member of each household. [F: 2,000 s at 100,000]
7. **Per-household sorts.** `mins/scripts/trabajo.mjs:140–142` sorts the full shop, pharmacy and doctor lists of the place once per household. [F: 69 s at 100,000]
8. **Whole world in memory.** Every stage holds all rows as objects (`leerJSONL`, `generarMundo` → `mundo.people`); 6 GB at genotipo for 1 M [F]. Fits this machine, not a 16 GB laptop [I].
9. **Long read.** Does not fit above ~35,000 rows (current) or ~80,000 (compact) [I/A].
10. **Snap wall time.** 300,000 calls = 4.2–8.6 h; 3 M = 42–86 h [I]. Does not fit before the close.

## 4. Three options

| | (a) Default: 10,000 verified + measured builds | (b) One headless 100,000 run (R9) | (c) Design for 1 M |
|---|---|---|---|
| What | Contest claims 10,000 fully verified. We publish this table: measured builds at 10 k, 30 k, 100 k; 300 k and 1 M say exactly where they stop. | 100,000 Mins with Snap, ad A, report only (no city), tiered long read. | Tiered ledger + surrogate decisions + streaming build. Design only; nothing runs. |
| Model calls | 0 | 300,000 Snap + 1 Savant (≤ 3.5 M tokens) | 0 |
| Money | USD 0 | Snap ≈ USD 12 [A] + Savant ≈ 0.35 [A]; free only if started now and done by Mon 01:59 | USD 0 now; a real 1 M run ≈ USD 120 Snap [A] |
| Time | Done (this task) | Build 10 min [F] + Snap 4.2–8.6 h [I] + tiered ledger script 2–3 h [I] + checks 40 min [F]. It shares the 1,200/min limit with R3/R4 tonight. | Write-up done (`tiered-ledger.md`, §5 below); building it ≈ 1–2 days [I] |
| Risk | None | Competes with R3/R4 for the free window; rare-case calibration excess (§1) shows up at this size | Surrogate answers are estimates, never results |
| Claim allowed | "10,000 verified; builds measured to 100,000" | "one 100,000 run, tiered read, not all rows read" | "designed, not run" |

**Recommendation [P]:** (a). Choose (b) only if Alan accepts the paid Snap cost after the promotion and R3/R4 are finished; then the tiered ledger must be built and tested first. Nothing in this document claims 1 M works: the 1 M build did not get past hogares before G0. 300,000 builds only with the cap removed in an isolated copy (not the product).

## 5. Toward 1 M (proposals, not applied)

- **Streaming JSON lines [F prototype].** `probe.mjs --flujo` replaces `leerJSONL`/`escribirJSONL` in an isolated copy (line-by-line from a Buffer, writes in 16 MB chunks). Same sha256 at 10,000 (20/20). It removes failure 4; with `--sin-tope` (cap removed, `push(...)` loop, `hashWorld` by parts, same sha256 at 10,000: `mins/escala/hash-por-partes.mjs`) the 1 M world is built (841 MB, 305 s, 3.5 GB peak) [F]. It does not fix failure 5. Peak memory before/after streaming at 10,000: 277 / 283 MB (the gain is in the string limit, not memory).
- **Index the household matching:** proposal `docs/contest/proposals/T03-1.md`, approved and applied; see §7.
- **Surrogate for Snap [A, estimate only].** `mins/escala/sustituto.mjs`: a lookup on profile fields (fits pays, stratum, age band, household type, position, colony, income quintile, with fallback when a cell has < 15 Mins) fitted on ~8,000 cached Snap answers of the 1.0 run and tested on 1,968 held out by a fixed hash. Agreement: reaction 39.5 % (majority class alone 39.9 %), main gap 54.6 % (27.1 %), main change 35.4 % (28.9 %); intention MAE 0.250 (0.308). Total adoption 0.275 vs real 0.268; by stratum within 0.03. **It reproduces aggregates, not individuals**; it adds nothing on reactions. Use only for an estimate labelled as such.
- **More Mins buys rare cells [F].** From 10,000 to 100,000: teachers 169 → 1,707; doctors 58 → 797; pharmacy staff 26 → 264; Mins in "rich in a low zone" households 56 → 464; cells (occupation × place) with n ≥ 30: 51 → 267; (occupation × place × zone) with n ≥ 30: 37 → 432; (state × place) with n ≥ 100: 31 → 89. At 300,000: teachers 5,209, doctors 2,286, (occupation × place × zone) n ≥ 30: 817 [F]. That is the real argument for 100,000: finer rare segments, the same national total.
- **City view at 100,000 [P, design note].** Today 10 × 10 × 10 × 10 = 10,000 addresses, one Min each. At 100,000: add a fifth level (10 Mins per address = a building with 10 flats), or keep four levels and make each address a block of 10. Draw cost: render buildings, not people, at the top three levels; show individual Mins only at the last zoom level (≤ 100 at a time). The address code gains one digit; deep links of the 10,000 city keep working if the 10,000 run stays a separate bundle. Not measured; owner is T11.

## 6. Tried and dropped

- `/usr/bin/time` is not on Windows; the OS peak from `resourceUsage().maxRSS` (PeakWorkingSetSize) is the equivalent and is used instead of interval sampling (the scripts are synchronous, so a timer would never fire).
- Running 1 M without the prototype fixes: fails at the cap, then at the stack, then at the hash, then at the string length (each recorded in `medidas/n1000000-*.json`).
- First 30,000 run: `medir-07` failed because `estado.mjs` reads `muestra-100/genotipos.jsonl` on import; at other sizes the probe now writes it empty (`medir-07` only uses `mensaje()`).

## 7. After the speed fix T03-1 (applied Sun 13-Dec 17:20–19:30, approved by the coordinator as a speed fix only)

What changed [F]: `mins/scripts/hogares.mjs` (households indexed by place and age, and households that can no longer take anyone are dropped from the list in order; the minimum score is computed once per candidate), `mins/scripts/medir-07.mjs` (`:97` sorts once instead of once per Min; `:44` runs `procesar` once per household), `mins/scripts/trabajo.mjs:138` (the place's shop, pharmacy and doctor lists are sorted once per place, not once per household). No rule, threshold, draw or output changes.

**Pass condition [F]:** with rules 1.1b too (after rebasing on `contest` 868b60ed): `node mins/escala/probe.mjs --n 10000 --reglas 1.1b` gives the same 23 sha256 with the `contest` scripts and with the fix, 12 of 12 equal to `mins/corridas-1.1b`, and `medir-07.json` is byte-identical (`medidas/n10000-base11b.json`, `n10000-fix11b.json`). With rules 1.1, `node mins/escala/probe.mjs --n 10000` gives the same sha256 for all 23 files as before the change, the 12 `.jsonl` files still equal `mins/corridas-1.1`, and `medir-07.json` is byte-identical. All 18 files at 30,000, 100,000 and 300,000 are also identical to the runs before the fix.

| Stage | 10,000 before / after | 100,000 before / after | 300,000 before / after (prototype, cap removed) |
|---|---|---|---|
| hogares | 5.7 / 3.6 s | 431 / 170 s | 4,027 / 1,742 s |
| trabajo | 2.5 / 2.2 s | 69 / 17 s | 826 / 59 s |
| Build, all stages | 17 / 13 s | 580 / 246 s | 5,091 / 2,000 s |
| `medir-07` | 16 / 3 s | 2,000 / 17 s | not run (est. ~5 h) / **62 s, 22/22 pass** |
| `medir-10` | 5 / 5 s | 192 / 56 s | 2,224 / 545 s |
| Peak memory | 277 / 282 MB | 1,180 / 1,167 MB | 3,190 / 3,165 MB |

Commands: `node mins/escala/probe.mjs --n 10000 --etiqueta fix2`, `--n 100000 --etiqueta fix2`, `--n 300000 --sin-tope --etiqueta sin-tope-fix2` (all in `medidas/`).

**What is still slow [F].** `hogares` still grows ~10× for 3× more Mins: what is left is the `worldDraw` sha256 calls, one per candidate household for each older Min (`hogares.mjs`, `con_hijos` loop, score `u`), and the candidate set itself grows with N because that loop has no candidate cap. Capping it would change the households, which is a rules change and is not done. By this curve 1,000,000 needs ~8–10 h in hogares [I]. A 1 M run (`--sin-tope --flujo`) was started at ~19:30 and is reported as not finished unless `medidas/n1000000-sin-tope-flujo-fix2.json` exists.

## 8. Open issue for the 100,000 run: rare cases too frequent

At 100,000 and 300,000 the "rich in a low zone" and "poor in a high zone" households come out 30–40 % above the ENIGH 2024 rate and outside its 95 % interval (100,000: 177 vs 136 expected, CI 114–159; 125 vs 87, CI 69–105). At 10,000 the interval is too wide to see it, so the check passes there. This is a calibration excess in the zone layer (`zona.mjs`, the block-shared draw `mezcla_cuadra`) [I]. It does not affect the 10,000 contest claim. It must be fixed or declared before any result from a 100,000 run (option b) is published. Rules are not changed here.