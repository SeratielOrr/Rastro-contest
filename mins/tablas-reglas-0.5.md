# Reglas 0.4 · roles de pareja y calibración con datos de país

Generado por `MINS_REGLAS=0.4 node mins/scripts/medir-04.mjs`. Sin red.

## 1. Roles de pareja (sorteo por hogar, sin leer el sexo)

Parejas: 3034. Provee y cuida: 1358; los dos proveen: 1676. Quién cuida, por sexo: mujer 674, hombre 684 (sale del sorteo, no de una regla por sexo). Quién decide las compras, por rol: {"cuida":813,"provee":545,"ambos":1676}.

## 2. Pruebas

Las dos primeras de tiempo incluyen la salud del hogar. Sus casos al revés (23 y 6) no son un error: quien pasa a cuidar gana menos, ya no le alcanza para atender una enfermedad grave (atendido → sin atención, que quita tiempo) o queda como cuidador de otro enfermo. Las pruebas «efecto directo, todos sanos» aíslan el rol y se agregaron después de ver esos casos; se reportan las dos.

| Prueba | n | Cambian | En sentido | Al revés | Efecto medio | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---|
| rol cuida (frente a ambos) → sube el tiempo | 1676 | 1658 | 1655 | 3 | 0.145 | **no** |
| rol cuida (frente a ambos) → baja el ingreso | 1676 | 1676 | 1676 | 0 | -9967.83 | sí |
| rol provee (frente a ambos) → baja el tiempo | 1676 | 1655 | 1649 | 6 | -0.048 | **no** |
| efecto directo, todos sanos: rol cuida → sube el tiempo | 1676 | 1670 | 1670 | 0 | 0.147 | sí |
| salud congelada: rol cuida → sube el tiempo | 1676 | 1663 | 1663 | 0 | 0.147 | sí |
| salud congelada: rol cuida → sube la energía (mental, supuesto de Alan) | 1676 | 1673 | 1673 | 0 | 0.05 | sí |
| salud congelada: rol provee → baja el tiempo | 1676 | 1661 | 1661 | 0 | -0.049 | sí |
| efecto directo, todos sanos: rol provee → baja el tiempo | 1676 | 1673 | 1673 | 0 | -0.049 | sí |
| con el rol fijo, cambiar el sexo no mueve nada (fenotipo completo, rol y quién decide) | 10000 | 0 | 10000 | 0 | 0 | sí |

## 3. Ingreso por hogar frente a mx-inegi-enigh-2022-v2 (INEGI, Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2022)

Ingreso mensual por hogar (pesos de noviembre de 2026; factor INPC 1.1969). El oficial es el promedio trimestral del decil / 3. **Que el promedio coincida no valida nada: así se construyó el escalado.** Lo que sirve para validar es la mediana (la de la ENIGH cae entre los deciles 5 y 6) y el margen. Mediana simulada por hogar: **19,006**. Margen = disponible para gastos opcionales / ingreso; el oficial es (ingreso − gasto monetario) / ingreso con piso 0.02. El ingreso de la ENIGH incluye el alquiler imputado (11.8 %), así que el margen oficial sobrestima el efectivo que sobra.

| Decil | Oficial | Simulado (promedio) | Simulado (mediana) | Margen oficial | Margen simulado | Hogares |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 5,351 | 5,351 | 5,578 | 0.02 | 0.01 | 541 |
| 2 | 8,945 | 8,945 | 9,029 | 0.143 | 0.135 | 541 |
| 3 | 11,650 | 11,650 | 11,702 | 0.201 | 0.195 | 541 |
| 4 | 14,342 | 14,342 | 14,328 | 0.241 | 0.236 | 541 |
| 5 | 17,292 | 17,292 | 17,154 | 0.289 | 0.286 | 541 |
| 6 | 20,716 | 20,716 | 20,706 | 0.317 | 0.314 | 541 |
| 7 | 24,900 | 24,900 | 24,831 | 0.357 | 0.354 | 541 |
| 8 | 30,615 | 30,615 | 30,481 | 0.378 | 0.376 | 541 |
| 9 | 40,242 | 40,242 | 39,937 | 0.418 | 0.416 | 541 |
| 10 | 80,071 | 80,071 | 75,760 | 0.491 | 0.49 | 541 |

## 4. Reparto por estrato y por zona: sin calibrar → INEGI

