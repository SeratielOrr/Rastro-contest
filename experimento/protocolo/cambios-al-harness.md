# Cambios al harness para cumplir el protocolo 235-v2

Todo sale de `protocolo.json`: se copia a `experimento/protocolo.json` y el harness lo lee. No hay valores sueltos en el código.

## `config.json`
- Agregar `"protocolo": "experimento/protocolo.json"`.
- Agregar `"limite": "2026-12-14T01:59:00-06:00"`. **Bug actual:** `harness.mjs` lee `config.limite`, que no existe. `Date.parse(undefined)` da NaN, así que el harness nunca se detiene en el límite.
- `modelos.savant` pasa a `"subq-savant-1.4"`, sin el prefijo `subq/` de OpenCode.
- Agregar las cuentas: SubQ 3 con 10 simultáneas, SubQ 2 con 7, y SubQ 2 para Snap.
- Quitar `timeout_s` y `semillas` de aquí, porque ya viven en el protocolo.

## `harness.mjs`
- Meter el sha256 de `protocolo.json` en la huella de config. Un cambio de protocolo debe invalidar todo.
- Agregar la etapa `ensayo`, antes de las de red: 1 llamada A, 1 C y 1 razón de D. Si `json_schema` da 400 o 422, se anota y se apaga `response_format` para **todas** las condiciones Savant.
- Agregar la etapa `canonico`, antes de `analisis`, que escribe `registros.jsonl` y `llamadas.jsonl`.
- Fusionar `formas_abc`, `d_decisiones`, `e_snap` y `d_razones` en una sola cola mezclada, o como mínimo mezclar dentro de cada etapa. Las razones de D dependen de sus decisiones; no hay otra dependencia.

## `scripts/prompt.mjs`
- Exportar `SISTEMA_SIMULADOR`, `SISTEMA_REDACTOR`, `bloqueContexto(campana, mensaje)`, `bloqueFichas(fichas)` y `bloqueFenotipo(p)` con los textos exactos del protocolo.
- `ordenB` y `gruposC`: mezclar también la corrida 1, con `B1:` y `C1:`. La corrida 3 repite la 1.
- El tamaño de grupo de C se lee de la configuración; hoy está fijo en 10.

## `scripts/correr.mjs`
- Cambiar `opencode run` por `fetch POST /v1/chat/completions`, con `messages = [system, user]` y los parámetros del protocolo.
- La semilla es `235000 + 100·corrida + intento`, y `max_tokens` es `3000 + 500·n`.
- `json_schema` con `min_id` limitado a un `enum` de los ids de la llamada.
- Las llaves se leen en memoria de `opencode auth export`, por etiqueta exacta, y se rechaza «SubQ». Un semáforo por cuenta con límite de 250 por minuto. Se registra la etiqueta de la cuenta.
- Reintentar solo en transporte, timeout, 429, 5xx, JSON ilegible, raíz inválida o `finish_reason = length`. No reintentar por ítems inválidos o faltantes.
- Registrar el `model` devuelto, el id, el `system_fingerprint`, el `finish_reason` y el `usage` completo (`cached_tokens` y `reasoning_tokens`).
- La huella incluye el protocolo, la condición, el mensaje, la corrida, la llamada, el sha del sistema, el sha del usuario y los parámetros.
- Agregar la corrida 3 solo para B y C.
- Mover lo hecho por OpenCode a `experimento/piloto-opencode/`, fuera de `raw/`.

## `scripts/validar.mjs`
- Aceptar la raíz `{"respuestas": [...]}`. Que no sea objeto ni arreglo es `esquema_raiz_invalido`.
- Agregar el motivo `truncado`, cuando `finish_reason` es `length`.
- La validación por ítem queda igual.

## `scripts/forma-d.mjs`
- El estado de E es `bloqueContexto + bloqueFichas([m])`. El estado de decisión de D es `bloqueContexto + bloqueFenotipo`. Con esto D recupera el llamado a la acción. Los fenotipos no se tocan.
- Guardar `answers` completo en D y en E. En E faltan hoy las `probabilities` de sentiment.
- Muestrear `reaction`, `would_share` y `sentiment` con `u = sha256("235|campo|condición|mensaje|corrida|min_id")`. Quitar el corte en 0.5 y el redondeo.
- Las razones de D se piden por API con `SISTEMA_REDACTOR` y la misma regla de reintento que en `correr.mjs`. Si falla la razón, la decisión se conserva con `estado_texto = fallo`; hoy se pierde.
- Usar la cola compartida de `correr.mjs`, sin un cliente propio.

## `scripts/canonico.mjs` (nuevo, único archivo nuevo)
- Un adaptador por modelo, según `protocolo.json → adaptadores`, que escribe `registros.jsonl` y `llamadas.jsonl`.
- Si falta un campo, va `null`. No se imputa nada.

## `scripts/analizar.py`
- Leer solo `registros.jsonl`, `llamadas.jsonl` y `protocolo.json`.
- **M1:** TVD de corrida contra corrida, con Δ frente al ruido.
- **M2:** el Δ ya existe; agregar el acuerdo esperado Σ p·q para Snap.
- **M3:** corrección de Miller–Madow y peso de la moda.
- **M6:** prueba de permutación, y orden puro con r1–r3 contra r1–r2, en B **y en C**.
- **M7:** desglose por tipo.
- **M8:** USD con la tarifa del protocolo; costo de Snap como ausente.
- p del bootstrap con Holm sobre las 4 primarias, umbral práctico, y veredicto («real», «pequeña» o «no distinguible del ruido») en `numeros.json`.
- La corrida 3 solo entra en M6.

## `scripts/lectura-ciegas.mjs` y `scripts/resumen.mjs`
- Lectura a ciegas: por la API con los parámetros de Savant del protocolo.
- Resumen: mostrar el veredicto de cada comparación primaria y marcar las secundarias como descripción.
