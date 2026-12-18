# Reglas 0.7: los Mins con datos de México (ejemplo INEGI)

**Encargo:** item 238 (task_7e81a455f61f). **Decisión de Alan (13-dic):** «usa el dato del inegi y mete las 13 como 0.7 dato de inegi, y recuerda que el usuario puede elegir, por ejemplo nosotros damos este ejemplo. procede».

## Resultado
**GH-P34 (b = 2) con reglas 0.7 pasa la puerta completa**, fijada antes en `protocolo.json → reglas_07`: M4c en la muestra original y en la réplica, CA en las dos, más N1, N4, N5 y N6. No se bajó ningún umbral ni se quitó ninguna prueba, y no hizo falta ninguna variante: es la primera corrida.

| GH-P34 (b = 2), reglas 0.7 | N1 (12 del plan) | N4 | M4c | Umbral M4c | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.973 | 0.779 | 0.714 | 1.00 | 84 | 100 % | 0 | 0.733 (0.618) | [0.062, 0.174] | **sí** |
| Réplica (100 nuevos) | 12 | 1.901 | 0.736 | 0.718 | 1.00 | 76 | 100 % | 0 | 0.797 (0.618) | [0.110, 0.257] | **sí** |

- N1: S1 a S12 pasan en las dos muestras. Las más bajas son S1 (87 % y 93 %) y S7 (87 % y 95 %). F1, con n = 7, no es del plan; su IC toca 0 por el tamaño, como en 0.6.
- Los umbrales de M4c salen de E del 235 sobre el mismo A: 0.714 en la muestra original y 0.718 en la réplica.
- El índice solo da 0.618 en las dos muestras (0.6182 y 0.6175, con conjuntos A distintos; es una coincidencia, ya revisada).
- **Llamadas:** 1,490 a Snap (muestra original) + unas 1,486 (réplica) = **unas 2,976**, con SubQ 2 y SubQ 3. Savant: 0. Nunca se usó la cuenta «SubQ».

## Qué cambió en los Mins (antes y después)
| Qué | 0.6 | 0.7 | Dato |
|---|---|---|---|
| Edad 18-29 / 30-59 / 60+ | 19.9 / 52.1 / 28.0 % | con peso: 29.6 / 57.1 / 13.3 % | Censo 2020: 29.6 / 57.1 / 13.3 % |
| Lugar (CDMX / ciudad grande / ciudad chica / rural) | no existía | 8.3 / 42.2 / 30.0 / 19.6 % | Censo 2020 (dada la edad), dentro de ±2 puntos |
| Hogares de 1 / 2 / 3 / 4 / 5+ personas | 15.5 / 21.5 / 22.2 / 40.9 / 0 % | 18.3 / 22.9 / 20.4 / 12.8 / 25.6 % | ENIGH 2024: 13.7 / 21.7 / 21.2 / 21.0 / 22.4 % |
| Ocupación 18-24: estudia / empleo / hogar | 53.6 / 29.4 / 0 % | 21.4 / 50.7 / 15.6 % | ENIGH 2024: 22.8 / 52.6 / 13.6 % |
| Ocupación 25-59: sin empleo | 8.6 % | 1.8 % | ENIGH 2024: 1.8 % |
| Ocupación 67+: retirado / hogar | 81.1 / 9.0 % | 27.1 / 32.6 % | ENIGH 2024: 27.3 / 31.5 % |
| Ingreso mediano por hogar (MXN de nov-2026) | 19,006 (ENIGH 2022) | 21,776 | ENIGH 2024 × INPC: 21,504 |
| Disponible mediano por hogar | 5,424 | 3,012 | — |
| Hogares con disponible negativo | 1.4 % | 20.7 % (rural 32.4 %, CDMX 16.4 %) | ENIGH 2024: 29 % gasta más que su ingreso monetario |
| Exposición a redes | supuesto: menos dinero → más atención | dato: de 2.0 horas al día (decil I) a 5.8 (decil X) | ENDUTIH 2024 |

Detalle completo, con los deciles por lugar y el margen de cada uno, en `mins/tablas-reglas-0.7.md` (de `medir-07`).

## Las 13 propuestas de REPORTE-238 en 0.7
| # | Propuesta | Cómo entró | Prueba (medir-07 o sensibilidad) |
|---|---|---|---|
| 1 | Lugar | gen `lugar` (clave vida.lugar), según la edad; el hogar se arma dentro del lugar | reparto por lugar = Censo, ±2 puntos: pasa |
| 2 | Peso por edad | `corridas-0.7/peso-edad.json`: la edad de minProfile no se toca | 60+ con peso = 13.3 % (Censo 13.3 %): pasa |
| 3 | Sexo por edad y lugar | p_mujer de la calibración; el sexo sigue sin efecto | «cambiar el sexo no mueve nada»: pasa |
| 4 | Ocupación por lugar × tramo | tabla del lugar; categorías nuevas: patrón y limitación | ver la tabla de arriba |
| 5 | Deciles de 2024 por lugar | ingreso corriente × INPC (1.0894) | error máximo ≤ 1 %: pasa |
| 6 | Margen monetario, sin piso | (monetario − gasto) / corriente, aditivo; puede ser negativo | error ≤ 0.01; 20.7 % de hogares con disponible negativo: pasa |
| 7 | Patrimonio | vivienda, auto, tarjeta y cola de Pareto (α 1.368) en el decil X → colchón → baja el temor al riesgo | vivienda por lugar ±3 puntos; colchón → temor al riesgo: pasan |
| 8 | Hogares grandes | tamaño máximo 8 y menores extra | 25.6 % de 5 o más: pasa |
| 9 | Escolaridad | gen por lugar, ligado en parte a la suerte de ingreso; multiplica el ingreso | secundaria → superior sube el ingreso: pasa |
| 10 | Exposición con datos | ENDUTIH 2024, horas por lugar × estrato × edad en la atención y en las rondas; `sin_dinero` = 0 | decil I → X sube la atención: pasa |
| 11 | Cuidar con dos efectos | quien cuida sin trabajo pagado: +0.15 de tiempo (Alan); con trabajo pagado: −0.10 | las dos, con la salud congelada: pasan |
| 12 | Cobertura por formalidad | formalidad del lugar (52 % en la CDMX, 16 % rural) | rural → CDMX sube el disponible del enfermo grave: pasa |
| 13 | Política | inclinación por barrio, sorteada con la media y la desviación del PREP; nunca por ingreso | media por lugar ±0.03 y |ρ con el ingreso| < 0.1: pasan |

