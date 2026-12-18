# Informe comparativo: del primer método a la versión actual (0.9)

**Pedido de Alan (13-dic):** «dame un informe de las corridas con el nuevo método para saber que nuestro sistema es mejor, y compararlo con la primera versión; hemos metido mucho».
**Fuentes:** todo sale de lo ya guardado en `mins-deciden` (experimento 235, corridas de 0.2 a 0.9, réplica). **No se hicieron llamadas nuevas.**
**Scripts:** `mins/informe-comparativo/comparar.mjs` y `realismo.mjs`, que escriben `comparacion.json` y `realismo.json`. Son deterministas y corren sin red.

## Conclusión en 5 líneas
1. **Mejoró mucho en que los Mins se comporten con lógica.** Snap solo fallaba la mitad de las pruebas de sensibilidad y, al bajar el precio, 22 de 100 Mins bajaban su intención. Desde 0.3, las 12 pruebas pasan, nadie baja al rebajar el precio y todo se repite al 100 %.
2. **Mejoró muchísimo en parecerse a México.** De 0.6 a 0.9, la edad, los hogares, la ocupación, el ingreso, los hogares en negativo y el 1 % más rico pasan de estar lejos de los datos del INEGI y del WID a quedar cerca, a menos de 1 o 2 puntos en casi todo.
3. **No mejoró la concordancia con la lectura de Savant.** Medida igual para todos, Snap solo (forma E del 235) concuerda con Savant tanto como nuestras versiones o un poco más (0.77–0.80 frente a 0.73–0.80). El valor del sistema no está en adivinar mejor lo que diría un LLM.
4. **En la réplica, la puerta pasa por poco** (+0.02 a +0.03). Cada versión tiene su propio umbral, así que «pasa» no es comparable entre versiones; y sin el filtro del candado, la concordancia baja en 0.7 a 0.9 porque ahora hay hogares sin dinero que Savant no bloquea.
5. **Veredicto honesto:** el sistema actual es mejor para simular a México y para responder bien a precio, ingreso, edad y ocupación. No está demostrado que sea mejor para predecir a personas reales, porque todas las comparaciones de decisión son contra otro modelo (Savant), no contra gente.

---

## 1. Qué se compara
| Grupo | Versión | Qué es |
|---|---|---|
| Primer método | **235-A / B / C** | Savant decide (1, 100 o 10 Mins por llamada). |
| | **235-D** | Snap con un fenotipo previo, más el texto de Savant. |
| | **235-E** | **Snap solo** con la ficha del 235. |
| | **0.2-F** | La fórmula sola (reglas 0.2). |
| | **0.2-G** | Snap solo con la ficha completa (fase 3, reglas 0.2). |
| | **0.3 F + R** | La fórmula en la intención y Snap en la reacción (b = 0), con reglas 0.3. |
| Intermedias | 0.2-GH, 0.3 y 0.5 GH-P34 | Primeros híbridos. |
| **Oficiales** | **0.6, 0.7, 0.8** | GH-P34 (b = 2) con cada versión de reglas. |
| **Propuesta** | **0.9** | GH-P34 (b = 2) con reglas 0.9. |

En todas se usan los mismos 100 Mins de la muestra original, y 100 Mins nuevos (semilla 236) en la réplica, con los 3 mensajes de Bolsillo.

