# Protocolo 235-v2: un solo esquema para comparar formas de preguntar a los Mins

La versión legible por máquina está en `protocolo.json`. Si los dos archivos no coinciden, manda el JSON.

**Idea en una línea:** todo queda fijo menos un factor. Cada respuesta se traduce a un mismo registro por Min, y cada métrica se compara contra el ruido de repetir la misma condición.

---

## 1. Factores

### Lo que cambia entre condiciones

| Factor | Niveles |
|---|---|
| **Modelo que decide** | Savant 1.4 · Snap 1.3 |
| **Mins por llamada** | 1 · 10 · 100 (solo Savant, porque Snap recibe un estado por llamada) |
| **Fenotipo antes de decidir** | no · sí (la decisión ve solo el fenotipo, no la ficha) |
| **Texto (`reason`)** | en la misma llamada · Savant aparte, después de decidir · ninguno |

### Lo que queda fijo

| Qué | Valor |
|---|---|
| Muestra | `muestra.json`: 100 Mins (40 fest, 40 foto, 20 org), semilla 235 |
| Ficha | el campo `ficha` de cada Min, el mismo texto en todas las condiciones |
| Mensajes | los 3 de `mensajes.json` (m1_hb17, m2_anuncioA, m3_a22), con la misma campaña |
| Vía | **API directa de SubQ para todo**, sin `opencode run` |
| Instrucciones | un **prompt de sistema exacto y común** para A, B y C, otro para la razón de D, y un **bloque de contexto común** (oferta y mensaje) que usan también los estados de Snap. Los textos exactos están en `protocolo.json → prompts`. |
| Formato | el mismo JSON de 6 campos, con salida estructurada `json_schema strict` y la misma validación del receptor |
| Savant | `temperature 1`, `reasoning_effort low`, `seed = 235000 + 100·corrida + intento`, `max_tokens = 3000 + 500·n` |
| Snap | sin parámetros de muestreo (es determinista) y las mismas 4 preguntas para D y E |
| Muestreo de Snap | con semilla y la misma regla para `reaction`, `would_share` y `sentiment` |
| Corridas | 2 por condición y mensaje |
| Reintentos | máximo 2, con la misma regla para todos |
| Cola | una sola cola con todas las condiciones mezcladas, para que la hora y la cuenta no se confundan con la condición |

**Por qué `reasoning_effort low`.** Lo que importa es fijarlo. `low` es más barato y rápido. Si con `low` B falla por truncamiento, se sube para **todas** las condiciones, no solo para B.

**Por qué el `seed` cambia con el intento.** Si SubQ respeta la semilla, repetir con la misma devolvería la misma respuesta fallida.

---

## 2. Matriz de condiciones

| | Decide | Mins por llamada | Fenotipo | Texto | Llamadas |
|---|---|---|---|---|---|
| **A** | Savant | 1 | no | en la misma llamada | 600 |
| **B** | Savant | 100 | no | en la misma llamada | 6 **+ 3** |
| **C** | Savant | 10 | no | en la misma llamada | 60 **+ 30** |
| **D** | Snap (fenotipo → decisión) | 1 | sí | Savant aparte | 600 Snap + 600 Savant (+200 fenotipos ya hechos) |
| **E** | Snap | 1 | no | ninguno | 600 Snap |

**+3 y +30 (corrida 3, nueva).** Hoy la corrida 2 de B y de C cambia a la vez el orden y la tirada, así que no se puede separar el efecto del orden del ruido. La corrida 3 repite el orden o los grupos de la corrida 1. Así:

- r1 contra r3 da el ruido puro;
- r1 contra r2 da el ruido más el efecto del orden.

Cuesta 33 llamadas. Solo se usa en la métrica de posición (M6).

**Orden de B y grupos de C.** Ahora las dos corridas se mezclan con semilla (`B1:`, `B2:`, `C1:`, `C2:`). Hoy la corrida 1 usa el orden de `muestra.json`, que está **ordenado por segmento**. Con eso, la posición en B se confunde con el segmento, y en C los grupos de la corrida 1 salen de un solo segmento.

### Qué compara cada par

```
          lote             modelo (+texto)         fenotipo
   B ←──────── A ──────────────→ E ←──────────────── D
   C ←────────┘
```

| Comparación | Factor que cambia | ¿Un solo factor? |
|---|---|---|
| **A–C** | 1 contra 10 Mins por llamada | sí |
| **A–B** | 1 contra 100 Mins por llamada | sí |
| **A–E** | modelo | **no**: también cambia el texto, porque A escribe la razón al decidir y E no |
| **D–E** | fenotipo antes de decidir | sí, comparando solo decisiones |
| B–C, A–D, B–E, C–E, B–D, C–D | dos o más factores | se reportan como descripción, sin conclusión |

### Condiciones que faltan a propósito

