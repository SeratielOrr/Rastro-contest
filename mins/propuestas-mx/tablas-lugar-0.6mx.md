# Tablas de lugar · reglas 0.6

Generado por `node mins/scripts/chequeo-lugar.mjs` sobre `mins/corridas-0.6` (10,000 Mins, semilla 419). Sin red. Parametros: `datos/mexico/mins/mx-2024-lugares.json` (pesos de noviembre de 2026, factor 1.0894).

## Resumen

| Chequeo | Resultado | Detalle |
|---|---|---|
| a) proporcion de Mins por lugar | pasa | cdmx 8.1 % (mezcla 8.2) · ciudad_grande 42.4 % (mezcla 42.8) · ciudad_chica 29.7 % (mezcla 29.2) · rural 19.9 % (mezcla 19.8) |
| b) integrantes del hogar con el mismo lugar | pasa | 5410 hogares (3806 con 2 o mas), 0 con lugares distintos, 0 Mins sin lugar |
| c) medianas ordenadas y deciles = dato × factor (±1 %) | pasa | medianas 29,760 > 25,965 > 19,807 > 13,413; mayor desviacion 0.00 % (ciudad_chica decil 2) |
| c2) mediana de margen por lugar × decil cerca de p50 (≤ 3 EE) | pasa | mayor |dif|/EE -2.55 (ciudad_chica decil 4); mayor diferencia -0.120 (rural decil 1); celdas fuera de 3 EE: 0 de 40; con ±0.10 fijo fallarían 1 |
| d) % de hogares con disponible < 0 dentro de ±10 pp del dato | pasa | cdmx 30.7 (dato 29.3) · ciudad_grande 26.7 (dato 25.6) · ciudad_chica 33.4 (dato 29.8) · rural 35.3 (dato 35.1) |
| g) disponible negativo: dinero 0 y bloqueo con precio > 0 | pasa | 2892 Mins con disponible < 0; dinero ≠ 0 en 0; propuestas mal bloqueadas 0 |
| e) todos rurales y mas bloqueados en Bolsillo | pasa | rural 3876/10000 (38.8 %) contra pais 3147 (31.5 %); todos rurales: true; archivos = proceso: true |
| f) 0.5 intacto | pasa | harness 0.5 salida 0; 5/5 manifiestos iguales a git; git diff vacio |

## a) Mins por lugar contra la mezcla

| Lugar | Mezcla | Sorteo individual | Despues del hogar (final) | Diferencia final (pp) | Dentro de ±2 pp |
|---|---:|---:|---:|---:|---|
| Ciudad de México | 8.2 % | 8.0 % | 8.1 % (805) | -0.1 | si |
| Ciudad grande | 42.8 % | 42.1 % | 42.4 % (4241) | -0.4 | si |
| Ciudad chica | 29.2 % | 30.1 % | 29.7 % (2968) | +0.5 | si |
| Rural | 19.8 % | 19.7 % | 19.9 % (1986) | +0.0 | si |

## b) Lugar compartido en el hogar

5410 hogares (3806 con 2 o mas Mins): hogares con lugares distintos o distinto del de `hogares.jsonl`: **0**; Mins sin lugar valido: **0**.

## c) Ingreso de hogar por lugar y decil (MXN al mes, noviembre de 2026)

Ingreso de hogar = suma del ingreso de sus Mins (los menores no son Mins). Objetivo = ingreso corriente del decil del lugar × 1.0894.

**Ciudad de México** (446 hogares): mediana 29,760

| Decil | Hogares | Media simulada | Dato × factor | Dif. % | Decil nacional equivalente (moda) |
|---:|---:|---:|---:|---:|---:|
| 1 | 44 | 9,009 | 9,009 | +0.00 | 2 |
| 2 | 45 | 14,636 | 14,636 | +0.00 | 3 |
| 3 | 44 | 18,686 | 18,686 | 0.00 | 5 |
| 4 | 45 | 22,679 | 22,679 | 0.00 | 6 |
| 5 | 45 | 27,465 | 27,465 | +0.00 | 7 |
| 6 | 44 | 32,576 | 32,576 | 0.00 | 8 |
| 7 | 45 | 39,781 | 39,781 | +0.00 | 9 |
| 8 | 44 | 49,318 | 49,318 | 0.00 | 9 |
| 9 | 45 | 64,479 | 64,479 | 0.00 | 10 |
| 10 | 45 | 123,061 | 123,061 | 0.00 | 10 |

**Ciudad grande** (2279 hogares): mediana 25,965

