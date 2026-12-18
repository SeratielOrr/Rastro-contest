# Reporte reglas 0.5 · puerta con M4c para tres formas

**Qué es 0.5:**
- Las reglas 0.4 (roles de pareja e ingreso por decil de la ENIGH 2022) más:
  - el margen calibrado con el gasto por decil de la ENIGH 2022;
  - los ingresos llevados a pesos de noviembre de 2026 con el INPC (factor 1.1969);
  - las decisiones de Alan del 13-dic: quien cuida con tiempo +0.15 y energía mental +0.05 (supuesto declarado), pruebas de rol con la salud congelada, M4c como medida de M4, reporte visible de quién no puede pagar y el eje de exposición (supuesto declarado, con la edad anclada a la ENDUTIH 2023).
- Archivos: `mins/reglas-0.5.json` y `mins/datos-pais/`.

**Puerta** (`protocolo.json → M4c`, fijada antes de calcularla). Los mismos 100 Mins de la muestra del 235, sin muestra de jóvenes. Criterios:
- N1: 12 de 12 pruebas del plan.
- N4 ≥ 1.7902.
- M4c ≥ E del 235 sobre A − 0.10, con K = 1.00 y |A| ≥ 60.
- N5: 100 %.
- N6: 0.

| Forma | N1 (de 12) | N4 | M4c (IC95 por mensaje) | Umbral M4c | K | Mínimo de A | N6 | M4-hogar (referencia) | ¿Pasa? |
|---|---:|---:|---|---:|---:|---:|---:|---:|---|
| GH-P34 (b = 2) | 12 | 1.963 | **0.765** (0.65–0.838, 0.67–0.851, 0.647–0.849) | 0.705 | 1.00 | 95 | 0 | 0.788 | **sí** |
| F + R (b = 0) | 12 | 1.963 | **0.404** (0.205–0.565, 0.215–0.566, 0.2–0.568) | 0.705 | 1.00 | 95 | 0 | 0.469 | no (M4c) |
| FI (índice como base, b = 2) | 12 | 1.963 | **0.826** (0.725–0.887, 0.72–0.888, 0.723–0.888) | 0.705 | 1.00 | 95 | 0 | 0.842 | **sí** |

## Lectura
- **GH-P34 y FI pasan; F + R no**, porque su M4c (0.404) queda debajo del umbral. N1, N4 y N6 pasan en las tres. N5 es 100 % por construcción (caché y sorteo fijos).
- **El umbral** es la media de E del 235 sobre el mismo conjunto A menos 0.10: E da 0.799, 0.804 y 0.813, y el umbral queda en 0.705. Es menor que el 0.772 de antes porque E sobre A tiene un ρ menor.
- **FI supera a GH-P34** (0.826 frente a 0.765), igual que en 0.3. El aporte de Snap a la intención sigue sin demostrarse. La reacción visible es de Snap en las tres formas, por eso N4 es igual.
- **Con el dinero de 0.5,** a 95 de los 100 les alcanza Bolsillo; K = 1.00 (el candado se respeta) y la discordancia es 0.
- **Advertencia:** en 0.3 la muestra original pasaba y la réplica con 100 Mins nuevos no. En 0.5 no hay réplica (pediría unas 1,500 llamadas).
- **No se elige forma:** lo decide Alan.

## Réplica, medida independiente del índice y jóvenes (task_25bd63fdf007)
| Forma (réplica, 0.5) | N1 (de 12) | N4 | M4c (IC95 por mensaje) | Umbral | K | |A| | N6 | ¿Pasa? |
|---|---:|---:|---|---:|---:|---:|---:|---|
| GH-P34 (b = 2) | 11 (S11: 95 %, IC [−0.018, 0.041]) | 1.92 | 0.704 (0.54–0.77, 0.61–0.82, 0.52–0.77) | 0.772 | 1.00 | 97 | 0 | **no** |
| F + R (b = 0) | 12 | 1.92 | 0.239 (0.01–0.43) | 0.772 | 1.00 | 97 | 0 | **no** |
| FI (b = 2) | 12 | 1.92 | **0.808** (0.68–0.87) | 0.772 | 1.00 | 97 | 0 | **sí** |

