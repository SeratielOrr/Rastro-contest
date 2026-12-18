# Comparación antes (reglas 0.2) y después (reglas 0.3)
Forma de decisión: **GH, plan B híbrido** (la puerta de la fase 3 pasó así, ciclo 8). Mismos 100 Mins de la muestra y el mismo mundo de 1,000 para las rondas. Números en `mins/numeros-comparacion.json` (`node mins/scripts/comparar.mjs`, sin red). En 0.2 se agrupa a los mismos Mins con el estrato que tienen en 0.3, para comparar grupo con grupo.

## 0. Actualización (segunda ronda del bucle): la puerta de 0.3 pasa con plan B (híbrido GH-P34)
Forma vigente en 0.3: reacción de Snap con la ficha sin la tarjeta de la fórmula, más la inclinación a criticar y «le alcanza: sí/no» (P4); intención de Snap sin la inclinación (P3); intención = fórmula + 2 × Snap. **N1 12 de 12, N4 1.97, M4-hogar 0.783 (≥ 0.772), N5 100 % y N6 0**; supera a la fórmula sola en M4-hogar por +0.29. M4 del 235 (continuidad): 0.729. Muestra de **430** jóvenes que viven con sus padres: F1 pasa; **N10a en el servicio pasa** (+0.055, IC [0.008, 0.110]); N10a en Bolsillo no pasa (+0.058, IC [−0.008, 0.114]). Los ciclos están en `BITACORA-bucle.md` (P0 a P4 y H1). Las tablas de las secciones 1 a 6 son de la primera versión (GH con P1, b = 3) y se conservan para comparar. Las rondas de la fase 5 en 0.3 siguen con esa versión: no se rehicieron con GH-P34.

## 1. Puerta de la fase 3 con 0.3 (primera versión: GH con P1, b = 3)
| Criterio | 0.2 (GH) | 0.3 (GH) | Meta |
|---|---:|---:|---|
| N1, las 12 pruebas del plan | 12 de 12 | 12 de 12 | todas |
| N4 (variedad en Bolsillo) | 1.90 | 1.9 | ≥ 1.79 |
| M4 del 235 (dato de continuidad) | 0.776 | 0.684 | — |
| **M4-hogar (puerta de 0.3)** | — | **0.734** | ≥ 0.772: **no pasa** |
| N6 (bajan al rebajar el precio) | 0 | 0 | 0 |
| F1 ingreso de los padres ×2 → sube la intención del joven | — | **no pasa**: n = 7, efecto 0, solo 2 cambian | 80 % e IC sin 0 |
| F2 enfermedad grave sin atención → baja la intención | — | pasa: 100 %, efecto -0.215 | |
| F3 cuidar a un enfermo → sube el valor del tiempo | — | pasa: 100 %, efecto 0.063 | |
| N10a (jóvenes con apoyo frente a sin apoyo) | — | **no cumple**: -0.089 (IC -0.197 a 0.009) en el servicio; -0.132 en Bolsillo | dif > 0 |

**Lectura.** Con 0.3, GH conserva N1, N4 y N6. **El M4 del 235 baja a 0.684 porque su índice no ve el hogar**: `match + readiness + apertura − escepticismo − 0.5·sensibilidad_precio` no sabe si el Min recibe apoyo, si está enfermo o cuida a alguien, ni cuánto le queda disponible después de su casa; en 0.3 eso sí mueve la intención. Por eso, como decidió the coordinator ([internal message]), la puerta de 0.3 se juzga con **M4-hogar**, cuya fórmula quedó escrita en `protocolo.json → M4_hogar` antes de calcularlo: el índice del 235 + 0.5·[con apoyo] − 0.5·[grave sin atención] − 0.25·[cuida a alguien] + 0.5·clip(ln(disponible 0.3 / disponible 0.2), −1, 1). Da **0.734**: sube 0.05 respecto al del 235, pero **no llega a 0.772**, así que **la puerta de 0.3 no pasa**. No bajé el umbral ni ajusté los pesos después de verlo. Las filas F1 y N10a de esta tabla son de la muestra de 100 (solo 7 jóvenes con apoyo); la muestra dirigida está en la sección 1b.

