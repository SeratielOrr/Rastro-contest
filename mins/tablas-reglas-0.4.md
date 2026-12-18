# Reglas 0.4 · roles de pareja y calibración con datos de país

Generado por `MINS_REGLAS=0.4 node mins/scripts/medir-04.mjs`. Sin red.

## 1. Roles de pareja (sorteo por hogar, sin leer el sexo)

Parejas: 3034. Provee y cuida: 1358; los dos proveen: 1676. Quién cuida, por sexo: mujer 674, hombre 684 (sale del sorteo, no de una regla por sexo). Quién decide las compras, por rol: {"cuida":813,"provee":545,"ambos":1676}.

## 2. Pruebas

Las dos primeras de tiempo incluyen la salud del hogar. Sus casos al revés (23 y 6) no son un error: quien pasa a cuidar gana menos, ya no le alcanza para atender una enfermedad grave (atendido → sin atención, que quita tiempo) o queda como cuidador de otro enfermo. Las pruebas «efecto directo, todos sanos» aíslan el rol y se agregaron después de ver esos casos; se reportan las dos.

| Prueba | n | Cambian | En sentido | Al revés | Efecto medio | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---|
| rol cuida (frente a ambos) → sube el tiempo | 1676 | 1663 | 1640 | 23 | 0.143 | **no** |
| rol cuida (frente a ambos) → baja el ingreso | 1676 | 1676 | 1676 | 0 | -8328.039 | sí |
| rol provee (frente a ambos) → baja el tiempo | 1676 | 1658 | 1652 | 6 | -0.048 | **no** |
| efecto directo, todos sanos: rol cuida → sube el tiempo | 1676 | 1670 | 1670 | 0 | 0.147 | sí |
| efecto directo, todos sanos: rol provee → baja el tiempo | 1676 | 1673 | 1673 | 0 | -0.049 | sí |
| con el rol fijo, cambiar el sexo no mueve nada (fenotipo completo, rol y quién decide) | 10000 | 0 | 10000 | 0 | 0 | sí |

## 3. Ingreso por hogar frente a mx-inegi-enigh-2022 (INEGI, Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2022)

Ingreso mensual por hogar (pesos). El oficial es el promedio trimestral del decil / 3. El simulado ya trae salud y transferencias de 0.3, que se calculan después de calibrar, por eso puede no coincidir exacto.

| Decil | Oficial | Simulado | Hogares |
|---:|---:|---:|---:|
| 1 | 4,470 | 4,470 | 541 |
| 2 | 7,474 | 7,474 | 541 |
| 3 | 9,734 | 9,734 | 541 |
| 4 | 11,982 | 11,982 | 541 |
| 5 | 14,447 | 14,447 | 541 |
| 6 | 17,308 | 17,308 | 541 |
| 7 | 20,804 | 20,804 | 541 |
| 8 | 25,579 | 25,579 | 541 |
| 9 | 33,622 | 33,622 | 541 |
| 10 | 66,899 | 66,899 | 541 |

## 4. Reparto por estrato y por zona: sin calibrar → INEGI

Mismos roles; solo cambia la calibración del ingreso. Estrato = quintil de ingreso por persona del hogar (se recalcula en cada variante): **7 %** de los hogares cambia de estrato. Zona = barrio del esquema domicilios-1 de la ciudad (10 barrios, orden estable por segmento e id; el hogar comparte vivienda). «No le alcanza» e «intención» son por Min con la fórmula; «compra del hogar» es la intención de quien decide las compras.

### Servicio que ahorra tiempo (399 MXN) por estrato

| Estrato | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 1082 → 1082 | 11,431 → 7,496 | 0.855 → 0.991 | 0.042 → 0.002 | 0.044 → 0.001 |
| 2 | 1082 → 1082 | 19,227 → 12,356 | 0.524 → 0.854 | 0.15 → 0.042 | 0.16 → 0.042 |
| 3 | 1082 → 1082 | 29,779 → 18,023 | 0.205 → 0.609 | 0.279 → 0.124 | 0.295 → 0.138 |
| 4 | 1082 → 1082 | 45,342 → 24,628 | 0.041 → 0.317 | 0.378 → 0.23 | 0.392 → 0.241 |
| 5 | 1082 → 1082 | 65,132 → 39,068 | 0.006 → 0.042 | 0.452 → 0.392 | 0.462 → 0.399 |

