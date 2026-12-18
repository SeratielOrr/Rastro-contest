# Bitácora del bucle de la puerta de la fase 3

Orden de Alan del 12-dic (vía the coordinator, [internal message]): cambiar una sola cosa por ciclo, volver a correr el ensayo y la puerta, y anotar aquí el resultado de cada criterio. No se bajan umbrales ni se quitan pruebas. El bucle se detiene a las 01:00 del 14-dic (hora del centro de México).

Umbrales fijos (protocolo 236-F3-v1): N1 = las 12 pruebas con ≥ 80 % en el sentido esperado e IC que excluya 0; N4 = entropía en Bolsillo ≥ 1.79 bits; M4 = ρ índice–intención en Bolsillo ≥ 0.772; N5 = 100 %; N6 = 0 Mins bajan. Tope: 8,000 llamadas a Snap en la fase 3.

| Ciclo | Cambio (uno solo) | Llamadas nuevas | N1 (pasan de 12) | N4 | M4 | N5 | N6 (bajan) | ¿Mejoró? |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 0 | G: Snap con ficha completa, recursos y tarjeta de porqué | 4,105 | 5 | 2.14 | 0.713 | 100 % | 22 | línea base |
| 0b | GB, plan B: atención e intención de la fórmula, tipo de reacción de Snap | 0 | 10 | 1.71 | 0.447 | 100 % | 0 | mejora N1 y N6; empeora N4 y M4 |
| 1 | Forma H: intención = log-odds de la fórmula + b·log-odds de Snap (candado de la fórmula); reacción visible de Snap. b = 1 | 0 | 9 | 2.14 | 0.660 | 100 % | 1 | mejora frente a G en N1 (5→9) y N6 (22→1); M4 baja (0.71→0.66) |
| 1b | Lo mismo con b = 0.5 | 0 | 9 | 2.14 | 0.611 | 100 % | 0 | N6 pasa; M4 empeora |
| 1c | Lo mismo con b = 2 | 0 | 9 | 2.14 | 0.689 | 100 % | 9 | M4 mejora un poco; N6 empeora |
| 2 | Diagnóstico sin cambio: ¿por qué S6 y S8 fallan también en la fórmula? | 0 | — | — | — | — | — | ver abajo |
| 3 | Diagnóstico de calibración (solo en memoria): 7 coeficientes de la fórmula, uno por vez | 0 | — | — | — | — | — | ninguno lleva S8 a ≥ 80 %; S6 llega a 85 % solo con `a_cargo.margen = 0` |

**Hallazgo de los ciclos 2 y 3.** S6 («una persona más a cargo → sube la intención en el servicio de 399 MXN») y S8 («edad 45 → 70 → sube la intención en compras sin esfuerzo») van al revés **en la propia fórmula del plan**: en la forma F, 55 de 71 y 64 de 93 Mins con cambio van al revés. La causa está en la tarjeta: con una persona más a cargo, el Min gana más por ahorrar tiempo (+0.035), pero el plan también le quita 12 % del margen, así que el precio le pesa más (+0.028) y 4 Mins dejan de alcanzar el precio. A los 70 años le vale más ahorrar esfuerzo (+0.037), pero la curva de ingreso baja, el precio pesa más (+0.040) y 6 dejan de alcanzarlo. En el plan, estas dos pruebas medían el **valor** (gana.tiempo y gana.energía), no la intención; al pasarlas al protocolo de Snap las convertí en «intención», y eso cambió lo que piden. Ninguna forma que respete la fórmula del plan puede pasarlas. Lo consulté con the coordinator; no las cambio por mi cuenta.
| 4 | Plantilla P1 del estado: ficha del 235 (rasgos dominantes y bajos) + ocupación + RECURSOS + tarjeta; se quitan la lista de 14 rasgos y las inclinaciones. Primero solo Bolsillo | 300 | — | — | 0.792 | — | — | M4 pasa en Bolsillo (0.713 → 0.792) |
| 4b | P1 en el ciclo completo (base, 12 pruebas, N6), forma G | 1,888 | 5 | 1.90 | 0.792 | 100 % | 17 | N4 y M4 pasan; N1 sigue en 5; N6 mejora (22 → 17) |
| 5 | P1 + forma H (b = 1) | 0 | 9 | 1.90 | 0.718 | 100 % | 4 | N1 9; M4 no llega |
| 5b | P1 + H (b = 2) | 0 | 9 | 1.90 | 0.762 | 100 % | 8 | M4 casi (0.762 frente a 0.772) |
| 5c | P1 + H (b = 3) | 0 | 8 | 1.90 | 0.776 | 100 % | 9 | M4 pasa; N1 8; N6 9 |

**Estado tras 5 ciclos.** Llevo unas 6,481 llamadas a Snap de las 8,000 de la fase 3. Ninguna combinación pasa todo. Hay un intercambio claro: cuanto más pesa Snap, más sube M4 (fidelidad al índice del 235, que incluye la sensibilidad al precio y el escepticismo) y más se rompen N1 y N6. Cuanto más pesa la fórmula, al revés. **S10** (sensibilidad al precio) es la prueba que separa a las dos: la fórmula la cumple al 100 % y Snap la cumple entre el 45 % y el 60 % con cualquier plantilla. Snap lee la sensibilidad al precio en la ficha, pero no baja la intención de forma consistente cuando sube. **S6 y S8** no pueden pasar con ninguna forma que respete la fórmula del plan; está consultado a the coordinator ([internal message]).

## Corrección del protocolo (decisión de the coordinator, [internal message], opción a)
S6 y S8 vuelven a medir el **valor**, como en `plan.md` §7 («una persona más a cargo → sube el valor de ahorrar tiempo»; «edad 45 → 70 → sube el valor de ahorrar esfuerzo»), con la tarjeta de porqué. **Por qué la versión con intención era incorrecta:** la fórmula del plan (§1.2) quita 12 % del margen por cada persona a cargo, y la curva de ingreso baja a los 70; en la intención, el precio tapa el valor, y por eso hasta la forma F (la fórmula misma) iba al revés. Se agregaron **S6b y S8b**: la misma intención, solo en Mins con disponible ≥ 3 × el precio antes y después, con el umbral de N1 fijado antes de correrlas. Ahora la puerta tiene 14 pruebas. No se tocó la fórmula ni ningún umbral. Detalle en `protocolo.json → cambios`.

| Ciclo | Cambio (uno solo) | Llamadas nuevas | N1 (pasan de 14) | N4 | M4 | N5 | N6 (bajan) | ¿Mejoró? |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 6 | Protocolo corregido; G | 0 | 7 | 2.14 | 0.713 | 100 % | 22 | S6 y S8 pasan en todas las formas |
| 6b | Protocolo corregido; GB | 0 | 12 | 1.71 | 0.447 | 100 % | 0 | fallan solo S6b y S8b; N4 y M4 no llegan |
| 6c | Protocolo corregido; P1 + H (b = 1 / 2 / 3 / 4) | 0 | 11 / 11 / 10 / 9 | 1.90 | 0.718 / 0.762 / 0.776 / 0.781 | 100 % | 4 / 8 / 9 / 12 | con b = 3 pasan N4 y M4; fallan S3, S10, S6b, S8b y N6 |

**Hallazgo del ciclo 6.** S6b y S8b (intención con dinero de sobra) **fallan también en la fórmula** (GB = F en intención: 46 % y 43 % en el sentido esperado). Aun con disponible ≥ 3 × precio, la carga del precio (`precio / (precio + disponible)`) sube cuando el disponible baja, y el dolor del dinero sube porque baja la variable dinero. El valor del tiempo o del esfuerzo sube, pero en la intención no le gana al precio. El umbral se fijó antes de correrla; no se cambia. Se lo reporté a the coordinator.

## S6b y S8b quedan informativas (the coordinator, [internal message])
La puerta vuelve a tener las 12 pruebas del plan (S6 y S8 miden el valor). S6b y S8b se reportan aparte, como hallazgo de diseño.

| Ciclo | Cambio (uno solo) | Llamadas nuevas | N1 (de 12) | N4 | M4 | N5 | N6 (bajan) | ¿Mejoró? |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 7 | P1 + forma GH: intención = log-odds de la fórmula en el estado evaluado + b·log-odds de Snap en el **estado base** del Min con ese mensaje; reacción de Snap. b = 2 / 3 / 4 | 0 | 12 / 12 / 12 | 1.90 | 0.762 / **0.776** / **0.781** | 100 % | 0 / 0 / 0 | **con b = 3 y b = 4 cumple todos los números** |

**Advertencia sobre el ciclo 7 (no lo doy por aprobado sin the coordinator).** En GH, Snap fija el nivel de cada Min (cuánto le interesa ese mensaje, según su ficha completa), y **toda la respuesta a un cambio de variable viene de la fórmula**, porque la parte de Snap es la del estado base y no cambia en la prueba. Por construcción, N1 y N6 dejan de medir si Snap responde al cambio: miden la fórmula. No bajé umbrales ni quité pruebas, pero la prueba ya no examina a Snap. En una corrida normal (sin contrafactual) GH es igual a H con b = 3, porque cada estado es el estado base. Que cuente o no como «pasa» lo decide the coordinator.