## 2. La puerta de cada versión (con el umbral de su propio protocolo)
| Versión | Sensibilidad (12 del plan) | Variedad N4 | Nadie baja si baja el precio (N6) | Repetible (N5) | M4c original (umbral) | M4c réplica (umbral) | CA original / réplica (índice solo) |
|---|---|---:|---:|---|---|---|---|
| 0.2-G (Snap solo) | **7 de 14** | 2.14 | **22 bajan** | 100 % | M4 0.71 (umbral 0.77): **no** | — | — |
| 0.2-GB (plan B) | 12 de 14 | 1.71 (**no**) | 0 | 100 % | M4 0.45: **no** | — | — |
| 0.2-GH (primer híbrido) | 12 de 12 | 1.90 | 0 | 100 % | M4 0.776 | — | — |
| 0.3 F + R | 12 de 12 / 12 de 12 | 1.97 | 0 | 100 % | M4-hogar 0.49: **no** | 0.21: **no** | — |
| 0.3 GH-P34 | 12 de 12 / **11 de 12** | 1.97 | 0 | 100 % | M4-hogar 0.783 | 0.607: **no** | — |
| 0.5 GH-P34 | 12 / **11 (S11)** | 1.96 | 0 | 100 % | 0.765 (0.705) | 0.704 (0.678) | 0.762 / 0.752 (0.632 / 0.574) |
| **0.6 (oficial)** | 12 / 12 | 1.96 / 1.92 | 0 | 100 % | 0.765 (0.705) | 0.704 (0.678) **+0.026** | 0.762 / 0.752 |
| **0.7 (oficial)** | 12 / 12 | 1.97 / 1.90 | 0 | 100 % | 0.779 (0.714) | 0.736 (0.718) **+0.018** | 0.733 / 0.797 (0.618 / 0.618) |
| **0.8 (oficial hoy)** | 12 / 12 | 1.98 / 1.92 | 0 | 100 % | 0.741 (0.687) | 0.675 (0.654) **+0.021** | 0.744 / 0.794 (0.626 / 0.608) |
| **0.9 (propuesta)** | 12 / 12 | 1.96 / 1.90 | 0 | 100 % | 0.790 (0.730) | 0.688 (0.656) **+0.032** | 0.756 / 0.786 (0.645 / 0.590) |

**Lectura:**
- Desde el primer híbrido, la sensibilidad, el precio y la repetibilidad se cumplen siempre.
- M4c pasa en todas las oficiales, pero en la réplica siempre por poco, de +0.018 a +0.032. La 0.9 es la de más margen.

## 3. La misma medida para todos (comparación justa)
La medida es la misma para todas las versiones: la concordancia Min por Min con la forma A del 235 (CA, la lectura de Savant), con **todos** los Mins que tienen dato de A y sin el filtro del candado. También se reporta la ρ contra el índice del 235.

| Versión | CA con todos, original (IC95) | CA réplica | ρ índice–intención (original) | Variedad de reacciones |
|---|---|---:|---:|---:|
| 235-A (referencia) | 1.000 | 1.000 | 0.637 | 1.546 |
| 235-B | 0.726 (0.666–0.786) | — | 0.677 | 1.902 |
| 235-C | 0.730 (0.666–0.782) | — | 0.639 | 2.085 |
| 235-D | 0.363 (0.258–0.464) | — | 0.754 | 0.977 |
| 235-E | 0.769 (0.709–0.821) | 0.771 | 0.872 | 1.941 |
| 0.2-F | 0.359 (0.251–0.459) | — | 0.446 | 1.373 |
| 0.2-G | 0.535 (0.453–0.613) | — | 0.713 | 2.148 |
| 0.2-GH | 0.607 (0.538–0.681) | — | 0.776 | 1.895 |
| 0.3-F+R | 0.366 (0.281–0.474) | 0.377 | 0.427 | 1.978 |
| 0.3-GH-P34 | 0.596 (0.517–0.686) | 0.645 | 0.727 | 1.978 |
| 0.5-GH-P34 | 0.667 (0.572–0.747) | 0.663 | 0.740 | 1.968 |
| 0.6 | 0.667 (0.572–0.748) | 0.663 | 0.740 | 1.968 |
| 0.7 | 0.533 (0.445–0.615) | 0.408 | 0.632 | 1.977 |
| 0.8 | 0.542 (0.449–0.612) | 0.475 | 0.581 | 1.980 |
| 0.9 | 0.430 (0.321–0.530) | 0.441 | 0.471 | 1.963 |

**En el conjunto A de cada versión** (los Mins a los que les alcanza el dinero; es lo que mide la puerta), con los mismos Mins para las tres columnas:

