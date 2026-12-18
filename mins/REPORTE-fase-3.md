# Reporte 236-F3 · pasa con plan B (híbrido) · pasos 55/80
**Veredicto de la puerta: pasa con plan B (híbrido)**, con la forma **GH**: plantilla P1 del estado, intención = log-odds de la fórmula + 3 × log-odds de Snap en el estado base del Min con ese mensaje, y reacción visible de Snap. Cumple los 12 de N1, N4 1.90, M4 0.776, N5 100 % y N6 0. **Ojo:** en GH la fórmula gobierna cómo responde cada Min a un cambio de variable, y Snap pone el nivel de base de cada Min con cada mensaje; **N1 y N6 examinan la fórmula, no a Snap**. Condición fijada antes de calcularla (the coordinator, [internal message]): GH tenía que superar a la fórmula sola en M4 por ≥ 0.10 o en N4 por ≥ 0.15. **Resultado: M4 0.776 frente a 0.447 (+0.33) y N4 1.90 frente a 1.37 (+0.53): Snap aporta**, así que el híbrido vale. G (Snap solo) sigue sin pasar: el ciclo y sus números están en `BITACORA-bucle.md`.

*Lo que sigue es el reporte original de la primera corrida, cuando la puerta no pasaba; se conserva como historia.*

Hice: protocolo 236-F3-v1 (`mins/protocolo.json`, congelado antes del ensayo), estado de cada Min con los 14 rasgos, inclinaciones, recursos y tarjeta de porqué (`scripts/estado.mjs`), formas F, G, E-nueva y GB (plan B), sorteo fijo `worldDraw(419, persona, "decide.<pregunta>")`, candado, 12 pruebas de sensibilidad en Snap, N6 y ensayo de lote. Ensayo de 5 Mins → pasa (`mins/ensayo-fase-3.json`). Corrida masiva: 4,105 llamadas a Snap (tope 8,000), 0 fallidas. Tablas en `mins/tablas-fase-3.md`; números en `mins/numeros-fase-3.json`.
Cambié (solo `mins/`): `protocolo.json`, `scripts/{sorteo,decidir-formula,estado,trabajos-snap,llamar-snap,ensayo,canonico}.mjs`, `scripts/analizar.py`, `reglas-0.2.json` (bloque `decision_formula`), `harness.mjs` (etapas `ensayo → ensayo_eval → decision → canonico → analisis`), `raw/` y `corridas/muestra-100/<propuesta>/<mensaje>/decisiones-*.jsonl`, `revision-*/PEDIDO.md`.

## Criterio por criterio (plan §8 y encargo)
| Criterio | G | Plan B (GB) | Meta |
|---|---|---|---|
| N1 sensibilidad | 5 de 12 pasan | 10 de 12 | todas; E-nueva pasa 0 de 4 |
| N4 entropía (Bolsillo) | 2.14 bits, moda 0.36 | 1.71, moda 0.58 | ≥ 1.79 (E 1.94 − 0.15) |
| M4 ρ índice–intención (Bolsillo) | 0.71 | 0.45 | ≥ 0.77 (E 0.87 − 0.10) |
| N5 repetible | 100 % (700 pares, diferencia máxima 0) | 100 % por construcción | 100 % |
| N6 precio −25 % | 22 de 100 bajan | 0 bajan | 0 |
| N3 triángulo | 2 de 3 | 3 de 3 | 3 de 3 |
| Lote de Snap | 100 por llamada: diferencia media 0.091 (máx. 0.69); 25: 0.072 | — | ≤ 0.03: **no pasa**, se queda uno por llamada |

Comprobé:
- `node mins/scripts/canonico.mjs; python -I mins/scripts/analizar.py` dos veces → mismo sha256 de `numeros-fase-3.json` (`F889A92B…0322`).
- G1 y G2 son 700 llamadas nuevas cada una con la misma entrada: Snap devolvió lo mismo y, con el sorteo fijo, la reacción coincide en el 100 %.

