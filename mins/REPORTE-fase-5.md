# Reporte 236-F5 · plan B híbrido (GH) · pasos 35/80
**Plan B híbrido:** la puerta de la fase 3 pasó con GH (ciclo 8). Las rondas vigentes usan **GH** (Snap con la plantilla P1 y la línea «LO QUE VIO EN SU RED»; intención = fórmula + 3 × Snap en la primera decisión del Min), en `rondas-planB-hibrido.jsonl`. Se conservan la versión **GB** anterior (`rondas-provisional-gb.jsonl`) y el control **F** (`rondas-formula.jsonl`). Llamadas a Snap en la fase 5: 1,174 (GB) + 1,248 (GH) = 2,422 de 6,000.

**GH (vigente), 1,000 Mins:** parada **rondas_max_5 en la ronda 5** (la cascada sigue viva: 5 Mins alcanzados y 0 publicaciones en la ronda 5). Alcance por ronda: 600 → 415 → 173 → 55 → 15 → 5. Publicaciones: 191, 65, 17, 4, 2, 0. Críticas vistas por tema: esfuerzo 80, precio 45, desconfianza 23, tiempo 19. Dos corridas → el mismo sha256 (`974A6452…4647`). 0 eventos fuera del esquema. Hilo de `mesa` con GH: igual que abajo, salvo que p6 y p3 leen en vez de ignorar (p3 −0.71, p5 −0.43).

*Lo que sigue es el reporte de la versión GB, provisional, que se conserva como comparación.*


Hice: red de `makeWorld` exportada (`red.jsonl`), ronda 0 por entrega directa, entrega social con la regla actual (`peso × (0.25 + 0.55·afinidad + 0.2·si es nuevo)`, sorteo fijo por par) y bandeja de 3 hilos (`selectInbox` e `influence` importados de `rastro-app/src/engine/social.ts:96-125`), influencia del plan §5 (S, `duele[k]` por tema, interés amortiguado con α; `R` copiado de `rules.ts:51-55`), nueva decisión solo para quien recibe algo nuevo, con «LO QUE VIO EN SU RED» estructurado (cercanía, reacción y tema), paradas y registro evento por evento. Casos `mesa` (6 Mins) y `bolsillo-1000`. Tablas en `mins/tablas-fase-5.md`.
Cambié (solo `mins/`): `scripts/rondas/{red,rondas,llamar-rondas,correr-rondas,analizar-rondas}.mjs`, `scripts/mundo.mjs` (escala y comunidades propias, sin cambiar el mundo de 10,000), `scripts/estado.mjs` (línea de red), `reglas-0.2.json` (bloque `rondas`), `harness.mjs`, `corridas/{mesa,bolsillo-1000}/`.
Llamadas: Snap 1,174 (tope 6,000). Savant 0.

Comprobé:
| Criterio | Resultado |
|---|---|
| 1. Dos corridas de 1,000 dan el mismo `rondas.jsonl` | sí: `CE609A9B…FBEB` las dos veces (GB); también F |
| 2. Paradas | GB y F en 1,000: **sin publicaciones nuevas en la ronda 4**; `mesa`: sin publicaciones nuevas en la ronda 1 |
| 3. N8 (más presión social, la crítica baja más el interés) | **cumple**: cambio medio −0.038, IC [−0.039, −0.037], 0 al revés en 1,000 (medido con la fórmula de influencia, sin Snap) |
| 4. Prueba de tema («por el precio»: cuartil al que más le duele el dinero frente al que menos) | **−0.016** (−0.085 frente a −0.069); control «por el tiempo»: +0.005 |
| 5. Esquema `evento.schema.json` | **0** eventos con diferencias en los 4 archivos. Los campos extra del registro (interés, S, probabilidades, sorteo) van fuera del objeto `evento` |
| 7. `--sin-red` | rehace todo desde `raw/` con los mismos sha256 |

**GB frente al control F (1,000 Mins, anuncio A):**
| | GB (Snap) | F (fórmula) |
|---|---:|---:|
| Publicaciones en la ronda 0 | 181 | 71 |
| Alcanzados en la ronda 1 | 399 | 175 |
| Eventos totales | 2343 | 1658 |
| Críticas vistas por tema | {"precio":45,"esfuerzo":73,"desconfianza":19,"tiempo":7} | {"esfuerzo":43,"tiempo":9,"precio":12,"desconfianza":3} |
Snap publica 2.5 veces más que la fórmula (más críticas y más «compartir»), así que la cascada llega más lejos. En las dos, el tema que más viaja es el esfuerzo.

**Hilo de `mesa`, transcrito (GB):** la entrega directa llega a p1 y p6. p1 **critica** (tema: precio; interés −0.36); p6 lo ignora (−0.15). La crítica de p1 sale hacia sus 5 contactos: p2 (0.42), p3 (0.72), p4 (0.97), p5 (0.96), p6 (0.67). Por sorteo de entrega le llega a p3, p4 y p5 (a p2 y p6 no). p3 lo ignora y su interés cae a −0.75; p4 lo ignora (−0.07); p5 lo lee sin responder (−0.50). Nadie publica en la ronda 1, así que el hilo se detiene ahí. En F el hilo es el mismo, porque los sorteos de entrega no dependen de la forma.

Falta o riesgo:
- N8 y la prueba de tema se miden con la fórmula de influencia, no con Snap. La parte de Snap solo cambia el tipo de reacción; con GB, la atención y la intención son de la fórmula.
- Todo cuelga de GB, provisional.

## Fallas y mejoras
- Mejora: medir N8 también con Snap: los mismos 100 Mins con y sin la línea «un contacto cercano lo criticó; tema: precio», con la presión social subida. Son 400 llamadas.
- Mejora: `analizar-rondas` lo pedía en Python; está en JavaScript para reutilizar las mismas funciones de influencia que la simulación.