| Reglas | CA de la versión, original / réplica | CA de Snap solo (235-E) | CA del índice solo |
|---|---|---|---|
| 0.5 | 0.762 / 0.752 | 0.770 / 0.769 | 0.632 / 0.574 |
| 0.6 | 0.762 / 0.752 | 0.770 / 0.769 | 0.632 / 0.574 |
| 0.7 | 0.734 / 0.797 | 0.753 / 0.804 | 0.618 / 0.618 |
| 0.8 | 0.744 / 0.794 | 0.769 / 0.801 | 0.626 / 0.608 |
| 0.9 | 0.756 / 0.786 | 0.777 / 0.787 | 0.645 / 0.590 |

**Lectura honesta:**
- **Contra la lectura de Savant, Snap solo (235-E) concuerda igual o un poco más que nuestras versiones** (por 0.00 a 0.03), en las dos muestras. Las versiones sí superan al índice solo, por 0.11 a 0.19.
- Con todos los Mins, la concordancia **baja** de 0.67 (0.5 y 0.6) a 0.43 (0.9). No es que «decidan peor»: desde 0.7 hay hogares en negativo, y a quien no le alcanza se le pone intención 0. Savant no ve esa restricción, porque lee la ficha del 235, que no trae el dinero del hogar.
- La forma D (Snap con un fenotipo previo) y la fórmula sola quedan muy abajo (0.36). La B y la C (Savant en lote) quedan en 0.73.

## 4. ¿Se parecen los Mins a México?
| Qué | 0.2 (primer método) | 0.3 | 0.5 / 0.6 | 0.7 | **0.8 (oficial)** | **0.9 (propuesta)** | Dato real |
|---|---:|---:|---:|---:|---:|---:|---|
| Mayores de 60 (%) | 28 | 28 | 28 | 13.3* | 13.3* | 13.3* | Censo 2020: 13.3 |
| Estudia, 18-24 (%) | 53.6 | 53.6 | 53.6 | 21.4 | 21.4 | 21.4 | ENIGH 2024: 22.8 |
| Retirado, 67+ (%) | 81.1 | 81.1 | 81.1 | 27.1 | 27.1 | 27.1 | ENIGH 2024: 27.3 |
| Sin empleo, 25-59 (%) | 8.6 | 8.6 | 8.6 | 1.8 | 1.8 | 1.8 | ENIGH 2024: 1.8 |
| Hogares de 1 / 2 / 3 / 4 / 5+ personas (%) | no hay hogares | 15.5 / 21.5 / 22.2 / 40.9 / 0 | 15.5 / 21.5 / 22.2 / 40.9 / 0 | 18.3 / 22.9 / 20.4 / 12.8 / 25.6 | 12.5 / 22.3 / 24.4 / 20.6 / 20.3 | 13.8 / 21.4 / 22 / 20.3 / 22.6 | ENIGH: 13.7 / 21.7 / 21.2 / 21 / 22.4 |
| Ingreso mediano por hogar (MXN/mes) | 15467 por Min (sin calibrar) | 28845 (sin calibrar) | 19006 | 21776 | 22422 | 22451 | ENIGH 2024 × INPC: 21504 |
| Hogares que gastan más de lo que reciben (%) | 0 | 0.9 | 1.4 | 20.7 | 23.3 | 28.9 | ENIGH 2024: 29.1 |
| Parte del ingreso del 1 % más rico (%) | 3.2 | 3.2 | 4.1 | 6.1 | 12.8 | 25.6 | WID: 25.6 (ENIGH: 7.3) |
| Ingreso más alto (MXN/mes) | 72,351 | 72,351 | 65,523 | 159,584 | 2,702,992 | 7,010,836 | — |
| Ocupados que ganan hasta 1 SM (%) | 16.1 | 16.1 | 37.5 | 36.1 | 38.4 | 39.2 | ENOE 45.2; ENIGH 29.6 |
| Horas en redes, decil I → X | supuesto: menos dinero, más tiempo en redes | — | supuesto | 2.0 → 5.8 | 1.9 → 5.8 | 1.9 → 5.8 | ENDUTIH 2024: 2.1 → 5.8 por estrato |

