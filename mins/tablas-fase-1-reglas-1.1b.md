# Tablas de la fase 1 · genotipo, fenotipo y sensibilidad

Generado por `node mins/harness.mjs` (etapa sensibilidad). Sin modelos ni red. Caso: los 10,000 Mins de Bolsillo, semilla 419.

## 1. El triángulo por edad (media de cada recurso, 0 a 1)

| Edad | Mins | Tiempo | Dinero | Energía | Disponible (mediana, MXN) | Referencia del prototipo (t / d / e) |
|---|---:|---:|---:|---:|---:|---|
| joven 18-29 | 1993 | 0.655 | 0.534 | 0.849 | 1265.7828128940444 | 0.686 / 0.273 / 0.867 |
| adulto 30-59 | 5207 | 0.225 | 0.586 | 0.565 | 1747.2355149533994 | 0.274 / 0.454 / 0.611 |
| mayor 60+ | 2800 | 0.722 | 0.462 | 0.297 | 900 | 0.724 / 0.446 / 0.359 |

Diferencia máxima por celda contra `prototipo-formulas.md`, sección 1: **0.261** (meta ≤ 0.02).

## 2. Ocupaciones y personas a cargo por tramo de edad

| Edad | estudia | empleo | independiente | hogar | sin_empleo | retiro | a cargo 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| joven 18-29 | 256 | 1076 | 116 | 328 | 71 | 11 | 1391 | 394 | 168 | 40 |
| adulto 30-59 | 30 | 3180 | 481 | 907 | 93 | 64 | 1828 | 1482 | 1280 | 617 |
| mayor 60+ | 6 | 505 | 338 | 841 | 18 | 624 | 2048 | 542 | 178 | 32 |

## 3. Sensibilidad: una sola variable cambia en 2000 Mins

