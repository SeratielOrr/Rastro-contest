# Roles 1.1c-mx · layer measured without network

Written by `medir-roles.mjs` in the lab of `laboratorio.ps1` (no network). Compares `corridas-1.1c-mx` (mode mx) with the repo's `corridas-1.1c`. Columns "1.1" = base 1.1c, "1.1mx" = 1.1c-mx.

| Check | Result | Detail |
|---|---|---|
| h) arreglos por lugar ±5 pp y los_dos sube con el decil | pass | mayor diferencia -3.3 pp (cdmx solo_uno); fuera de ±5: 0 de 12; los_dos I-III 33.3 % → VIII-X 68.3 % |
| i) solo_uno en parejas de distinto sexo: cuida una mujer > 90 % | pass | 94.0 % (1389/1477); mismo sexo 29/46; todos los arreglos, distinto sexo: cuida la mujer en 97.3 % |
| j) quien trabaja y cuida tiene menos tiempo que los demás en pareja | pass | trabaja_y_cuida 0.236 < resto 0.423 y < trabaja 0.351 |
| k) cuidado pagado: decil 10 > decil 1, con costo | pass | pagado decil 1 0.0 % → decil 10 9.9 %; 56 hogares pagan; sin costo 0; quién cubre {"otro_adulto":226,"pagado":56,"nadie":466} |
| m) 1.1mx no cambia genotipos ni la composición de los hogares | pass | genotipos iguales: true; hogares (id, tipo, menores, lugar, integrantes) iguales: true |

## h) Couple arrangements by place (±5 pts of the data)

| Place | Couples | Arrangement | Data % | Simulated % | Diff. |
|---|---:|---|---:|---:|---:|
| cdmx | 252 | los_dos | 52.2 | 54.0 | 1.8 |
| cdmx | 252 | solo_uno | 45.3 | 42.1 | -3.3 |
| cdmx | 252 | ninguno | 2.5 | 4.0 | 1.5 |
| ciudad_grande | 1400 | los_dos | 50.7 | 53.5 | 2.8 |
| ciudad_grande | 1400 | solo_uno | 46.6 | 43.9 | -2.6 |
| ciudad_grande | 1400 | ninguno | 2.7 | 2.6 | -0.1 |
| ciudad_chica | 967 | los_dos | 50.4 | 51.7 | 1.3 |
| ciudad_chica | 967 | solo_uno | 47.5 | 46.8 | -0.7 |
| ciudad_chica | 967 | ninguno | 2.1 | 1.4 | -0.6 |
| rural | 684 | los_dos | 48.5 | 47.7 | -0.9 |
| rural | 684 | solo_uno | 49.7 | 51.0 | 1.3 |
| rural | 684 | ninguno | 1.7 | 1.3 | -0.4 |

both work (los_dos) by national decile: 21.9 · 37.4 · 40.6 · 40.1 · 52.7 · 51.2 · 56.3 · 61.0 · 63.6 · 80.3.

## j) Mean time by role (final phenotype, 0 to 1)

| Role | Adults | Mean time |
|---|---:|---:|
| cuida | 1592 | 0.535 |
| cuida_y_trabaja_poco | 674 | 0.425 |
| provee | 2197 | 0.375 |
| sin_empleo | 69 | 0.455 |
| trabaja | 1037 | 0.351 |
| trabaja_y_cuida | 1037 | 0.236 |

## Changes against 1.1 (10,000 Mins)

Income changes by more than 1 %: 9476; time changes: 6277; available money changes: 9841.

| Role (1.1mx) | Mins | Women % | Median income 1.1 | Median income 1.1mx | Time 1.1 | Time 1.1mx |
|---|---:|---:|---:|---:|---:|---:|
| ambos | 1761 | 60.6 | 15456 | 17169 | 0.456 | 0.457 |
| cuida | 1592 | 93.3 | 9577 | 726 | 0.388 | 0.535 |
| cuida_y_trabaja_poco | 674 | 98.8 | 9924 | 4779 | 0.372 | 0.425 |
| provee | 2197 | 5.9 | 9894 | 15336 | 0.382 | 0.375 |
| sin_empleo | 69 | 0.0 | 11182 | 12351 | 0.455 | 0.455 |
| sin_pareja | 1633 | 53.3 | 9102 | 9577 | 0.715 | 0.715 |
| trabaja | 1037 | 2.1 | 12496 | 16279 | 0.379 | 0.351 |
| trabaja_y_cuida | 1037 | 99.1 | 11749 | 13402 | 0.385 | 0.236 |

Only cares (cuida): 1.1 1469 Mins (49.9 % women, median income 6466); 1.1mx 1592 (93.3 % women, median income 726).

## Gate samples (formula side, no network)

| Sample · message | Mins | Phenotype changes | With an mx role | "Can afford" changes | Formula: mean change of p_intencion | max |
|---|---:|---:|---:|---:|---:|---:|
| original|m1_hb17 | 100 | 100 | 69 | 7 | 0.036 | 0.359 |
| original|m2_anuncioA | 100 | 100 | 69 | 7 | 0.036 | 0.359 |
| original|m3_a22 | 100 | 100 | 69 | 7 | 0.036 | 0.359 |
| replica|m1_hb17 | 100 | 100 | 66 | 12 | 0.045 | 0.409 |
| replica|m2_anuncioA | 100 | 100 | 66 | 12 | 0.045 | 0.409 |
| replica|m3_a22 | 100 | 100 | 66 | 12 | 0.045 | 0.409 |

