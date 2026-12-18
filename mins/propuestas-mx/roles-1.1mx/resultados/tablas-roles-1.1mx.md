# Roles 1.1mx · layer measured without network

Written by `medir-roles.mjs` in the lab of `laboratorio.ps1` (no network). Compares `corridas-1.1mx` (mode mx) with the repo's `corridas-1.1`.

| Check | Result | Detail |
|---|---|---|
| h) arreglos por lugar ±5 pp y los_dos sube con el decil | pass | mayor diferencia -3.7 pp (cdmx solo_uno); fuera de ±5: 0 de 12; los_dos I-III 33.6 % → VIII-X 67.9 % |
| i) solo_uno en parejas de distinto sexo: cuida una mujer > 90 % | pass | 94.0 % (1373/1461); mismo sexo 28/44; todos los arreglos, distinto sexo: cuida la mujer en 97.3 % |
| j) quien trabaja y cuida tiene menos tiempo que los demás en pareja | pass | trabaja_y_cuida 0.241 < resto 0.423 y < trabaja 0.355 |
| k) cuidado pagado: decil 10 > decil 1, con costo | pass | pagado decil 1 0.0 % → decil 10 10.5 %; 52 hogares pagan; sin costo 0; quién cubre {"otro_adulto":225,"pagado":52,"nadie":473} |
| m) 1.1mx no cambia genotipos ni la composición de los hogares | pass | genotipos iguales: true; hogares (id, tipo, menores, lugar, integrantes) iguales: true |

## h) Couple arrangements by place (±5 pts of the data)

| Place | Couples | Arrangement | Data % | Simulated % | Diff. |
|---|---:|---|---:|---:|---:|
| cdmx | 252 | los_dos | 52.2 | 54.4 | 2.2 |
| cdmx | 252 | solo_uno | 45.3 | 41.7 | -3.7 |
| cdmx | 252 | ninguno | 2.5 | 4.0 | 1.5 |
| ciudad_grande | 1400 | los_dos | 50.7 | 53.9 | 3.2 |
| ciudad_grande | 1400 | solo_uno | 46.6 | 43.4 | -3.2 |
| ciudad_grande | 1400 | ninguno | 2.7 | 2.7 | 0.0 |
| ciudad_chica | 967 | los_dos | 50.4 | 51.8 | 1.4 |
| ciudad_chica | 967 | solo_uno | 47.5 | 46.5 | -1.0 |
| ciudad_chica | 967 | ninguno | 2.1 | 1.7 | -0.4 |
| rural | 684 | los_dos | 48.5 | 48.4 | -0.1 |
| rural | 684 | solo_uno | 49.7 | 50.1 | 0.4 |
| rural | 684 | ninguno | 1.7 | 1.5 | -0.3 |

both work (los_dos) by national decile: 26.7 · 33.7 · 40.5 · 42.9 · 52.7 · 51.9 · 57.8 · 59.5 · 63.2 · 80.9.

## j) Mean time by role (final phenotype, 0 to 1)

| Role | Adults | Mean time |
|---|---:|---:|
| cuida | 1579 | 0.530 |
| cuida_y_trabaja_poco | 679 | 0.431 |
| provee | 2184 | 0.374 |
| sin_empleo | 74 | 0.455 |
| trabaja | 1045 | 0.355 |
| trabaja_y_cuida | 1045 | 0.241 |

## Changes against 1.1 (10,000 Mins)

Income changes by more than 1 %: 9380; time changes: 6266; available money changes: 9849.

| Role (1.1mx) | Mins | Women % | Median income 1.1 | Median income 1.1mx | Time 1.1 | Time 1.1mx |
|---|---:|---:|---:|---:|---:|---:|
| ambos | 1761 | 60.6 | 15424 | 17411 | 0.457 | 0.457 |
| cuida | 1579 | 93.3 | 9577 | 737 | 0.383 | 0.530 |
| cuida_y_trabaja_poco | 679 | 98.7 | 9873 | 4763 | 0.378 | 0.431 |
| provee | 2184 | 5.9 | 9964 | 15470 | 0.380 | 0.374 |
| sin_empleo | 74 | 0.0 | 11897 | 12645 | 0.455 | 0.455 |
| sin_pareja | 1633 | 53.3 | 9324 | 9577 | 0.715 | 0.715 |
| trabaja | 1045 | 2.2 | 12619 | 16275 | 0.383 | 0.355 |
| trabaja_y_cuida | 1045 | 99.1 | 11799 | 13402 | 0.389 | 0.241 |

Only cares (cuida): 1.1 1469 Mins (49.9 % women, median income 6565); 1.1mx 1579 (93.3 % women, median income 737).

## Gate samples (formula side, no network)

| Sample · message | Mins | Phenotype changes | With an mx role | "Can afford" changes | Formula: mean change of p_intencion | max |
|---|---:|---:|---:|---:|---:|---:|
| original|m1_hb17 | 100 | 100 | 69 | 9 | 0.041 | 0.562 |
| original|m2_anuncioA | 100 | 100 | 69 | 9 | 0.041 | 0.562 |
| original|m3_a22 | 100 | 100 | 69 | 9 | 0.041 | 0.562 |
| replica|m1_hb17 | 100 | 100 | 66 | 7 | 0.028 | 0.279 |
| replica|m2_anuncioA | 100 | 100 | 66 | 7 | 0.028 | 0.279 |
| replica|m3_a22 | 100 | 100 | 66 | 7 | 0.028 | 0.279 |