## Criterio para el plan B híbrido (fijado 2026-12-13T04:31:14.391Z, antes de calcularlo)
the coordinator ([internal message]): GH cuenta como **«pasa con plan B (híbrido)»**, no como «pasa». Condición escrita antes de correr: GH (P1, b = 3) tiene que superar a la fórmula sola (F), con el mismo evaluador y los mismos 100 Mins, **en M4 por ≥ 0.10 o en N4 por ≥ 0.15 bits** (los umbrales prácticos del protocolo 235-v2). Si no, Snap es decorado y se recomienda solo la fórmula.

| Ciclo | Cambio | Llamadas nuevas | N1 | N4 | M4 | N5 | N6 | Resultado |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 8 | Comparación fijada: GH (P1, b = 3) contra F (solo fórmula) | 0 | 12 / 12 | 1.90 / 1.37 | 0.776 / 0.447 | 100 % / 100 % | 0 / 0 | **GH supera a F en M4 (+0.33 ≥ 0.10) y en N4 (+0.53 ≥ 0.15): pasa con plan B (híbrido)** |

## Después de la puerta: fase 3 con reglas 0.3 (GH)
744 llamadas a Snap (P1 + línea HOGAR). N1 12 de 12, N4 1.90, N6 0, **M4 0.684 (< 0.772)**. F2 y F3 pasan; F1 y N10a no, por falta de muestra (7 jóvenes con apoyo). Detalle en `COMPARACION-antes-despues.md`. Llamadas a Snap en la fase 3: unas 7,250 de 8,000. La búsqueda de una forma en que Snap mismo responda (P1 + H) sigue abierta, con unas 750 llamadas.

## Fijado antes de correr (2026-12-13T04:54:55.233Z, the coordinator [internal message])
- **M4-hogar** (puerta de 0.3, umbral 0.772): indice_hogar = match + readiness + apertura − escepticismo − 0.5·sensibilidad_precio + 0.5·[etiqueta de apoyo = «con apoyo»] − 0.5·[salud grave sin atención] − 0.25·[cuida a alguien] + 0.5·clip(ln(disponible_0.3 / disponible_0.2), −1, 1). El M4 del 235 se sigue reportando.
- **Muestra de jóvenes que viven con sus padres:** Estratificada por estrato del hogar: 70 por estrato (1 a 5) = 350, elegidos por orden de sha256("236-F3-jovenes|" + min_id) dentro de cada estrato. 2 llamadas a Snap por joven (estado base con el servicio de 399 MXN y con el anuncio A de Bolsillo) = 700 llamadas. Calculado con la fórmula sola sobre los 726 (sin llamadas), antes de correr. F1: entre quienes cambian, 100 % en el sentido esperado; efecto medio 0.044 (DE 0.085) → con 350, el IC95 del efecto tiene medio ancho ≈ 0.009, poder ≈ 1. N10a, servicio de 399 MXN: diferencia 0.049 con DE 0.185 → con 350 (≈ 190 con apoyo y 160 sin) el error estándar es ≈ 0.020 y el poder ≈ 0.70; con Bolsillo: 0.099 con DE 0.162 → poder ≈ 1. El tope de llamadas (8,000 en la fase 3; van 7247) no deja llegar a 0.80 en el servicio, que pediría ≈ 430.
- **P1 + H queda pendiente** (último resultado, b = 3: N1 10 de 12, fallan S3 con 75 % y S10 con 60 %; N6 = 9; N4 1.90 y M4 0.776 sí pasan).

# Segunda ronda de ciclos (tarea task_86719ce29fad; tope extra de 6,000 llamadas a Snap entre las fases 3 y 5)

## Fase 4 · voces inválidas (meta ≤ 2 %)
| Ciclo | Cambio | Llamadas nuevas | Inválidas | N7 | Inicios distintos | ¿Mejoró? |
|---:|---|---:|---:|---:|---:|---|
| V0 | Base GH (voz v1: maxLength 180, sin regla de tema) | 0 | 20 de 227 (8.8 %) | 0.912 | — | — |
| V1 | Voz v2: maxLength 150, máximo 20 palabras en el prompt, el TEMA va con su descripción y una regla «habla solo de tu tema» (`MINS_VOZ=v2`, por defecto) | Savant 31, Snap 232 | **2 de 227 (0.9 %)** | **0.996** | 0.822 | **sí: pasa la meta de 2 %** |

Diagnóstico de V0: de las 20 inválidas, la mayoría eran voces que mezclaban dos temas («me interesa, pero 399 al mes pesa»), y Snap las clasificaba por el tema secundario; 4 pasaban de 25 palabras porque el esquema dejaba 180 caracteres. Costo de V1: los inicios distintos bajan (de 0.92 en GB a 0.822), porque el texto queda más dirigido. La v1 sigue reproducible con `MINS_VOZ=v1` y el mismo sha256.

## Puerta de 0.3 (M4-hogar ≥ 0.772, más N1, N4, N5 y N6; sin bajar umbrales)
Ciclo P0.1, fijado 2026-12-13T05:02:25.566Z antes de calcularlo: GH con **b = 4** (más peso a Snap en la intención), todo lo demás igual. Pasa si M4-hogar ≥ 0.772 con N1 12 de 12, N4 ≥ 1.7902 y N6 = 0. Sin llamadas nuevas.

| Ciclo | Cambio | Llamadas nuevas | N1 (de 12) | N4 | M4-hogar | N6 | ¿Mejoró? |
|---:|---|---:|---:|---:|---:|---:|---|
| P0 | GH b = 3 (base 0.3) | 0 | 12 | 1.90 | 0.734 | 0 | — |
| P0.1 | GH b = 4 (fijado antes) | 0 | 11 (falla S11, IC [−0.002, 0.043]) | 1.90 | 0.739 | 0 | no: +0.005 en M4-hogar y pierde S11 (corregido: antes decía 12, porque conté mal las pruebas de familia) |

**Diagnóstico (sin llamadas):** M4-hogar con la intención de Snap sola = 0.80 / 0.77 / 0.81 por mensaje; con la fórmula sola = 0.49; con el candado de la fórmula sobre Snap = 0.755. El techo de GH con P1 está por debajo de 0.772 aun con b grande (b = 6: 0.745): lo que baja M4-hogar es la parte de la fórmula, y Snap con P1 lee la línea «PARA ESTA PROPUESTA», que es la tarjeta de la misma fórmula.

**Ensayo P0.2, exploratorio (NO fijado antes; lo anoto como falla de procedimiento):** plantilla **P2** = P1 sin la línea «PARA ESTA PROPUESTA», solo en Bolsillo (300 llamadas a Snap). M4-hogar con GH b = 3: 0.798; b = 4: 0.801; N4 1.93. Corrí el ensayo antes de escribir la regla aquí; por eso el M4-hogar de P2 en Bolsillo **ya se conocía** cuando fijé la regla de abajo. N1 y N6 con P2 todavía no se han visto.

**Ciclo P1, fijado 2026-12-13T05:04:20.369Z antes de correrlo:** GH con plantilla P2 y **b = 3** (el valor vigente, no el mejor del ensayo). Corrida completa: 7 mensajes, S12 y la muestra de 350 jóvenes. Pasa si M4-hogar ≥ 0.772, N1 12 de 12, N4 ≥ 1.7902, N5 100 % y N6 = 0. Condición del plan B híbrido (igual que en 0.2): GH-P2 tiene que superar a la fórmula sola en M4-hogar por ≥ 0.10 o en N4 por ≥ 0.15.

| P1 | GH, plantilla P2 (sin la tarjeta), b = 3 · 1,142 llamadas nuevas | 1,142 | **10 de 12** (fallan S2 y S11) | 1.93 | **0.798** | 0 | M4-hogar pasa; N1 baja de 12 a 10 |

**Diagnóstico de P1.** S2 y S11 fallan solo por el IC (99 % y 93 % en el sentido esperado): S2 [−0.011, 0.022] y S11 [−0.002, 0.044]. Los casos al revés son **todos cambios del candado** («le alcanza» pasa de sí a no o al revés), multiplicados por un nivel de Snap alto: sin la tarjeta, Snap no sabe si al Min le alcanza y le da niveles altos (0.81 a 0.90) a Mins que la fórmula bloquea. Ejemplos: MIN-02759 en S2 salta +0.99; MIN-01434 en S11 cae −0.98. Con P1 esos niveles eran bajos porque la tarjeta decía «Le alcanza: no».

Ciclo P1.1, fijado 2026-12-13T05:08:01.425Z antes de calcularlo, sin llamadas: P2 con **b = 2** (menos amplificación del nivel de Snap en los cambios del candado). Mismos criterios.
| P1.1 | P2, b = 2 | 0 | 11 de 12 (falla S2) | 1.93 | 0.789 | 0 | sí: S11 pasa; S2 sigue (99 % en sentido, IC [−0.014, 0.017], por un solo Min, MIN-02759, que salta +0.9 al cruzar el candado) |

Ciclo P1.2, fijado 2026-12-13T05:08:14.151Z antes de calcularlo, sin llamadas: P2 con **b = 1**. Mismos criterios.
| P1.2 | P2, b = 1 | 0 | 11 de 12 (falla S2, IC [−0.020, 0.001]) | 1.93 | 0.753 | 0 | no: M4-hogar cae bajo el umbral |

**Diagnóstico de P1.1 y P1.2.** Bajar b no arregla S2: el Min que cruza el candado salta igual, y M4-hogar cae. La causa es que con P2 Snap no sabe si al Min le alcanza el dinero, un hecho que el Min sí sabe.

