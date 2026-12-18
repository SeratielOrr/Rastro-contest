# Decisión: forma oficial de decidir de los Mins

**Vigente desde el 13-dic-2026 (tercera decisión del día):** **GH-P34 (b = 2) con reglas 0.8** (`mins/reglas-0.8.json`, con datos de país de `mins/datos-pais/mx-inegi-2024/calibracion.json`).
**Decide:** Alan, en el item 238: «Sí, adoptar la 0.8 y seguir afinando».
**Reemplaza a:** GH-P34 (b = 2) con reglas 0.7 (decisión anterior, más abajo, como historia).

## Qué cambia frente a 0.7 (detalle en `mins/REPORTE-reglas-0.8.md`)
- **La forma es la misma.**
- **Salario mínimo:** el del DOF de 2026 (315.04 diarios en general y 440.87 en la frontera norte) es el piso de ingreso de los empleados formales.
- **Los más ricos:** una cola de Pareto (α 1.571, WID) para el 1 % de arriba, porque la ENIGH no los capta.
- **Efectos calibrados con la ENIGH 2024:**
  - El patrón gana 0.80 veces lo que un empleado, ya no 1.5.
  - La limitación para trabajar multiplica el ingreso por 0.20.
  - La escolaridad usa las medianas de la ENIGH.
  - La doble jornada quita 0.03 de tiempo.
- **Exposición a redes:** peso 1.
- **Hogares y hogares en negativo:** calibrados contra la ENIGH.
- **Se respetan las decisiones de Alan:** roles de pareja sin leer el sexo, el supuesto de quien cuida e INEGI como fuente.

## Números de la puerta (`protocolo.json → reglas_08`)
| | Muestra original (100) | Réplica (100 nuevos) |
|---|---:|---:|
| N1, las 12 pruebas del plan | 12 de 12 | 12 de 12 |
| N4, variedad de reacciones (≥ 1.7902) | 1.975 | 1.923 |
| M4c (umbral) | **0.741** (0.687) | **0.675** (0.654) |
| K, el candado se respeta | 1.00 | 1.00 |
| \|A\|, Mins a los que les alcanza Bolsillo | 85 | 74 |
| N5, repetible / N6, bajan al rebajar el precio | 100 % / 0 | 100 % / 0 |
| CA (índice solo) | **0.744** (0.626) | **0.794** (0.608) |
| CA − índice, IC95 | [0.060, 0.192] | [0.114, 0.242] |

## Advertencias (van con la decisión)
1. **Margen de la réplica de solo +0.021.** En m3, el valor del mensaje (0.646) queda por debajo de su umbral (0.653).
2. **Hogares con disponible negativo:** 23.3 %, contra 29.1 % de la ENIGH.
3. **Los más ricos:** el 1 % de arriba se lleva 12.8 % del ingreso; la meta era al menos 15 % (WID 25.6 %).
4. **Hogares de 3 personas:** 3.2 puntos arriba de la ENIGH.
5. **«Por su cuenta»** gana 1.1 veces lo de un empleado en las reglas, cuando la ENIGH da 0.48.
6. **Sin dato del INEGI:** el colchón del patrimonio y el peso de la exposición.
7. **CA se mide contra Savant, no contra personas.**

## Cómo se usa
- **`node mins/harness.mjs`:** usa 0.8 por defecto, con la etapa `decision_oficial`.
- **Versiones anteriores:** `--reglas 0.2` a `0.7` siguen disponibles.
- **Correr la forma oficial a mano:** `MINS_REGLAS=0.8 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_B=2 node mins/scripts/fase3-reglas03.mjs`.

---

# Historia: decisión anterior (13-dic-2026, item 238): GH-P34 con reglas 0.7

**Vigente desde el 13-dic-2026 (segunda decisión del día):** **GH-P34 (b = 2) con reglas 0.7** (`mins/reglas-0.7.json`, con datos de país de `mins/datos-pais/mx-inegi-2024/calibracion.json`).
**Decide:** Alan, en el item 238: «sí adopta la 0.7».
**Reemplaza a:** GH-P34 (b = 2) con reglas 0.6 (decisión del item 236, más abajo, como historia).

