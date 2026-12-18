# Guía de Nimbo: el parque y el caso guiado

Nimbo es la primera pantalla de Rastro. Muestra un parque donde una población sintética recibe un titular, lo lee, lo comenta y lo pasa a otros. Hay dos titulares, **A** y **B**, y cada uno corre en su propio mundo con la misma gente. Esta guía explica cada control.

## Abrir

1. Desde `rastro-app`: `npm ci --ignore-scripts` y `npm start`. Para otro puerto: `npm start -- --port 4300` (de 1 a 65535; si el puerto está ocupado, la consola lo dice).
2. Abre `http://127.0.0.1:4179/`.

Al abrir carga el **caso guiado**: 6 personas en 3 barrios, ronda 2, nivel Micro, pestaña Hilo, con Lía seleccionada. Es un guion corto para aprender a leer el parque.

| Dirección | Qué abre |
|---|---|
| `/` | El caso guiado de 6 personas |
| `/?demo` | La simulación de ejemplo de 300 personas (semilla 419) |
| `/?savant` | La hoja «Prueba Savant» |
| `/?cuaderno` | El cuaderno para tus propias notas |
| `/?campana` y `/?bolsillo` | El formulario de campaña y la campaña de 10,000 Mins (ver [CAMPANAS.md](CAMPANAS.md)) |

## Barra superior

- **Titular visible:** el texto del titular activo. Si es largo, se ve completo al pasar el cursor.
- **A / B:** cambia de titular y conserva la persona y la ronda. Si la publicación que veías no existe en el otro mundo, aparece el aviso «Esta publicación no existe en la otra variante. Mostramos a la misma persona.» Es normal: los dos mundos se separan en cuanto alguien reacciona distinto.
- **Comparar:** muestra lado a lado qué dijo y qué hizo la gente en A y en B hasta la ronda actual. Un clic en una variante, una frase o una persona cierra la hoja y te lleva ahí.
  - En el caso guiado, de la ronda 1 a la 3 dice «0 personas cambiaron su conducta». Es correcto: hasta ahí la gente hace lo mismo en los dos mundos, aunque diga frases distintas. En la ronda 4, Lía cambia de postura en privado.
- **Nimbo ▾:** abre «Probar dos titulares» (ver abajo).
- **Campaña:** abre el formulario de campaña.
- **Prueba Savant:** abre las lecturas guardadas de Savant (ver abajo).

## Los cuatro niveles del mapa

| Nivel | Qué ves | Cómo bajar |
|---|---|---|
| **Súper macro** | La ciudad: un punto por hilo de conversación en cada barrio | Clic en un barrio |
| **Macro** | Un parque con corrillos de hasta 12 personas. Con 10,000 personas aparece un paginador de sectores | Clic en un corrillo |
| **Micro** | Una persona en el centro con su globo de texto y sus vecinos alrededor | Clic en una persona |
| **Individual** | La ficha de la persona: sus 14 rasgos, lo que recibió, lo que hizo y sus mensajes | — |

**Moverse por el mapa:**
- Con el ratón: los botones **−**, **centrar** y **+** (se desactivan en los extremos), la rueda para acercar o alejar un nivel y arrastrar para desplazar.
- En pantalla táctil: dos dedos para acercar o alejar.
- Con el mapa enfocado: las flechas lo mueven, **Inicio** lo centra, **+** o **=** acercan, **−** o **Esc** alejan e **Intro** acerca.
- En cualquier parte de la página, fuera de campos de texto:
  - **Espacio:** reproducir o pausar.
  - **← y →:** ronda anterior y siguiente.
  - **+ y −:** acercar y alejar.
  - **Esc:** volver al hilo.

## Línea de tiempo

- **Ronda 1 a 4**, con **◀** y **▶** para cambiar de ronda. En la pestaña Hilo, el mensaje se reubica en la ronda elegida. En la ronda 4 del caso guiado se selecciona a Lía.
- **Reproducir / Pausar:** avanza una ronda cada 3.4 segundos y se detiene en la última.
- **1× / 2× / 0.5×:** cambia la velocidad. Si estaba reproduciendo, vuelve a empezar con la velocidad nueva.

## Panel lateral