**Ciclo P2, fijado 2026-12-13T05:08:40.569Z antes de correrlo:** plantilla **P3** = P2 más una sola línea «PARA ESTA PROPUESTA: le alcanza el dinero: sí/no.» (el candado, sin el resto de la tarjeta de la fórmula); GH con **b = 3**. Mismos criterios de la puerta y la misma condición del plan B híbrido. En la misma corrida, **la muestra de jóvenes sube a 86 por estrato = 430**, como se calculó antes (poder ≈ 0.80 para N10a en el servicio); los criterios de F1 y N10a no cambian. Llamadas estimadas: unas 1,600.
| P2 | Plantilla P3 (P2 + «le alcanza: sí/no»), b = 3; 430 jóvenes · 1,600 llamadas | 1,600 | 10 de 12 (fallan S11 con IC [−0.004, 0.041] y S12 con 79.5 %) | 1.93 | **0.793** | 0 | M4-hogar pasa; N1 no. **N10a en el servicio pasa con 430 jóvenes** (+0.059, IC [0.009, 0.117]); en Bolsillo deja de pasar (+0.056, IC [−0.016, 0.120]) |

Ciclo P2.1, fijado 2026-12-13T05:12:34.515Z antes de calcularlo, sin llamadas: P3 con **b = 2**. Mismos criterios. (S12 no depende de b; se espera que siga en 79.5 %.)
| P2.1 | P3, b = 2 | 0 | **11 de 12** (falla solo S12: 79.5 %, 35 en sentido y 9 al revés; IC [0.003, 0.008]) | 1.93 | **0.783** | 0 | sí: S11 pasa. N10a: servicio pasa (+0.055, IC [0.008, 0.110]); Bolsillo no (IC [−0.008, 0.114]) |

**Diagnóstico de S12 (ira +30 → sube criticar).** Sin la tarjeta, la ira solo llega a Snap si entra entre los 3 «rasgos dominantes»: la ficha cambia en 44 de los 100 Mins y en 56 no cambia nada. Con P1 pasaba (93 %) por el mismo camino; con P3 cae a 79.5 % por 9 Mins al revés. La fase 1 asigna la ira a `propension.criticar`, que la plantilla G mostraba como «Inclinaciones: a criticar».

**Ciclo P3, fijado 2026-12-13T05:13:29.629Z antes de correrlo:** plantilla **P4** = P3 más una línea «Inclinación a criticar (0-1): x.» (`propension.criticar` de la fase 1), con **b = 2** (el vigente desde P2.1) y 430 jóvenes. Mismos criterios y la misma condición del plan B híbrido. Llamadas estimadas: unas 1,660.
| P3 | Plantilla P4 (P3 + inclinación a criticar), b = 2 · 1,646 llamadas | 1,646 | **12 de 12** | 1.97 | 0.758 | 0 | N1 completo; M4-hogar baja bajo el umbral. N10a pasa en los dos mensajes (servicio +0.055 [0.011, 0.106]; Bolsillo +0.069 [0.004, 0.126]) |

(La F1 de la muestra de 100 sigue sin pasar por tamaño, n = 7; la vigente es la de 430 jóvenes, que pasa.)

Ciclo P3.1, fijado 2026-12-13T05:17:18.037Z antes de calcularlo, sin llamadas: P4 con **b = 3**. Si no pasa, ciclo P3.2 con **b = 4**, también fijado aquí. Mismos criterios.
| P3.1 | P4, b = 3 | 0 | 12 de 12 | 1.97 | 0.767 | 0 | casi: falta 0.005 |
| P3.2 | P4, b = 4 | 0 | 12 de 12 | 1.97 | 0.770 | 0 | casi: falta 0.002; el techo de P4 con candado es 0.774 |

**Diagnóstico de P3.** P4 arregla S12, pero la línea de «inclinación a criticar» le baja a Snap la fidelidad de la intención (P3 con candado: 0.80; P4 con candado: 0.77). La crítica es una reacción, no una intención de compra. Las dos cosas se pueden separar: la reacción visible sale del estado P4 y la intención del estado P3. Son dos llamadas por decisión, pero ambas ya están en caché, salvo la intención de S12, que no se usa.

**Ciclo P4, fijado 2026-12-13T05:18:29.715Z antes de calcularlo:** forma **GH-P34**: la reacción de Snap con la plantilla P4 y el nivel de intención de Snap con la plantilla P3, con **b = 2** (el de P2.1). La fórmula y el candado no cambian. Mismos criterios de la puerta y la misma condición del plan B híbrido. Sin llamadas nuevas, porque todo está en caché.
| **P4** | **GH-P34: reacción de Snap con P4, intención de Snap con P3, b = 2** | 0 | **12 de 12** | **1.97** | **0.783** | **0** | **pasa la puerta de 0.3** |

**Resultado del ciclo P4: la puerta de 0.3 pasa con plan B (híbrido).** N1 12 de 12 (S11 93 %, IC [0.012, 0.057]; S12 100 %), N4 1.97, M4-hogar 0.783 ≥ 0.772, N5 100 % (Snap es determinista y el sorteo es fijo) y N6 0. Condición del híbrido: M4-hogar de GH-P34 0.783 frente a 0.489 de la fórmula sola (+0.29 ≥ 0.10): **Snap aporta**. Al volver a correrlo sale el mismo sha256. M4 del 235, como dato de continuidad: 0.729.
Muestra de 430 jóvenes: **F1 pasa** (270 cambian, 0 al revés, IC [0.007, 0.011]); **N10a en el servicio pasa** (+0.055, IC [0.008, 0.110]); **N10a en Bolsillo no pasa** (+0.058, IC [−0.008, 0.114]). N10a es una métrica que se reporta, no un criterio de la puerta.
Todas las variantes quedan en `corridas-0.3/fase-3/numeros-fase-3-reglas-0.3-<plantilla>-b<b>.json` (`MINS_P03`, `MINS_B`, `MINS_JOV`). Llamadas a Snap en esta ronda: 300 + 1,142 + 1,600 + 1,646 = **4,688** de las 6,000 extra (más 263 de la fase 4).

## Que Snap mismo responda (P1 + H, pendiente desde 0.2), ahora sobre 0.3
Presupuesto: de las 6,000 llamadas extra quedan unas 1,300. Un H completo en 0.2 cuesta unas 2,000 llamadas, así que no cabe. En 0.3 sí cabe, porque las bases ya están en caché. En 0.2, H fallaba en S3, S10 y N6 con la tarjeta de la fórmula dentro del estado; en 0.3, quitarla mejoró a Snap.

**Ciclo H1, fijado 2026-12-13T05:22:50.918Z antes de correrlo:** forma **H-P34**. La intención es el log-odds de la fórmula más 2 × el log-odds de Snap **en el estado evaluado** (plantilla P3, con el cambio aplicado), así que en las pruebas de sensibilidad responde Snap mismo. La reacción es de Snap con P4 y el candado es de la fórmula. Se evalúan las 12 pruebas del plan, N4, M4-hogar y N6 (con Snap en el estado con precio de 299 MXN). Pasa con los mismos umbrales. F1 a F3 y N10a no se miden en H (pedirían más de 500 llamadas más). Llamadas estimadas: unas 1,100 (S1 a S11 en el estado cambiado, más N6).
| H1 | H-P34 (Snap en el estado evaluado), b = 2 · 1,050 llamadas | 1,050 | 10 de 12 (fallan S2: 85 %, IC [−0.029, 0.014]; S10: 58 %) | 1.97 | 0.783 | **20** | no pasa |

**Diagnóstico de H1.** Snap mismo sigue sin responder al precio: subir la sensibilidad al precio baja su intención solo en el 58 % de los Mins (en 0.2 con P1 era el 60 %), y bajar el precio a 299 MXN le baja la intención a 20 de 100. Es el mismo patrón que en 0.2: no depende de la plantilla ni de las reglas. Con unas 260 llamadas restantes de las 6,000 extra, no hay presupuesto para otro ciclo de H. **Queda pendiente:** que Snap mismo responda al precio parece un límite del modelo (subq-snap-1.3), no del estado que le damos.

Llamadas a Snap en esta ronda: 4,688 + 1,050 = **5,738 de 6,000** extra (más 232 de tema en la fase 4, que van aparte con su propio tope de la fase 4). Savant: 31 (voz v2).

## Reglas 0.4 (roles de pareja + ingreso calibrado con INEGI ENIGH 2022), GH-P34 sin cambios (task_79288f14ef64)
1,490 llamadas a Snap (autorizadas 1,400 + 500 de margen). La línea HOGAR suma «Rol en la casa» y «Decide las compras de la casa».

| Reglas | N1 (de 12) | N4 | M4-hogar | M4 del 235 | N6 | Le alcanza Bolsillo (de 100) | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---|
| 0.3 | 12 | 1.97 | 0.783 | 0.729 | 0 | 92 | sí (plan B híbrido) |
| 0.4 | 11 (falla S11: 89 %, IC [0.000, 0.047]) | 1.967 | **0.625** | 0.582 | 0 | 76 | **no** |