| Decil | Hogares | Media simulada | Dato × factor | Dif. % | Decil nacional equivalente (moda) |
|---:|---:|---:|---:|---:|---:|
| 1 | 227 | 8,746 | 8,746 | 0.00 | 2 |
| 2 | 228 | 13,751 | 13,751 | +0.00 | 3 |
| 3 | 228 | 17,305 | 17,305 | 0.00 | 4 |
| 4 | 228 | 20,716 | 20,716 | +0.00 | 5 |
| 5 | 228 | 24,282 | 24,282 | 0.00 | 6 |
| 6 | 228 | 28,549 | 28,549 | 0.00 | 7 |
| 7 | 228 | 33,765 | 33,765 | +0.00 | 8 |
| 8 | 228 | 40,711 | 40,711 | 0.00 | 9 |
| 9 | 228 | 51,765 | 51,765 | 0.00 | 9 |
| 10 | 228 | 96,842 | 96,842 | 0.00 | 10 |

**Ciudad chica** (1618 hogares): mediana 19,807

| Decil | Hogares | Media simulada | Dato × factor | Dif. % | Decil nacional equivalente (moda) |
|---:|---:|---:|---:|---:|---:|
| 1 | 161 | 6,375 | 6,375 | 0.00 | 1 |
| 2 | 162 | 10,153 | 10,153 | +0.00 | 2 |
| 3 | 162 | 12,829 | 12,829 | 0.00 | 3 |
| 4 | 162 | 15,455 | 15,455 | +0.00 | 4 |
| 5 | 162 | 18,271 | 18,271 | 0.00 | 5 |
| 6 | 161 | 21,468 | 21,468 | 0.00 | 5 |
| 7 | 162 | 25,278 | 25,278 | 0.00 | 6 |
| 8 | 162 | 30,485 | 30,485 | +0.00 | 7 |
| 9 | 162 | 38,807 | 38,807 | +0.00 | 8 |
| 10 | 162 | 70,429 | 70,429 | 0.00 | 10 |

**Rural** (1067 hogares): mediana 13,413

| Decil | Hogares | Media simulada | Dato × factor | Dif. % | Decil nacional equivalente (moda) |
|---:|---:|---:|---:|---:|---:|
| 1 | 106 | 3,988 | 3,988 | 0.00 | 1 |
| 2 | 107 | 6,597 | 6,597 | 0.00 | 1 |
| 3 | 107 | 8,565 | 8,565 | 0.00 | 2 |
| 4 | 106 | 10,386 | 10,386 | +0.00 | 2 |
| 5 | 107 | 12,367 | 12,367 | 0.00 | 3 |
| 6 | 107 | 14,624 | 14,624 | 0.00 | 3 |
| 7 | 106 | 17,413 | 17,413 | +0.00 | 4 |
| 8 | 107 | 21,297 | 21,297 | +0.00 | 5 |
| 9 | 107 | 27,484 | 27,484 | 0.00 | 7 |
| 10 | 107 | 51,467 | 51,467 | +0.00 | 9 |

Medianas: Ciudad de México 29,760 > Ciudad grande 25,965 > Ciudad chica 19,807 > Rural 13,413. Orden cdmx > ciudad grande > ciudad chica > rural: **si**. Mayor desviacion de una media de decil: **0.00 %** (ciudad_chica decil 2).

### c2) Mediana del margen del hogar (disponible / ingreso) por lugar y decil

Margen simulado = disponible de hogar / ingreso de hogar (ya con salud y transferencias). Dato = p50 de `margen_cuantiles` con el piso (-0.5). Criterio: |dif| ≤ 3 errores estándar de la mediana, EE = (p75 − p25) / √n con p25 y p75 del dato (celdas de 45 a 230 hogares, deciles I muy dispersos). «Objetivo» es la mediana del margen sorteado antes de la salud. Columna ±0.10: criterio fijo anterior, solo informativo.

