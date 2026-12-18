# Reglas 0.8: Mins con datos de país (mx-inegi-2024, ejemplo)

Generado por `MINS_REGLAS=0.8 node mins/scripts/medir-07.mjs`. Sin red. Calibración: `mins/datos-pais/mx-inegi-2024/calibracion.json`.

## 1. Antes (0.6) y después (0.7)

| Qué | 0.6 | 0.7 | Dato |
|---|---|---|---|
| Edad 18-29 / 30-59 / 60+ (%) | 18-29: 19.9 · 30-59: 52.1 · 60+: 28 | con peso: 18-29: 29.6 · 30-59: 57.1 · 60+: 13.3 | Censo 2020: 18-29: 29.6 · 30-59: 57.1 · 60+: 13.3 |
| Lugar (% de Mins) | — | cdmx 8.3 · ciudad_grande 42.2 · ciudad_chica 30 · rural 19.6 | Censo 2020 (dada la edad): cdmx 8.5 · ciudad_grande 43 · ciudad_chica 28.9 · rural 19.6 |
| Hogares por tamaño (%) | 1: 15.5 · 2: 21.5 · 3: 22.2 · 4: 40.9 · 5+: 0 | 1: 12.5 · 2: 22.3 · 3: 24.4 · 4: 20.6 · 5+: 20.3 | ENIGH 2024: 1: 13.7 · 2: 21.7 · 3: 21.2 · 4: 21 · 5+: 22.4 |
| Ocupación 18-24 (%) | estudia: 53.6 · independiente: 5.6 · empleo: 29.4 · sin_empleo: 11.5 | estudia: 21.4 · hogar: 15.6 · empleo: 50.7 · sin_empleo: 4.5 · independiente: 3 · limitacion: 3.3 · patron: 1.5 | tabla por lugar (ENIGH 2024) |
| Ocupación 25-59 (%) | empleo: 62 · hogar: 11.6 · sin_empleo: 8.6 · independiente: 17.8 | empleo: 60.8 · hogar: 17.5 · independiente: 9.3 · patron: 6.3 · sin_empleo: 1.8 · limitacion: 2.5 · retiro: 1.2 · estudia: 0.5 | |
| Ocupación 67+ (%) | independiente: 9.9 · retiro: 81.1 · hogar: 9 | retiro: 27.1 · hogar: 32.6 · independiente: 9.4 · empleo: 10.3 · limitacion: 14.6 · patron: 5.3 · sin_empleo: 0.6 · estudia: 0.1 | |
| Ingreso mediano por hogar (MXN/mes) | 19005.650587500804 | 22422.47624160448 | ENIGH 2024 × INPC: 21504 |
| Disponible mediano por hogar | 5423.71701729489 | 2945.9702363736974 | |
| Hogares con disponible negativo (%) | 1.4 | 23.3 | ENIGH 2024: 29 % gasta más que su ingreso monetario |
| Exposición | supuesto: menos dinero → más atención | dato ENDUTIH: horas por decil del país 1: 1.919 · 2: 2.068 · 3: 2.931 · 4: 3.06 · 5: 3.198 · 6: 3.28 · 7: 4.276 · 8: 4.342 · 9: 4.43 · 10: 5.792 | |

## 2. Ingreso mediano y negativos por lugar (0.7)

| Lugar | Hogares | Mediana (MXN/mes) | Negativos (%) |
|---|---:|---:|---:|
| cdmx | 435 | 29902.28372613083 | 19.1 |
| ciudad_grande | 2138 | 27057.58365449459 | 17 |
| ciudad_chica | 1527 | 20684.690032355385 | 24.8 |
| rural | 951 | 14124.778780980978 | 36.9 |

## 3. Pruebas de las 13 propuestas