**Diagnóstico.** Calibrado con el INEGI, el ingreso mediano por hogar baja de ~28,000 a ~16,500 MXN al mes, y en Bolsillo el candado de la fórmula («le alcanza») pasa a bloquear a 24 de los 100. M4-hogar con Snap sola: 0.81; con el candado: 0.63. El índice de referencia (el del 235 más el hogar) no sabe si al Min le alcanza, así que ordena alto a Mins que la fórmula bloquea. No es un problema de Snap, sino del índice contra el que se mide; no se cambió nada ni se bajó el umbral. Queda para the coordinator y Alan: con ingresos reales, ¿M4 debe medirse solo entre los Mins a los que les alcanza, o con un índice que incluya el candado? (Lo que decidan se fija antes de correrlo.)

### Llamadas de task_79288f14ef64 (reglas 0.4)
- Snap: decisiones de 0.4, 1,490 (autorizadas 1,400 + 500 de margen); tema de la voz, 323 (tope de la fase 4); rondas de 0.4, 2,850 (lo que quedaba del tope de la fase 5) + **215 del margen** (the coordinator, [internal message]: hasta 400 sin preguntar, anotándolas aquí). Total de Snap: unas 4,880.
- Savant: voz 34 + panel 7 = 41 (van unos 123 de 250 en la fase 4).
- La rama GH-P34 con solo la capa del mundo en 0.4 no se corrió (pedía unas 1,200).

# Revisión del modelo (revision-final/veredicto.md) · task_638f9c7f555a · tope de 6,000 llamadas a Snap

## R1 · Réplica de GH-P34 con 100 Mins nuevos (fijado 2026-12-13T06:09:47.476Z, antes de correrla)
- **Muestra:** `mins/muestra-replica.json` (`node mins/scripts/muestra-replica.mjs`). Mismo método que la del 235: cuotas 40 fest / 40 foto / 20 org y orden sha256(`236:<person>`) dentro de cada segmento, excluyendo a los 100 originales (0 repetidos).
- **Todo congelado:** reglas 0.3, forma GH-P34 (reacción de Snap con P4, intención de Snap con P3 en el estado base, b = 2, candado de la fórmula), las mismas 12 pruebas del plan y los mismos umbrales: N1 12 de 12 (≥ 80 % e IC sin 0), N4 ≥ 1.7902, M4-hogar ≥ 0.772, N5 100 % y N6 = 0. Condición del híbrido: M4-hogar de GH-P34 ≥ M4-hogar de F + 0.10.
- **Índice de M4:** el de `protocolo.json → M4_hogar`, con los números de esta muestra (los del motor, como en la del 235). Sin muestra de jóvenes (`MINS_JOV=0`).
- **Si no pasa, se reporta tal cual, sin ajustar nada.** Llamadas estimadas: unas 1,500 a Snap.

| Ciclo | Muestra | N1 (de 12) | N4 | M4-hogar | M4 del 235 | N6 | M4-hogar de F | ¿Pasa? |
|---|---|---:|---:|---:|---:|---:|---:|---|
| R1 | réplica (100 nuevos) · 1,462 llamadas | 11 (falla S11: 93 %, IC [−0.009, 0.049]) | 1.893 | **0.607** | 0.571 | 0 | 0.213 | **no pasa** |

**Resultado de la réplica: GH-P34 no se replica.** M4-hogar da 0.607 frente a 0.783 en la muestra original (umbral 0.772), y S11 vuelve a quedar con el IC tocando 0. N4 (1.893) y N6 (0) pasan, y el híbrido sigue superando a F (+0.39). Se reporta sin ajustar nada. Diagnóstico, sin puerta: M4-hogar con Snap sola {"m1_hb17":0.733,"m2_anuncioA":0.831,"m3_a22":0.758} y con el candado {"m1_hb17":0.619,"m2_anuncioA":0.701,"m3_a22":0.639}. El paso de 0.783 a 0.607 confirma lo que advirtió el modelo: el margen de 0.011 de GH-P34 era del tamaño del ruido de muestreo.

## R2 · Línea base sin LLM «F + índice» (fijada 2026-12-13T06:13:30.671Z, antes de calcularla)
- **Forma FI:** la misma GH-P34, pero el nivel de base de Snap (`intent.noul` con P3) se reemplaza por `σ(índice_235 − 0.83)`, donde índice_235 = match + readiness + apertura − escepticismo − 0.5·sensibilidad_precio (los campos que Snap ve en su ficha) y 0.83 es la mediana del índice en la muestra del 235, una constante. Intención = σ(logit(fórmula) + 2·logit(base)); el candado es el de la fórmula. La reacción no cambia (Snap con P4), así que N4 es igual.
- Se calcula sin llamadas en las dos muestras (original y réplica): N1, N6 y M4-hogar.
- **Regla:** si FI alcanza a GH-P34 en M4-hogar (FI ≥ GH-P34 − 0.01) **en las dos muestras**, el término b·Snap de la intención es decorado: se quita y Snap queda solo para la reacción (forma «F + reacción de Snap»). Si no, se conserva y se reporta la diferencia.

| Forma | Muestra | N1 (de 12) | N4 | M4-hogar | N6 |
|---|---|---:|---:|---:|---:|
| GH-P34 (Snap en la intención) | original | 12 | 1.97 | 0.783 | 0 |
| **FI (índice en la intención, sin LLM)** | original | 12 | 1.97 | **0.810** | 0 |
| GH-P34 | réplica | 11 (S11) | 1.89 | 0.607 | 0 |
| **FI** | réplica | **12** | 1.89 | **0.659** | 0 |

**Resultado de R2: FI alcanza y supera a GH-P34 en las dos muestras** (+0.027 en la original y +0.052 en la réplica), y además pasa S11 en la réplica. Según la regla fijada, **el término b·Snap de la intención es decorado: se quita.** La forma que queda es **«F + reacción de Snap»**: la intención es de la fórmula y su candado, y Snap pone solo el tipo de reacción. Lo que mide M4 es sobre todo que la intención use los mismos campos que el índice, como advirtió el modelo: con el índice como nivel de base, M4 sube de forma mecánica.

**Ojo, sin puerta:** FI tampoco pasa la puerta en la réplica (M4-hogar 0.659 < 0.772). El umbral 0.772 sale de E del 235 en la muestra original (0.87 − 0.10); en la réplica el techo podría ser otro. No se recalculó E en la réplica (pediría llamadas a Savant) y no se cambió el umbral.

**Forma recomendada desde ahora (F + R):** la intención es la de la fórmula (σ(logit(fórmula)), sin b·Snap) con el candado de la fórmula, y la reacción es la de Snap con P4. Se calcula sin llamadas nuevas.

| F + R (fórmula sola en la intención, b = 0; reacción de Snap) | original | 12 | 1.97 | 0.489 | 0 |
| F + R | réplica | 12 | 1.89 | 0.213 | 0 |

**Consecuencia, sin ajustar nada:** si se quita el término b·Snap, la intención es la de la fórmula y M4-hogar cae a 0.49 y 0.21, porque la fórmula no usa match, readiness ni apertura. **El M4 de GH-P34 no venía de que Snap entienda a las personas, sino de que Snap copia campos que también están en el índice:** el índice mismo (FI, sin LLM) lo hace igual o mejor. Hay tres caminos, y la decisión es de Alan:
- (a) «F + R» con M4 bajo: se acepta que M4 mide algo que la fórmula no modela.
- (b) «FI + R»: el índice del 235 entra en la intención de forma explícita, sin LLM. Pasa en la original (0.810) y no en la réplica (0.659).
- (c) Cambiar M4 por otra medida, la decisión que el modelo deja a Alan.

No cambié la métrica ni el umbral. La forma de trabajo para el resto de esta tarea es «F + R», como pidió the coordinator; FI queda como línea base documentada.

## R3 · Reglas 0.5: dinero recalibrado (sin correr la puerta, como pidió the coordinator)
- **Margen con el gasto de la ENIGH 2022:** margen del decil = (ingreso corriente − gasto corriente monetario) / ingreso, con piso de 0.02. El gasto por decil es de la presentación de resultados de la ENIGH 2022, lámina 30 (PDF guardado con su URL y sha256). En el decil I el gasto supera al ingreso (−9.8 %), así que aplica el piso.
- **Pesos de noviembre de 2026:** factor INPC 148.176 / 123.803 = 1.1969. El 148.176 es de noviembre de 2026 (boletín 788/26 del INEGI, guardado). El 123.803 es agosto de 2022, el inicio del levantamiento, y lo tomé de calcu.mx (fuente secundaria, a verificar).
- **¿El ingreso corriente incluye el alquiler imputado? Sí:** «estimación del alquiler de la vivienda», 7,540 de 63,695 pesos trimestrales (11.8 %), según el cuadro 1 del comunicado 420/23. También incluye transferencias (17.2 %) e ingreso no monetario. Quedó escrito en `datos-pais-v2.json → medida`.
- **Resultado sin llamadas** (`tablas-reglas-0.5.md`): la mediana del ingreso por hogar es 19,006 MXN de 2026 (0.4: unos 16,500 MXN de 2022), y el margen simulado por decil coincide con el oficial. A quién no le alcanza, de los 100: Bolsillo 8 (0.3) → 24 (0.4) → **5 (0.5)**; servicio de 399 MXN 25 → 53 → **7**. Disponible mediano: 728 → 355 → **3,529 MXN**.
- **Advertencia:** «ingreso − gasto monetario» **no es** dinero libre para gastos opcionales. El ingreso trae el alquiler imputado y el ingreso no monetario, que no son efectivo, y el gasto monetario ya incluye parte de lo opcional. Por eso 0.5 probablemente sobrestima el disponible, en sentido contrario al error de 0.4. La definición de «disponible» y el piso son de Alan. No se corrió la puerta de 0.5 ni la de 0.4.

