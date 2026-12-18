# Comparación 0.2 → 0.4 (roles de pareja e ingreso calibrado con el INEGI)
Reglas 0.4 = 0.3 (familias) + roles de pareja por hogar + ingreso por hogar calibrado con la ENIGH 2022. Forma de decisión: **GH-P34, b = 2**, la que pasó la puerta de 0.3. En 0.2 la forma era GH (P1, b = 3). Mismos 100 Mins y el mismo mundo de 1,000. Números en `mins/corridas-0.4/comparacion-0.2-0.4.json` (`node mins/scripts/comparar-04.mjs`) y `mins/tablas-reglas-0.4.md` (`MINS_REGLAS=0.4 node mins/scripts/medir-04.mjs`). Sin red.

## 1. Lo nuevo de 0.4
- **Roles de pareja** (decisión y precisión de Alan): en cada pareja se sortea **por hogar, sin leer el sexo**, si los dos aportan (55 %) o si uno provee y otro cuida (45 %), y quién decide las compras. El rol mueve el ingreso (cuida ×0.4), el tiempo (+0.15 cuida, −0.05 provee) y la energía (−0.05 cuida). Los valores son de arranque y están en `reglas-0.4.json → roles`; quedan por decidir con Alan. Resultado: de 1,358 parejas con alguien que cuida, cuidan 674 mujeres y 684 hombres, porque sale del sorteo y no de una regla por sexo.
- **El sexo no cambia nada:** con el rol fijo, cambiar el sexo de cada uno de los 10,000 Mins no mueve ningún número del fenotipo, ni el rol, ni quién decide (0 de 10,000). La prueba está en `tablas-reglas-0.4.md`.
- **Pruebas de rol:** «cuida → baja el ingreso» pasa (0 al revés en 1,676). «Cuida → sube el tiempo» tiene 23 al revés y «provee → baja el tiempo» tiene 6: son hogares donde, al ganar menos, ya no alcanza para atender a un enfermo grave, o el rol cambia quién cuida. Con todos sanos, las dos pasan (0 al revés). Se reportan las dos versiones.
- **Datos de país enchufables:** `mins/datos-pais/mx-inegi-enigh-2022/datos-pais.json` (formato `datos-pais-1`: fuente, año, URL, unidad, periodo y tabla de deciles) y el PDF original del INEGI con su sha256. Para otro país o fuente, otro archivo con el mismo formato y se cambia `reglas-0.4.json → datos_pais.archivo`. Los 10 deciles simulados coinciden con los oficiales al peso.
- **Quién decide las compras:** va en la línea HOGAR de Snap («Rol en la casa… Decide las compras de la casa: sí/no»), y la «compra del hogar» es la intención de quien decide.

## 2. Ingreso calibrado: reparto por estrato y por zona de la ciudad
Tablas completas en `tablas-reglas-0.4.md` §4 (sin calibrar → INEGI, mismos roles). Resumen:
- El ingreso mediano por hogar baja de ~28,000 a ~16,500 MXN al mes. El modelo sin calibrar daba ingresos de 1.6 a 2.8 veces los del INEGI.
- **Estratos:** solo el 7 % de los hogares cambia de estrato (el orden casi no se mueve), pero el dinero de cada estrato sí cambia. En el servicio de 399 MXN, a «no le alcanza» pasan el 99 % del estrato 1 (antes 86 %), el 61 % del estrato 3 (antes 21 %) y el 32 % del estrato 4 (antes 4 %). En Bolsillo (149 MXN), el 58 % del estrato 1 (antes 33 %).
- **Zonas (barrios del esquema `domicilios-1` de la ciudad):** el reparto entre barrios casi no cambia, porque el barrio se asigna por segmento y no por riqueza, como pide el plan de la ciudad. Lo que cambia es el nivel: en cada barrio, «no le alcanza» el servicio pasa de ~31 % a ~56 %. El barrio 10 (el de más hogares pequeños) sigue con la menor intención.

## 3. Puerta de la fase 3 con 0.4 (GH-P34 sin cambios)
| | 0.2 (GH) | 0.3 (GH-P34) | 0.4 (GH-P34) | Meta |
|---|---:|---:|---:|---|
| N1 (12 pruebas del plan) | 12 | 12 | 11 (falla S11, IC [0.000, 0.047]) | 12 |
| N4 | 1.90 | 1.97 | 1.967 | ≥ 1.79 |
| M4 (del 235 / con hogar) | 0.776 / — | 0.729 / 0.783 | 0.582 / **0.625** | ≥ 0.772 |
| N6 | 0 | 0 | 0 | 0 |
| A quién le alcanza Bolsillo (de 100) | 92 | 92 | 76 | — |

