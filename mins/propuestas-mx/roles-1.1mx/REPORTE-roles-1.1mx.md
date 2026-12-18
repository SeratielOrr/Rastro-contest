# REPORTE · Roles «como en México» por la puerta completa: 1.1mx-a pasa; 1.1c-mx-a (reglas del concurso) no pasa

## Resumen para Alan (español)

- **Pasa.** La variante 1.1mx-a (reglas 1.1 + roles «como en México») pasa la puerta completa en la muestra original y en la réplica, con los mismos umbrales y el mismo método que 1.1. No se ajustó nada después de ver la puerta: el protocolo quedó fijado en el commit `78ac332b` antes de la primera llamada.
- **El margen es menor que el de 1.1 en M4c.** En la réplica, M4c queda 0.013 arriba de su umbral (1.1: 0.027). Pasa, pero por poco.
- **Con 10,000 Mins (bolsillo-a, anuncio A) el informe casi no cambia en el total.** La adopción baja de 28.2 % a 27.4 %, «le alcanza» de 73.1 % a 72.1 %, y la crítica, el alcance y la recomendación se mueven 0.3 puntos o menos. El hueco principal («promesa exagerada») y el cambio principal («promesa más honesta») siguen iguales.
- **Lo que sí se mueve está en quién cuida.** Quien solo cuida pasa de 50 % mujeres a 93 %, y su ingreso mediano baja de 6,565 a 737 MXN. «Le alcanza» baja en ese grupo de 69 % a 55 %, y el precio como hueco sube de 27 % a 39 %. Entre mujeres y hombres, la adopción total casi no cambia (26.0 y 26.2 %): el dinero del hogar absorbe la mayor parte de la diferencia.
- **Configurable por país.** Los números salen de un paquete de país (`calibracion-roles.json`, formato calibracion-1, ENIGH 2024). Otro país copia el archivo y pone sus tablas. El interruptor es `roles: "neutral" | "mx"` (`MINS_ROLES`). Con «neutral», todos los archivos son iguales a los de 1.1 (comprobado por sha256).
- **Recomendación.** Según D1, en el paquete de México «como en México» puede ir por defecto, con estas palabras: «un análisis que hicimos con México». Hay que decir que la puerta se midió con Bolsillo, que en la réplica pasa por poco y que no está validado con personas reales. Para las corridas del concurso en 1.1b (decisión nueva) faltaría pasar la puerta de **1.1b+mx**: abajo dice qué hace falta.

## Actualización 13-dic 18:45 · 1.1c-mx-a (roles mx sobre las reglas 1.1c del concurso)

**No pasa.** La variante 1.1c-mx-a (reglas 1.1c del concurso + el mismo bloque roles_mx) **no pasa** la puerta en la muestra original: falla N1 con 11 de 12. La prueba S10 («sensibilidad al precio +0.3 → baja la intención con el anuncio A») va en el sentido correcto en 73 de 100 Mins, sin ninguno al revés. Su efecto es −0.001, pero el IC95 [−0.002, 0.000] toca el cero. En 1.1c el IC fue [−0.002, −0.001] y en 1.1mx-a [−0.003, −0.001]. El resto pasa: N4, N6, M4c, K, |A| y CA en las dos muestras, y N1 12/12 en la réplica. El protocolo quedó fijado antes de llamar (`e51f35de`). No se repitió nada, no se bajó ningún umbral y, como dice el protocolo, **no se corrió la de 10,000**. Con `neutral`, los archivos son iguales a los de 1.1c (comprobado). En la réplica, el margen de M4c es +0.018 (1.1mx-a: +0.013): sigue siendo fino.

**Qué quiere decir para D1.** Sobre las reglas del concurso (1.1c), «como en México» queda como **propuesta que no pasó la puerta**: no puede ir por defecto con la etiqueta de «pasa la puerta». 1.1mx-a (sobre 1.1) sí pasó, pero 1.1 ya no son las reglas del concurso. Alan decide si «como en México» va como opción con la etiqueta «no pasó la puerta en 1.1c» o si se queda «neutral» por defecto.

## English body

