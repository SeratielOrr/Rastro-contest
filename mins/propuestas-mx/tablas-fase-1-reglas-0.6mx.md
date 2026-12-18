# Tablas de la fase 1 · genotipo, fenotipo y sensibilidad

Generado por `node mins/harness.mjs` (etapa sensibilidad). Sin modelos ni red. Caso: los 10,000 Mins de Bolsillo, semilla 419.

## 1. El triángulo por edad (media de cada recurso, 0 a 1)

| Edad | Mins | Tiempo | Dinero | Energía | Disponible (mediana, MXN) | Referencia del prototipo (t / d / e) |
|---|---:|---:|---:|---:|---:|---|
| joven 18-29 | 1993 | 0.672 | 0.461 | 0.839 | 900 | 0.686 / 0.273 / 0.867 |
| adulto 30-59 | 5207 | 0.249 | 0.546 | 0.546 | 1305.8215092040498 | 0.274 / 0.454 / 0.611 |
| mayor 60+ | 2800 | 0.704 | 0.536 | 0.282 | 1351.5868965165184 | 0.724 / 0.446 / 0.359 |

Diferencia máxima por celda contra `prototipo-formulas.md`, sección 1: **0.188** (meta ≤ 0.02).

## 2. Ocupaciones y personas a cargo por tramo de edad

| Edad | estudia | empleo | independiente | hogar | sin_empleo | retiro | a cargo 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| joven 18-29 | 633 | 835 | 219 | 97 | 209 | 0 | 1391 | 394 | 168 | 40 |
| adulto 30-59 | 0 | 3243 | 921 | 600 | 443 | 0 | 1828 | 1482 | 1280 | 617 |
| mayor 60+ | 0 | 421 | 355 | 281 | 0 | 1743 | 2048 | 542 | 178 | 32 |

## 3. Sensibilidad: una sola variable cambia en 2000 Mins

| Variable | Prueba | Cambio medio | En el sentido esperado | Sin cambio | Al revés |
|---|---|---:|---:|---:|---:|
| edad | edad 25 → 45 → sube el valor de ahorrar tiempo | 0.18 | 2000 | 0 | 0 |
| edad | edad 45 → 70 → sube el valor de ahorrar esfuerzo | 0.126 | 2000 | 0 | 0 |
| edad | edad 25 → 45 → baja el valor de ganar dinero | -0.065 | 1975 | 25 | 0 |
| edad | edad 45 → 70 → baja la energía | -0.31 | 2000 | 0 | 0 |
| soberbia | soberbia +30 → sube lo que gana en estatus con el curso | 0.061 | 1754 | 246 | 0 |
| avaricia | avaricia +30 → baja la intención en el servicio de 399 MXN | -0.019 | 1291 | 709 | 0 |
| avaricia | avaricia +30 → sube el dolor del precio en Bolsillo | 0.025 | 1731 | 269 | 0 |
| lujuria | lujuria +30 → sube el valor de lo novedoso y sensorial | 0.151 | 1745 | 255 | 0 |
| ira | ira +30 → sube la propensión a criticar | 0.15 | 1734 | 266 | 0 |
| ira | ira +30 → sube D (ganas de discutir) | 0.107 | 1734 | 266 | 0 |
| gula | gula +30 → sube el valor de la gratificación inmediata | 0.152 | 1744 | 256 | 0 |
| envidia | envidia +30 → sube lo que gana en estatus con el curso | 0.04 | 1725 | 275 | 0 |
| envidia | envidia +30 → baja la propensión a apoyar | -0.064 | 1725 | 275 | 0 |
| pereza | pereza +30 → baja el interés por el ingreso extra | -0.09 | 1736 | 264 | 0 |
| pereza | pereza +30 → sube el interés por compras sin esfuerzo | 0.097 | 1736 | 264 | 0 |
| humildad | humildad +30 → baja el peso del estatus | -0.266 | 1716 | 284 | 0 |
| generosidad | generosidad +30 → sube la propensión a compartir | 0.154 | 1765 | 235 | 0 |
| generosidad | generosidad +30 → sube C (ganas de compartir) | 0.124 | 1765 | 235 | 0 |
| castidad | castidad +30 → sube el freno ante lo impulsivo | 0.152 | 1758 | 242 | 0 |
| castidad | castidad +30 → baja el valor de lo novedoso | -0.065 | 1758 | 242 | 0 |
| paciencia | paciencia +30 → baja el valor de ahorrar tiempo | -0.09 | 1733 | 267 | 0 |
| paciencia | paciencia +30 → baja la propensión a criticar | -0.065 | 1733 | 267 | 0 |
| templanza | templanza +30 → sube el costo del riesgo en Bolsillo | 0.009 | 1746 | 254 | 0 |
| caridad | caridad +30 → sube la propensión a apoyar a otros | 0.153 | 1769 | 231 | 0 |
| diligencia | diligencia +30 → sube la energía | 0.032 | 1722 | 278 | 0 |
| diligencia | diligencia +30 → baja el costo de esfuerzo del ingreso extra | -0.021 | 1722 | 278 | 0 |
| curiosidad | curiosidad +0.3 → sube la atención a Bolsillo | 0.048 | 2000 | 0 | 0 |
| apertura | apertura +0.3 → baja el costo del riesgo en Bolsillo | -0.012 | 2000 | 0 | 0 |
| escepticismo | escepticismo +0.3 → baja el interés en Bolsillo | -0.033 | 2000 | 0 | 0 |
| sensibilidad_precio | sensibilidad al precio +0.3 → baja la intención en Bolsillo | -0.009 | 1927 | 73 | 0 |
| afinidad | afinidad +0.2 → sube el interés en Bolsillo | 0.195 | 2000 | 0 | 0 |
| mediana_segmento | mediana del segmento ×2 → sube el disponible | 909.373 | 2000 | 0 | 0 |
| margen_pct | margen +2 puntos → sube el disponible | 363.75 | 2000 | 0 | 0 |
| suerte_ingreso | suerte de ingreso +1/3 (ingreso ×2) → sube la intención en el servicio de 399 MXN | 0.123 | 1867 | 133 | 0 |
| suerte_ingreso | suerte de ingreso +1/3 (ingreso ×2) → baja el interés por el ingreso extra | -0.072 | 1984 | 16 | 0 |
| suerte_margen | suerte de margen +0.3 → sube el dinero | 0.078 | 1968 | 32 | 0 |
| suerte_tiempo | suerte de tiempo +0.3 → sube el tiempo | 0.05 | 1978 | 22 | 0 |
| suerte_energia | suerte de energía +0.3 → sube la energía | 0.05 | 1969 | 31 | 0 |
| ocupacion | empleo → sin empleo → sube el tiempo | 0.283 | 2000 | 0 | 0 |
| ocupacion | empleo → sin empleo → baja el ingreso | -14316.682 | 2000 | 0 | 0 |
| a_cargo | una persona más a cargo → sube el valor de ahorrar tiempo | 0.029 | 1851 | 149 | 0 |
| a_cargo | una persona más a cargo → baja el dinero | -0.036 | 1786 | 214 | 0 |
| exposicion | menos dinero (suerte de ingreso −0.3) → sube la probabilidad de ver el mensaje (Bolsillo) | 0.035 | 1917 | 83 | 0 |