| Forma (muestra original, 0.5) | M4c (contra el índice) | **CA** (contra la forma A del 235, IC95) | Acuerdo de reacción con A |
|---|---:|---:|---:|
| GH-P34 (b = 2) | 0.765 | **0.762** (0.698–0.806) | 0.32 |
| F + R (b = 0) | 0.404 | 0.483 (0.396–0.563) | 0.32 |
| FI (b = 2) | 0.826 | 0.658 (0.582–0.716) | 0.32 |
| *El índice del 235 por sí solo* | — | *0.632* | — |

- **Réplica de 0.5 (100 Mins nuevos, todo congelado):**
  - FI pasa: M4c 0.808 frente a 0.772. GH-P34 no pasa: M4c 0.704 y S11 con el IC tocando 0. F + R tampoco pasa (0.239).
  - El umbral queda en 0.772 porque E del 235 no existe para estos Mins, como estaba fijado.
- **El límite, dicho con honestidad:** FI usa el índice del 235 como nivel de base de la intención, y M4c compara la intención contra ese mismo índice (más los términos del hogar). Su ventaja en M4c puede ser circular: en parte se compara consigo mismo. Lo advirtió el revisor (§2), y por eso FI «pasa» en las dos muestras.
- **La medida independiente (CA)** se fijó antes de calcularla y compara contra la lectura de Savant un Min por llamada (forma A del 235), que no pasa por el índice:
  - **GH-P34 supera a FI** por 0.104 (IC95 de la diferencia, de −0.14 a −0.07, en contra de FI).
  - Según la regla fijada, **la ventaja de FI en M4c se considera circular.**
  - Con una referencia que no es el índice, la parte de Snap en la intención sí acerca el orden de los Mins al de una lectura cualitativa (0.762 contra 0.632 del índice solo y 0.483 de la fórmula sola).
- **Límites de CA:**
  - A no es la verdad: es otro modelo (Savant) leyendo la misma ficha. Que Snap y Savant coincidan puede deberse a que los dos son LLM que leen los mismos campos.
  - CA solo existe en la muestra original: en la réplica no hay A, y correrla pediría 300 llamadas a Savant.
  - El acuerdo de reacción es igual en las tres formas (0.32), porque la reacción es de Snap en todas.
- **No se elige forma:** lo decide Alan. Las dos medidas dan órdenes distintos: con M4c, FI > GH-P34 > F + R; con CA, GH-P34 > FI > F + R.
- **Jóvenes en 0.5** (430, 86 por estrato, GH-P34): **F1 pasa** (177 cambian, 0 al revés, efecto 0.003). **N10a no cumple:** en el servicio de 399 MXN da −0.084 (IC [−0.174, −0.007]: con apoyo, menos intención), y en Bolsillo +0.004 (IC [−0.096, 0.096]). En 0.4 sí cumplía; con el dinero de 0.5 a casi todos les alcanza y el apoyo deja de marcar la diferencia. En 0.5 hay 99 jóvenes con apoyo y 331 sin apoyo; en 0.4 eran 169 y 261.

Reproducir: réplica con `MINS_MUESTRA=replica` (mismas variables de entorno de abajo); CA con `node mins/scripts/concordancia-a.mjs mins/corridas-0.5` → `mins/corridas-0.5/fase-3/concordancia-A.json`; jóvenes con `MINS_JOV=86 MINS_B=2`.

## Bucle autónomo: reglas 0.6 y la forma que cumple las tres cosas
Meta fijada antes (bitácora, «Bucle autónomo»):
1. Puerta con M4c en la muestra original.
2. La misma puerta en la réplica, con E del 235 corrida sobre esos Mins.
3. CA mejor que el índice solo por ≥ 0.05, con IC > 0, en las dos muestras.

Para tener E y CA en la réplica se corrieron las formas A y E del 235 sobre ella (300 llamadas a Savant y 300 a Snap).