**Con 0.4 la puerta no pasa.** Con ingresos reales, la fórmula bloquea a 24 de los 100 en Bolsillo («no le alcanza»), y el índice de referencia de M4 no sabe de ese candado: M4-hogar con Snap sola da 0.81, y con el candado, 0.63. No cambié ni el umbral ni la forma. Es una pregunta para the coordinator y Alan: con ingresos reales, ¿M4 se mide solo entre los Mins a los que les alcanza, o con un índice que incluya el candado? Lo que decidan se fija antes de correrlo.

## 4. Reparto de reacciones por estrato y por edad (mismos 100 Mins)
Estrato de 0.4. En 0.2 se agrupa a los mismos Mins con su estrato de 0.4.

### Bolsillo, anuncio A, por estrato
| Grupo | n | Le alcanza | Intención | Critica | Ignora | Comparte |
|---|---:|---|---|---|---|---|
| 1 | 19 | 0.842 → 0.263 | 0.243 → 0.106 | 0.105 → 0.316 | 0.211 → 0.053 | 0.053 → 0.053 |
| 2 | 18 | 0.889 → 0.667 | 0.38 → 0.309 | 0.111 → 0.278 | 0.333 → 0.278 | 0.111 → 0 |
| 3 | 19 | 1 → 0.895 | 0.356 → 0.362 | 0.263 → 0.421 | 0.158 → 0.105 | 0 → 0 |
| 4 | 19 | 1 → 0.895 | 0.335 → 0.44 | 0.211 → 0.474 | 0.105 → 0.105 | 0 → 0.053 |
| 5 | 25 | 1 → 1 | 0.23 → 0.262 | 0.24 → 0.32 | 0.24 → 0.2 | 0.04 → 0.04 |

### Servicio que ahorra tiempo (399 MXN), por estrato
| Grupo | n | Le alcanza | Intención | Critica | Ignora | Comparte |
|---|---:|---|---|---|---|---|
| 1 | 19 | 0.211 → 0 | 0.055 → 0 | 0.211 → 0.316 | 0.105 → 0.105 | 0.053 → 0.053 |
| 2 | 18 | 0.722 → 0.056 | 0.272 → 0.018 | 0.111 → 0.333 | 0.278 → 0.278 | 0.111 → 0.056 |
| 3 | 19 | 0.895 → 0.474 | 0.4 → 0.199 | 0.263 → 0.421 | 0.105 → 0.105 | 0.053 → 0 |
| 4 | 19 | 0.947 → 0.632 | 0.445 → 0.229 | 0.211 → 0.421 | 0.053 → 0.158 | 0.105 → 0.105 |
| 5 | 25 | 1 → 1 | 0.247 → 0.208 | 0.24 → 0.36 | 0.12 → 0.16 | 0.04 → 0.04 |

### Bolsillo, por edad
| Grupo | n | Le alcanza | Intención | Critica | Ignora | Comparte |
|---|---:|---|---|---|---|---|
| adulto | 54 | 1 → 0.815 | 0.313 → 0.325 | 0.148 → 0.315 | 0.241 → 0.204 | 0.074 → 0.037 |
| joven | 22 | 0.773 → 0.545 | 0.24 → 0.162 | 0.273 → 0.455 | 0.273 → 0.136 | 0 → 0 |
| mayor | 24 | 1 → 0.833 | 0.34 → 0.343 | 0.208 → 0.375 | 0.083 → 0.042 | 0 → 0.042 |

### Servicio que ahorra tiempo, por edad
| Grupo | n | Le alcanza | Intención | Critica | Ignora | Comparte |
|---|---:|---|---|---|---|---|
| adulto | 54 | 0.815 → 0.537 | 0.366 → 0.175 | 0.185 → 0.333 | 0.111 → 0.185 | 0.111 → 0.074 |
| joven | 22 | 0.545 → 0.182 | 0.09 → 0.021 | 0.318 → 0.455 | 0.227 → 0.182 | 0 → 0 |
| mayor | 24 | 0.875 → 0.583 | 0.268 → 0.155 | 0.167 → 0.375 | 0.083 → 0.083 | 0.042 → 0.042 |

