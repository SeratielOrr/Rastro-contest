# Tablas de la fase 2 · propuesta, tarjeta de porqué y palancas

Generado por `node mins/harness.mjs` (etapa palancas). Lecturas sin red; las propuestas de Savant se leen de `mins/raw/`.

## 1. Propuestas

| Propuesta | Autor | ofrece d/t/e/s | pide MXN / min / energía / riesgo | claridad / prueba / presión |
|---|---|---|---|---|
| bolsillo | a mano (plan 236, prototipo-formulas.mjs) | 0.5 / 0 / 0.1 / 0 | 149 / 30 / 0.4 / 0.2 | 0.8 / 0.85 / — |
| ingreso_extra | a mano (plan 236, prototipo-formulas.mjs) | 0.8 / 0 / 0 / 0 | 0 / 360 / 0.8 / 0.3 | 0.8 / 0.6 / — |
| ahorra_tiempo | a mano (plan 236, prototipo-formulas.mjs) | 0 / 0.8 / 0.3 / 0 | 399 / 10 / 0.1 / 0.2 | 0.8 / 0.6 / — |
| sin_esfuerzo | a mano (plan 236, prototipo-formulas.mjs) | 0 / 0.3 / 0.8 / 0 | 249 / 10 / 0.05 / 0.15 | 0.8 / 0.6 / — |
| curso_largo | a mano (plan 236, prototipo-formulas.mjs) | 0.5 / 0 / 0 / 0.7 | 1500 / 300 / 0.7 / 0.3 | 0.8 / 0.6 / — |
| savant-A | subq-savant-1.4 | 0.7 / 0 / 0 / 0 | 149 / 20 / 0.5 / 0.2 | 0.8 / 0.8 / 0.5 |
| savant-B | subq-savant-1.4 | 0.4 / 0.1 / 0.3 / 0.1 | 149 / 15 / 0.4 / 0.2 | 0.85 / 0.9 / 0.05 |

### Lo que Savant leyó distinto de la tabla escrita a mano (Bolsillo, 149 MXN)

| Propuesta | Campo | A mano | Savant | Cita de Savant | ¿Literal? |
|---|---|---:|---:|---|---|
| savant-A | ofrece.dinero | 0.5 | 0.7 | Ahorro garantizado. | sí |
| savant-A | ofrece.energia | 0.1 | 0 | (inferido) | — |
| savant-A | pide.tiempoMin | 30 | 20 | (inferido) | — |
| savant-A | pide.energia | 0.4 | 0.5 | ayuda a registrar gastos y practicar un plan de ahorro semanal | sí |
| savant-A | mensaje.prueba | 0.85 | 0.8 | El usuario puede probar un presupuesto de ejemplo antes de pagar. | sí |
| savant-A | mensaje.presion | null | 0.5 | ¡Controla tus gastos ahora! | sí |
| savant-B | ofrece.dinero | 0.5 | 0.4 | Aprende a organizar tu dinero con un plan semanal de ahorro. | sí |
| savant-B | ofrece.tiempo | 0 | 0.1 | plan de ahorro de 7 días | sí |
| savant-B | ofrece.energia | 0.1 | 0.3 | ayuda a registrar gastos | sí |
| savant-B | ofrece.estatus | 0 | 0.1 | educación financiera | sí |
| savant-B | pide.tiempoMin | 30 | 15 | (inferido) | — |
| savant-B | mensaje.claridad | 0.8 | 0.85 | Una app de educación financiera que ayuda a registrar gastos y practicar un plan de ahorro semanal. | sí |
| savant-B | mensaje.prueba | 0.85 | 0.9 | El usuario puede probar un presupuesto de ejemplo antes de pagar. | sí |
| savant-B | mensaje.presion | null | 0.05 | (inferido) | — |

Citas no nulas: 16; literales: 16.

## 2. Interés medio por tramo de edad (10,000 Mins) contra el prototipo