| Condición | Por qué no se corre |
|---|---|
| Snap en lotes | Snap recibe un estado por llamada. Meter 10 Mins en un estado cambiaría la tarea y no sería un lote equivalente. |
| Savant sin razón | Separaría modelo de texto en A–E, pero cuesta 600 llamadas y no es un uso previsto en Rastro. La confusión queda dicha. |
| Savant con fenotipo | Completaría una tabla 2×2 de modelo y fenotipo, pero no se pidió y no responde la pregunta de Alan. |

---

## 3. Esquema común

Hay dos tablas. Ninguna inventa datos: **si un modelo no produce un campo, ese campo queda en `null`.**

### `registros.jsonl`: una fila por condición, mensaje, corrida y Min

| Campo | Savant (A, B, C) | Snap (D, E) |
|---|---|---|
| `reaction` | generada | **muestreada** de `p_reaction` con semilla |
| `reaction_origen` | `generada` | `muestreada` |
| `p_reaction`, `reaction_moda` | null | probabilidades de Snap y su máximo |
| `would_share` | generado | `u < p_would_share` |
| `p_would_share` | null | `noul` de Snap |
| `sentiment` | generado | muestreado de `p_sentiment` (las claves 0–4 se convierten en −2…2) |
| `p_sentiment`, `sentiment_esperado` | null | de Snap |
| `intent` | generado | `noul` de la pregunta de intención |
| `reason` | generado | D: de Savant aparte. E: null |
| `posicion`, `n_en_llamada` | posición en la llamada en B y C | null y 1 |
| `estado_decision`, `estado_texto` | ok, fallo_llamada, faltante o invalido | igual. En D, si falla la razón, **la decisión se conserva** |
| `llamada_id`, `segmento`, `u_muestreo` | | |

**Semilla de muestreo:** `u(campo) = sha256("235|campo|condición|mensaje|corrida|min_id")`, de 52 bits sobre 2^52. La condición entra en la semilla, así que D y E son tiradas independientes, igual que dos llamadas de Savant.

**Cambios frente a hoy:**
- `would_share` de Snap ya no se decide con un corte en 0.5, sino con una muestra, igual que la reacción.
- `sentiment` de Snap ya no se redondea: también se muestrea.

### `llamadas.jsonl`: una fila por llamada

Guarda los tokens, el tiempo, la cuenta (solo la etiqueta), la semilla, los hashes de los prompts, los intentos y el `finish_reason`. Los tokens **no se reparten entre Mins**, porque sería inventar. Las cifras por Min se calculan dividiendo la suma entre los Mins esperados.

---

## 4. Métricas

**Regla general.**
- La unidad es el Min.
- El bootstrap remuestrea los 100 Mins, con todos sus mensajes y corridas: 2000 remuestreos con semilla 235.
- Solo las 4 comparaciones primarias llevan conclusión, con la corrección de Holm dentro de cada métrica.

**Veredicto.**
- **Diferencia real:** p de Holm < 0.05 **y** el efecto llega al umbral práctico.
- **Diferencia pequeña:** solo se cumple lo primero.
- **No distinguible del ruido:** no se cumple lo primero.

| # | Métrica | Fórmula (resumen; la completa está en el JSON) | Umbral práctico | Lo que alcanza a detectar con n = 100 |
|---|---|---|---|---|
| M1 | **Reparto de reacciones** | π(k) por condición, mensaje y corrida. TVD = ½ Σ\|π_f − π_g\|. **Δ = TVD entre condiciones − media de la TVD entre r1 y r2 de cada una.** Se compara corrida contra corrida (n = 100 por lado), para que el tamaño de muestra sea igual en los dos lados. | 0.10 | ≈ 0.08–0.10 |
| M2 | **Coincidencia por Min** | acuerdo = % de Mins con la misma reacción; también κ, \|Δintent\|, \|Δsentiment\| y acuerdo en `would_share`. **Δ = acuerdo entre condiciones − media del acuerdo r1–r2 de cada una.** En Snap se reporta además el acuerdo esperado exacto Σ p·q. | 0.10 de acuerdo · 0.05 de intent · 0.20 de sentiment | ≈ 0.12 (0.15 con Holm) |
| M3 | **Diversidad** | entropía de reacciones con corrección de Miller–Madow, peso de la reacción más común, σ de sentiment y σ de intent. Con texto (A–D): % de razones distintas, % de inicios distintos de 4 palabras y Jaccard medio entre razones. | 0.15 bits · 0.10 de moda · 0.03 de Jaccard | ≈ 0.12–0.15 bits |
| M4 | **Consistencia con la ficha** | índice fijado antes de ver datos: `s = match + readiness + apertura − escepticismo − 0.5·price_sensitivity`. ρ = Spearman(s, intent), promediado sobre mensajes y corridas. También se cuentan los 6 signos esperados por rasgo. | Δρ 0.10 | ≈ 0.10–0.12 |
| M5 | **Calibración** (solo D y E) | Brier, log-loss y ECE de las probabilidades de Snap contra la reacción observada en A. **BSS = 1 − Brier / Brier con el reparto de A.** Para `would_share`, Brier binario. | BSS 0.05 | IC del BSS |
| M6 | **Posición** (B y C) | Spearman(posición relativa, intent, sentiment o largo de la razón) por llamada; TVD entre el primer y el último tercio; orden puro = acuerdo r1–r3 − acuerdo r1–r2. Se prueba con 10 000 permutaciones de la posición dentro de cada llamada. | ρ 0.10 · acuerdo 0.10 | ρ > 0.197 en una llamada, ≈ 0.08 al juntar 600 |
| M7 | **Fallos de formato** | por Min: 1 − válidos / esperados, por tipo. Por llamada: % con reintento, % con fallo final y % truncadas. Fisher exacto entre A y C; **B queda solo como descripción, porque son 6 llamadas.** | 2 puntos | — |
| M8 | **Tokens, tiempo y costo** | tokens de prompt, en caché, de salida y de razonamiento (este ya va dentro de la salida y no se suma dos veces). Mediana y p95 de segundos por llamada; segundos por Min; tiempo de pared. **USD = (0.10·entrada sin caché + 0.01·caché + 0.50·salida) / 1 M.** El costo de Snap queda ausente porque no tiene tarifa documentada. | razón ≥ 1.5 | descriptivo |