**Lectura.**
- Con 0.4, la crítica sube en todos los grupos (Bolsillo: estrato 1 de 0.11 a 0.32; jóvenes de 0.27 a 0.45). En parte viene de GH-P34, que muestra a Snap la inclinación a criticar; en parte, del dinero.
- La intención baja donde baja el dinero: el estrato 1 en Bolsillo de 0.24 a 0.11, y los jóvenes en el servicio de 0.09 a 0.02. A los estratos 3 a 5 casi no les cambia.
- El estrato 4 sube en Bolsillo (de 0.34 a 0.44), porque GH-P34 le da más peso a Snap que la forma de 0.2.
- No se puede separar del todo el efecto de las reglas del de la forma: GH-P34 no se corrió en 0.2.

## 5. Voz (fase 4, voz v2) y rondas (fase 5)
| | 0.2 (GH, voz v2) | 0.4 (GH-P34, voz v2) | Meta |
|---|---:|---:|---|
| Publican (de 700) | 227 | 323 | — |
| N7 (tema coincide) | 0.996 | 1 | ≥ 0.85 |
| Voces inválidas | 0.9 % | 0.0 % | ≤ 2 % |
| Inicios distintos | 0.822 | 0.808 | — |
| Desacuerdo del panel | 0.024 | 0.036 | se guarda |

Entrada del juez a ciegas para 0.4: `mins/ciegas-0.4/entrada.txt`, con su clave en `mins/ciegas-0.4/clave.json`. **El juez a ciegas y la revisión del modelo no se corrieron**; quedan para the coordinator.

### Rondas, 1,000 Mins, anuncio A
| Corrida | Contactos por Min | Alcance por ronda | Publicaciones | Alcanzados (suma) | Parada |
|---|---:|---|---|---:|---|
| 0.2 · GH | 6 | 600 → 415 → 173 → 55 → 15 → 5 | 191, 65, 17, 4, 2, 0 | 1263 | rondas_max_5 (ronda 5) |
| 0.4 · GH-P34 | 11.043 | 600 → 749 → 622 → 224 → 31 | 265, 180, 47, 8, 0 | 2226 | sin_publicaciones_nuevas (ronda 4) |
| 0.2 · fórmula | 6 | 600 → 175 → 37 → 13 → 4 | 71, 15, 4, 1, 0 | 829 | sin_publicaciones_nuevas (ronda 4) |
| 0.4 · fórmula, 3 capas | 11.043 | 600 → 356 → 136 → 35 → 18 → 3 | 84, 32, 6, 3, 1, 0 | 1148 | rondas_max_5 (ronda 5) |
| 0.4 · fórmula, solo mundo | 6 | 600 → 203 → 66 → 2 → 4 → 1 | 84, 22, 1, 1, 1, 0 | 876 | rondas_max_5 (ronda 5) |

- Con GH-P34 y 0.4 la cascada llega a **2,226 alcances (frente a 1,263 en 0.2)**: hay más publicaciones (265 en la ronda 0, frente a 191) y más contactos (11.0 frente a 6).
- Con la fórmula, la red de tres capas sube el alcance de 876 a 1,148; con solo la capa del mundo, 0.4 se parece a 0.2 (876 frente a 829).
- La corrida GH-P34 con solo la capa del mundo no se hizo, porque pedía ~1,200 llamadas más; queda pendiente.
- **N9 (eco por estrato):** 50 % con homofilia y 35 % sin ella.
- **N10:** cumple (-0.009; IC -0.01 a -0.009).
- **mesa-familia:** en 0.4 sí produce un hilo, con 12 eventos y parada en la ronda 2.
- Dos corridas dan el mismo `rondas-GH-P34-b2.jsonl`.

## Fallas y mejoras
- Falla: la puerta de 0.4 no pasa (M4-hogar 0.625), porque el índice de referencia no incluye el candado de dinero. Se necesita una decisión de medida (§3).
- Falla: dos pruebas de rol con salud tienen casos al revés (23 y 6) por efectos de segundo orden; con todos sanos pasan. Hay que decidir si la prueba del registro debe aislar el rol.
- Pendiente: los valores de los roles (45 % provee y cuida, cuida ×0.4 de ingreso, etc.) son de arranque; Alan debe fijarlos o calibrarlos (por ejemplo, con la ENOE o la ENUT del INEGI).
- Pendiente: GH-P34 en 0.4 con solo la capa del mundo (~1,200 llamadas), y la muestra de jóvenes en 0.4.
- Pendiente: el juez a ciegas y la revisión del modelo, para the coordinator.