| Propuesta | Tramo | Interés | Prototipo | Diferencia |
|---|---|---:|---:|---:|
| bolsillo | joven 18-29 | -0.124 | -0.124 | 0 |
| bolsillo | adulto 30-59 | -0.307 | -0.307 | 0 |
| bolsillo | mayor 60+ | -0.331 | -0.331 | 0 |
| ingreso_extra | joven 18-29 | -0.115 | -0.115 | 0 |
| ingreso_extra | adulto 30-59 | -0.669 | -0.669 | 0 |
| ingreso_extra | mayor 60+ | -0.538 | -0.538 | 0 |
| ahorra_tiempo | joven 18-29 | -0.249 | -0.249 | 0 |
| ahorra_tiempo | adulto 30-59 | 0.155 | 0.155 | 0 |
| ahorra_tiempo | mayor 60+ | -0.113 | -0.113 | 0 |
| sin_esfuerzo | joven 18-29 | -0.174 | -0.174 | 0 |
| sin_esfuerzo | adulto 30-59 | 0.171 | 0.171 | 0 |
| sin_esfuerzo | mayor 60+ | 0.206 | 0.206 | 0 |
| curso_largo | joven 18-29 | -0.643 | -0.643 | 0 |
| curso_largo | adulto 30-59 | -0.816 | -0.816 | 0 |
| curso_largo | mayor 60+ | -0.738 | -0.738 | 0 |

Diferencia máxima: **0** (meta ≤ 0.02).

Interés por tramo con savant-A: joven 18-29 -0.011 · adulto 30-59 -0.226 · mayor 60+ -0.318
Interés por tramo con savant-B: joven 18-29 0.041 · adulto 30-59 0.026 · mayor 60+ -0.077

## 3. Los casos de Alan (10,000 Mins)

| Caso | Grupo 1 | Grupo 2 | Prototipo (1 / 2) | Sentido esperado | ¿Mismo sentido? |
|---|---:|---:|---|---|---|
| Poco dinero y avaricioso vs holgado y desprendido · Bolsillo: dolor del precio | 0.458 | 0.027 | 0.458 / 0.027 | g1 > g2 | sí |
| Poco dinero y avaricioso vs holgado y desprendido · Servicio de 399 MXN: intención | 0 | 0.517 | 0 / 0.517 | g1 < g2 | sí |
| Ganar dinero: 5 % con más dinero vs 25 % con menos · Ingreso extra: valor | 0.167 | 0.455 | 0.167 / 0.455 | g1 < g2 | sí |
| Ahorrar tiempo: 25 % con menos tiempo vs 25 % con más · Servicio de 399 MXN: interés | 0.216 | -0.285 | 0.216 / -0.285 | g1 > g2 | sí |

## 4. Palancas (10,000 Mins)

### bolsillo

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 2046 → 2188 | 142 | 0 | 75 | 0.22 → 0.228 |
| precio_-25 | 2046 → 2452 | 406 | 0 | 190 | 0.22 → 0.241 |
| precio_-50 | 2046 → 2967 | 921 | 0 | 306 | 0.22 → 0.266 |
| tiempo_mitad | 2046 → 2498 | 452 | 0 | 0 | 0.22 → 0.239 |
| esfuerzo_mitad | 2046 → 3038 | 992 | 0 | 0 | 0.22 → 0.257 |
| mas_prueba | 2046 → 2686 | 640 | 0 | 0 | 0.22 → 0.243 |
| mas_claridad | 2046 → 2046 | 0 | 0 | 0 | 0.22 → 0.22 |
| riesgo_mitad | 2046 → 2892 | 846 | 0 | 0 | 0.22 → 0.251 |

### ingreso_extra

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 1190 → 1190 | 0 | 0 | 0 | 0.178 → 0.178 |
| precio_-25 | 1190 → 1190 | 0 | 0 | 0 | 0.178 → 0.178 |
| precio_-50 | 1190 → 1190 | 0 | 0 | 0 | 0.178 → 0.178 |
| tiempo_mitad | 1190 → 1617 | 427 | 0 | 0 | 0.178 → 0.207 |
| esfuerzo_mitad | 1190 → 1543 | 353 | 0 | 0 | 0.178 → 0.201 |
| mas_prueba | 1190 → 1765 | 575 | 0 | 0 | 0.178 → 0.21 |
| mas_claridad | 1190 → 1190 | 0 | 0 | 0 | 0.178 → 0.178 |
| riesgo_mitad | 1190 → 1714 | 524 | 0 | 0 | 0.178 → 0.208 |