- **Ocultar / Ver detalle:** cierra el panel para ver más mapa y lo vuelve a abrir.
- **Hilo:**
  - el recorrido de la frase: quién la publicó, quién la recibió y quién respondió;
  - lo que ofrece Nimbo y el botón «Abrir ficha»;
  - en el caso guiado, el botón «R4 · Lía cambia de postura en privado» abre la ficha de Lía;
  - en una simulación, «Explorar otro hilo» salta a otra publicación raíz.
  - Si llegaste desde Prueba Savant, aparece «Cita verificada · Ver prueba», que vuelve a la hoja.
- **Personas:**
  - la lista de la población, de 36 en 36, con «Ver más»;
  - una búsqueda por nombre, barrio o ID; si nadie coincide, lo dice;
  - un clic abre la ficha.
- **Datos:** nueve contadores acumulados hasta la ronda actual, del titular activo.

| Contador | Qué cuenta |
|---|---|
| Alcance único | Personas distintas que recibieron el mensaje al menos una vez |
| Primer contacto directo | Personas cuyo primer contacto fue la entrega inicial |
| Primer contacto social | Personas cuyo primer contacto vino de otra persona |
| Impresiones | Entregas totales; una persona puede recibir varias |
| Leyeron al recibir | Personas que leyeron el mensaje de su primer contacto |
| Sin acción pública | Personas alcanzadas que no publicaron ni reaccionaron con «me gusta» o «no me gusta» (pueden haber cambiado de postura en privado) |
| Publicaciones | Comentarios, respuestas, críticas, preguntas, defensas y recomendaciones |
| Hilos | Conversaciones con al menos una publicación |
| Cambios de postura | Personas que revisaron su postura en privado |

- **Descargar eventos hasta R#** (en Datos) guarda `rastro-<corrida>-<titular>-r<ronda>.json`. Es la lista de eventos de ese titular hasta esa ronda: cada evento trae `id`, `run`, `arm`, `seq`, `round`, `person`, `community` y `action` (por ejemplo `expose`, `read`, `comment`, `share`, `like`), y según el caso `stage`, `thread`, `parent`, `text`, `origin`, `stance` y `reason`. Con ese archivo se puede rehacer cualquier contador.

## Probar dos titulares («Nimbo ▾»)

Escribe los dos titulares y elige la población (90, 300, 1,000 o 10,000), la semilla y si la conversación puede cruzar barrios. **Iniciar simulación** corre los dos mundos en tu equipo. La vista pasa a Macro y la pestaña a Datos.

- **Caso guiado de 6**, **Última simulación** y **Ejemplo de 300** cambian de caso. «Última simulación» no vuelve a calcular.
- Si falta un titular, dice «Escribe los dos titulares.».
- Si el servidor no responde, dice «No hay conexión con el servidor local. Comprueba que «npm start» siga abierto y vuelve a intentarlo.».
- Los avisos de abajo duran unos 4 segundos. Las hojas se cierran con **Esc** o con un clic fuera.

## Prueba Savant

Reproduce lecturas guardadas de Savant: el modelo leyó el archivo completo de una simulación y citó publicaciones concretas.
- **Enlaces de cita (6):** reconstruyen la ciudad de 10,000 personas (tarda unos segundos) y abren la publicación citada en su ronda y con su persona.
- **Descargar resultados y huellas:** guarda `rastro-savant.json` con lo que se comprobó.

Ver también [NOTEBOOK.md](NOTEBOOK.md) para el cuaderno.

## Funciones para quien integra

- **Rutas locales:**
  - `GET /api/mesa`: el caso guiado.
  - `GET /api/demo`: la simulación de 300.
  - `POST /api/run`: una simulación nueva. Recibe JSON de hasta 8 KiB con los titulares, la población, la semilla y los puentes.
  - Las rutas de campaña están en [ESTANDAR-CAMP-1.md](ESTANDAR-CAMP-1.md).
- **Seguridad:** el servidor solo escucha en `127.0.0.1`. Rechaza con 403 otro host u origen y con 405 un método no permitido, y envía la cabecera `Content-Security-Policy: default-src 'self'`.
- **Pantalla angosta (390 px):** el panel se apila debajo del mapa y no hay desplazamiento horizontal.