| GH-P34 (b = 2), reglas 0.6 | N1 (12 del plan) | N4 | M4c | Umbral M4c | K | |A| | N5 | N6 | CA (índice solo) | CA − índice (IC95) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Muestra original | 12 | 1.963 | 0.765 | 0.705 | 1.00 | 95 | 100 % | 0 | 0.762 (0.632) | +0.13 [0.091, 0.174] |
| Réplica (100 nuevos) | 12 | 1.917 | 0.704 | 0.678 | 1.00 | 97 | 100 % | 0 | 0.752 (0.574) | +0.18 [0.114, 0.248] |

**GH-P34 con reglas 0.6 cumple las tres cosas de la meta** (puerta con M4c en la muestra original, la misma puerta en la réplica, y CA mejor que el índice con IC > 0 en las dos muestras).

Advertencias para Alan, sin quitarle validez al resultado:
- **El cambio de 0.5 a 0.6 es uno solo:** el candado de dinero ya no bloquea ofertas gratis. Arregla S11 en la réplica (un defecto de la fórmula) y no mueve nada en la muestra original.
- **M4c en la réplica pasa por 0.026** (0.704 frente a 0.678), y el IC95 de cada mensaje incluye su umbral (por ejemplo, m1: 0.536–0.772 frente a 0.652). Es un paso justo.
- **El umbral de la réplica es más bajo (0.678)** porque E del 235 sobre esos Mins da menos; quedó fijado así antes.
- **CA es la parte más firme:** GH-P34 ordena a los Mins como la lectura de Savant mejor que la suma del índice, en las dos muestras y con IC lejos de 0. Esta es la evidencia de que Snap aporta a la intención algo que el índice no da.
- **CA compara contra otro LLM** (Savant), no contra personas reales.
- **FI** (el índice como base) pasa M4c pero no CA en ninguna muestra. **F + R** no pasa M4c.
- **No se eligió forma:** la decisión es de Alan. Este es el único candidato que cumple las tres cosas.

Reproducir: `node mins/harness.mjs --reglas 0.6`. Luego `MINS_REGLAS=0.6 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs`, igual con `MINS_MUESTRA=replica`, y `node mins/scripts/concordancia-a.mjs mins/corridas-0.6 [--replica] --formas=P34-b2`.

## Quién no puede pagar (`tablas-reglas-0.5.md` §5)
En Bolsillo (149 MXN), no le alcanza a:
- Estrato 1: 27 %. Estrato 2: 5 %. Estratos 3 a 5: casi nadie.
- Por barrio: del 4 % al 12 %.
- Los tres segmentos: 6 %.

En el curso de 1,500 MXN, no le alcanza a:
- Estrato 1: 91 %. Estrato 2: 48 %.

## Cómo reproducir
- **Sin red:** `MINS_REGLAS=0.5 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0` y luego:
  - GH-P34: `MINS_B=2`.
  - F + R: `MINS_B=0`.
  - FI: `MINS_B=2 MINS_BASE=indice`.
  - En cada caso: `node mins/scripts/fase3-reglas03.mjs`.
- **Salidas:** `mins/corridas-0.5/fase-3/numeros-fase-3-reglas-0.3-{P34-b2,P34-b0,FI-P34-b2}.json`. El prefijo «0.3» del nombre viene del script; las reglas son 0.5, como dice el campo `reglas`.
- **Llamadas:** Snap 1,490 (autorizadas 2,158, [internal message]). Savant 0.

## Fallas y mejoras
- **Falla:** el turno anterior terminó con el commit y el worker_done de la puerta en segundo plano; quedaron sin hacer. Esta corrida los rehízo desde la caché, sin llamadas nuevas.
- **Falla:** el nombre de los archivos de la fase 3 lleva «reglas-0.3» aunque las reglas sean 0.4 o 0.5. **Mejora:** usar `R.version` en el nombre.
- **Pendiente:**
  - Forma A del 235 para la réplica (300 llamadas a Savant), para tener CA también ahí.
  - Que Alan elija la forma.
  - El juez a ciegas sobre `mins/ciegas-v3`.
