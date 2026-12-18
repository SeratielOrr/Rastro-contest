# Gráficas de la app en pantalla: revisión a 1920 y 390

Revisión pedida por Alan («las gráficas no se ven bien, queda muy feo, no se aprecia»). El
15-dic-2026 se recorrieron las cuatro salas con gráficas de la app en Edge sin ventana, a
**1920x1080** y a **390x844**, y de cada tipo de gráfica se guardó una captura recortada
(`<sala>-<gráfica>-<ancho>-<antes|después>.png`) y una medición en
`mediciones-antes.json` / `mediciones-despues.json`: ancho y alto, tamaño de letra mínimo de
sus etiquetas, contraste mínimo (WCAG, texto contra el fondo efectivo) y desborde de la página.

Salas y gráficas: `/report/full` (pastel de reacciones, barras de intención y objeciones,
pares clave-valor, pares de la portada, tablas), `/report` (tablas), `/proof` (barras de
LC-2, tablas, pares) y `/data` (svg de rango y distribuciones por versión).

## Qué cambió

| Gráfica | Antes | Después |
|---|---|---|
| `/report/full` pares de la portada (etiquetas) | 10 px de letra, contraste 5.14 | **13 px**, contraste 7.18 |
| `/report/full` tablas | 12 px | **13 px** |
| `/report/full` barras a 390 (ancho de la barra) | 121-132 px | **318 px** (etiqueta y cifra arriba, barra debajo) |
| `/report/full` pastel a 390 | 318x160 (leyenda apretada al lado) | **318x277** (la leyenda baja cuando no cabe al lado) |
| `/proof` texto chico de tablas y estados | 11-12 px | **13 px** |

## Qué ya estaba bien (medido, sin cambios)

- Pastel de reacciones: **160x160** a 1920 y a 390 (tope fijo, leyenda al lado o debajo), 13 px de letra.
- Barras de `/report/full`: pista de 506-512 px a 1920 y 318 px a 390; 13 px de letra.
- Barras de LC-2 en `/proof`: 13 px de letra, contraste 9.3; pista de 509 px a 1920 y 280 px a 390.
- Datos del país: svg de rango 539 px a 1920 y 326 px a 390; etiquetas 13.6-14.08 px; contraste 6.23.
- Tablas de `/report`: 13.6 px de letra, contraste 14.34.
- Ninguna página desborda a lo ancho en 1920 ni en 390 (las tablas largas se desplazan dentro de su contenedor, `.rp-scroll`, `.pr-scroll`, `.if-scroll`).

## Cómo leerlo

Las capturas son recortes de la página real, no maquetas. La revisión automática midió
geometría, tipografía, contraste y desbordes; las imágenes quedan para verlas a ojo. Para
repetirla: `node revisar-graficas.mjs antes|después` (el script vive fuera de git, en la
carpeta temporal del worker) y las pruebas de tamaño del informe están en
`rastro-app/tests/informe-web.mjs`.