## Qué cambia frente a 0.6
- **La forma es la misma.**
  - Reacción de Snap con la ficha P4; intención = σ(logit(fórmula) + 2 · logit(Snap con P3)).
  - El candado aplica solo cuando la propuesta tiene precio.
- **Cambian las reglas:** entran las 13 propuestas de `mins/investigacion-mexico/REPORTE-238.md`.
  - Lugar, peso por edad, sexo por edad y lugar, ocupación por lugar.
  - Deciles de la ENIGH 2024 × INPC y margen monetario sin piso.
  - Patrimonio, hogares de hasta 8 personas, escolaridad.
  - Exposición con la ENDUTIH 2024 (`sin_dinero` = 0, porque Alan cambió su supuesto).
  - Doble jornada, cobertura por formalidad e inclinación política por barrio.
  - Detalle en `mins/REPORTE-reglas-0.7.md`.
- **Los datos de país son configurables.** México con INEGI es el ejemplo; para otro país o fuente, ver `mins/GUIA-calibracion.md`.
- **Se respetan las decisiones de Alan:**
  - Roles de pareja sin leer el sexo.
  - Quien cuida sin trabajo pagado: +0.15 de tiempo y +0.05 de energía.
  - INEGI como fuente.

## Números de la puerta (`protocolo.json → reglas_07`, fijada antes de correr)
| | Muestra original (100) | Réplica (100 nuevos, semilla 236) |
|---|---:|---:|
| N1, las 12 pruebas del plan | 12 de 12 | 12 de 12 |
| N4, variedad de reacciones (≥ 1.7902) | 1.973 | 1.901 |
| M4c (umbral = E del 235 sobre A − 0.10) | **0.779** (0.714) | **0.736** (0.718) |
| K, el candado se respeta | 1.00 | 1.00 |
| \|A\|, Mins a los que les alcanza Bolsillo | 84 | 76 |
| N5, repetible | 100 % | 100 % |
| N6, bajan al rebajar el precio | 0 | 0 |
| CA, concordancia con la forma A del 235 (índice solo) | **0.733** (0.618) | **0.797** (0.618) |
| CA − índice, IC95 | [0.062, 0.174] | [0.110, 0.257] |

## Advertencias (van con la decisión)
1. **Margen de la réplica de solo +0.018.**
   - M4c da 0.736 contra un umbral de 0.718.
   - En m3, el valor del mensaje (0.710) queda por debajo de su propio umbral (0.718); la puerta se mide con la media de los 3 mensajes.
   - Con otra muestra podría no pasar.
2. **Los efectos nuevos son de arranque y no están calibrados:** patrón (×1.5 de ingreso), limitación (×0.45), escolaridad (superior ×1.6, posgrado ×2.8), colchón del patrimonio, doble jornada (−0.10 de tiempo) y peso de la exposición (0.5).
   - Los datos dicen cuántos Mins hay de cada cosa, pero no cuánto pesa cada una en una decisión.
3. **Pocos hogares de 4 personas:** 12.8 %, cuando la ENIGH 2024 da 21 %.
   - Además, los hogares con disponible negativo (20.7 %) quedan debajo del 29 % de la ENIGH.
4. **CA se mide contra Savant, no contra personas** (sigue vigente de 0.6).

## Qué queda abierto (no se cambió)
- **Cómo definir el disponible.**
- **N10a:** en 0.7 los grupos con apoyo son muy chicos (6 y 3 jóvenes).
- **El sexo sigue sin efecto en la ocupación** (opción «a» de REPORTE-238). Por eso los Mins no reproducen la brecha entre mujeres y hombres.
- **El juez a ciegas (modelo):** lo lanza the coordinator.

## Cómo se usa
- **`node mins/harness.mjs`:** por defecto usa las reglas 0.7. La etapa `decision_oficial` escribe las decisiones GH-P34 de la muestra desde la caché.
- **Versiones anteriores, siguen disponibles:**
  - `--reglas 0.2|0.3|0.4|0.5|0.6`.
  - `MINS_B=0` es la forma F + R; `MINS_BASE=indice` es la forma FI.