## R4 · Voz v3 (revisión del modelo, punto 6)
- **Cambios:** regla de verdad («ningún Min ha usado ni probado el producto; habla en futuro o condicional»), un DETALLE PROPIO por Min (ocupación, a cargo, interés o edad, elegido por hash), prohibición de inicios trillados y de cifras inventadas, y un validador que marca como inválida toda voz con testimonio de uso (`TESTIMONIO` en `comun-voz.mjs`). `MINS_VOZ=v3`.
- **Resultado (reglas 0.2, GH):** 227 publican, 2 inválidas (0.9 %), N7 0.991, **0 testimonios** (v2 también tenía 0 con este detector; el caso que vio el juez estaba en la entrada de 0.4), inicios distintos 0.898 (v2 0.82). Quedan 10 grupos de inicios repetidos (25 textos; el más grande: 6 × «Trabajo por mi cuenta y…», que viene del detalle propio). Llamadas: Savant 29, Snap 233.
- **Entrada del juez rehecha** en `mins/ciegas-v3/entrada.txt` (clave en `clave.json`): **los mismos 40 Mins por mensaje para las cuatro formas**, elegidos por sha256 y no por si publican; quien no publica sale como «(no publica)» en cualquier forma. Encabezado corregido (ya no dice «puerta no pasada»). La entrada vieja de `mins/ciegas/` no cambió. **El juez no se corrió.**

## R5 · Pendientes de 0.4 (sin correr la puerta)
- **GH-P34 con solo la capa del mundo:** 600 → 524 → 282 → 72 → 15 → 4 (suma 1497; contactos 6), frente a 3 capas 600 → 749 → 622 → 224 → 31 (suma 2226; contactos 11.043). Con la capa del mundo sola, la cascada es la mitad. Llamadas: 435.
- **Jóvenes en 0.4 (430, 86 por estrato):** F1 pasa (176 cambian, 0 al revés, efecto 0.006); **N10a pasa en los dos mensajes** (servicio +0.084, IC [0.030, 0.130]; Bolsillo +0.218, IC [0.146, 0.278]). En los estratos 1 y 2 casi nadie cambia con el doble de ingreso de los padres: ni así les alcanza. Llamadas: 1,712. (`numeros-fase-3-reglas-0.3-P34-b2.json` de corridas-0.4 vuelve a traer los números de la puerta de 0.4, idénticos a los de antes; no es una corrida nueva de la puerta.)

## Preparado para Alan, sin correr (`protocolo.json → M4c_propuesta` y `pendiente_alan`)
M4c tal como la propone el modelo, sin fijar. No se tocó ni el valor de tiempo de quien cuida, ni la métrica, ni la puerta de 0.4 o 0.5.

**Llamadas de esta tarea (tope 6,000):** Snap 1,462 (réplica) + 233 (tema v3) + 435 (solo mundo) + 1,712 (jóvenes 0.4) = **3,842**. Savant 29.

# Decisiones de Alan para 0.5 (task_5bf41a0bd65f)
- **Quien cuida** ([internal message]): tiempo +0.15 (se mantiene), energía −0.05 → **+0.05 (energía mental)**. Es un «supuesto declarado de Alan», con la advertencia del revisor (ENUT) y sus parámetros, en `reglas-0.5.json → roles.supuesto_alan`. Las pruebas de rol ya se hacen con la **salud congelada**: las tres pasan con 0 al revés (`tablas-reglas-0.5.md` §2). Las pruebas totales siguen reportándose: «cuida → tiempo» 3 al revés y «provee → tiempo» 6.
- **M4c** ([internal message]): **fijada en `protocolo.json → M4c` a las 2026-12-13T06:30:34.582Z, antes de calcularla.** Es la puerta de 0.5.
- **Quién no puede pagar** (resultado visible): `tablas-reglas-0.5.md` §5, por segmento, estrato y barrio, en los 7 mensajes. Con 0.5, Bolsillo: estrato 1 27 %, estrato 2 5 %, estratos 3 a 5 ≈ 0; barrios del 4 % al 12 %; los tres segmentos, 6 %.
- **Eje de exposición** (supuesto de Alan): `reglas-0.5.json → exposicion`. Suma `sin_dinero` × (1 − dinero) al logit de la atención y multiplica la entrega social en las rondas, con un factor de edad anclado a la ENDUTIH 2023 (boletín 372/24 descargado, con URL y sha256). **Advertencia:** la ENDUTIH no trae datos por ingreso, y lo urbano usa más internet que lo rural (85.5 % frente a 66.0 %), lo que no apoya el supuesto. Prueba de sensibilidad: menos dinero → sube la atención (1,917 en sentido, 0 al revés).

## Puerta de 0.5 con M4c (fijada antes; las 3 formas, sin elegir ganadora: lo decide Alan)
Formas: GH-P34 (b = 2), F + R (b = 0) y FI (índice del 235 como base, b = 2). Los mismos 100 Mins de la muestra del 235, reglas 0.5, sin jóvenes. Criterios: N1 12 de 12, N4 ≥ 1.7902, **M4c ≥ umbral de M4c (E del 235 sobre A − 0.10) con K = 100 % y |A| ≥ 60**, N5 100 % y N6 = 0. Llamadas: unas 1,500 de las 2,158 que quedan (the coordinator, [internal message]).

## Resultado de la puerta de 0.5 con M4c (fijada antes; 1,490 llamadas a Snap, todas en caché)
| Forma | N1 (de 12) | N4 | M4c (IC95 por mensaje) | Umbral M4c | K | Mínimo de A | N6 | M4-hogar (referencia) | ¿Pasa? |
|---|---:|---:|---|---:|---:|---:|---:|---:|---|
| GH-P34 (b = 2) | 12 | 1.963 | **0.765** (0.65–0.838, 0.67–0.851, 0.647–0.849) | 0.705 | 1.00 | 95 | 0 | 0.788 | **sí** |
| F + R (b = 0) | 12 | 1.963 | **0.404** (0.205–0.565, 0.215–0.566, 0.2–0.568) | 0.705 | 1.00 | 95 | 0 | 0.469 | no (M4c) |
| FI (índice como base, b = 2) | 12 | 1.963 | **0.826** (0.725–0.887, 0.72–0.888, 0.723–0.888) | 0.705 | 1.00 | 95 | 0 | 0.842 | **sí** |

- **GH-P34 y FI pasan; F + R no**, porque su M4c (0.404) queda debajo del umbral. N1, N4 y N6 pasan en las tres. N5 es 100 % por construcción (caché y sorteo fijos).
- **El umbral** es la media de E del 235 sobre el mismo conjunto A menos 0.10: E da 0.799, 0.804 y 0.813, y el umbral queda en 0.705. Es menor que el 0.772 de antes porque E sobre A tiene un ρ menor.
- **FI supera a GH-P34** (0.826 frente a 0.765), igual que en 0.3. El aporte de Snap a la intención sigue sin demostrarse. La reacción visible es de Snap en las tres formas, por eso N4 es igual.
- **Con el dinero de 0.5,** a 95 de los 100 les alcanza Bolsillo; K = 1.00 (el candado se respeta) y la discordancia es 0.
- **Advertencia:** en 0.3 la muestra original pasaba y la réplica con 100 Mins nuevos no. En 0.5 no hay réplica (pediría unas 1,500 llamadas).
- **No se elige forma:** lo decide Alan.

| Forma (reglas 0.5) | N1 (de 12) | N4 | M4c (IC95 por mensaje) | Umbral de M4c (E del 235 sobre A − 0.10) | K | |A| | N6 | ¿Pasa la puerta? |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| GH-P34 (b = 2) | 12 | 1.96 | **0.765** (0.65–0.84, 0.67–0.85, 0.65–0.85) | 0.705 | 1.00 | 95 | 0 | **sí** |
| F + R (b = 0) | 12 | 1.96 | 0.404 (0.21–0.57) | 0.705 | 1.00 | 95 | 0 | no (M4c) |
| FI (índice como base, b = 2) | 12 | 1.96 | **0.826** (0.72–0.89) | 0.705 | 1.00 | 95 | 0 | **sí** |

**Lectura (no se elige ganadora; lo decide Alan).**
- Con el dinero de 0.5, a 95 de los 100 les alcanza Bolsillo, así que M4c se calcula casi sobre toda la muestra.
- E del 235 sobre ese conjunto da entre 0.80 y 0.81, y el umbral queda en 0.705.
- **GH-P34 y FI pasan; F + R no.** FI supera a GH-P34, como en 0.3: el aporte de Snap a la intención sigue sin estar demostrado.
- En las tres, K = 1.00 (el candado se respeta) y la discordancia es 0.
- Advertencia del revisor: hay que replicar con Mins nuevos. La réplica en 0.3 no pasó, y no hay presupuesto para replicar en 0.5 (pediría unas 1,500 llamadas; quedan unas 660).
- N10a (muestra de 100, 7 jóvenes con apoyo) no cumple en ninguna forma; con 430 jóvenes en 0.4 sí cumplía. En 0.5 no se corrió la muestra de jóvenes.

