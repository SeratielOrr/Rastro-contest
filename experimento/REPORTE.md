# Experimento 235 · ¿Cómo conviene preguntarles a los Mins?

**Para:** the coordinator (para Alan) · **Fecha:** 12-dic-2026 · **Rama:** `experimento-savant` · **Protocolo:** 235-v2 (`experimento/protocolo/`)

**Procedencia (C03).** Las cifras son hallazgos calculados por script desde `experimento/numeros.json`, que se reproduce con el comando de abajo. La lectura a ciegas es una interpretación de Savant. «Qué recomiendo» es una propuesta mía (IA), no una decisión de Alan.

## Respuesta directa

**¿A, B y C dan resultados distintos más allá del ruido?** Sí, en el reparto de reacciones. Con el mismo Savant, pasar de 1 Min por llamada (A) a 10 (C) o a 100 (B) cambia el reparto más que repetir la misma forma: Δ TVD de 0.15 en A–C y de 0.13 en A–B, las dos por encima del umbral de 0.10 y con p de Holm < 0.001. A tiene más «comenta con crítica» (43 %) y casi nadie comparte o ignora. B y C reparten más: suben compartir e ignorar. En la reacción de cada Min, A–B difiere de verdad (acuerdo 14 puntos por debajo del ruido) y A–C poco (9 puntos). **La fidelidad a la ficha no cambia:** ρ entre el índice de la ficha y la intención es 0.67 (A), 0.69 (B) y 0.64 (C), y las tres respetan los 6 signos esperados. La diferencia no se distingue del ruido.

**¿Cuál es más consistente con las fichas y cuál más variada?**
- **Más fiel a la ficha:** solo Snap (E), con ρ = 0.87 y 5 de 6 signos. Es una diferencia real frente a A (+0.20).
- **Más fieles entre las formas que escriben texto:** A, B y C, que empatan.
- **Más variada en reacciones:** C, con 2.04 bits; le siguen E (1.97), B (1.90) y A (1.54).
- **Más variada en texto:** C y B. El parecido medio entre razones (Jaccard) es de 0.06 en ambas, contra 0.14 en A y 0.15 en D, y el 92 % y el 83 % de las razones empiezan distinto, contra el 63 % en A.
- **Menos variada:** D. El fenotipo previo deja al 82 % de los Mins en «lee sin reaccionar».

**¿Cuánto cuesta cada una?** Corridas 1 y 2, 600 respuestas por forma, todos los intentos. USD con la tarifa posterior a la promoción.

| Forma | Llamadas | Tokens Savant por Min | Tokens Snap por Min | Segundos de modelo por Min | Mediana por llamada | USD Savant |
|---|---:|---:|---:|---:|---:|---:|
| A · 1 Min por llamada | 600 | 1 118 | 0 | 5.9 | 5.2 s | 0.156 |
| B · 100 Mins por llamada | 6 | 357 | 0 | 1.3 | 102 s | 0.057 |
| C · 10 Mins por llamada | 60 | 545 | 0 | 3.3 | 27 s | 0.101 |
| D · fenotipo + Snap + razón de Savant | 1 400 | 737 | 662 | 4.5 | 1.6 s | 0.068 |
| E · solo Snap | 600 | 0 | 588 | 1.6 | 1.7 s | 0 (Snap sin tarifa publicada) |

Todo se corrió durante la promoción, así que el costo real fue 0. Los segundos son la suma del tiempo de cada llamada; el tiempo de pared fue mucho menor porque había 17 llamadas de Savant y 10 de Snap en paralelo.

## Lo que pidió la ampliación: D y E

**¿Separar la decisión (Snap) del texto (Savant) da Mins más variados y más fieles?**
- **Con el fenotipo previo (D), no.** D es la forma menos variada (0.90 bits) y su fidelidad a la ficha, aunque alta en el índice (0.75), choca con la ficha en casos concretos. La lectura a ciegas encontró Mins poco escépticos marcados como «ignora» con intención de 1. D anticipa lo que haría A peor que el simple reparto de A: BSS de −0.88. El fenotipo comprime la ficha en cinco números y se pierde información.
- **Sin fenotipo (E), sí en fidelidad, pero no en texto.** E es la forma más fiel a la ficha (0.87), tiene un reparto de reacciones variado (1.97 bits) y su calibración frente a A es casi neutra (ECE 0.016; BSS −0.07, con un intervalo que incluye 0).