## 1b. Muestra de jóvenes que viven con sus padres (F1 y N10a con poder)
Diseño y tamaño escritos antes de correr (`protocolo.json → muestra_jovenes`): de los 726 jóvenes de 18 a 29 años que viven con sus padres en el mundo de 10,000, **70 por estrato (1 a 5) = 350**, elegidos por orden de sha256. Con la fórmula sola sobre los 726 se calculó: F1 con poder ≈ 1; N10a con poder ≈ 0.70 en el servicio y ≈ 1 en Bolsillo (el tope de 8,000 llamadas no dejaba llegar a 0.80 en el servicio, que pedía unos 430). Snap: 698 llamadas (base con el servicio de 399 MXN y con el anuncio A).

| Prueba | Resultado (n = 350) | Meta | ¿Pasa? |
|---|---|---|---|
| F1 ingreso de los padres ×2 → sube la intención (servicio) | 217 cambian, todos en el sentido esperado (0 al revés); efecto 0.006, IC 0.004 a 0.008 | ≥ 80 % e IC sin 0 | **sí** |
| N10a servicio de 399 MXN (con apoyo − sin apoyo) | 0.037 (IC -0.048 a 0.097); 195 con apoyo, 155 sin | IC > 0 | **no** |
| N10a Bolsillo, anuncio A | 0.115 (IC 0.039 a 0.186) | IC > 0 | **sí** |

F1 por estrato: estrato 1: 4 de 70 cambian, efecto 0; estrato 2: 23 de 70 cambian, efecto 0.001; estrato 3: 67 de 70 cambian, efecto 0.015; estrato 4: 69 de 70 cambian, efecto 0.013; estrato 5: 54 de 70 cambian, efecto 0.002. En el estrato 1 casi nadie cambia porque el servicio sigue sin alcanzarles aun con el doble del ingreso de los padres; en los estratos 3 y 4 cambian casi todos. El efecto existe y va en el sentido esperado, pero es pequeño (0.006). N10a en el servicio no pasa: la diferencia es positiva (0.037) y está dentro de lo esperado, pero el IC incluye 0, como anticipaba el poder de 0.70.

## 2. Reparto de reacciones por estrato (estratos de 0.3)
### Bolsillo, anuncio A
| Grupo | n | Intención 0.2 → 0.3 | Critica 0.2 → 0.3 | Ignora 0.2 → 0.3 | Comparte 0.2 → 0.3 |
|---|---:|---|---|---|---|
| 1 | 22 | 0.26 → 0.199 | 0.136 → 0.136 | 0.273 → 0.273 | 0.045 → 0.045 |
| 2 | 12 | 0.291 → 0.284 | 0.083 → 0.083 | 0.25 → 0.167 | 0 → 0 |
| 3 | 19 | 0.449 → 0.416 | 0.211 → 0.211 | 0.158 → 0.158 | 0.053 → 0.053 |
| 4 | 22 | 0.345 → 0.303 | 0.227 → 0.227 | 0.136 → 0.136 | 0.045 → 0.045 |
| 5 | 25 | 0.201 → 0.185 | 0.24 → 0.2 | 0.24 → 0.28 | 0.04 → 0.04 |

### Servicio que ahorra tiempo (399 MXN)
| Grupo | n | Intención 0.2 → 0.3 | Critica 0.2 → 0.3 | Ignora 0.2 → 0.3 | Comparte 0.2 → 0.3 |
|---|---:|---|---|---|---|
| 1 | 22 | 0.058 → 0.058 | 0.227 → 0.182 | 0.182 → 0.182 | 0.045 → 0.045 |
| 2 | 12 | 0.257 → 0.232 | 0.083 → 0.083 | 0.167 → 0.167 | 0 → 0 |
| 3 | 19 | 0.319 → 0.32 | 0.211 → 0.211 | 0.105 → 0.158 | 0.053 → 0.053 |
| 4 | 22 | 0.538 → 0.499 | 0.227 → 0.227 | 0.091 → 0.091 | 0.136 → 0.136 |
| 5 | 25 | 0.237 → 0.229 | 0.24 → 0.2 | 0.12 → 0.2 | 0.08 → 0.08 |