| Lugar | Decil | Hogares | Mediana simulada | Mediana del objetivo sorteado | p50 del dato | Dif. | EE | Dif./EE | Dentro | ±0.10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Ciudad de México | 1 | 44 | -0.111 | -0.111 | -0.144 | +0.033 | 0.073 | 0.45 | si | si |
| Ciudad de México | 2 | 45 | 0.010 | 0.010 | 0.034 | -0.024 | 0.052 | -0.46 | si | si |
| Ciudad de México | 3 | 44 | 0.122 | 0.128 | 0.076 | +0.046 | 0.045 | 1.03 | si | si |
| Ciudad de México | 4 | 45 | 0.077 | 0.077 | 0.082 | -0.005 | 0.048 | -0.10 | si | si |
| Ciudad de México | 5 | 45 | 0.078 | 0.079 | 0.159 | -0.081 | 0.047 | -1.70 | si | si |
| Ciudad de México | 6 | 44 | 0.261 | 0.278 | 0.197 | +0.064 | 0.044 | 1.48 | si | si |
| Ciudad de México | 7 | 45 | 0.249 | 0.250 | 0.225 | +0.024 | 0.050 | 0.48 | si | si |
| Ciudad de México | 8 | 44 | 0.285 | 0.293 | 0.218 | +0.066 | 0.053 | 1.25 | si | si |
| Ciudad de México | 9 | 45 | 0.288 | 0.288 | 0.287 | +0.000 | 0.050 | 0.01 | si | si |
| Ciudad de México | 10 | 45 | 0.212 | 0.212 | 0.304 | -0.092 | 0.046 | -1.98 | si | si |
| Ciudad grande | 1 | 227 | -0.119 | -0.110 | -0.078 | -0.041 | 0.036 | -1.16 | si | si |
| Ciudad grande | 2 | 228 | 0.036 | 0.046 | 0.056 | -0.019 | 0.024 | -0.81 | si | si |
| Ciudad grande | 3 | 228 | 0.084 | 0.087 | 0.115 | -0.030 | 0.022 | -1.36 | si | si |
| Ciudad grande | 4 | 228 | 0.151 | 0.158 | 0.152 | -0.001 | 0.022 | -0.07 | si | si |
| Ciudad grande | 5 | 228 | 0.161 | 0.165 | 0.190 | -0.029 | 0.021 | -1.40 | si | si |
| Ciudad grande | 6 | 228 | 0.208 | 0.208 | 0.241 | -0.032 | 0.021 | -1.52 | si | si |
| Ciudad grande | 7 | 228 | 0.236 | 0.236 | 0.262 | -0.025 | 0.020 | -1.27 | si | si |
| Ciudad grande | 8 | 228 | 0.307 | 0.307 | 0.298 | +0.009 | 0.020 | 0.44 | si | si |
| Ciudad grande | 9 | 228 | 0.332 | 0.335 | 0.319 | +0.013 | 0.021 | 0.59 | si | si |
| Ciudad grande | 10 | 228 | 0.327 | 0.328 | 0.357 | -0.029 | 0.022 | -1.34 | si | si |
| Ciudad chica | 1 | 161 | -0.135 | -0.126 | -0.148 | +0.013 | 0.046 | 0.27 | si | si |
| Ciudad chica | 2 | 162 | -0.072 | -0.062 | 0.003 | -0.075 | 0.033 | -2.26 | si | si |
| Ciudad chica | 3 | 162 | 0.041 | 0.051 | 0.064 | -0.023 | 0.029 | -0.77 | si | si |
| Ciudad chica | 4 | 162 | 0.036 | 0.037 | 0.112 | -0.075 | 0.030 | -2.55 | si | si |
| Ciudad chica | 5 | 162 | 0.155 | 0.166 | 0.134 | +0.021 | 0.026 | 0.79 | si | si |
| Ciudad chica | 6 | 161 | 0.188 | 0.188 | 0.189 | -0.001 | 0.025 | -0.05 | si | si |
| Ciudad chica | 7 | 162 | 0.191 | 0.198 | 0.205 | -0.014 | 0.024 | -0.56 | si | si |
| Ciudad chica | 8 | 162 | 0.227 | 0.229 | 0.280 | -0.054 | 0.025 | -2.17 | si | si |
| Ciudad chica | 9 | 162 | 0.286 | 0.289 | 0.313 | -0.026 | 0.023 | -1.13 | si | si |
| Ciudad chica | 10 | 162 | 0.372 | 0.378 | 0.390 | -0.017 | 0.027 | -0.65 | si | si |
| Rural | 1 | 106 | -0.476 | -0.455 | -0.356 | -0.120 | 0.048 | -2.49 | si | no |
| Rural | 2 | 107 | -0.075 | -0.075 | -0.063 | -0.012 | 0.056 | -0.21 | si | si |
| Rural | 3 | 107 | 0.021 | 0.036 | 0.040 | -0.019 | 0.048 | -0.41 | si | si |
| Rural | 4 | 106 | 0.148 | 0.155 | 0.080 | +0.069 | 0.042 | 1.63 | si | si |
| Rural | 5 | 107 | 0.113 | 0.119 | 0.102 | +0.011 | 0.040 | 0.28 | si | si |
| Rural | 6 | 107 | 0.146 | 0.168 | 0.150 | -0.004 | 0.036 | -0.12 | si | si |
| Rural | 7 | 106 | 0.216 | 0.228 | 0.185 | +0.030 | 0.036 | 0.84 | si | si |
| Rural | 8 | 107 | 0.278 | 0.278 | 0.246 | +0.032 | 0.034 | 0.95 | si | si |
| Rural | 9 | 107 | 0.283 | 0.283 | 0.306 | -0.024 | 0.032 | -0.74 | si | si |
| Rural | 10 | 107 | 0.359 | 0.361 | 0.390 | -0.031 | 0.035 | -0.89 | si | si |