### 1. The two modes in one table [F]

| | `neutral` (rules 1.1, the gated line) | `mx`, "as in Mexico" (1.1mx-a) |
|---|---|---|
| Who cares for the home | Drawn per couple, 55 % both provide / 45 % one provides and one cares. Sex is not read. | Couple arrangement by place, children under 12 and decile (ENIGH 2024): both work, one-and-a-half, only one, neither. In mixed-sex couples the woman cares (or works less); in "only one" she provides with p = solo_ella/(solo_el+solo_ella). Same-sex couples: drawn, sex not read. |
| Income of who only cares | × 0.4 (assumption from 0.5) | × 0.04 (data: her share in "only he works", 2.4–5.7 %) |
| Income of who works and cares | × 1 | odds of her income share in "both work" (ENIGH), with the couple's base-income ratio |
| Time | cares +0.15, provides −0.05; double shift −0.031 | from hours of the role (paid + unpaid, ENIGH): works-and-cares ≈ −0.06, only-cares +0.15 (Alan's assumption) |
| Who covers care when both work with children | not modelled | other adult / paid / nobody, by place and decile group (ENIGH); paid care costs the household the median spend by decile × INPC |
| Ficha fields that change | `Rol en la casa`: provee / cuida / ambos | `Rol en la casa`: also "trabaja y además cuida la casa", "trabaja; su pareja también trabaja", "cuida la casa y trabaja pocas horas", "ninguno de los dos tiene empleo"; and through income: ingreso, disponible, estrato, «le alcanza», HOGAR transfers |
| Unchanged | — | genotypes, household composition, place, work, zone, P3/P4 templates, questions, b = 2, lock, fixed draws |

### 2. Gate, 1.1mx-a vs 1.1 (GH-P34, b = 2, thresholds of `protocolo.json → reglas_11`) [F]

| | 1.1 original | **1.1mx original** | 1.1 replica | **1.1mx replica** | Threshold |
|---|---:|---:|---:|---:|---|
| N1 (S1–S12) | 12/12 | **12/12** | 12/12 | **12/12** | 12/12 |
| N4 | 1.957 | **1.927** | 1.919 | **1.875** | ≥ 1.7902 |
| N6 | 0 | **0** | 0 | **0** | 0 |
| M4c (threshold) | 0.786 (0.730) | **0.703 (0.648)** | 0.683 (0.656) | **0.696 (0.683)** | ≥ threshold |
| Margin over M4c threshold | +0.056 | **+0.055** | +0.027 | **+0.013** | — |
| K / min \|A\| | 1 / 76 | **1 / 73** | 1 / 76 | **1 / 73** | K = 1, \|A\| ≥ 60 |
| CA (index) | 0.770 (0.645) | **0.750 (0.604)** | 0.777 (0.590) | **0.794 (0.610)** | ≥ index + 0.05 |
| CA − index, 95 % CI | [0.079, 0.173] | **[0.092, 0.214]** | [0.122, 0.248] | **[0.111, 0.262]** | > 0 |
| N5 | 100 % | **43/43 files equal in two no-network builds** | | | 100 % |
| F1 (reported, not in N1) | fails | fails | fails | fails | — |
| **Passes** | yes | **yes** | yes | **yes** | |

Against 1.1, the ad-A reaction changes for 6 of 100 Mins in each sample; Snap moves 0.033 (original) and 0.029 (replica) on average. The M4c threshold moves because it is computed on set A, which changes when incomes change.

### 3. Layer checks without network [F] (`resultados/tablas-roles-1.1mx.md`)
The `mexico-datos` role checks h–k plus one 1.1 check (m), on 10,000 Mins: **5 of 5 pass**. (h) arrangements within ±5 pts of ENIGH in all 12 place cells (worst −3.7), both-work rises from 33.6 % (deciles I–III) to 67.9 % (VIII–X). (i) In only-one couples of mixed sex, the woman cares in 94.0 %. (j) Works-and-cares has the least time (0.241 vs 0.423). (k) Paid care rises from 0 % (decile 1) to 10.5 % (decile 10), and no paid case has zero cost. (m) Genotypes and household composition are identical to 1.1.
`medir-11` with 1.1mx: 7 of 10, the same count as 1.1, with different misses. The "1.1 = 1.0" check fails by design (the phenotype changes). The rich-in-low-zone case gets 22 households, and its count tolerance is missed. The zone and insecurity checks now pass. No tolerance was changed.

### 4. What moves in the `bolsillo-a` sector report (10,000 Mins, ad A, 29,600 new Snap calls) [F]
| | 1.1 | 1.1mx | Δ pts |
|---|---:|---:|---:|
| Adoption | 28.2 | 27.4 | −0.8 |
| Critique | 33.5 | 33.3 | −0.2 |
| Can afford | 73.1 | 72.1 | −1.0 |
| Reached | 49.0 | 49.3 | +0.3 |
| Recommends | 38.4 | 38.2 | −0.2 |

The main gap and the main change are the same. Largest moves in cells with n ≥ 100: assemblers −8.6 pts, professional services −7.2, food processing −5.8, basic-level teachers +4.8. In 14 cells with n ≥ 100 the main gap changes, among neighbours of near-equal share. One example: "nuclear with children" (n = 4,804) goes from "no time" to "price". The biggest cell move is electricity/water/gas, −16.4, with n = 20–25 (noise). 354 reactions and 572 decisions (intent ≥ 0.5) change out of 10,000. By role (from the decisions): only-cares 24.8 → 22.9 % adoption, can afford 68.8 → 55.2 %, price as gap 26.7 → 39.3 %. Women overall 27.0 → 26.0 %, men 27.1 → 26.2 %.

### 5. Is "0.04 vs 0.4" visible? (formula side, no Snap, `resultados/sensibilidad-cuida.json`) [F/I]
Same 1.1mx world with only-cares at 0.4 instead of 0.04: only-cares median income 737 → 5,686 MXN, can't-afford 44.8 → 35.5 %, formula intent 0.147 → 0.168. Over everyone, intent moves 0.160 → 0.162 and can't-afford moves 28.3 → 27.6 %. [I] So the 0.04 is visible for the person who only cares, mostly through "can afford" (the lock), and almost absorbed at population level by household transfers and the recalibration by decile.

### 6. Official statistics on care (ENUT 2024) [F]
INEGI, ENUT 2024, press release 121/25 (28-Aug-2025), https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/enut/enut2024_CP.pdf: women work 39.7 h a week of unpaid domestic, care and volunteer work, and men 18.2 h (gap 21.5 h). The gap is 26.4 h in places under 10,000 people. Women spend 66.8 % of their total work time unpaid. [I] This backs the direction of the module (women carry the care, and more so in rural places). It **questions** Alan's assumption "+0.15 free time for who only cares": ENUT points to more work, not more free time, as the worker model warned. ENUT is contrast only; the module's numbers come from ENIGH 2024 couples (unpaid hours of her: 28–51 h by place and children).

### 7. Combining with 1.1b (Alan adopted 1.1b) [F/P]
- Files: 1.1b patches `zona.mjs` and `genotipo.mjs`. 1.1mx patches `roles-pais.mjs`, `salud-familia.mjs`, `hogares.mjs`, `fase3-reglas03.mjs` and `diez-mil.mjs`. **No file is touched by both**, so the two `aplicar.mjs` can be applied one after the other. The rules also do not collide: 1.1b changes `zona.copula` and `escolaridad.por_edad`, and 1.1mx only adds `roles_mx`.
- Not independent in effect: 1.1b changes education, so it changes income, so it changes the deciles that draw the couple arrangement. The roles result above does **not** carry over to 1.1b+mx.
- Needed: `reglas-1.1b-mx.json` = 1.1b + `roles_mx` (one line in `construir.mjs` with `reglas-1.1b.json` as base), a protocol entry fixed before running, the lab with both patch sets, and the full gate in both samples (≈ 2,976 Snap). Then the 10,000 run (≈ 30,000 Snap) if it becomes the default. Same thresholds. Not run here, as asked.

### 10. Update · 1.1c-mx-a over the contest rules 1.1c [F]
Built as `reglas-1.1c-mx.json` = `reglas-1.1c.json` + the same `roles_mx` (test). The 1.1b code is already in `mins/scripts`, and 1.1c is a rules file only, so the same patches apply. Controls before fixing: patched scripts with 1.1c give 24/24 files equal to the repo's `corridas-1.1c`, and `MINS_ROLES=neutral` gives 0 data files different (5 manifests differ only in the version). Layer checks h–m: 5/5. Protocol fixed in `e51f35de` before any call. Calls: 2,976 Snap (1,490 original + 1,486 replica) on SubQ 2 and SubQ 3, 0 bad, 18:37–18:42 CST. N5: a second no-network lab gives 43/43 identical sha256 and the same gate file.

| | 1.1c original | **1.1c-mx original** | 1.1c replica | **1.1c-mx replica** | Threshold |
|---|---:|---:|---:|---:|---|
| N1 (S1–S12) | 12/12 | **11/12 (S10 fails)** | 12/12 | **12/12** | 12/12 |
| N4 | 1.969 | **1.937** | 1.888 | **1.894** | ≥ 1.7902 |
| N6 | 0 | **0** | 0 | **0** | 0 |
| M4c (threshold) | 0.774 (0.705) | **0.741 (0.694)** | 0.660 (0.614) | **0.698 (0.680)** | ≥ threshold |
| Margin over M4c threshold | +0.069 | **+0.047** | +0.046 | **+0.018** | — |
| K / min \|A\| | 1 / 76 | **1 / 73** | 1 / 73 | **1 / 75** | K = 1, \|A\| ≥ 60 |
| CA (index) | 0.775 (0.633) | **0.779 (0.632)** | 0.797 (0.604) | **0.786 (0.607)** | ≥ index + 0.05 |
| CA − index, 95 % CI | [0.096, 0.191] | **[0.088, 0.211]** | [0.124, 0.270] | **[0.110, 0.244]** | > 0 |
| **Passes** | yes | **no** | yes | **yes** | |

**S10 detail:** price sensitivity +0.3 with ad A. In 1.1c-mx original, 73 of 100 Mins move in the right direction and 0 the wrong way, with effect −0.001 and 95 % CI [−0.002, 0.000]. The test needs the CI to exclude 0. For comparison, 1.1c gives 76/100, [−0.002, −0.001], and 1.1mx-a gives 73/100, [−0.003, −0.001]. [I] The effect is tiny in all three, and this one rounds to touch 0. It is still a failure under the registered rule, and it is reported as one. Against 1.1c, the ad-A reaction changes for 5 (original) and 7 (replica) of 100 Mins.
**Not run, per the protocol:** the bolsillo-a 10,000 run with 1.1c-mx, and any re-run or other variant. Status: **1.1c-mx-a did not pass the gate.** In the contest rules, "as in Mexico" can only be offered as an ungated option, labelled as such, unless Alan asks for a new pre-registered variant.

### 8. Limits [A]
The gate was measured on Bolsillo messages, not on every kind of proposal. In the replica, M4c passes by 0.013. It is one world seed (419). It is not validated against real people. The arrangement and care tables come from ENIGH couples of mixed sex, with her under 60. Tables without children use "all". "One-and-a-half", the menores_6 mix, energy per hour, `nivel_ninguno` and "nobody covers care" are assumptions carried over from 0.6mx. The cdmx I–III care cell has 25 cases.

### 9. Reproduce
`node mins/propuestas-mx/roles-1.1mx/prueba-roles-mx.mjs` (no network) · `pwsh -File mins/propuestas-mx/roles-1.1mx/laboratorio.ps1 -DiezMil` (everything from the `mins/raw` cache, no network; `-Red` only calls Snap for what is missing). Protocol: `protocolo-1.1mx.json`. Hashes: `resultados/sha256-corridas-1.1mx.txt`, `resultados/bolsillo-a-10000/sha256.txt`.

**Status:** proposal. It does not replace 1.1, 1.1b or the official 0.8, and `DECISION-forma-oficial.md` is not edited. Alan decides.