| Prueba | ¿Pasa? | Detalle |
|---|---|---|
| lugar: reparto de Mins por lugar = Censo (dada su edad), ±2 puntos | sí | {"cdmx":[8.3,8.5],"ciudad_grande":[42.2,43],"ciudad_chica":[30,28.9],"rural":[19.6,19.6]} |
| lugar: el ingreso mediano por hogar sube de rural a CDMX | sí | {"cdmx":29902.28372613083,"ciudad_grande":27057.58365449459,"ciudad_chica":20684.690032355385,"rural":14124.778780980978} |
| peso por edad: con el peso, la parte de 60+ = Censo (±1 punto) | sí | {"mins_0_6":{"18-29":19.9,"30-59":52.1,"60+":28},"mins_0_7_con_peso":{"18-29":29.6,"30-59":57.1,"60+":13.3},"censo":{"18-29":29.6,"30-59":57.1,"60+":13.3}} |
| deciles: ingreso medio por lugar y decil = ENIGH 2024 × INPC (±1 %) | sí | error máximo 0 % |
| margen: margen por lugar y decil = (monetario − gasto) / corriente (±0.01), con negativos | sí | error máximo 0 |
| margen: hay hogares con disponible negativo (ENIGH: 29 % gasta más de lo que recibe en efectivo) | sí | 23.3 % (0.6: 1.4 %) |
| patrimonio: vivienda propia por lugar = ENIGH 2024 (±3 puntos) | sí | {"cdmx":[58.6,58.9],"ciudad_grande":[66.3,65.1],"ciudad_chica":[70.1,70.7],"rural":[80.9,82.7]} |
| patrimonio: colchón 0 → 1 → baja el temor al riesgo | sí | 2000 en sentido, 0 al revés |
| hogares: hay hogares de 5 o más (ENIGH: 22.4 %) | sí | 20.3 % (0.6: 0 %) |
| exposición: decil del país I → X → sube la probabilidad de ver el mensaje (Bolsillo) | sí | 3000 en sentido, 0 al revés |
| doble jornada (salud congelada): quien cuida y tiene trabajo pagado → baja el tiempo | sí | n = 1223, bajan 1179, suben 0 |
| supuesto de Alan (salud congelada): quien cuida sin trabajo pagado → sube el tiempo | sí | n = 674, suben 645, bajan 0 |
| cobertura: empleado enfermo grave, formalidad rural → CDMX → sube su disponible | sí | n = 25, 25 en sentido, 0 al revés |
| política: media por lugar = PREP 2024 por sección (±0.03) | sí | {"cdmx":[0.547,0.539],"ciudad_grande":[0.584,0.582],"ciudad_chica":[0.581,0.582],"rural":[0.652,0.645]} |
| política: no se correlaciona con el ingreso dentro del lugar (|ρ| < 0.1) | sí | [-0.028,-0.011,0.009,-0.037] |
| escolaridad: secundaria → superior → sube el ingreso (vía la fórmula) | sí | multiplicador 0.91 → 1.484 (también en sensibilidad.mjs) |
| salario mínimo: ningún empleado con piso gana menos de 1 SM | sí | 711 Mins suben al piso (de 4761 con empleo) |
| salario mínimo (informativa): ocupados hasta 1 SM y de 1 a 2 SM frente a la ENOE 3T-2026 (45.2 % y 32.5 %) y la ENIGH 2024 (29.6 % y 32.1 %) | sí | Mins: 39.7 % y 30.9 % (el ingreso de los Mins es total, no solo laboral) |
| cola alta: la parte del ingreso del 1 % de arriba queda entre la ENIGH (7.3 %) y el WID (25.6 %), meta ≥ 15 % | **no** | 12.8 % (máximo 2,702,992 MXN al mes) |
| cola alta: hay personas que ganan más que el ingreso medio de un hogar completo | sí | 929 Mins ganan más que el hogar medio (31375 MXN); 172 más que el percentil 90 de los hogares |
| negativos: parte de hogares con disponible < 0 = ENIGH (gasto > ingreso monetario) ±3 puntos | **no** | 23.3 % frente a 29.1 % |
| hogares: cada tamaño (1, 2, 3, 4, 5+) = ENIGH 2024 ±3 puntos | **no** | {"1":[12.5,13.7],"2":[22.3,21.7],"3":[24.4,21.2],"4":[20.6,21],"5+":[20.3,22.4]} |

