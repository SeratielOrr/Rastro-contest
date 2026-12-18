# Country data room (`/data`)

The room shows which official data the Mins are built from, how close the simulated people are to the country, which checks fail, and what is only an assumption. It works offline and needs no key.

## Files

| File | What it does |
|---|---|
| `scripts/country-pack.mjs` | Builds `runs/_country/<pack>/<rules>/population.json` for every rules version (0.7–1.1) and `runs/_country/index.json`. `--check` rebuilds in memory and fails if a file differs. |
| `runs/_country/**` | The built JSON. Commit it after any change to `mins/` calibration, rules or `medir-*` outputs. |
| `src/server/routes/country.ts` | `GET /api/country` (index) and `GET /api/country/<pack>/<rules>`. Exports `{ match, handle }` for T05's route loader. Only ids listed in the index are served. |
| `web/views/country.js`, `country.css` | The room. `mount(root, ctx)` follows T06's shell contract. `render(pop, { lang })` is pure. `whoPreview(pop)` is the "who the Mins are" block for Start (T10). `dataLink({ rules, lang, section })` builds a link into the room. |
| `tests/country.test.ts`, `tests/country-web.test.ts` | Builder, sources, totals, red checks, unreliable cells, contrast, route and mount. |

## Where each number comes from

No figure is typed by hand. The builder reads these files:

- **Checks:** `mins/corridas-<v>/medir-07.json`, `medir-10.json`, `medir-11.json`. Every check appears with its pass/fail flag, the script's Spanish output verbatim, and an English name. Red checks come first. The builder does not recompute pass/fail.
- **Official vs Mins rows:** `medir-07.json` (age, households, deciles, margins, negatives, top 1 %, home, politics, minimum wage); `mins/informe-comparativo/realismo.json` (occupation by age); `calibracion-1.0.json` plus `corridas-<v>/bolsillo-10000/trabajo.jsonl` (sector, unsafe neighbourhood, habits), recomputed the way `medir-10` does it; `calibracion-1.1.json` plus `zona.jsonl` (zone, unsafe by zone, channels), recomputed the way `medir-11` does it.
- **Tolerance:** parsed from the check name (`±3 puntos`, `±1 %`). A row is red only if its own difference exceeds that tolerance.
- **Sources:** names, URLs and licences match `datos/mexico/fuentes.md` and T04's `RIGHTS.md`. The "checked against" lines are copied verbatim from `datos/mexico/tablas/*_origen.txt`. The date read comes from `fuentes.md`.
- **Attribution:** `docs/contest/RIGHTS.md` §2.1, read if that file is present; otherwise the builder uses an exact copy.
- **Not calibrated:** values read from `mins/reglas-<v>.json` (network closeness, scale, zone sharing, fear correlation, ad channels, asset cushion, carer time, exposure weight, group similarity).
- **Distance from the country:** the mean-error index of `INFORME.md` §4, recomputed from `realismo.json` (0.2: 23.4 … 0.9: 0.4). 1.0 and 1.1 show 0.9's value with the note "same population as 0.9", and only when their "does not change 0.9" check passes.

**How computed** notes appear on screen for the four definitions that differ from the obvious column (P1-3 update D). Margin = (cash income − cash spending) / current income. Age = adults 18–74. Place = the share expected given the Mins' ages. Sector = SCIAN 1–20, without "21 not specified". The text lives in `HOW` in `country-pack.mjs` and is copied into `population.json` (`how`).

**Position vs ENIGH:** the official value stays the one `medir-10` checks (77.0 / 8.9 / 13.8, a literal in `medir-10.mjs`). Next to it, `official_from_table` holds the figure recomputed from `enigh2024_ocupacion_por_tramo_mins.csv` weighted by `enoe2026t3_posicion_lugar.csv` (77.2 / 8.9 / 13.9), with a one-line note.

A cell with fewer than 30 cases on either side (Mins or survey sample) is marked **unreliable**.

## Another country

The pack format is `calibracion-1` (plus `calibracion-trabajo-1` and `calibracion-zona-1` for the 1.x layers). See `mins/GUIA-calibracion.md`. Add the pack id to `PACK`/`VERSIONS` in `country-pack.mjs`, run it, and the selector shows the new pack.

## Rebuild

```sh
node scripts/country-pack.mjs          # write runs/_country
node scripts/country-pack.mjs --check  # exit 1 if anything differs
```