| Variable | Prueba | Cambio medio | En el sentido esperado | Sin cambio | Al revés |
|---|---|---:|---:|---:|---:|
| edad | edad 25 → 45 → sube el valor de ahorrar tiempo | 0.179 | 2000 | 0 | 0 |
| edad | edad 45 → 70 → sube el valor de ahorrar esfuerzo | 0.126 | 2000 | 0 | 0 |
| edad | edad 25 → 45 → baja el valor de ganar dinero | -0.058 | 1823 | 177 | 0 |
| edad | edad 45 → 70 → baja la energía | -0.31 | 2000 | 0 | 0 |
| soberbia | soberbia +30 → sube lo que gana en estatus con el curso | 0.061 | 1754 | 246 | 0 |
| avaricia | avaricia +30 → baja la intención en el servicio de 399 MXN | -0.015 | 1064 | 936 | 0 |
| avaricia | avaricia +30 → sube el dolor del precio en Bolsillo | 0.034 | 1731 | 269 | 0 |
| lujuria | lujuria +30 → sube el valor de lo novedoso y sensorial | 0.151 | 1745 | 255 | 0 |
| ira | ira +30 → sube la propensión a criticar | 0.15 | 1734 | 266 | 0 |
| ira | ira +30 → sube D (ganas de discutir) | 0.107 | 1734 | 266 | 0 |
| gula | gula +30 → sube el valor de la gratificación inmediata | 0.152 | 1744 | 256 | 0 |
| envidia | envidia +30 → sube lo que gana en estatus con el curso | 0.04 | 1725 | 275 | 0 |
| envidia | envidia +30 → baja la propensión a apoyar | -0.064 | 1725 | 275 | 0 |
| pereza | pereza +30 → baja el interés por el ingreso extra | -0.095 | 1736 | 264 | 0 |
| pereza | pereza +30 → sube el interés por compras sin esfuerzo | 0.095 | 1736 | 264 | 0 |
| humildad | humildad +30 → baja el peso del estatus | -0.266 | 1716 | 284 | 0 |
| generosidad | generosidad +30 → sube la propensión a compartir | 0.154 | 1765 | 235 | 0 |
| generosidad | generosidad +30 → sube C (ganas de compartir) | 0.124 | 1765 | 235 | 0 |
| castidad | castidad +30 → sube el freno ante lo impulsivo | 0.152 | 1758 | 242 | 0 |
| castidad | castidad +30 → baja el valor de lo novedoso | -0.065 | 1758 | 242 | 0 |
| paciencia | paciencia +30 → baja el valor de ahorrar tiempo | -0.088 | 1733 | 267 | 0 |
| paciencia | paciencia +30 → baja la propensión a criticar | -0.065 | 1733 | 267 | 0 |
| templanza | templanza +30 → sube el costo del riesgo en Bolsillo | 0.009 | 1746 | 254 | 0 |
| caridad | caridad +30 → sube la propensión a apoyar a otros | 0.153 | 1769 | 231 | 0 |
| diligencia | diligencia +30 → sube la energía | 0.032 | 1722 | 278 | 0 |
| diligencia | diligencia +30 → baja el costo de esfuerzo del ingreso extra | -0.021 | 1722 | 278 | 0 |
| curiosidad | curiosidad +0.3 → sube la atención a Bolsillo | 0.048 | 2000 | 0 | 0 |
| apertura | apertura +0.3 → baja el costo del riesgo en Bolsillo | -0.012 | 2000 | 0 | 0 |
| escepticismo | escepticismo +0.3 → baja el interés en Bolsillo | -0.032 | 2000 | 0 | 0 |
| sensibilidad_precio | sensibilidad al precio +0.3 → baja la intención en Bolsillo | -0.008 | 1778 | 222 | 0 |
| afinidad | afinidad +0.2 → sube el interés en Bolsillo | 0.189 | 2000 | 0 | 0 |
| mediana_segmento | mediana del segmento ×2 → sube el disponible | 886.769 | 2000 | 0 | 0 |
| margen_pct | margen +2 puntos → sube el disponible | 354.713 | 2000 | 0 | 0 |
| suerte_ingreso | suerte de ingreso +1/3 (ingreso ×2) → sube la intención en el servicio de 399 MXN | 0.115 | 1643 | 357 | 0 |
| suerte_ingreso | suerte de ingreso +1/3 (ingreso ×2) → baja el interés por el ingreso extra | -0.07 | 1917 | 83 | 0 |
| suerte_margen | suerte de margen +0.3 → sube el dinero | 0.071 | 1837 | 163 | 0 |
| suerte_tiempo | suerte de tiempo +0.3 → sube el tiempo | 0.049 | 1933 | 67 | 0 |
| suerte_energia | suerte de energía +0.3 → sube la energía | 0.05 | 1969 | 31 | 0 |
| ocupacion | empleo → sin empleo → sube el tiempo | 0.283 | 2000 | 0 | 0 |
| ocupacion | empleo → sin empleo → baja el ingreso | -15645.625 | 2000 | 0 | 0 |
| a_cargo | una persona más a cargo → sube el valor de ahorrar tiempo | 0.028 | 1805 | 195 | 0 |
| a_cargo | una persona más a cargo → baja el dinero | -0.032 | 1611 | 389 | 0 |
| exposicion | menos dinero (suerte de ingreso −0.3) → sube la probabilidad de ver el mensaje (Bolsillo) | 0.013 | 1740 | 260 | 0 |
| escolaridad | secundaria → superior → sube el ingreso | 10276.8 | 2000 | 0 | 0 |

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
- calibracion_pais: 0.7: ingreso medio por lugar y decil = ENIGH 2024 × INPC (±1 %) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- exposicion: parámetro sin_dinero 0 → 0.5 → sube la exposición en las rondas (alcanzados en la ronda 1) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- lugar: global: reparto de adultos por lugar = Censo 2020 (±2 puntos) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- lugar: rural → CDMX (mismo Min y hogar recalibrado) → sube el ingreso medio del lugar (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- peso_edad: global: con el peso, la parte de 60 o más = Censo 2020 (±1 punto) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- margen_monetario: global: margen medio por lugar y decil = (monetario − gasto) / corriente de la ENIGH 2024 (±0.01), con negativos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- margen_monetario: global: parte de hogares con disponible negativo > 0 (la ENIGH da 29 %) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- patrimonio: colchón 0 → 1 → baja el temor al riesgo (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- patrimonio: global: vivienda propia por lugar = ENIGH 2024 (±3 puntos) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- menores_extra: global: hay hogares de 5 o más (la ENIGH da 22 %) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- exposicion_datos: decil del país I → X (estrato bajo → alto) → sube la probabilidad de ver el mensaje (Bolsillo) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- doble_jornada: quien cuida y tiene trabajo pagado → baja el tiempo (frente a ambos) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- doble_jornada: quien cuida sin trabajo pagado → sube el tiempo (frente a ambos; supuesto de Alan) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- cobertura_formalidad: empleado enfermo grave: rural → CDMX (más formalidad) → sube su disponible (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- politica: global: media de la inclinación por lugar = PREP 2024 por sección (±0.03) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- politica: global: la inclinación no se correlaciona con el ingreso dentro del lugar (|ρ| < 0.1) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- piso_salario_minimo: global: ningún empleado formal gana menos de 1 SM (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- piso_salario_minimo: subir el SM 10 % → sube el ingreso de quien gana el piso (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- cola_alta: global: la parte del ingreso del 1 % de arriba sube frente a 0.7 y queda entre la ENIGH (7.3 %) y el WID (25.6 %), con meta ≥ 15 % (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- cola_alta: global: hay personas que ganan más que el ingreso medio de un hogar completo (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- dispersion_margen: global: parte de hogares con disponible < 0 = ENIGH (gasto > ingreso monetario) ±3 puntos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- dispersion_margen: global: margen medio por lugar y decil sin cambio con la dispersión entre hogares (±0.01) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- posicion: global: posición de los ocupados con pago (asalariado, empleador, por su cuenta) = ENIGH 2024 ±5 puntos (la ENOE se informa) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- oficio: global: ningún Min con oficio gana (ingreso equivalente) más que el tope p99 de su oficio, salvo los marcados «sobre el tope» (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- oficio: ingreso del Min más alto → sube la mediana de la ENOE de su oficio (ρ > 0.3) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- sector: global: reparto de los ocupados por sector = ENOE ±3 puntos en cada sector (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- entidad: global: Mins por estado dentro de cada lugar = Censo 2020 (error absoluto medio < 1 punto) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- colonia: global: parte de Mins que siente insegura su colonia = ENVIPE 2026 por lugar ±4 puntos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- colonia: colonia segura → insegura → sube la parte que dejó de comprar en línea (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- habitos: global: dejó de comprar en línea, de salir de noche y de llevar efectivo = ENVIPE 2026 nacional ±3 puntos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- conexiones: global: todo asalariado está en un centro; todo hogar con menores en una escuela si hay maestros en su lugar; todo hogar tiene tienda (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- conexiones: con las capas de trabajo, escuela y comercio → suben los contactos por Min frente a 0.9 (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- zona: global: parte de hogares por zona = ENIGH 2024 por lugar ±5 puntos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- zona: decil más alto → zona más alta (ρ > 0.3, ENIGH) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- casos_raros: global: hogares del decil 10 nacional en zona baja y del decil 1 en zona alta = ENIGH 2024 ±1.5 puntos (entre los de ese decil) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- seguridad_zona: global: colonia insegura por zona = ENVIPE 2026 nacional ±6 puntos y en el mismo orden (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- seguridad_zona: zona baja → alta: baja la colonia insegura y sube la confianza en vecinos (ENVIPE) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- confianza_autoridad: global: confianza en el Ministerio Público por zona = ENVIPE 2026 ±6 puntos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- canales: global: uso de WhatsApp, Facebook, TikTok y TV por zona y edad = ENDUTIH 2024 nacional ±6 puntos (fase 1b (prueba de hogar o global, en medir-1b.mjs))
- canales: zona baja → alta: sube el uso de internet (ENDUTIH) (fase 1b (prueba de hogar o global, en medir-1b.mjs))