## 3. Reparto de reacciones por edad
### Bolsillo, anuncio A
| Grupo | n | Intención 0.2 → 0.3 | Critica 0.2 → 0.3 | Ignora 0.2 → 0.3 | Comparte 0.2 → 0.3 |
|---|---:|---|---|---|---|
| adulto | 54 | 0.313 → 0.291 | 0.148 → 0.148 | 0.241 → 0.222 | 0.074 → 0.074 |
| joven | 22 | 0.24 → 0.225 | 0.273 → 0.273 | 0.273 → 0.273 | 0 → 0 |
| mayor | 24 | 0.34 → 0.263 | 0.208 → 0.167 | 0.083 → 0.125 | 0 → 0 |

### Servicio que ahorra tiempo
| Grupo | n | Intención 0.2 → 0.3 | Critica 0.2 → 0.3 | Ignora 0.2 → 0.3 | Comparte 0.2 → 0.3 |
|---|---:|---|---|---|---|
| adulto | 54 | 0.366 → 0.361 | 0.185 → 0.167 | 0.111 → 0.148 | 0.111 → 0.111 |
| joven | 22 | 0.09 → 0.083 | 0.318 → 0.273 | 0.227 → 0.273 | 0 → 0 |
| mayor | 24 | 0.268 → 0.232 | 0.167 → 0.167 | 0.083 → 0.083 | 0.042 → 0.042 |

**Lectura.** La reacción visible casi no cambia (Snap ve casi la misma ficha más la línea HOGAR). Lo que cambia es la **intención**: baja en casi todos los grupos, más en los mayores (Bolsillo 0.34 → 0.26) y en el estrato 1 (0.26 → 0.20), por lo que dan y lo que cuesta enfermarse. Los jóvenes casi no cambian: lo que reciben de sus padres no basta para que el servicio de 399 MXN les alcance.

## 4. Triángulo (de `tablas-fase-1b.md`)
| Tramo | Tiempo | Dinero | Energía | Disponible (mediana, MXN) |
|---|---|---|---|---|
| joven 18-29 | 0.686 → 0.671 | 0.273 → 0.286 | 0.867 → 0.853 | 383 → 439 |
| adulto 30-59 | 0.274 → 0.246 | 0.454 → 0.434 | 0.611 → 0.574 | 775 → 744 |
| mayor 60+ | 0.724 → 0.704 | 0.446 → 0.418 | 0.359 → 0.297 | 750 → 727 |

Se conserva el orden: el joven sin dinero, el adulto sin tiempo, el mayor sin energía.

## 5. Alcance en las rondas y contactos por Min (1,000 Mins, anuncio A)
### GH (Snap)
| Red | Contactos por Min | Alcance por ronda | Publicaciones por ronda | Alcanzados (suma) | Parada |
|---|---:|---|---|---:|---|
| 0.2 | 6 | 600 → 415 → 173 → 55 → 15 → 5 | 191, 65, 17, 4, 2, 0 | 1263 | rondas_max_5 (ronda 5) |
| 0.3 capas encendidas | 11.036 | 600 → 597 → 465 → 169 → 29 | 167, 107, 35, 5, 0 | 1860 | sin_publicaciones_nuevas (ronda 4) |
| 0.3 solo mundo | 6 | 600 → 375 → 144 → 32 → 16 → 5 | 167, 60, 13, 4, 2, 1 | 1172 | rondas_max_5 (ronda 5) |

