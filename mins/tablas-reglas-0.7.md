# Reglas 0.7: Mins con datos de país (mx-inegi-2024, ejemplo)

Generado por `MINS_REGLAS=0.7 node mins/scripts/medir-07.mjs`. Sin red. Calibración: `mins/datos-pais/mx-inegi-2024/calibracion.json`.

## 1. Antes (0.6) y después (0.7)

| Qué | 0.6 | 0.7 | Dato |
|---|---|---|---|
| Edad 18-29 / 30-59 / 60+ (%) | 18-29: 19.9 · 30-59: 52.1 · 60+: 28 | con peso: 18-29: 29.6 · 30-59: 57.1 · 60+: 13.3 | Censo 2020: 18-29: 29.6 · 30-59: 57.1 · 60+: 13.3 |
| Lugar (% de Mins) | — | cdmx 8.3 · ciudad_grande 42.2 · ciudad_chica 30 · rural 19.6 | Censo 2020 (dada la edad): cdmx 8.5 · ciudad_grande 43 · ciudad_chica 28.9 · rural 19.6 |
| Hogares por tamaño (%) | 1: 15.5 · 2: 21.5 · 3: 22.2 · 4: 40.9 · 5+: 0 | 1: 18.3 · 2: 22.9 · 3: 20.4 · 4: 12.8 · 5+: 25.6 | ENIGH 2024: 1: 13.7 · 2: 21.7 · 3: 21.2 · 4: 21 · 5+: 22.4 |
| Ocupación 18-24 (%) | estudia: 53.6 · independiente: 5.6 · empleo: 29.4 · sin_empleo: 11.5 | estudia: 21.4 · hogar: 15.6 · empleo: 50.7 · sin_empleo: 4.5 · independiente: 3 · limitacion: 3.3 · patron: 1.5 | tabla por lugar (ENIGH 2024) |
| Ocupación 25-59 (%) | empleo: 62 · hogar: 11.6 · sin_empleo: 8.6 · independiente: 17.8 | empleo: 60.8 · hogar: 17.5 · independiente: 9.3 · patron: 6.3 · sin_empleo: 1.8 · limitacion: 2.5 · retiro: 1.2 · estudia: 0.5 | |
| Ocupación 67+ (%) | independiente: 9.9 · retiro: 81.1 · hogar: 9 | retiro: 27.1 · hogar: 32.6 · independiente: 9.4 · empleo: 10.3 · limitacion: 14.6 · patron: 5.3 · sin_empleo: 0.6 · estudia: 0.1 | |
| Ingreso mediano por hogar (MXN/mes) | 19005.650587500804 | 21775.568551448476 | ENIGH 2024 × INPC: 21504 |
| Disponible mediano por hogar | 5423.71701729489 | 3012.3714411779492 | |
| Hogares con disponible negativo (%) | 1.4 | 20.7 | ENIGH 2024: 29 % gasta más que su ingreso monetario |
| Exposición | supuesto: menos dinero → más atención | dato ENDUTIH: horas por decil del país 1: 1.989 · 2: 2.123 · 3: 2.811 · 4: 3.097 · 5: 3.174 · 6: 3.288 · 7: 4.241 · 8: 4.323 · 9: 4.361 · 10: 5.811 | |

## 2. Ingreso mediano y negativos por lugar (0.7)

| Lugar | Hogares | Mediana (MXN/mes) | Negativos (%) |
|---|---:|---:|---:|
| cdmx | 470 | 29729.73756721275 | 16.4 |
| ciudad_grande | 2319 | 26247.230531371468 | 14.6 |
| ciudad_chica | 1656 | 19767.551679990018 | 23 |
| rural | 1039 | 13595.668986439072 | 32.4 |

## 3. Pruebas de las 13 propuestas

| Prueba | ¿Pasa? | Detalle |
|---|---|---|
| lugar: reparto de Mins por lugar = Censo (dada su edad), ±2 puntos | sí | {"cdmx":[8.3,8.5],"ciudad_grande":[42.2,43],"ciudad_chica":[30,28.9],"rural":[19.6,19.6]} |
| lugar: el ingreso mediano por hogar sube de rural a CDMX | sí | {"cdmx":29729.73756721275,"ciudad_grande":26247.230531371468,"ciudad_chica":19767.551679990018,"rural":13595.668986439072} |
| peso por edad: con el peso, la parte de 60+ = Censo (±1 punto) | sí | {"mins_0_6":{"18-29":19.9,"30-59":52.1,"60+":28},"mins_0_7_con_peso":{"18-29":29.6,"30-59":57.1,"60+":13.3},"censo":{"18-29":29.6,"30-59":57.1,"60+":13.3}} |
| deciles: ingreso medio por lugar y decil = ENIGH 2024 × INPC (±1 %) | sí | error máximo 0 % |
| margen: margen por lugar y decil = (monetario − gasto) / corriente (±0.01), con negativos | sí | error máximo 0 |
| margen: hay hogares con disponible negativo (ENIGH: 29 % gasta más de lo que recibe en efectivo) | sí | 20.7 % (0.6: 1.4 %) |
| patrimonio: vivienda propia por lugar = ENIGH 2024 (±3 puntos) | sí | {"cdmx":[59.1,58.9],"ciudad_grande":[66.6,65.1],"ciudad_chica":[70.7,70.7],"rural":[81,82.7]} |
| patrimonio: colchón 0 → 1 → baja el temor al riesgo | sí | 2000 en sentido, 0 al revés |
| hogares: hay hogares de 5 o más (ENIGH: 22.4 %) | sí | 25.6 % (0.6: 0 %) |
| exposición: decil del país I → X → sube la probabilidad de ver el mensaje (Bolsillo) | sí | 3000 en sentido, 0 al revés |
| doble jornada (salud congelada): quien cuida y tiene trabajo pagado → baja el tiempo | sí | n = 1083, bajan 1011, suben 0 |
| supuesto de Alan (salud congelada): quien cuida sin trabajo pagado → sube el tiempo | sí | n = 571, suben 559, bajan 0 |
| cobertura: empleado enfermo grave, formalidad rural → CDMX → sube su disponible | sí | n = 25, 25 en sentido, 0 al revés |
| política: media por lugar = PREP 2024 por sección (±0.03) | sí | {"cdmx":[0.556,0.539],"ciudad_grande":[0.583,0.582],"ciudad_chica":[0.591,0.582],"rural":[0.64,0.645]} |
| política: no se correlaciona con el ingreso dentro del lugar (|ρ| < 0.1) | sí | [0.066,0.004,0.033,0.017] |
| escolaridad: secundaria → superior → sube el ingreso (vía la fórmula) | sí | multiplicador 0.85 → 1.6 (también en sensibilidad.mjs) |