\* Con el peso por edad (la edad de los Mins no cambia; se pondera con la pirámide del Censo).

**Error medio frente a los datos reales** (puntos porcentuales, promedio de las filas anteriores sin el ingreso ni el salario mínimo; las versiones sin hogares cuentan 20 puntos por tamaño): 0.2: 23.4 · 0.3: 18.4 · 0.6: 18.2 · 0.7: 4.3 · **0.8: 2.5** · **0.9: 0.4**.

## 5. Qué mejoró, qué no y qué empeoró
**Mejoró:**
- **Sensibilidad:** de 7 de 14 (Snap solo) a 12 de 12 en las dos muestras.
- **Precio:** con Snap solo, 22 de 100 Mins bajaban su intención al rebajar el precio; desde 0.2-GH no baja ninguno.
- **Repetibilidad:** 100 % en todas (Snap ya era determinista).
- **Realismo:** casi todo queda a menos de 1 o 2 puntos del INEGI, la ENIGH y el WID: edad (13.3 frente a 28 %), ocupación, tamaño de hogar, hogares en negativo (28.9 frente a 0 a 1 %) y el 1 % más rico (25.6 frente a 3 %).
- **Configurable:** los datos de país están en un archivo aparte, con sus fuentes y huellas sha256.

**No mejoró:**
- **Concordancia con Savant:** en los mismos Mins, Snap solo concuerda igual o más (0.77–0.80 frente a 0.73–0.80).
- **Margen de la réplica:** en todas las oficiales es de +0.02 a +0.03; ninguna versión lo agrandó de verdad.
- **Variedad de reacciones:** queda en 1.9 a 2.0 desde 0.3, igual que E del 235 (1.94).

**Empeoró:**
- **CA con todos los Mins:** baja de 0.67 (0.6) a 0.43 (0.9), por el candado del dinero en hogares en negativo (ver §3).
- **Mins a los que les alcanza Bolsillo:** |A| baja de 95 y 97 (0.6) a 76 (0.9). La puerta se evalúa con menos Mins.
- **M4 contra el índice del 235 en la réplica:** baja de 0.69 (0.6) a 0.37–0.49 (0.7 a 0.9). El índice no sabe nada del hogar ni del dinero nuevo.

## 6. Comparaciones que no son justas (y por qué)
- **El umbral de M4c cambia por versión:** es E del 235 sobre el conjunto A de esa versión, y A cambia con las reglas. Que «pase» no dice que una versión sea mejor que otra.
- **CA compara contra Savant, no contra personas.** Savant y Snap son modelos que leen la misma ficha del 235. Que coincidan puede ser parecido entre modelos, no acierto.
- **M4 (índice del 235) favorece a Snap solo:** E lee exactamente los campos del índice. Por eso da 0.87; es circular.
- **La forma A es la referencia de CA:** su 1.0 no significa nada.
- **Las versiones 0.2 y 0.3 no tienen ingreso calibrado:** su ingreso en pesos no es comparable con el de 0.5 en adelante.
- **La réplica solo existe desde 0.3,** y A y E del 235 sobre la réplica solo desde el bucle autónomo. Para las formas B, C y D no hay réplica.
- **N1 de la fase 3 de 0.2 tenía 14 pruebas** (dos mal planteadas); desde 0.3 son las 12 del plan.
- **El 1 % más rico en 0.9 es un modelo del WID** (cuentas nacionales), no un dato observado por encuesta.

## 7. Qué haría falta para decir «mejor» sin reservas
Comparar contra decisiones de personas reales: una encuesta o un piloto con el mismo mensaje y precio, con sus respuestas Min por Min o por grupo. Mientras tanto, la afirmación defendible es esta: **el sistema actual es más coherente y más parecido a México, y predice a Savant igual que Snap solo.**