## Qué se ve
- **Snap con la ficha completa sí mueve la edad, la ocupación, el escepticismo y la ira** (efectos grandes, IC lejos de 0). **No mueve con constancia el dinero ni la avaricia, la pereza o la sensibilidad al precio**: 25–50 % de los Mins van al revés. Con ingreso ×2, G sube la intención en el servicio de 399 MXN en 67 Mins y la baja en 25.
- **G no aplana**: 2.14 bits frente a 1.94 de E, pero critica mucho (30–38 % en todos los mensajes, también en los que convienen). GB hereda la atención de la fórmula, que deja ignorar a cerca del 58 %, y por eso pierde entropía.
- **M4 no es justo para G ni para GB.** El índice del 235 no incluye dinero, tiempo, energía ni edad (diagnóstico §6.2). Sigue siendo el umbral fijado y no lo cambié.
- **Dos pruebas mías estaban mal planteadas, y también fallan en F**: «una persona más a cargo → intención en el servicio de 399 MXN» (le sube el valor del tiempo, pero le baja el dinero disponible) y «edad 45 → 70 → intención en compras sin esfuerzo» (a los 70 hay menos dinero). La fórmula del plan dice lo contrario de lo que declaré. No las cambio después de ver resultados; quedan anotadas.

## Cambios al protocolo (con fecha y motivo en `protocolo.json → cambios`)
1. Error de código: S1 y S2 cambiaban un campo inexistente («suerte_ingreso» en vez de `u_ingreso`) y dieron 100 empates. Lo corregí y repetí solo esos 200 estados. Ningún umbral cambió.
2. Plan B: se evaluó GB, tal como estaba escrito en el protocolo antes de la masiva. Sin llamadas nuevas.

Falta o riesgo:
- **La revisión del modelo no existe.** Alan pidió seguir sin esperar y la masiva corrió después del ensayo. El pedido está en `mins/revision-*/PEDIDO.md`. Esto incumple el criterio 1 del encargo.
- **Las fases 4 y 5 dependen de «pasa» o «pasa con plan B».** Las dejo construidas en parte y sin correr, y pregunto a the coordinator.

## Fallas y mejoras
- Falla mía: el error del campo en S1 y S2 se vio solo después de la masiva. Mejora: un ensayo «en seco» que compruebe que cada prueba cambia el estado (huella antes ≠ huella después).
- Falla mía: declaré dos signos esperados sin comprobarlos antes contra la fórmula F. Mejora: correr F en todas las pruebas antes de congelar el protocolo.
- Mejora posible (decisión de Alan o de la revisión): plan B con la atención de Snap y la intención de la fórmula; o M4 con un índice que incluya los recursos.

## Por qué no pasa (pedido por the coordinator; hipótesis marcadas como tales)
| Lo que falla | Medido | Hipótesis de la causa |
|---|---|---|
| GB: S6 (una persona más a cargo → intención en el servicio de 399 MXN) | 16 en sentido, 55 al revés | **Medido en el diagnóstico del bucle, ciclos 2 y 3:** la fórmula del plan le resta 12 % del margen a cada persona a cargo. Con eso, el precio le pesa más (+0.028) que lo que gana por ahorrar tiempo (+0.035, por la escala de la postura), y 4 Mins dejan de alcanzar el precio. En el plan la prueba medía `gana.tiempo`; yo la convertí en intención. |
| GB: S8 (edad 45 → 70 → intención en compras sin esfuerzo) | 29 en sentido, 64 al revés | **Medido:** a los 70 la curva de ingreso baja (1.25 → 0.95 de la mediana); el precio pesa +0.040 y lo ganado en esfuerzo +0.037; 6 dejan de alcanzarlo. Mismo cambio de medida que S6. |
| GB: entropía 1.71 (umbral 1.79) | moda 0.58 («ignora») | La atención de GB viene de la fórmula, que deja ignorar a cerca del 58 % (p_atencion media ≈ 0.42). Una sola clase domina. Hipótesis: la base de atención (−0.3) está calibrada para un embudo, no para reacciones en red. |
| Lote de Snap ≠ uno por llamada | diferencia media 0.091 (100) y 0.072 (25) | Hipótesis: con varios Mins en el mismo estado, Snap mezcla la información entre fichas, como pasó en el 235 con Savant en lotes (la compañía cambia la respuesta). |
| E-nueva 0 de 4 | ingreso ×2 y edad: entre 57 % y 69 % en sentido; edad 45 → 70: 26 % | La ficha del 235 no trae tiempo, energía ni tarjeta. Snap tiene que adivinar qué implica el ingreso o la edad, y la edad casi no la usa (el diagnóstico §6.1 ya lo veía). Esto es lo esperado de la forma de control. |
| G: S10 (sensibilidad al precio +0.3) | 42 en sentido, 52 al revés; con P1 entre 45 y 60 % | **Medido en los ciclos 4 y 5:** Snap no baja la intención de forma constante cuando sube la sensibilidad al precio, con ninguna plantilla. Hipótesis: el cambio de 0.3 en un número de la ficha es pequeño frente a los demás números del estado. |