## 4. Deciles por lugar (ingreso corriente × INPC y margen monetario)

| Lugar | Decil | Oficial | Simulado | Margen oficial | Margen simulado | Hogares |
|---|---:|---:|---:|---:|---:|---:|
| cdmx | 1 | 9009 | 9009 | -0.215 | -0.215 | 47 |
| cdmx | 2 | 14636 | 14636 | -0.003 | -0.003 | 47 |
| cdmx | 3 | 18686 | 18686 | 0.068 | 0.068 | 47 |
| cdmx | 4 | 22679 | 22679 | 0.052 | 0.052 | 47 |
| cdmx | 5 | 27465 | 27465 | 0.145 | 0.145 | 47 |
| cdmx | 6 | 32576 | 32576 | 0.163 | 0.163 | 47 |
| cdmx | 7 | 39781 | 39781 | 0.18 | 0.18 | 47 |
| cdmx | 8 | 49318 | 49318 | 0.199 | 0.199 | 47 |
| cdmx | 9 | 64479 | 64479 | 0.269 | 0.269 | 47 |
| cdmx | 10 | 123061 | 123061 | 0.291 | 0.291 | 47 |
| ciudad_grande | 1 | 8746 | 8746 | -0.188 | -0.188 | 231 |
| ciudad_grande | 2 | 13751 | 13751 | 0.006 | 0.006 | 232 |
| ciudad_grande | 3 | 17305 | 17305 | 0.074 | 0.074 | 232 |
| ciudad_grande | 4 | 20716 | 20716 | 0.109 | 0.109 | 232 |
| ciudad_grande | 5 | 24282 | 24282 | 0.152 | 0.152 | 232 |
| ciudad_grande | 6 | 28549 | 28549 | 0.194 | 0.194 | 232 |
| ciudad_grande | 7 | 33765 | 33765 | 0.227 | 0.227 | 232 |
| ciudad_grande | 8 | 40711 | 40711 | 0.262 | 0.262 | 232 |
| ciudad_grande | 9 | 51765 | 51765 | 0.279 | 0.279 | 232 |
| ciudad_grande | 10 | 96842 | 96842 | 0.355 | 0.355 | 232 |
| ciudad_chica | 1 | 6375 | 6375 | -0.302 | -0.302 | 165 |
| ciudad_chica | 2 | 10153 | 10153 | -0.07 | -0.07 | 166 |
| ciudad_chica | 3 | 12829 | 12829 | 0.014 | 0.014 | 165 |
| ciudad_chica | 4 | 15455 | 15455 | 0.076 | 0.076 | 166 |
| ciudad_chica | 5 | 18271 | 18271 | 0.11 | 0.11 | 166 |
| ciudad_chica | 6 | 21468 | 21468 | 0.153 | 0.153 | 165 |
| ciudad_chica | 7 | 25278 | 25278 | 0.177 | 0.177 | 166 |
| ciudad_chica | 8 | 30485 | 30485 | 0.241 | 0.241 | 165 |
| ciudad_chica | 9 | 38807 | 38807 | 0.274 | 0.274 | 166 |
| ciudad_chica | 10 | 70429 | 70429 | 0.376 | 0.376 | 166 |
| rural | 1 | 3988 | 3988 | -0.541 | -0.541 | 103 |
| rural | 2 | 6597 | 6597 | -0.164 | -0.164 | 104 |
| rural | 3 | 8565 | 8565 | -0.053 | -0.053 | 104 |
| rural | 4 | 10386 | 10386 | 0.025 | 0.025 | 104 |
| rural | 5 | 12367 | 12367 | 0.042 | 0.042 | 104 |
| rural | 6 | 14624 | 14624 | 0.102 | 0.102 | 104 |
| rural | 7 | 17413 | 17413 | 0.149 | 0.149 | 104 |
| rural | 8 | 21297 | 21297 | 0.215 | 0.215 | 104 |
| rural | 9 | 27484 | 27484 | 0.263 | 0.263 | 104 |
| rural | 10 | 51467 | 51467 | 0.389 | 0.389 | 104 |