## 4. Deciles por lugar (ingreso corriente × INPC y margen monetario)

| Lugar | Decil | Oficial | Simulado | Margen oficial | Margen simulado | Hogares |
|---|---:|---:|---:|---:|---:|---:|
| cdmx | 1 | 9009 | 9009 | -0.215 | -0.215 | 43 |
| cdmx | 2 | 14636 | 14636 | -0.003 | -0.003 | 44 |
| cdmx | 3 | 18686 | 18686 | 0.068 | 0.068 | 43 |
| cdmx | 4 | 22679 | 22679 | 0.052 | 0.052 | 44 |
| cdmx | 5 | 27465 | 27465 | 0.145 | 0.145 | 43 |
| cdmx | 6 | 32576 | 32576 | 0.163 | 0.163 | 44 |
| cdmx | 7 | 39781 | 39781 | 0.18 | 0.18 | 43 |
| cdmx | 8 | 49318 | 49318 | 0.199 | 0.198 | 44 |
| cdmx | 9 | 64479 | 64479 | 0.269 | 0.269 | 43 |
| cdmx | 10 | 123061 | 123061 | 0.291 | 0.291 | 44 |
| ciudad_grande | 1 | 8746 | 8746 | -0.188 | -0.188 | 213 |
| ciudad_grande | 2 | 13751 | 13751 | 0.006 | 0.006 | 214 |
| ciudad_grande | 3 | 17305 | 17305 | 0.074 | 0.074 | 214 |
| ciudad_grande | 4 | 20716 | 20716 | 0.109 | 0.109 | 214 |
| ciudad_grande | 5 | 24282 | 24282 | 0.152 | 0.152 | 214 |
| ciudad_grande | 6 | 28549 | 28549 | 0.194 | 0.194 | 213 |
| ciudad_grande | 7 | 33765 | 33765 | 0.227 | 0.226 | 214 |
| ciudad_grande | 8 | 40711 | 40711 | 0.262 | 0.262 | 214 |
| ciudad_grande | 9 | 51765 | 51765 | 0.279 | 0.279 | 214 |
| ciudad_grande | 10 | 96842 | 96842 | 0.355 | 0.355 | 214 |
| ciudad_chica | 1 | 6375 | 6375 | -0.302 | -0.302 | 152 |
| ciudad_chica | 2 | 10153 | 10153 | -0.07 | -0.07 | 153 |
| ciudad_chica | 3 | 12829 | 12829 | 0.014 | 0.014 | 153 |
| ciudad_chica | 4 | 15455 | 15455 | 0.076 | 0.076 | 152 |
| ciudad_chica | 5 | 18271 | 18271 | 0.11 | 0.11 | 153 |
| ciudad_chica | 6 | 21468 | 21468 | 0.153 | 0.153 | 153 |
| ciudad_chica | 7 | 25278 | 25278 | 0.177 | 0.177 | 152 |
| ciudad_chica | 8 | 30485 | 30485 | 0.241 | 0.241 | 153 |
| ciudad_chica | 9 | 38807 | 38807 | 0.274 | 0.274 | 153 |
| ciudad_chica | 10 | 70429 | 70429 | 0.376 | 0.376 | 153 |
| rural | 1 | 3988 | 3988 | -0.541 | -0.541 | 95 |
| rural | 2 | 6597 | 6597 | -0.164 | -0.164 | 95 |
| rural | 3 | 8565 | 8565 | -0.053 | -0.053 | 95 |
| rural | 4 | 10386 | 10386 | 0.025 | 0.025 | 95 |
| rural | 5 | 12367 | 12367 | 0.042 | 0.042 | 95 |
| rural | 6 | 14624 | 14624 | 0.102 | 0.102 | 95 |
| rural | 7 | 17413 | 17413 | 0.149 | 0.149 | 95 |
| rural | 8 | 21297 | 21297 | 0.215 | 0.215 | 95 |
| rural | 9 | 27484 | 27484 | 0.263 | 0.263 | 95 |
| rural | 10 | 51467 | 51467 | 0.389 | 0.39 | 96 |