**Llamadas de esta tarea:** Snap unas 1,490 (decisiones de 0.5), dentro de las 2,158 autorizadas. Savant 0.

# Réplica de 0.5, jóvenes en 0.5 y medida independiente del índice (task_25bd63fdf007; 3,000 + ~660 llamadas a Snap)

## Fijado 2026-12-13T06:39:07.089Z, antes de calcular
- **CA (concordancia con la forma A del 235):** ρ de Spearman entre la intención de la forma y la de A (Savant, un Min por llamada), en los Mins a los que les alcanza, para los 3 mensajes de Bolsillo; secundaria: acuerdo de reacción. Es **informativa**, sin umbral, y solo se calcula en la muestra original (no hay A para la réplica). **Regla de lectura:** si FI le gana a GH-P34 en M4c pero no en CA, su ventaja en M4c se considera circular. Detalle en `protocolo.json → CA`.
- **Réplica de la puerta de 0.5:** los 100 Mins de `mins/muestra-replica.json` (semilla 236, los mismos de la réplica de 0.3), reglas 0.5 congeladas y las tres formas (GH-P34 b = 2, F + R b = 0, FI b = 2). Los mismos criterios: N1 12 de 12, N4 ≥ 1.7902, M4c ≥ (E del 235 sobre A − 0.10, o 0.772 si E no tiene dato, porque E no existe para la réplica), K = 1, |A| ≥ 60, N6 = 0. Se reporta tal cual.
- **Jóvenes en 0.5:** 86 por estrato = 430, con los criterios de F1 y N10a de siempre (GH-P34, b = 2).

## Resultados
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

**Llamadas de esta tarea:** Snap 1,490 (réplica) + 1,688 (jóvenes) = **3,178** de 3,660 autorizadas. Savant 0.

# Bucle autónomo (orden de Alan, [internal message]; llamadas sin tope por tanda hasta las 01:00 del 14-dic)

## Meta fijada 2026-12-13T06:50:00.839Z, antes de cualquier tanda
Una forma pasa si cumple **las tres cosas**, con los criterios ya fijados:
1. **Puerta de 0.5 (o la versión de reglas que se pruebe) en la muestra original**, con M4c: N1 12 de 12, N4 ≥ 1.7902, M4c ≥ E del 235 sobre A − 0.10, K = 1, |A| ≥ 60, N5 100 % y N6 = 0.
2. **La misma puerta en la réplica** (los 100 Mins de `muestra-replica.json`). El umbral de M4c es E sobre A − 0.10, con **E del 235 corrida sobre la réplica** (forma E: Snap con la ficha del 235, el mismo protocolo 235-v2). Si E no está, 0.772.
3. **Medida independiente del índice (CA, `protocolo.json → CA`) en las dos muestras**, con un umbral fijado ahora: **CA ≥ CA del índice solo + 0.05**, con el IC95 de (CA − CA del índice) por encima de 0. Es decir, la forma tiene que ordenar a los Mins como la lectura de Savant (forma A) mejor que la suma del índice. En la réplica, A se corre sobre esos Mins (Savant, un Min por llamada, mismo protocolo 235-v2). Esto convierte a CA en criterio para la meta del bucle; en la puerta oficial sigue siendo informativa.

## Tanda T1 (fijada 2026-12-13T06:50:00.839Z): formas A y E del 235 sobre la réplica
300 llamadas a Savant (A, 3 mensajes × 100) y 300 a Snap (E, 3 × 100), con el mismo protocolo, prompts y semillas que el 235 (corrida 1). Se guardan en `mins/raw/`, no en `experimento/`. Script: `mins/scripts/formas-235-replica.mjs`.

## Resultado de T1 (formas del 235 sobre la réplica: 300 Savant + 300 Snap)
Con E del 235 sobre la réplica, el umbral de M4c en la réplica es 0.678. Estado de las tres formas en reglas 0.5:

| Forma | Puerta original | Puerta réplica | CA original (índice 0.632) | CA réplica (índice 0.574) |
|---|---|---|---|---|
| GH-P34 | pasa (M4c 0.765) | **no: solo S11** (95 %, IC [−0.018, 0.041]); M4c 0.704 ≥ 0.678 | **0.762 (+0.13, IC > 0): cumple** | **0.752 (+0.18, IC > 0): cumple** |
| F + R | no (M4c) | no (M4c) | no | no |
| FI | pasa | no (S11 en N1 de 15: falla F1; las 12 del plan pasan… ver nota) | no (IC toca 0) | no |

Nota: en FI réplica, las 12 pruebas del plan pasan (14 de 15 cuenta F1 de n = 7); su problema es CA.

**Diagnóstico de S11 en GH-P34 (réplica):** los 5 casos al revés son Mins a los que, al perder el empleo, el disponible les queda negativo, y el candado de dinero bloquea el **ingreso extra, que cuesta 0 MXN**. Dos de ellos saltan −0.99. Una oferta gratis no puede ser «inalcanzable»: es un defecto de la fórmula, no de Snap.

## Variante V1 → reglas 0.6 (fijada 2026-12-13T06:54:05.185Z, antes de correrla)
- **Único cambio:** el candado solo aplica si la propuesta pide dinero (`lectura.candado_solo_con_precio`). Se evalúa GH-P34 (b = 2, P3/P4) en la muestra original y en la réplica, con los mismos criterios de la meta (puerta con M4c, réplica, y CA ≥ índice + 0.05 con IC > 0).
- Las otras dos formas se reportan igual.

## Resultado de V1 (reglas 0.6; Snap: 0 llamadas nuevas en la muestra original y unas 30 en la réplica; el resto salió de la caché)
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

**Llamadas del bucle autónomo:** T1, 300 a Savant + 300 a Snap (formas A y E del 235 sobre la réplica); V1, las nuevas que dejó la caché. Las demás evaluaciones, sin red.

## Por qué N10a dejó de cumplir con el dinero de 0.5 (diagnóstico sin llamadas; 726 jóvenes que viven con sus padres)
| Reglas | Grupo | n | Disponible medio (MXN) | Recibe (MXN) | Le alcanza el servicio de 399 | Intención de la fórmula | Estrato medio |
|---|---|---:|---:|---:|---:|---:|---:|
| 0.4 | con apoyo | 279 | 491 | 109 | 58 % | 0.152 | 4.2 |
| 0.4 | sin apoyo | 447 | 274 | 0 | 18 % | 0.056 | 2.3 |
| 0.5 | con apoyo | 170 | 737 | 185 | 91 % | 0.280 | **1.4** |
| 0.5 | sin apoyo | 556 | 4,766 | 0 | 99 % | 0.454 | 3.5 |

**Causa: es un efecto de selección, no de la fórmula del apoyo.**
- En 0.4, el apoyo lo recibían los jóvenes de familias con holgura (estrato medio 4.2): «con apoyo» quería decir más dinero.
- En 0.5, el margen calibrado con el gasto de la ENIGH deja a casi todos con disponible de sobra. Las transferencias solo cubren necesidad (`objetivo_ref`): ya solo reciben los que no llegan al objetivo, que son los del estrato 1 (estrato medio 1.4).
- Así, «con apoyo» pasó a querer decir «pobre aun con ayuda», y la comparación con y sin apoyo se invierte.
- F1 (el mismo joven con el doble del ingreso de sus padres) sigue pasando: el efecto causal del apoyo existe; lo que cambió es quién lo recibe.
- Que el disponible medio sea 4,766 MXN muestra otra vez que 0.5 sobrestima el dinero libre: ingreso menos gasto monetario no es dinero para gastos opcionales.
- Hay dos arreglos posibles, y ninguno se aplica sin Alan:
  - definir «disponible» sin el alquiler imputado ni el ingreso no monetario (decisión pendiente de Alan);
  - medir N10a como en F1, con el mismo joven antes y después, y no comparando grupos.

# Decisión de Alan (13-dic-2026, item 236): «Sí, adoptarlo ya»
- **Forma oficial:** GH-P34 (b = 2) con reglas 0.6. Detalle, números y advertencias en `mins/DECISION-forma-oficial.md`. Queda registrada en `config.json → forma_oficial`.
- **Harness:** por defecto usa las reglas 0.6 y la etapa `decision_oficial`, sin red y desde la caché. Las versiones 0.2 a 0.5 y las formas F + R y FI siguen disponibles.
- **Comprobado:** los sha256 de `--sin-red` (0.2, 0.3 y 0.6) son idénticos a los de antes del cambio, revisar-reglas da ok en las tres versiones, y el archivo de números de la forma oficial no cambió.
- **Siguen abiertos, sin cambios:** la definición del disponible y N10a.

# Reglas 0.7 con los datos de México (item 238, task_7e81a455f61f)