**¿Basta con solo Snap (E)?** Basta para las decisiones agregadas, como el reparto, la intención media o quién tiene más probabilidad de reaccionar: es rápida, no falla el formato (600 de 600) y es la más fiel a la ficha. No basta para tres cosas:
1. **El texto.** Sin razones no se sabe por qué un Min calla o critica: si es por el precio, la privacidad o la desconfianza. Tampoco se puede revisar si usa bien su ficha.
2. **Una respuesta estable por Min.** La reacción que se sortea de la distribución de Snap coincide entre corridas solo el 38 % de las veces; lo esperado por sus propias probabilidades era el 36 %. Hay que trabajar con las probabilidades, no con un solo sorteo.
3. **El sentimiento y el compartir por Min.** Su sentimiento muestreado varía más entre corridas (|Δ| de 0.91, contra 0.28 en A).

**¿Hace falta Savant?** Para las voces y las razones, sí. La forma más eficiente es C (lotes de 10): es la más variada, gasta la mitad de tokens por Min que A y tiene la misma fidelidad a la ficha.

## Veredictos de las cuatro comparaciones primarias

En cada celda va el efecto y el veredicto. «Real» significa p de Holm < 0.05 y efecto por encima del umbral; «pequeña», solo lo primero.

| Métrica | A–C (lote 1 contra 10) | A–B (lote 1 contra 100) | A–E (Savant contra Snap) | D–E (con y sin fenotipo) |
|---|---|---|---|---|
| M1_tvd | 0.1515 · diferencia real | 0.1254 · diferencia real | 0.2392 · diferencia real | 0.315 · diferencia real |
| M2_acuerdo_reaction | -0.0885 · diferencia pequeña | -0.1429 · diferencia real | -0.1734 · diferencia real | -0.1542 · diferencia real |
| M2_intent_dif_abs | 0.0283 · diferencia pequeña | 0.0457 · diferencia pequeña | 0.1535 · diferencia real | 0.3157 · diferencia real |
| M2_sentiment_dif_abs | 0.115 · diferencia pequeña | 0.287 · diferencia real | 0.2361 · diferencia real | 0.0317 · no distinguible del ruido |
| M3_entropia | -0.4963 · diferencia real | -0.3642 · diferencia real | -0.433 · diferencia real | -1.0758 · diferencia real |
| M3_moda | 0.0953 · diferencia pequeña | 0.0847 · diferencia pequeña | 0.057 · diferencia pequeña | 0.38 · diferencia real |
| M4_rho | 0.03 · no distinguible del ruido | -0.0231 · no distinguible del ruido | -0.2016 · diferencia real | -0.1172 · diferencia real |

Las demás comparaciones son descriptivas y están en `tablas.md`, junto con todas las métricas M1–M8.

## Otros hallazgos medidos
- **Ruido de base.** La misma forma corrida dos veces repite la reacción del Min en el 72 % de los casos en A, el 64 % en B y el 53 % en C. Para Snap, en el 74 % en D y el 38 % en E, pero ahí la variación es solo el sorteo con semilla, porque Snap devuelve lo mismo ante la misma entrada.
- **Posición en B.** Cuanto más abajo está el Min en la lista de 100, más corta es su razón (ρ −0.36; p de permutación < 0.001). La reacción no depende de la posición (p = 0.82 para el tercio inicial contra el final). Repetir el mismo orden no cambia el acuerdo de forma distinguible: +4 puntos, con un intervalo que incluye 0.
- **Grupos en C.** Con los mismos grupos de 10, el Min repite su reacción el 68 % de las veces; con grupos nuevos, el 53 % (+14 puntos, IC [0.08, 0.21]). La compañía en la llamada sí influye en la respuesta.
- **Formato.** A tuvo 3 objetos inválidos de 600, B un Min faltante, y C, D y E ninguno. En D, 34 de 600 razones salieron inválidas, todas por pasar de 30 palabras. La decisión se conservó y queda marcada como `estado_texto = invalido`.

## Lectura a ciegas
Está en [`lectura-ciegas.md`](lectura-ciegas.md). Clave: **Z = A · W = B · Y = C · X = D · V = E**. Sin conocer la clave, el lector prefirió **A**, con seguridad media. Señaló que **D** contradice fichas y que es la más silenciosa. Señaló que **B** escribe razones más parecidas a una plantilla, aunque por Jaccard el parecido de B es el más bajo; es una impresión cualitativa que no coincide del todo con la métrica. Señaló que **E** (sin texto) da decisiones extremas y que no explica nada.

## Qué recomiendo para Rastro (propuesta, seguridad media)
1. **Decisiones con Snap directo sobre la ficha y el mensaje (E)**, guardando la distribución completa. Lo agregado se calcula con las probabilidades, no con un sorteo. Es la forma más barata y la más fiel a la ficha.
2. **Voces y razones con Savant en lotes de unos 10 (C)**, mezclando los grupos y sin interpretar un Min aislado como estable.
3. **No usar el fenotipo intermedio (D)** ni llamadas de 100 Mins (B) si importa la calidad de la razón de los últimos de la lista.