### ahorra_tiempo

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 5161 → 5353 | 192 | 0 | 420 | 0.292 → 0.309 |
| precio_-25 | 5161 → 5660 | 499 | 0 | 1031 | 0.292 → 0.337 |
| precio_-50 | 5161 → 6368 | 1207 | 0 | 1945 | 0.292 → 0.387 |
| tiempo_mitad | 5161 → 5326 | 165 | 0 | 0 | 0.292 → 0.3 |
| esfuerzo_mitad | 5161 → 5669 | 508 | 0 | 0 | 0.292 → 0.31 |
| mas_prueba | 5161 → 6397 | 1236 | 0 | 0 | 0.292 → 0.343 |
| mas_claridad | 5161 → 5161 | 0 | 0 | 0 | 0.292 → 0.292 |
| riesgo_mitad | 5161 → 5953 | 792 | 0 | 0 | 0.292 → 0.319 |

### sin_esfuerzo

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 6398 → 6585 | 187 | 0 | 243 | 0.373 → 0.386 |
| precio_-25 | 6398 → 6877 | 479 | 0 | 542 | 0.373 → 0.407 |
| precio_-50 | 6398 → 7510 | 1112 | 0 | 932 | 0.373 → 0.447 |
| tiempo_mitad | 6398 → 6608 | 210 | 0 | 0 | 0.373 → 0.383 |
| esfuerzo_mitad | 6398 → 6626 | 228 | 0 | 0 | 0.373 → 0.385 |
| mas_prueba | 6398 → 7439 | 1041 | 0 | 0 | 0.373 → 0.428 |
| mas_claridad | 6398 → 6398 | 0 | 0 | 0 | 0.373 → 0.373 |
| riesgo_mitad | 6398 → 6969 | 571 | 0 | 0 | 0.373 → 0.398 |

### curso_largo

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 74 → 87 | 13 | 0 | 368 | 0.018 → 0.022 |
| precio_-25 | 74 → 104 | 30 | 0 | 1079 | 0.018 → 0.03 |
| precio_-50 | 74 → 161 | 87 | 0 | 2837 | 0.018 → 0.051 |
| tiempo_mitad | 74 → 141 | 67 | 0 | 0 | 0.018 → 0.021 |
| esfuerzo_mitad | 74 → 117 | 43 | 0 | 0 | 0.018 → 0.021 |
| mas_prueba | 74 → 230 | 156 | 0 | 0 | 0.018 → 0.022 |
| mas_claridad | 74 → 74 | 0 | 0 | 0 | 0.018 → 0.018 |
| riesgo_mitad | 74 → 153 | 79 | 0 | 0 | 0.018 → 0.021 |

### savant-A

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 2891 → 3053 | 162 | 0 | 75 | 0.247 → 0.256 |
| precio_-25 | 2891 → 3284 | 393 | 0 | 190 | 0.247 → 0.271 |
| precio_-50 | 2891 → 3782 | 891 | 0 | 306 | 0.247 → 0.298 |
| tiempo_mitad | 2891 → 3283 | 392 | 0 | 0 | 0.247 → 0.263 |
| esfuerzo_mitad | 2891 → 3920 | 1029 | 0 | 0 | 0.247 → 0.288 |
| mas_prueba | 2891 → 3944 | 1053 | 0 | 0 | 0.247 → 0.287 |
| mas_claridad | 2891 → 2891 | 0 | 0 | 0 | 0.247 → 0.247 |
| riesgo_mitad | 2891 → 3762 | 871 | 0 | 0 | 0.247 → 0.279 |

### savant-B

| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |
|---|---|---:|---:|---:|---|
| precio_-10 | 5195 → 5377 | 182 | 0 | 75 | 0.332 → 0.342 |
| precio_-25 | 5195 → 5669 | 474 | 0 | 190 | 0.332 → 0.358 |
| precio_-50 | 5195 → 6294 | 1099 | 0 | 306 | 0.332 → 0.389 |
| tiempo_mitad | 5195 → 5641 | 446 | 0 | 0 | 0.332 → 0.347 |
| esfuerzo_mitad | 5195 → 6589 | 1394 | 0 | 0 | 0.332 → 0.383 |
| mas_prueba | 5195 → 5918 | 723 | 0 | 0 | 0.332 → 0.36 |
| mas_claridad | 5195 → 5195 | 0 | 0 | 0 | 0.332 → 0.332 |
| riesgo_mitad | 5195 → 6209 | 1014 | 0 | 0 | 0.332 → 0.371 |

Rebajas de precio monótonas: **sí**.