**Cómo leer las métricas.**
- **M2:** si una condición tiene mucho ruido, como E, cuyas probabilidades son planas, un Δ negativo puede venir de que decide con otra nitidez y no de que decida otra cosa. Se lee junto con M3.
- **M4:** más alto no siempre es mejor; un valor muy alto también puede indicar Mins mecánicos. Mide fidelidad a la ficha, no realismo.
- **M5:** no es calibración contra personas. Mide si Snap anticipa lo que hace Savant en A.

**¿Basta con n = 100?** Alcanza para diferencias de 10 a 15 puntos, que son las que importan para elegir una forma. Diferencias menores saldrán como «no distinguible del ruido»; eso no prueba que sean iguales. Para bajar el umbral hacen falta más Mins, no más corridas.

**Lectura a ciegas.** Se queda como está, pero por la API y con los mismos parámetros. Es cualitativa y no entra en ninguna conclusión numérica.

---

## 5. Qué de lo ya corrido sigue valiendo

| Ya corrido | ¿Vale? | Por qué |
|---|---|---|
| `muestra.json`, `mensajes.json` | **sí** | no cambian |
| `fenotipos.json` (200 Snap) | **sí** | mismo texto y mismo modelo; Snap es determinista (100 de 100 iguales) |
| A, B y C por OpenCode (139 llamadas) | **no** | llevan el prompt de sistema de OpenCode (~770 tokens) y parámetros desconocidos. Se guardan aparte como piloto, fuera de `raw/`. |
| `decisiones-d.json` (600 Snap) | **repetir** | al estado le falta el llamado a la acción y no usa el bloque común |
| `decisiones-e.json` y `raw/E` (600 Snap) | **repetir** | faltan las probabilidades de sentiment y el estado no usa el bloque común |
| Razones de D | no existían | se hacen por la API |

### Costo de lo que falta (gratis hasta el lunes 14-dic, 01:59 CDMX)

| | Llamadas |
|---|---:|
| Savant: ensayo 3 + A 600 + B 9 + C 90 + razones de D 600 + lectura a ciegas 1 | **1 303** |
| Snap: decisiones de D 600 + E 600 | **1 200** |
| Tokens estimados | ≈ 2–3 M |
| USD tras la promoción | < 1 |
| Tiempo de pared | ≈ 40–70 min de Savant con 17 llamadas simultáneas; ≈ 3 min de Snap |

En Snap se mantienen 2 llamadas reales por corrida, aunque sea determinista. Cuesta casi nada y deja medido el determinismo en cada corrida en vez de suponerlo.

---

## 6. Fuentes

- `experimento/` en la rama `experimento-savant`: config.json, harness.mjs, scripts/*, muestra.json, mensajes.json, decisiones-d.json, decisiones-e.json, numeros.json y tablas.md.
- `Rastro-Parque-Central/plan/04-subq.md`: parámetros de Chat Completions (`temperature`, `reasoning_effort`, `seed` de mejor esfuerzo, `max_tokens` con el razonamiento incluido), salidas estructuradas, cuotas y tarifas.
- Encargos SAVANT-235-experimento, SAVANT-235-forma-D y SAVANT-235-cuentas-y-E, y el aviso de the coordinator sobre el prompt de sistema de OpenCode.
- **Supuestos propios, por verificar:** que SubQ acepta `enum` en `json_schema strict`, que respeta `seed`, y los umbrales prácticos, que son criterio de diseño y no salen de ninguna fuente.
