## D. T07 `population.json` traced (13-Dec 16:55 CST, T07 commit `7c20d451`)

`node mins/mejoras/03-verificacion-t07/traza-t07.mjs --t07 <contest-t07>` → `traza-t07.md`, `traza-t07.json`. Each row's official value was recomputed here from `datos/mexico/tablas` without `country-pack.mjs` or `medir-*`. The tables tie to the publications through sections A–C.

| Rules | Rows | With an official value | Equal | Differ | Assumption rows | Orphan source ids | n < 30 all marked unreliable |
|---|---:|---:|---:|---:|---:|---:|---|
| 0.7 | 109 | 109 | 109 | 0 | 0 | 0 | yes (0 rows) |
| 0.8 / 0.9 | 113 | 113 | 113 | 0 | 0 | 0 | yes (0) |
| 1.0 | 152 | 146 | 144 | 2 | 6 | 0 | yes (3) |
| 1.1 | 277 | 271 | 269 | 2 | 6 | 0 | yes (6) |

**Findings for T07, owner T07 (nothing edited) [F]:**
1. **"Position vs ENIGH" is typed by hand, not read from a table.** The pack says asalariado 77.0, por su cuenta 13.8, empleador 8.9. Those come from a fixed literal in `medir-10.mjs` line 20 (`const enigh = { asalariado: 77.0, … }`). Recomputing them from `enigh2024_ocupacion_por_tramo_mins.csv`, weighted by `enoe2026t3_posicion_lugar.csv` (the method in PREGUNTAS P18), gives **77.2 / 8.9 / 13.9**. The gap is small, but T07's "no number typed by hand" holds only up to `medir-10`.
2. **Definitions that differ from the obvious column (correct, but say it on screen):**
   - **Margin** = (monetary income − monetary spending) / **current** income. The table's `margen_sobre_monetario` divides by monetary income, so a reader who opens the CSV sees, for example, rural decile 1 at −0.793 where the room shows −0.541. 39 rows per version.
   - **Age** uses adults 18–74 (the calibration pyramid stops at the 70–74 group). With 75+ the 60+ share is 16.3 %, not 13.3 %.
   - **Place** is "expected given the Mins' ages" (medir-07), not the Census adult share: CDMX 8.5 vs 8.2.
   - **Sector** shares leave out "21 No especificado". With it, manufacturing is 16.0 instead of 16.2.
   [P] T07 adds a one-line "how computed" note per group. That is a T07 proposal, not a data change.
3. **"Up to 1 minimum wage (ENOE) 45.2 %" has no table in `datos/`.** It is typed in `calibracion-mx.mjs` line 69 from boletín 703/26. [F] I checked that bulletin's cuadro 2 on inegi.org.mx: "Hasta un salario mínimo … 45.2", which matches. The repo also keeps the PDF in `mins/datos-pais/mx-inegi-2024/originales/`.
4. Row-level B2.3 holds: 0 orphan source ids, and every row with n < 30 is flagged unreliable.