Mismos roles; solo cambia la calibración del ingreso. Estrato = quintil de ingreso por persona del hogar (se recalcula en cada variante): **7 %** de los hogares cambia de estrato. Zona = barrio del esquema domicilios-1 de la ciudad (10 barrios, orden estable por segmento e id; el hogar comparte vivienda). «No le alcanza» e «intención» son por Min con la fórmula; «compra del hogar» es la intención de quien decide las compras.

### Servicio que ahorra tiempo (399 MXN) por estrato

| Estrato | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 1082 → 1082 | 11,431 → 8,972 | 0.312 → 0.351 | 0.288 → 0.258 | 0.26 → 0.232 |
| 2 | 1082 → 1082 | 19,227 → 14,789 | 0.075 → 0.068 | 0.456 → 0.437 | 0.438 → 0.424 |
| 3 | 1082 → 1082 | 29,779 → 21,571 | 0 → 0.013 | 0.52 → 0.499 | 0.526 → 0.5 |
| 4 | 1082 → 1082 | 45,342 → 29,477 | 0 → 0 | 0.545 → 0.532 | 0.555 → 0.539 |
| 5 | 1082 → 1082 | 65,132 → 46,760 | 0 → 0 | 0.552 → 0.55 | 0.556 → 0.556 |

### Bolsillo (149 MXN) por estrato

| Estrato | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 1082 → 1082 | 11,431 → 8,972 | 0.235 → 0.266 | 0.187 → 0.179 | 0.158 → 0.146 |
| 2 | 1082 → 1082 | 19,227 → 14,789 | 0.037 → 0.045 | 0.234 → 0.235 | 0.214 → 0.215 |
| 3 | 1082 → 1082 | 29,779 → 21,571 | 0 → 0.007 | 0.234 → 0.237 | 0.224 → 0.224 |
| 4 | 1082 → 1082 | 45,342 → 29,477 | 0 → 0 | 0.225 → 0.227 | 0.218 → 0.222 |
| 5 | 1082 → 1082 | 65,132 → 46,760 | 0 → 0 | 0.211 → 0.214 | 0.203 → 0.205 |

### Servicio que ahorra tiempo (399 MXN) por zona

| Zona (barrio) | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 479 → 479 | 28,272 → 19,847 | 0.052 → 0.064 | 0.52 → 0.499 | 0.534 → 0.515 |
| 2 | 483 → 483 | 28,204 → 19,799 | 0.06 → 0.077 | 0.515 → 0.494 | 0.518 → 0.497 |
| 3 | 474 → 474 | 29,925 → 21,007 | 0.047 → 0.056 | 0.522 → 0.503 | 0.527 → 0.508 |
| 4 | 509 → 509 | 29,702 → 20,851 | 0.049 → 0.056 | 0.526 → 0.509 | 0.526 → 0.511 |
| 5 | 520 → 520 | 26,839 → 19,113 | 0.084 → 0.094 | 0.492 → 0.474 | 0.499 → 0.483 |
| 6 | 527 → 527 | 27,414 → 19,377 | 0.078 → 0.089 | 0.499 → 0.482 | 0.5 → 0.484 |
| 7 | 543 → 543 | 28,406 → 19,941 | 0.066 → 0.074 | 0.464 → 0.447 | 0.458 → 0.441 |
| 8 | 561 → 561 | 25,070 → 18,277 | 0.088 → 0.096 | 0.422 → 0.405 | 0.422 → 0.405 |
| 9 | 595 → 595 | 24,416 → 17,800 | 0.094 → 0.108 | 0.421 → 0.403 | 0.418 → 0.401 |
| 10 | 719 → 719 | 20,885 → 15,639 | 0.14 → 0.143 | 0.353 → 0.34 | 0.341 → 0.329 |

### Bolsillo (149 MXN) por zona