## d) Hogares con disponible negativo

Disponible de hogar = suma del disponible de sus Mins (ya con salud y transferencias, que no cambian la suma salvo el gasto de salud). Dato: `pct_hogares_gasto_mayor_ingreso_monetario` de `enigh2024_ingreso_hogar_por_lugar.csv`.

| Lugar | Hogares con disponible < 0 | % simulado | % dato ENIGH 2024 | Dif. (pp) | Dentro de ±10 pp | Mins con disponible < 0 |
|---|---:|---:|---:|---:|---|---:|
| Ciudad de México | 137 de 446 | 30.7 | 29.3 | +1.4 | si | 226 de 805 (28.1 %) |
| Ciudad grande | 609 de 2279 | 26.7 | 25.6 | +1.1 | si | 1073 de 4241 (25.3 %) |
| Ciudad chica | 540 de 1618 | 33.4 | 29.8 | +3.6 | si | 938 de 2968 (31.6 %) |
| Rural | 377 de 1067 | 35.3 | 35.1 | +0.3 | si | 655 de 1986 (33.0 %) |

No se fuerza: el margen se calibra por decil (todo el decil queda en negativo o ninguno), asi que el % simulado es la suma de los deciles con margen negativo, no un ajuste a este dato.

### Tolerancia al disponible negativo

Mins con disponible < 0: 2892. Con dinero distinto de 0: **0**.

| Propuesta | Precio | Bloqueados entre los de disponible < 0 | Bloqueados entre todos los Mins |
|---|---:|---:|---:|
| bolsillo | 149 | 2892 de 2892 | 3147 (31.5 %) |
| ingreso_extra | 0 | 0 de 2892 | 0 (0.0 %) |
| ahorra_tiempo | 399 | 2892 de 2892 | 3469 (34.7 %) |
| sin_esfuerzo | 249 | 2892 de 2892 | 3284 (32.8 %) |
| curso_largo | 1500 | 2892 de 2892 | 5338 (53.4 %) |

Con precio 0 (ingreso_extra) nadie queda bloqueado; con cualquier precio > 0 quedan bloqueados todos los de disponible negativo.

## e) Todos rurales (MINS_MEZCLA = rural 1)

Se arma el mundo en proceso (sin escribir archivos) con cada mezcla y se cuenta a quienes les bloquea Bolsillo (149 MXN: disponible < 149).

| Mezcla | Mins | Rurales | Bloqueados en Bolsillo | % |
|---|---:|---:|---:|---:|
| del pais | 10000 | 1986 | 3147 | 31.5 |
| todos rurales | 10000 | 10000 | 3876 | 38.8 |

Control: con la mezcla del pais, los archivos de `corridas-0.6` dan 3147 bloqueados (en proceso: 3147).

Bloqueados por lugar con la mezcla del pais:

| Lugar | Mins | Bloqueados | % |
|---|---:|---:|---:|
| Ciudad de México | 805 | 240 | 29.8 |
| Ciudad grande | 4241 | 1172 | 27.6 |
| Ciudad chica | 2968 | 1004 | 33.8 |
| Rural | 1986 | 731 | 36.8 |

## f) Reglas 0.5 intactas

Se rehizo `node mins/harness.mjs --reglas 0.5 --sin-red` (salida 0) y se comparo el sha256 de cada manifiesto con el de `git HEAD`.

| Manifiesto | sha256 hoy | sha256 en git | Igual |
|---|---|---|---|
| mins/corridas-0.5/bolsillo-10000/manifiesto.json | c06488027034e860… | c06488027034e860… | si |
| mins/corridas-0.5/manifiesto.json | cba94b9db53120dd… | cba94b9db53120dd… | si |
| mins/corridas-0.5/mil-1000/manifiesto.json | 01b67e3efba0a588… | 01b67e3efba0a588… | si |
| mins/corridas-0.5/muestra-100/manifiesto.json | 4c912f7e375e8457… | 4c912f7e375e8457… | si |
| mins/corridas-0.5/mundo/manifiesto.json | e0dc283dce7e53c4… | e0dc283dce7e53c4… | si |

`git diff --stat mins/corridas-0.5`: vacio. `git status --short mins/corridas-0.5`: vacio.

