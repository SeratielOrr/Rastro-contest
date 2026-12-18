# C06 · Ficha y recorrido de un mensaje

Diseño implementado en `rastro-app/web/city.js`. Se puede abrir en `http://127.0.0.1:4179/ciudad`.

## Recorrido

1. **Elegir una casa.** Clic en un edificio, o doble clic para acercarse. El panel «Lugar» muestra las diez viviendas con su estado: publicó, recibió de otro Min, alcanzado por el anuncio o sin exposición. Hay filtros independientes porque los estados se solapan.
2. **Buscar por código.** Escribir `MIN-0419-03975` (o un nombre) y pulsar Buscar. La ciudad viaja hasta la casa aunque esté en otro barrio y abre la ficha.
3. **Frase de origen.** En la ficha, «Recibió» muestra el texto exacto entregado, quién lo publicó y un enlace al hilo.
4. **Regresar.** El botón «Volver» (o Escape) restaura cámara, selección y pestaña anteriores.

## Qué pasó con Joel, Alba y Olga (hilo hb17, variante B)

| Persona | Qué muestra la ciudad | Fuente en el registro |
|---|---|---|
| Joel Solís · MIN-0419-00290 | Recibe b17 de Hugo el día 2. Lee titular y valor, se retira en la solución. Comparte otra frase: «Les paso lo que leí "Aprende a organizar tu dinero…"». | b1390 → b1391, b1392, b1393; respuesta b1394 |
| Alba Gil 6 · MIN-0419-02081 | Recibe b17 el día 2, pero ya la había alcanzado el anuncio. Solo **observa**: no se le atribuye lectura nueva ni respuesta. | b1699 → b1700 (reexposición) |
| Olga Soto 10 · MIN-0419-03975 | Recibe b17 el día 2, lee titular y valor, se retira. **No respondió.** Sin frase propia en el hilo. | b2041 → b2042, b2043, b2044 |

En el día 2 el hilo muestra 2 publicaciones y 3 entregas sociales (verificado en `rastro-app/tests/city/store.test.ts`, prueba «día 2: dos publicaciones acumuladas y tres entregas»).

## Caso sin exposición

Si una persona aún no recibió nada en el día elegido, la ficha lo dice en su propio estado: «Sin exposición hasta este corte: el mensaje no le ha llegado.» Su vivienda aparece en gris claro y sin figura de diálogo.