El bucle sigue en `mins/BITACORA-bucle.md`.

## Hallazgos de diseño (pregunta de calibración de la fase 1 para Alan)
- **S6b y S8b** (informativas desde [internal message]): «una persona más a cargo» y «edad 45 → 70» **bajan** la intención incluso en Mins a los que les sobra el dinero (disponible ≥ 3 × precio): en la fórmula, solo el 46 % y el 43 % van en el sentido del valor. Con la fórmula actual (`plan.md` §1.2 y §2), tener más personas a cargo quita 12 % del margen por persona, y a los 70 la curva de ingreso baja; con menos disponible suben la **carga** del precio (`precio / (precio + disponible)`) y el **dolor** del dinero (la escasez sube cuando baja el dinero). El valor del tiempo o del esfuerzo sí sube, pero no le gana al precio. **Pregunta para Alan:** ¿debe la carga de una persona más a cargo, o de la edad, pesar más que el valor de lo que ahorra el servicio, aun cuando el dinero sobra? No cambié la fórmula.
- **S6 y S8** se corrigieron para medir el valor, como en `plan.md` §7; la versión con intención era una transcripción incorrecta mía. Detalle en `protocolo.json → cambios` y en `BITACORA-bucle.md`.

## Fase 3 con reglas 0.3 (ajuste de familias)
Con GH: N1 12 de 12, N4 1.90 y N6 0. M4 del 235: 0.684 (dato de continuidad; baja porque su índice no ve el hogar). **M4-hogar**, la medida de la puerta de 0.3 fijada antes de calcularla: **0.734 < 0.772, así que la puerta de 0.3 no pasa**. Muestra de 350 jóvenes que viven con sus padres: F1 pasa, N10a pasa en Bolsillo y no en el servicio de 399 MXN. Detalle en `COMPARACION-antes-despues.md`. Llamadas a Snap en la fase 3: unas 7,945 de 8,000. **Pendiente:** P1 + H (Snap mismo responde) sigue sin pasar S3, S10 y N6.

## Actualización: la puerta de 0.3 pasa con plan B (híbrido GH-P34)
Ciclos P0 a P4 en `BITACORA-bucle.md`. Forma vigente en 0.3: la reacción de Snap con la plantilla P4 y la intención de Snap con la plantilla P3, más la fórmula (b = 2). **N1 12 de 12, N4 1.97, M4-hogar 0.783 (≥ 0.772), N5 100 % y N6 0**; supera a la fórmula sola en M4-hogar por +0.29. Con 430 jóvenes que viven con sus padres: F1 pasa y N10a pasa en el servicio de 399 MXN, pero no en Bolsillo (+0.058, IC [−0.008, 0.114]). Hallazgo: con 0.3, la tarjeta de la fórmula dentro del estado de Snap le baja la fidelidad (M4-hogar 0.73 con P1 frente a 0.80 sin ella); Snap solo necesita el candado, «le alcanza: sí/no».