## Fijado 2026-12-13T07:44:31.258Z, antes de construir y de correr
- **Decisión de Alan (13-dic):** «usa el dato del inegi y mete las 13 como 0.7 dato de inegi, y recuerda que el usuario puede elegir, por ejemplo nosotros damos este ejemplo. procede».
- **Traigo** la rama `mexico-datos` (a5f3eda6) con merge, sin reescribir historia (commit c4e0dd6).
- **Reglas 0.7** = 0.6 + las 13 propuestas de `mins/investigacion-mexico/REPORTE-238.md` §6. Los datos de país salen de un **archivo de calibración separado** (México con INEGI es el ejemplo); el código no tiene a México fijo.
- **Exposición a redes: Alan cambió su supuesto.** En 0.5 y 0.6 se suponía «menos dinero → más tiempo en redes» (`sin_dinero` = 0.5). En 0.7 se usa el dato de la ENDUTIH 2024: el estrato alto pasa más horas en internet que el bajo (5.8 contra 2.1 horas al día por persona). El parámetro `sin_dinero` queda en 0 (apagado) y el usuario lo puede volver a encender.
- **Se respetan:** roles de pareja sin leer el sexo, quien cuida con +0.15 de tiempo y +0.05 de energía (supuesto de Alan), INEGI como fuente. La ocupación se sortea sin leer el sexo (la opción «a» de la nota de REPORTE-238).
- **Puerta de 0.7** fijada en `protocolo.json → reglas_07`: la misma de 0.6 (N1, N4, N5, N6, M4c en la muestra original y en la réplica, y CA en las dos), con GH-P34 (b = 2). Si no pasa, se dice por qué; no se ajusta a ciegas.

## Construcción de 0.7 (sin red)
- `mins/datos-pais/mx-inegi-2024/calibracion.json`, generado por `mins/scripts/calibracion-mx.mjs` desde 13 tablas de `datos/mexico/tablas` (sha256 de cada una en el archivo).
- `mins/reglas-0.7.json` (53 variables; revisar-reglas ok) y el código, cada cambio detrás de `reglas.calibracion`. Las versiones 0.2 a 0.6 no cambian (se comprueba con sus sha256).
- `node mins/harness.mjs --reglas 0.7`: 5,484 hogares; sensibilidad con 44 pruebas, 0 al revés. En medir_1b, 1 caso al revés de 1,811 en «enfermedad grave → baja el tiempo de los demás» (en 0.6 había 1 en otra prueba).
- `medir-07`: **las 16 pruebas de las 13 propuestas pasan** (`mins/tablas-reglas-0.7.md`).

## Tanda T2 (fijada 2026-12-13T07:54:55.703Z): puerta de 0.7 con GH-P34 (b = 2)
Snap (SubQ 2 y SubQ 3) sobre la muestra original y la réplica, con las mismas variables de entorno que 0.6 y `MINS_REGLAS=0.7`. Tope de 6,000 llamadas.

## Resultado de T2 (puerta de 0.7; Snap: 1,490 en la muestra original + unas 1,486 en la réplica, SubQ 2 y SubQ 3; Savant: 0)
| GH-P34 (b = 2), reglas 0.7 | N1 (12 del plan) | N4 | M4c | Umbral M4c | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.973 | 0.779 | 0.714 | 1.00 | 84 | 100 % | 0 | 0.733 (0.618) | [0.062, 0.174] | **sí** |
| Réplica (100 nuevos) | 12 | 1.901 | 0.736 | 0.718 | 1.00 | 76 | 100 % | 0 | 0.797 (0.618) | [0.110, 0.257] | **sí** |

**GH-P34 con reglas 0.7 pasa la puerta completa a la primera, sin variantes.** N5 = 100 % en las dos muestras, y el harness --sin-red de 0.7 es repetible.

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

- **Comprobado:** revisar-reglas da ok en 0.2 a 0.7, y los sha256 de --sin-red de 0.2, 0.3 y 0.6 son iguales a los de antes de 0.7.
- **Reporte:** `mins/REPORTE-reglas-0.7.md`. **Guía:** `mins/GUIA-calibracion.md`.

# Decisión de Alan (13-dic-2026, item 238): «sí adopta la 0.7»
- **Forma oficial:** GH-P34 (b = 2) con reglas 0.7. Detalle en `mins/DECISION-forma-oficial.md`, donde la 0.6 queda como historia; registro en `config.json → forma_oficial` (con `anteriores`).
- **Harness:** usa 0.7 por defecto, con la etapa `decision_oficial`. Las versiones 0.2 a 0.6 siguen disponibles.
- **Advertencias registradas:** margen de la réplica de +0.018; efectos nuevos de arranque sin calibrar; pocos hogares de 4 personas.

# Bucle hacia la propuesta 0.8 (task_e18aa338442e; Alan: «deja que el savant coordine»)

## Plan fijado 2026-12-13T08:40:15.220Z, antes de calcular (`protocolo.json → reglas_08`)
- **Datos nuevos de país, en el archivo de calibración:**
  - salario mínimo 2026 (DOF 9-dic-2025: 315.04 general y 440.87 en la ZLFN);
  - parte de la población de cada lugar en la frontera (Censo 2020);
  - ENOE 3T-2026: 45.2 % de los ocupados gana hasta 1 SM y 32.5 % de 1 a 2;
  - cola alta de Pareto del ingreso (α ≈ 1.57, WID).
- **Calibraciones contra la ENIGH 2024 (microdatos):**
  - efectos de ingreso de patrón, limitación y escolaridad;
  - efectos de tiempo de patrón, limitación y doble jornada, con la escala anclada en las reglas existentes.
- **Sin dato del INEGI:** el colchón queda declarado, y la exposición pasa a peso 1 por proporcionalidad.
- **Hogares y negativos:** rejilla sin red con objetivos fijados (tamaños ±3 puntos y negativos 29.1 % ±3).
- **Réplica:** nada se ajusta mirándola.
- **Puerta:** la misma de 0.7. 0.8 queda solo como propuesta para Alan.
- **Orden:** (1) datos y script de México; (2) calibración y medir-08 sin red; (3) puerta con Snap; (4) reporte.

## Datos de la ENIGH 2024 y del Censo para 0.8 (sin red, `datos/mexico/scripts/salario_cola.py`)
- **ZLFN:** 6.8 % de los adultos del país vive en la frontera (ciudad grande 13.3 %, ciudad chica 2.6 %, rural 1.5 %, CDMX 0). San Felipe (BC) se creó después del Censo; su población está dentro de Ensenada.
- **Mediana del ingreso individual (perceptores):**
  - por ocupación: empleo 9,672; patrón 7,775; por su cuenta 4,656; limitación 1,978;
  - por escolaridad, frente a media superior (8,525): superior ×1.48, posgrado ×2.61, primaria ×0.69.
- **Horas totales de trabajo por semana:** empleo 56.2, patrón 56.2, sin empleo 23.0, limitación 6.2, mujer con empleo 59.6.
- **Ocupados por salario mínimo de 2024 (ENIGH, ingreso laboral):**
  - hasta 1 SM: 29.6 %; de 1 a 2 SM: 32.1 %; sin ingreso laboral: 22.3 %;
  - formales hasta 1 SM: 16.5 %, porque la ENIGH es ingreso neto y declarado;
  - la referencia oficial es la ENOE 3T-2026: 45.2 % y 32.5 %.
- **Hallazgo:** el patrón NO gana más que el empleado en la mediana de la ENIGH (0.80). El ×1.5 de arranque de 0.7 iba en contra del dato.

## Variante 0.8a fijada 2026-12-13T08:43:28.177Z (`protocolo.json → reglas_08.variante_08a`)
- **Ingreso:** patrón ×0.804, limitación ×0.205; escolaridad desde las medianas de la ENIGH.
- **Tiempo:** patrón 0, limitación +0.452, doble jornada -0.031.
- **Exposición:** peso 1.
- **Nuevo:** piso del SM para los empleados formales y cola de Pareto (α 1.571) para el 1 % de arriba.
- **Rejillas sin red:** hogares y negativos.

## Construcción de 0.8a (sin red)
- `reglas-0.8.json` con los valores fijados; revisar-reglas ok (56 variables). La calibración agrega `salario_minimo`, `cola_alta` y `efectos`; 0.7 no cambia (medir-07 de 0.7 da el mismo archivo).
- **Error encontrado y corregido:** el margen objetivo del decil no se guardaba en `hogares.jsonl`, y la dispersión desplazaba el margen medio (error 2.17). Con el campo guardado, el margen por decil vuelve al dato.
- **Rejilla de hogares** (la fijada): mejor punto escala_solo 0.55 y p0 0.9 (Σ|error| = 7.7 puntos): 1 persona 12.5, 2 personas 22.3, 3 personas 24.4, 4 personas 20.6 y 5 o más 20.3 %, frente a 13.7, 21.7, 21.2, 21.0 y 22.4 % de la ENIGH. **Los hogares de 4 personas quedan bien (antes 12.8 %)**; los de 3 se pasan 3.2 puntos.
- **Rejilla de negativos** (la fijada): k = 5, el más cercano, da 23.3 % frente a 29.1 %. La dispersión dentro del decil mueve poco la suma del hogar. **No llega a ±3.**
- **medir-08:**
  - **pasan:** el piso del SM (711 empleados formales suben al piso), los hogares de 4 personas, «personas que ganan más que un hogar completo» (929 Mins ganan más que el hogar medio de 31,375 MXN y 172 más que el percentil 90 de los hogares) y todas las de 0.7;
  - **no llegan a su meta:** el 1 % de arriba se lleva 12.8 % del ingreso (meta ≥ 15 %; ENIGH 7.3 %, WID 25.6 %), los negativos (23.3 % frente a 29.1 %) y los hogares de 3 personas (±3);
  - **informativa:** ocupados hasta 1 SM 39.7 % y de 1 a 2 SM 30.9 % (ENOE 45.2 y 32.5 %; ENIGH 29.6 y 32.1 %).