| Zona (barrio) | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 479 → 479 | 28,272 → 19,847 | 0.036 → 0.041 | 0.266 → 0.266 | 0.259 → 0.257 |
| 2 | 483 → 483 | 28,204 → 19,799 | 0.041 → 0.047 | 0.261 → 0.262 | 0.244 → 0.243 |
| 3 | 474 → 474 | 29,925 → 21,007 | 0.029 → 0.038 | 0.263 → 0.264 | 0.251 → 0.25 |
| 4 | 509 → 509 | 29,702 → 20,851 | 0.032 → 0.042 | 0.255 → 0.256 | 0.243 → 0.242 |
| 5 | 520 → 520 | 26,839 → 19,113 | 0.059 → 0.069 | 0.243 → 0.243 | 0.232 → 0.231 |
| 6 | 527 → 527 | 27,414 → 19,377 | 0.062 → 0.067 | 0.23 → 0.231 | 0.222 → 0.222 |
| 7 | 543 → 543 | 28,406 → 19,941 | 0.048 → 0.056 | 0.196 → 0.196 | 0.185 → 0.185 |
| 8 | 561 → 561 | 25,070 → 18,277 | 0.06 → 0.075 | 0.175 → 0.175 | 0.167 → 0.165 |
| 9 | 595 → 595 | 24,416 → 17,800 | 0.069 → 0.079 | 0.164 → 0.164 | 0.161 → 0.161 |
| 10 | 719 → 719 | 20,885 → 15,639 | 0.095 → 0.116 | 0.13 → 0.129 | 0.122 → 0.12 |

## 5. Quién no puede pagar (resultado visible)

Mins de los 10,000 con disponible menor que el precio del mensaje, con reglas 0.5. Es el candado de la fórmula, mostrado como resultado.

### Parte a la que «no le alcanza», por segmento

| Segmento | Mins | m1_hb17 (149 MXN) | m2_anuncioA (149 MXN) | m3_a22 (149 MXN) | p_ahorra_tiempo (399 MXN) | p_sin_esfuerzo (249 MXN) | p_ingreso_extra (0 MXN) | p_curso_largo (1500 MXN) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| fest | 4000 | 6 % | 6 % | 6 % | 9 % | 7 % | 1 % | 33 % |
| foto | 4000 | 6 % | 6 % | 6 % | 9 % | 8 % | 1 % | 31 % |
| org | 2000 | 6 % | 6 % | 6 % | 8 % | 7 % | 1 % | 31 % |

### Parte a la que «no le alcanza», por estrato

| Estrato | Mins | m1_hb17 (149 MXN) | m2_anuncioA (149 MXN) | m3_a22 (149 MXN) | p_ahorra_tiempo (399 MXN) | p_sin_esfuerzo (249 MXN) | p_ingreso_extra (0 MXN) | p_curso_largo (1500 MXN) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1974 | 27 % | 27 % | 27 % | 35 % | 30 % | 4 % | 91 % |
| 2 | 2027 | 5 % | 5 % | 5 % | 7 % | 7 % | 1 % | 48 % |
| 3 | 2025 | 1 % | 1 % | 1 % | 1 % | 1 % | 0 % | 16 % |
| 4 | 1965 | 0 % | 0 % | 0 % | 0 % | 0 % | 0 % | 3 % |
| 5 | 2009 | 0 % | 0 % | 0 % | 0 % | 0 % | 0 % | 0 % |

### Parte a la que «no le alcanza», por barrio

| Barrio | Mins | m1_hb17 (149 MXN) | m2_anuncioA (149 MXN) | m3_a22 (149 MXN) | p_ahorra_tiempo (399 MXN) | p_sin_esfuerzo (249 MXN) | p_ingreso_extra (0 MXN) | p_curso_largo (1500 MXN) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1002 | 4 % | 4 % | 4 % | 6 % | 5 % | 0 % | 33 % |
| 2 | 999 | 5 % | 5 % | 5 % | 8 % | 6 % | 1 % | 32 % |
| 3 | 1000 | 4 % | 4 % | 4 % | 6 % | 4 % | 1 % | 31 % |
| 4 | 1000 | 4 % | 4 % | 4 % | 6 % | 5 % | 1 % | 30 % |
| 5 | 1000 | 7 % | 7 % | 7 % | 9 % | 8 % | 1 % | 34 % |
| 6 | 999 | 7 % | 7 % | 7 % | 9 % | 8 % | 0 % | 31 % |
| 7 | 1000 | 6 % | 6 % | 6 % | 7 % | 7 % | 1 % | 30 % |
| 8 | 1000 | 8 % | 8 % | 8 % | 10 % | 9 % | 1 % | 32 % |
| 9 | 1000 | 8 % | 8 % | 8 % | 11 % | 9 % | 2 % | 31 % |
| 10 | 1000 | 12 % | 12 % | 12 % | 14 % | 14 % | 2 % | 33 % |