La seguridad es media porque las diferencias entre formas son claras y superan el ruido, pero no dicen qué forma se parece más a personas reales.

## Límites
- **No dice cuál se parece más a personas reales.** Eso requiere voluntarios (tarea C24). Aquí solo se mide cómo se comporta el modelo y qué tan coherente es con la ficha.
- **SubQ no respeta la semilla.** En el ensayo, dos llamadas idénticas con seed 235100 y temperature 1 dieron reacciones distintas: read_silent con intención 0.5 y comment_support con 0.55. La evidencia está en [`experimento/ensayo.json`](ensayo.json). Por eso la reproducibilidad descansa en las respuestas crudas guardadas (`raw/`) y en la caché por huella, no en volver a llamar al modelo.
- **El ruido de Snap no es comparable uno a uno con el de Savant.** Snap es determinista, así que en D y E la diferencia entre corridas viene solo del sorteo con semilla.
- **A–E cambia dos factores a la vez:** el modelo y que E no escribe texto.
- **El tamaño limita lo que se detecta.** Con 100 Mins, 3 mensajes y 2 corridas, no se detectan diferencias menores de unos 0.10.
- **Un índice de ficha muy alto no significa realismo.** También puede indicar Mins mecánicos.
- **Los mensajes son plantillas sintéticas de Rastro.** El de hb17 es «Me llamó la atención esto «Probar un presupuesto de ejemplo»».

## Cómo reproducir
- **Todo, con red y caché:** `node experimento/harness.mjs`. Corre por etapas fijas (muestra → ensayo → red → canónico → análisis → lectura a ciegas → resumen), lee `experimento/protocolo.json` y `experimento/config.json`, reanuda desde la etapa incompleta y se detiene en `config.limite`. Lo que ya está en `raw/` con la misma huella no se vuelve a llamar.
- **Sin red:** `node experimento/harness.mjs --sin-red`. Rehace `registros.jsonl`, `llamadas.jsonl`, `numeros.json`, `tablas.md` y `resumen.html` desde lo guardado. Lo comprobé: el hash de `numeros.json` sale idéntico.
- **Solo el análisis:** `python -I experimento/scripts/analizar.py`, después de correr `node experimento/scripts/canonico.mjs`.
- **Llaves:** se leen en memoria de `opencode auth export` por su etiqueta exacta («SubQ 3» y «SubQ 2»). Nunca se escriben. La cuenta «SubQ» está bloqueada en el código. No se cambió la cuenta activa de OpenCode.

**Archivos:** `muestra.json` (100 Mins, 40/40/20, semilla 235) · `mensajes.json` (hb17/b17, el anuncio A y a22) · `fenotipos.json` · `raw/` (2 499 llamadas crudas) · `registros.jsonl` (3 600 filas) · `llamadas.jsonl` (2 699 filas) · `numeros.json` · `tablas.md` · `lectura-ciegas.md` · `resumen.html` · `ensayo.json`. Material aparte, que no entra en el análisis: `piloto-opencode/` (176 llamadas por OpenCode) y `v1-snap/` (D y E de la versión 1).

## Fallas y mejoras
- **Cambié de diseño tres veces a mitad de la corrida:** de OpenCode a la API directa, se añadieron las formas D y E, y luego el protocolo v2. Eso dejó 176 llamadas de Savant y 1 200 de Snap fuera del análisis. Están guardadas, pero se gastó tiempo. **Mejora:** congelar el protocolo y correr el ensayo antes de la primera llamada masiva.
- **`opencode run` añade su propio prompt de sistema** (unos 770 tokens). Lo detecté por los tokens y no al diseñar. **Mejora:** para experimentos, usar siempre la API directa con el prompt de sistema declarado.
- **SubQ no respeta `seed`.** No hay forma de repetir una llamada de Savant con el mismo resultado. **Mejora:** documentarlo en `04-subq.md` y tratar siempre la caché como la fuente de verdad.
- **Los reinicios del servidor cortaron tres veces mis envoltorios.** Los procesos desacoplados sobrevivieron. **Mejora:** lanzar las corridas largas siempre como procesos independientes, con estado en disco desde el principio, como ya hace el harness.
- **El límite de 30 palabras falló en el 6 % de las razones de D.** **Mejora:** poner `maxLength` en el esquema o pedir 25 palabras.
- **El bootstrap del análisis tarda unos 2.5 minutos en Python puro.** Es aceptable, pero se podría vectorizar.
- **La lectura a ciegas atribuye mal algunas cifras a las letras.** **Mejora:** pasarle una tabla por letra más corta y pedirle que cite solo las celdas que se le dan.