- **Correr la forma oficial a mano:** `MINS_REGLAS=0.7 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_B=2 node mins/scripts/fase3-reglas03.mjs`.
  - Para la réplica, agregar `MINS_MUESTRA=replica`.
  - Si faltan respuestas en la caché, agregar `--red`.

---

## Historia: decisión anterior (13-dic-2026, item 236): GH-P34 con reglas 0.6


**Fecha:** 13-dic-2026.
**Decide:** Alan, en el item 236: «Sí, adoptarlo ya».
**Forma oficial:** **GH-P34 (b = 2) con reglas 0.6** (`mins/reglas-0.6.json`).

### Qué es
- **Reacción visible:** la da Snap, con la ficha P4. Es la ficha P1 del Min, sin la tarjeta de la fórmula, con «inclinación a criticar», «le alcanza el dinero: sí/no» y la línea HOGAR (rol en la casa y quién decide las compras).
- **Intención:** σ(logit(fórmula) + 2 · logit(Snap)), donde Snap lee la ficha P3 (P4 sin la inclinación a criticar) en el estado base del Min.
- **Candado de la fórmula:** si la propuesta pide dinero y no le alcanza, la intención es 0. Desde 0.6 el candado no bloquea ofertas gratis.
- **Reglas 0.6:** 0.5 (familias, roles de pareja, ingreso y margen calibrados con la ENIGH 2022 a pesos de noviembre de 2026, quien cuida con tiempo +0.15 y energía mental +0.05, eje de exposición) más el candado que solo aplica con precio.

### Números de la puerta (meta fijada antes, `BITACORA-bucle.md`, «Bucle autónomo»)
| | Muestra original (100) | Réplica (100 nuevos, semilla 236) |
|---|---:|---:|
| N1, las 12 pruebas del plan | 12 de 12 | 12 de 12 |
| N4, variedad de reacciones (≥ 1.7902) | 1.963 | 1.917 |
| M4c (umbral = E del 235 sobre A − 0.10) | **0.765** (0.705) | **0.704** (0.678) |
| K, el candado se respeta | 1.00 | 1.00 |
| |A|, Mins a los que les alcanza Bolsillo | 95 | 97 |
| N5, repetible | 100 % | 100 % |
| N6, bajan al rebajar el precio | 0 | 0 |
| CA, concordancia con la forma A del 235 (índice solo) | **0.762** (0.632) | **0.752** (0.574) |
| CA − índice, IC95 | +0.13 [0.091, 0.174] | +0.18 [0.114, 0.248] |

### Advertencias (van con la decisión)
1. **Margen justo en la réplica.** M4c pasa por 0.026 (0.704 frente a 0.678), y el IC95 de cada mensaje incluye su umbral (por ejemplo, m1: 0.536–0.772 frente a 0.652). Con otra muestra podría quedar debajo.
2. **CA se mide contra Savant, no contra personas.** CA compara con la lectura de otro modelo (Savant, un Min por llamada) sobre la misma ficha. Muestra que Snap aporta a la intención algo que el índice no da, pero no que acierte con personas reales.

### Qué queda abierto (no se cambió)
- **Cómo definir el disponible:** 0.5 y 0.6 lo sobrestiman, porque el ingreso de la ENIGH incluye el alquiler imputado y el ingreso no monetario.
- **N10a:** con el dinero de 0.5 y 0.6 se invierte por un efecto de selección (diagnóstico en `BITACORA-bucle.md`). F1 sigue pasando.
- **El juez a ciegas (modelo) sobre `mins/ciegas-v3`:** lo lanza the coordinator.

### Cómo se usa
- `node mins/harness.mjs`: por defecto, reglas 0.6 y las etapas locales. Con la etapa `decision_oficial` escribe las decisiones GH-P34 de la muestra desde la caché.
- Las otras formas y versiones siguen disponibles: `--reglas 0.2|0.3|0.4|0.5`; `MINS_B=0` es F + R; `MINS_BASE=indice` es FI; `MINS_P03` es la plantilla.
- Para correr la forma oficial a mano: `MINS_REGLAS=0.6 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_B=2 node mins/scripts/fase3-reglas03.mjs`. Agregar `MINS_MUESTRA=replica` para la réplica, o `--red` si faltan respuestas en la caché.