### Control con la fórmula
| Red | Contactos por Min | Alcance por ronda | Publicaciones por ronda | Alcanzados (suma) | Parada |
|---|---:|---|---|---:|---|
| 0.2 | 6 | 600 → 175 → 37 → 13 → 4 | 71, 15, 4, 1, 0 | 829 | sin_publicaciones_nuevas (ronda 4) |
| 0.3 capas encendidas | 11.036 | 600 → 345 → 116 → 23 → 5 | 73, 24, 5, 1, 0 | 1089 | sin_publicaciones_nuevas (ronda 4) |
| 0.3 solo mundo | 6 | 600 → 187 → 56 → 2 → 4 | 73, 17, 1, 1, 0 | 849 | sin_publicaciones_nuevas (ronda 4) |

**`red.capas` encendido frente a apagado.** Con las tres capas (mundo, hogar y grupo) los contactos suben de 6 a 11.0 y el alcance total sube +59 % con GH (1,172 → 1,860) y +28 % con la fórmula (849 → 1,089). Con solo la capa del mundo, 0.3 se parece a 0.2 (GH 1,263 frente a 1,172; la fórmula 829 frente a 849). La diferencia entre 0.2 y 0.3 en las rondas viene casi toda de la red, no de la decisión.

## 6. Otros números del ajuste de la fase 5
- **N9 (eco por estrato):** con homofilia 0.8, el 46 % de quienes ven una crítica son del mismo estrato de quien la hizo; sin homofilia, el 35 %.
- **N10 (familia pesa más):** la misma crítica de la familia baja el interés -0.01 más que la de un contacto del mundo (IC -0.011 a -0.01, 0 al revés de 1,000): cumple. El efecto es pequeño.
- **mesa-familia: por qué no produce un hilo.** No es un error del código; es falta de datos por diseño del caso. El caso tiene 6 Mins y 9 aristas, y la entrega directa es solo para el primer hogar (2 Mins: MIN-00183 y MIN-00766). Ninguno de los dos publica en la ronda 0. Con GH, la probabilidad de publicar (criticar, apoyar o compartir) es de 0.30 para MIN-00183 y 0.10 para MIN-00766, así que la probabilidad de que nadie publique es de ≈ 0.63. Los sorteos fijos (u = 0.294 y 0.115) caen en «ignorar». Al no haber publicación, la regla «sin publicaciones nuevas» detiene el caso en la ronda 0, como debe. Revisé que la red está bien armada: hay aristas de hogar en los dos sentidos, de grupo hacia el otro hogar y de mundo hacia 2 contactos. Con 6 Mins y solo 2 decisiones en la ronda 0, el caso no puede garantizar un hilo. En el mundo de 1,000 sí hay 108 hilos que cruzan las tres capas; uno, transcrito: MIN-00065 critica (precio) → le llega a MIN-00372 por el mundo (lee, −0.20 → −0.25), a MIN-00828 por el grupo y a MIN-00854 por su hogar (ignora, 0 → −0.31). Mejora, si se quiere un hilo de mesa garantizado: elegir los 2 hogares por regla fija entre los que publican en la ronda 0, decidida antes de correr.

## Fallas y mejoras
- (Resuelto en el ciclo P4: GH-P34 da 0.783.) Antes: con 0.3, M4-hogar quedaba en 0.734 (< 0.772); la puerta de 0.3 no pasa. Mejora posible, para decidir antes de correr: más peso a Snap (b = 4) en 0.3, que en 0.2 subió M4 de 0.776 a 0.781.
- (Resuelto con 430 jóvenes en el servicio; ahora Bolsillo queda justo fuera.) Antes: N10a en el servicio no pasaba con 350 jóvenes (poder ≈ 0.70, fijado así por el tope de llamadas). Mejora: unos 430 jóvenes.
- Falla: `mesa-familia` no garantiza un hilo (ver arriba). Mejora: elegir los hogares por regla fija entre los que publican.
- Pendiente: la búsqueda de una forma en que Snap mismo responda (P1 + H, b = 3: fallan S3 con 75 %, S10 con 60 % y N6 con 9). Quedó sin llamadas: la fase 3 usó unas 7,945 de 8,000.
