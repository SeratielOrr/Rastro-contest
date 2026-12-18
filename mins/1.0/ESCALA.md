## 10. Escala: 10,000, 100,000 y 1,000,000 de Mins (agregado de Alan)

> «veamos qué implicaría aumentar más Mins, como 100,000 o 1,000,000».

**De dónde salen los números.** Lo medido sale de la caché de las corridas de 10,000 con 1.0 y 1.1 (`escala-medir.mjs`: 59,213 llamadas a Snap, 59,213 `ok`; las fichas de 1.1 traen dos líneas más) y de una prueba corta sin red ni modelo que arma el mundo y su red a 10,000 y a 100,000 (`escala-prueba.mjs`). Para 100,000 y 1,000,000 se multiplica lo medido por Min; nada más se supone. Precios después de la promoción (terminó el 13-dic): Snap 1.3, 0.04 USD por millón de tokens de entrada y salida gratis ([subq.ai/subq-snap-1-3](https://subq.ai/subq-snap-1-3)); Savant 1.4, 0.10 de entrada y 0.50 de salida por millón ([subq.ai/pricing](https://subq.ai/pricing)). Límites ([docs.subq.ai/using-the-api/rate-limits](https://docs.subq.ai/using-the-api/rate-limits)): Snap 100 a la vez y 1,200 por minuto por organización; Savant 10 a la vez y 250 por minuto por cuenta, 4 M de contexto.

### Lo medido por Min (corrida de 10,000)

| Medida | Valor |
|---|---:|
| Llamadas a Snap por Min (reacción P4, intención P3, crítica) | 3 |
| Tokens de entrada por Min (P3 + P4 + crítica) | 3,006 (873 + 891 + 1,242) |
| Tokens de salida de Snap | 0 (Snap devuelve probabilidades) |
| Latencia mediana por llamada / p90 | 0.93 s / 1.61 s |
| Ritmo real con 20 a la vez (2 cuentas × 10) | 489 llamadas por minuto |
| Disco de caché por Min | 13.7 KB |
| Lectura larga L: tokens por fila de Min | 103.1 (1,031,333 por 10,000; 91 s) |
| Mundo y red sin modelo: 10,000 / 100,000 | 2.1 s, 161 MB / 18.8 s, 534 MB, 600,000 aristas |
| Difusión, informe exacto y capa de trabajo a 10,000 | 1.3 s, 0.5 s y 1.5 s |

### Por tamaño

| | 10,000 | 100,000 | 1,000,000 |
|---|---:|---:|---:|
| Llamadas a Snap | 30,000 | 300,000 | 3,000,000 |
| Tokens de entrada a Snap | 30.1 M | 300.6 M | 3006.0 M |
| Tiempo al ritmo medido (489/min) | 61 min | 10.2 h | 102.2 h |
| Tiempo al límite de Snap (1,200/min por organización, 100 a la vez) | 25 min | 4.2 h | 41.7 h |
| Costo Snap después de la promoción | $1.20 | $12 | $120 |
| Lectura larga: tokens de las filas | 1.03 M | 10.31 M | 103.13 M |
| ¿Cabe en 4 M de contexto? | sí, una lectura | no: 3 partes o resumir por capas | no: 28 partes o resumir por capas |
| Costo Savant (lectura larga) | $0.11 | $1.04 | $10 |
| Disco de caché de llamadas | 0.13 GB | 1.31 GB | 13.07 GB |
| Mundo y red sin modelo (tiempo) | 2.1 s (medido) | 18.8 s (medido) | 188.0 s (10 mundos de 100,000, ×10 de lo medido) |
| Memoria del mundo | 161 MB (medido) | 534 MB (medido) | 5,340 MB (×10 de lo medido, si se carga entero) |

### Qué escala sin modelo y qué no

- **Sin modelo y casi lineal:** mundo y red (2.1 s a 10,000, 18.8 s a 100,000; 10× la gente cuesta 9.0× el tiempo), genotipo, hogares, capas de trabajo y zona, fórmula, difusión por la red e informe exacto por sector. Son segundos o minutos aun a 1,000,000.
- **Límite duro medido:** el generador de rastro-app (`makeWorld`) rechaza más de 100,000 personas («population inválida»). Para 1,000,000 hay que armar 10 mundos de 100,000 con semillas distintas o cambiar rastro-app (fuera de este encargo). Con 10 mundos se pierden las aristas entre mundos.
- **Memoria:** los scripts cargan todo en memoria (`leerJSONL`). A 100,000 cabe (534 MB el mundo); a 1,000,000 habría que leer por partes.
- **Con modelo:** Snap es lo que manda en tiempo, no en dinero: 3 llamadas por Min. A 1,000,000 son 3 millones de llamadas, unas 42 horas aun al límite de 1,200 por minuto, y unas 100 horas al ritmo que medimos con 20 a la vez.
- **Lectura larga:** 10,000 filas usaron 1.03 M de 4 M. 100,000 ya no caben (10.3 M) y 1,000,000 menos (103.1 M). Hay que leer por capas: una lectura por sector o por lugar con todas sus filas, y una lectura final de los resúmenes. Eso le quita a Savant justo lo que se midió como su ventaja (ver todo junto).

### Qué recomiendo: híbrido

- **Todos los Mins sin modelo:** el mundo, la red, la fórmula y la difusión corren sobre los 100,000 o 1,000,000.
- **Snap para una muestra estratificada con pesos:** por ejemplo 10,000 a 20,000 Mins, con más peso a los segmentos chicos (zona alta, casos raros, cada sector). Con 10,000 el error de muestreo de la adopción total ya es de ±0.9 puntos (IC95), cuatro veces menor que el error por segmento de la propia lectura larga (MAE 0.036).
- **Savant lee la muestra completa en una sola petición**, que es lo que cabe en 4 M y donde ganó a los controles cortos. La adopción por segmento se calcula exacta, no se le pide al modelo.
- **Todos con modelo** solo tiene sentido si se quiere la crítica de cada Min (por ejemplo para alimentar la red con lo que dice cada uno). Cuesta poco en dinero, pero mucho en tiempo y no mejora las cifras por segmento, que ya son estables con 10,000.