### Bolsillo (149 MXN) por estrato

| Estrato | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 1082 → 1082 | 11,431 → 7,496 | 0.326 → 0.576 | 0.113 → 0.061 | 0.11 → 0.06 |
| 2 | 1082 → 1082 | 19,227 → 12,356 | 0.086 → 0.261 | 0.179 → 0.121 | 0.179 → 0.125 |
| 3 | 1082 → 1082 | 29,779 → 18,023 | 0.021 → 0.113 | 0.22 → 0.167 | 0.213 → 0.164 |
| 4 | 1082 → 1082 | 45,342 → 24,628 | 0.006 → 0.041 | 0.239 → 0.203 | 0.232 → 0.201 |
| 5 | 1082 → 1082 | 65,132 → 39,068 | 0.003 → 0.009 | 0.233 → 0.231 | 0.225 → 0.222 |

### Servicio que ahorra tiempo (399 MXN) por zona

| Zona (barrio) | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 479 → 479 | 28,272 → 16,582 | 0.347 → 0.583 | 0.278 → 0.169 | 0.298 → 0.178 |
| 2 | 483 → 483 | 28,204 → 16,542 | 0.339 → 0.58 | 0.28 → 0.17 | 0.292 → 0.172 |
| 3 | 474 → 474 | 29,925 → 17,551 | 0.337 → 0.594 | 0.277 → 0.156 | 0.292 → 0.162 |
| 4 | 509 → 509 | 29,702 → 17,421 | 0.314 → 0.563 | 0.297 → 0.184 | 0.316 → 0.2 |
| 5 | 520 → 520 | 26,839 → 15,969 | 0.343 → 0.581 | 0.274 → 0.159 | 0.299 → 0.175 |
| 6 | 527 → 527 | 27,414 → 16,190 | 0.315 → 0.553 | 0.287 → 0.179 | 0.297 → 0.187 |
| 7 | 543 → 543 | 28,406 → 16,660 | 0.297 → 0.534 | 0.26 → 0.16 | 0.272 → 0.169 |
| 8 | 561 → 561 | 25,070 → 15,271 | 0.316 → 0.567 | 0.228 → 0.135 | 0.238 → 0.142 |
| 9 | 595 → 595 | 24,416 → 14,872 | 0.306 → 0.537 | 0.234 → 0.145 | 0.244 → 0.152 |
| 10 | 719 → 719 | 20,885 → 13,066 | 0.308 → 0.537 | 0.2 → 0.121 | 0.2 → 0.124 |

### Bolsillo (149 MXN) por zona

| Zona (barrio) | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |
|---:|---:|---|---|---|---|
| 1 | 479 → 479 | 28,272 → 16,582 | 0.099 → 0.23 | 0.233 → 0.183 | 0.234 → 0.186 |
| 2 | 483 → 483 | 28,204 → 16,542 | 0.104 → 0.21 | 0.23 → 0.184 | 0.218 → 0.175 |
| 3 | 474 → 474 | 29,925 → 17,551 | 0.072 → 0.201 | 0.23 → 0.178 | 0.226 → 0.176 |
| 4 | 509 → 509 | 29,702 → 17,421 | 0.07 → 0.181 | 0.231 → 0.184 | 0.229 → 0.187 |
| 5 | 520 → 520 | 26,839 → 15,969 | 0.095 → 0.217 | 0.219 → 0.172 | 0.226 → 0.183 |
| 6 | 527 → 527 | 27,414 → 16,190 | 0.107 → 0.212 | 0.209 → 0.167 | 0.207 → 0.165 |
| 7 | 543 → 543 | 28,406 → 16,660 | 0.075 → 0.175 | 0.179 → 0.143 | 0.176 → 0.144 |
| 8 | 561 → 561 | 25,070 → 15,271 | 0.079 → 0.188 | 0.161 → 0.128 | 0.161 → 0.13 |
| 9 | 595 → 595 | 24,416 → 14,872 | 0.088 → 0.193 | 0.153 → 0.124 | 0.157 → 0.128 |
| 10 | 719 → 719 | 20,885 → 13,066 | 0.079 → 0.19 | 0.127 → 0.102 | 0.125 → 0.102 |