- Esas tres metas no son de la puerta. Se reportan tal cual; no se ajustan después de mirar.

## Tanda T3 (fijada 2026-12-13T08:52:35.937Z): puerta de 0.8a con GH-P34 (b = 2)
Snap con SubQ 2 y SubQ 3, en la muestra original y en la réplica, con `MINS_REGLAS=0.8` y un tope de 6,000 llamadas.

## Resultado de T3 (puerta de 0.8a; unas 2,976 llamadas a Snap con SubQ 2 y SubQ 3; Savant: 0)
| GH-P34 (b = 2), reglas 0.8 (propuesta) | N1 (12 del plan) | N4 | M4c | Umbral | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.975 | 0.741 | 0.687 | 1.00 | 85 | 100 % | 0 | 0.744 (0.626) | [0.060, 0.192] | **sí** |
| Réplica | 12 | 1.923 | 0.675 | 0.654 | 1.00 | 74 | 100 % | 0 | 0.794 (0.608) | [0.114, 0.242] | **sí** |

**0.8a pasa la puerta completa en las dos muestras: queda como PROPUESTA 0.8 para Alan**, sin reemplazar a 0.7. N5 = 100 % en las dos muestras; revisar-reglas da ok de 0.2 a 0.8; los sha256 de --sin-red de 0.2, 0.3, 0.6 y 0.7 no cambiaron. Reporte: `mins/REPORTE-reglas-0.8.md`.

**Qué queda débil:**
- **El margen de la réplica sigue justo.** Pasa por +0.021: apenas más que en 0.7 (+0.018), y no lo busqué mirando la réplica. En m3, el valor del mensaje (0.646) sigue debajo de su umbral (0.653).
- **Negativos:** 23.3 % frente a 29.1 %. La rejilla fijada (dispersión dentro del decil) no llega a ±3 puntos. Para acercarse habría que mover el gasto entre hogares, no dentro de ellos.
- **Cola alta:** el 1 % de arriba se lleva 12.8 % del ingreso, debajo de la meta de 15 % (WID 25.6 %). Con 10,000 Mins el 1 % son 100 personas; un α de WID aplicado solo a ese 1 % no reproduce toda la parte del WID, que además es un modelo.
- **Hogares de 3 personas:** 24.4 % frente a 21.2 % (+3.2 puntos).
- **Salario mínimo:** la parte de ocupados hasta 1 SM (39.7 %) queda entre la ENIGH (29.6 %) y la ENOE (45.2 %). El ingreso de los Mins es total, no solo laboral.
- **Sin dato del INEGI:** el colchón del patrimonio sigue con el valor de arranque (haría falta la ENFIH 2019), y el peso 1 de la exposición es un supuesto de proporcionalidad.
- **Hallazgo pendiente:** en la ENIGH, «por su cuenta» gana la mitad que «empleo» (0.48), pero las reglas le dan ×1.1 desde 0.2. No es un efecto nuevo y no lo toqué.
- **Siguen abiertos, sin cambios:** el disponible, N10a (grupos de 4 y 5 jóvenes con apoyo) y el sexo sin efecto en la ocupación.

# Decisión de Alan (13-dic-2026, item 238): «Sí, adoptar la 0.8 y seguir afinando»
- **Forma oficial:** GH-P34 (b = 2) con reglas 0.8 (`DECISION-forma-oficial.md`; `config.json → forma_oficial`, con 0.7 y 0.6 en «anteriores»).
- **Harness:** usa 0.8 por defecto; las versiones 0.2 a 0.7 siguen disponibles.
- **Sigue el bucle hacia la propuesta 0.9 (task_33ee4dcf4236).**

## Variante 0.9a fijada 2026-12-13T09:20:02.723Z (`protocolo.json → reglas_09.variante_09a`)
- **Por su cuenta:** ingreso ×0.481 (ENIGH 4,656 frente a 9,672), tiempo +0.016.
- **Cola alta:** el piso de la Pareto se escala hasta que el 1 % de arriba se lleve el 25.6 % del WID (objetivo en el archivo de calibración; meta ±3 puntos).
- **Negativos:** dispersión del margen entre hogares del mismo decil (rejilla s), con objetivo 29.1 % ±3.
- **Hogares:** rejilla ampliada (desde 1 o 2 menores), con meta de ±3 puntos por tamaño.
- **Sin cambio:** colchón y exposición, sin dato del INEGI. Nada se ajusta mirando la réplica.

## Construcción de 0.9a (sin red)
- **Rejilla de hogares (la fijada):** desde 1 menor, p0 0.85 y escala_solo 0.65 dan 13.8 / 21.4 / 22.0 / 20.3 / 22.6 % frente a 13.7 / 21.7 / 21.1 / 21.0 / 22.4 % de la ENIGH. **Todos los tamaños quedan a menos de 1 punto.**
- **Rejilla de negativos (la fijada):** s = 0.4 da **28.9 % frente a 29.1 %**. El margen medio por decil no cambia (error 0.005).
- **Cola alta:** el factor del piso de 2.574 lleva al 1 % de arriba al **25.6 %** (WID 25.6 %). El máximo es de 7.0 millones al mes, y 647 Mins ganan más que el hogar medio.
- **Por su cuenta:** ×0.481.
- **medir-07 de 0.9:** las 22 pruebas pasan.
- **En medir_1b:** 2 casos al revés de miles («ingreso de los padres ×0.4 → baja el apoyo» 1 de 60; «grave → baja el tiempo de los demás» 1 de 1,856). En 0.8 había 2 de este tipo.
- revisar-reglas ok; 0.8 no cambia (medir-07 de 0.8 da el mismo archivo).

## Tanda T4 (fijada 2026-12-13T09:24:32.864Z): puerta de 0.9a con GH-P34 (b = 2)
Snap con SubQ 2 y SubQ 3, muestra original y réplica, `MINS_REGLAS=0.9`, tope de 6,000 llamadas.

## Resultado de T4 (puerta de 0.9a; unas 2,976 llamadas a Snap con SubQ 2 y SubQ 3; Savant: 0)
| GH-P34 (b = 2), reglas 0.9 (propuesta) | N1 (12 del plan) | N4 | M4c | Umbral | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.959 | 0.790 | 0.730 | 1.00 | 76 | 100 % | 0 | 0.756 (0.645) | [0.063, 0.161] | **sí** |
| Réplica | 12 | 1.900 | 0.688 | 0.656 | 1.00 | 76 | 100 % | 0 | 0.786 (0.590) | [0.127, 0.257] | **sí** |

**0.9a pasa la puerta completa en las dos muestras: queda como PROPUESTA 0.9 para Alan**, sin reemplazar a 0.8. N5 = 100 %; revisar-reglas da ok de 0.2 a 0.9; los sha256 de --sin-red de 0.2, 0.3, 0.6, 0.7 y 0.8 no cambiaron. Reporte: `mins/REPORTE-reglas-0.9.md`.

| Lo débil de 0.8 | 0.8 (oficial) | 0.9 (propuesta) | Dato |
|---|---|---|---|
| Margen de M4c en la réplica | +0.021 | **+0.032** | — |
| Hogares con disponible negativo | 23.3 % | **28.9 %** | ENIGH 2024: 29.1 % |
| Parte del ingreso del 1 % de arriba | 12.8 % | **25.6 %** | WID 2026: 25.6 % (modelo); ENIGH 7.3 % |
| Hogares de 1 / 2 / 3 / 4 / 5+ personas | 12.5 / 22.3 / 24.4 / 20.6 / 20.3 % | **13.8 / 21.4 / 22.0 / 20.3 / 22.6 %** | ENIGH 2024: 13.7 / 21.7 / 21.2 / 21.0 / 22.4 % |
| «Por su cuenta» (ingreso / tiempo) | ×1.1 / −0.05 | **×0.481 / +0.016** | ENIGH: mediana 4,656 frente a 9,672; 54.4 horas frente a 56.2 |
| Colchón y peso de la exposición | supuestos | supuestos (sin cambio) | sin dato del INEGI (haría falta la ENFIH 2019) |

**Qué queda débil:**
- **El margen de la réplica sigue siendo chico:** +0.032. En m3, el valor del mensaje (0.661) queda apenas debajo de su umbral (0.664); la puerta se mide con la media de los 3.
- **Menos Mins a los que les alcanza Bolsillo:** |A| = 76 en las dos muestras, porque hay más hogares en negativo. Sigue arriba de 60. Discordancia de 8.3 % y 4.2 %, sin puerta.
- **La cola alta es un modelo:** el 25.6 % del WID está ajustado a cuentas nacionales. El ingreso más alto de los Mins llega a 7.0 millones al mes, y el piso de la Pareto se escaló ×2.57.
- **Sin dato del INEGI:** el colchón y el peso de la exposición siguen siendo supuestos.
- **Salario mínimo:** los ocupados hasta 1 SM son 40.4 %, entre la ENIGH (29.6 %) y la ENOE (45.2 %).
- **En medir_1b:** 2 casos al revés de miles, el mismo nivel que en 0.8.
- **Siguen abiertos:** el disponible, N10a (2 y 3 jóvenes con apoyo, que no sirven para medir) y el sexo sin efecto en la ocupación.