Total al revés: **0**. «Sin cambio» son Mins en un tope (rasgo ya en 100, recurso recortado en 0 o 1, o redondeo a MXN enteros).

Pruebas diferidas a otra fase (no se pueden medir sin rondas):

- presion_social: presión social +0.3 → con un contacto crítico baja más el interés (N8) (fase 5)
- sexo: sexo → las parejas son de distinto sexo salvo el 3 % (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- rol_hogar: joven que vive con sus padres → recibe apoyo si los padres tienen holgura (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- menores: un menor más → sube a_cargo del adulto (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- salud: enfermedad grave → baja la energía del enfermo (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- cobertura: grave sin cobertura → baja su disponible (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- apoyo: sin transferencias → baja el dinero del joven que recibe (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- respaldo: ingreso de los padres ×2 → baja el temor al riesgo del joven (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- estrato: homofilia 0.5 → 0.8 → 1 → sube la parte de contactos del mismo estrato (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- grupo: con la capa de grupo → suben los contactos por Min (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- rol_pareja: rol cuida (frente a ambos) → sube el tiempo (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- rol_pareja: rol cuida (frente a ambos) → baja el ingreso (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- rol_pareja: rol provee (frente a ambos) → baja el tiempo (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- decide_compras: cambiar quién decide → la compra del hogar sigue la intención del nuevo decisor (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- sexo_sin_efecto: con el rol fijo, cambiar el sexo no mueve ningún número del fenotipo ni el rol (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- calibracion_pais: promedio del ingreso por decil de hogares = el del dato oficial (±1 %) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- calibracion_pais: margen medio por decil = (ingreso − gasto) / ingreso oficial (±1 %), con piso (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- calibracion_pais: ingreso medio por decil = oficial × factor INPC (±1 %) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- lugar: lugar: la mediana del ingreso de hogar baja de la CDMX a ciudad grande, ciudad chica y rural (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- lugar: lugar rural (todos los Mins) → le bloquea Bolsillo (149) a más Mins que con la mezcla del país (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- exposicion: parámetro sin_dinero 0 → 0.5 → sube la exposición en las rondas (alcanzados en la ronda 1) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