**Exposición: Alan cambió su supuesto.** En 0.5 y 0.6 se suponía «menos dinero → más tiempo en redes». En 0.7 se usa el dato de la ENDUTIH 2024: el estrato alto pasa más horas en internet que el bajo. El parámetro `sin_dinero` queda en 0, y el usuario lo puede volver a encender.

**Se respetaron:** roles de pareja sin leer el sexo, quien cuida (+0.15 de tiempo y +0.05 de energía cuando no tiene trabajo pagado) e INEGI como fuente. Las versiones 0.2 a 0.6 quedaron intactas: los sha256 de `--sin-red` de 0.2, 0.3 y 0.6 son los mismos de antes.

## Los datos de país son configurables
- **Archivo de calibración separado:** `mins/datos-pais/mx-inegi-2024/calibracion.json` (formato `calibracion-1`), generado por `mins/scripts/calibracion-mx.mjs` desde 13 tablas de `datos/mexico/tablas`, con el sha256 de cada una.
- **México es el ejemplo**, no algo fijo: el código solo lee el archivo indicado en `reglas-0.7.json → calibracion.archivo`.
- **Cómo cambiarlo:** `mins/GUIA-calibracion.md` explica qué tablas pide, en qué forma y los pasos.

**Qué queda débil:**
- **Margen justo de M4c en la réplica:** 0.736 frente a 0.718 (+0.018). En m3, el valor del mensaje (0.710) queda por debajo de su umbral (0.718); la puerta se mide con la media de los 3 mensajes.
- **Menos Mins a los que les alcanza Bolsillo:** con el margen negativo, |A| baja de 95 a 84 en la muestra original y de 97 a 76 en la réplica. Sigue arriba de 60. En la réplica, el índice pone en su mitad alta a 12.5 % de los bloqueados (discordancia; sin puerta).
- **Efectos de arranque, sin calibrar:**
  - las categorías nuevas de ocupación (patrón ×1.5 de ingreso, limitación ×0.45);
  - la escolaridad (superior ×1.6, posgrado ×2.8);
  - el colchón del patrimonio;
  - la doble jornada (−0.10 de tiempo);
  - el peso de la exposición (0.5);
  - las probabilidades de los menores extra.
  Los datos dicen cuántos hay de cada cosa, pero no cuánto pesa en una decisión.
- **Supuestos de mapeo:**
  - el estrato de la vivienda de la ENDUTIH se asignó por decil (I-II bajo … X alto);
  - el INPC de agosto de 2024 (136.013) viene de REPORTE-238;
  - las celdas de la ENDUTIH con menos de 30 casos usan el valor nacional.
- **Hogares:**
  - hay pocos de 4 personas (12.8 % contra 21 %) y de más de 1 persona (18.3 % contra 13.7 %);
  - los de 5 o más se pasan un poco (25.6 % contra 22.4 %).
- **Negativos y atención:**
  - los hogares con disponible negativo (20.7 %) quedan debajo del 29 % de la ENIGH, porque las transferencias y el rol los mueven después de calibrar;
  - la atención media casi no cambia de decil (de 0.38 a 0.41): las horas suben, pero lo compensan otros términos (la prueba Min por Min sí pasa).
- **Siguen abiertos, sin cambios:** la definición del disponible y N10a. En 0.7, N10a cumple en Bolsillo, pero con 6 y 3 jóvenes con apoyo no significa nada.
- **El sexo sigue sin efecto:** la ocupación no lo lee (opción «a»), así que los Mins no reproducen la brecha de ocupación ni de ingreso entre mujeres y hombres.
- **Forma oficial:** sigue siendo GH-P34 con reglas 0.6, y el harness sigue usando 0.6 por defecto. Adoptar 0.7 como reglas oficiales lo decide Alan.

## Cómo reproducir
```
node mins/scripts/calibracion-mx.mjs
node mins/harness.mjs --reglas 0.7
MINS_REGLAS=0.7 node mins/scripts/medir-07.mjs
MINS_REGLAS=0.7 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs           (y con MINS_MUESTRA=replica)
node mins/scripts/concordancia-a.mjs mins/corridas-0.7 [--replica] --formas=P34-b2
```
Todo corre desde la caché, sin red. Las dos corridas sin red dan los mismos archivos (N5).
