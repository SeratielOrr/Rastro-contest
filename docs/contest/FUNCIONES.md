# FUNCIONES · qué debe hacer cada parte de Rastro

Fecha: 15-dic-2026 · Concurso #BuiltWithSavant.
Verificado sobre la rama `c/funciones` (creada desde `contest` en `12a40d50`, actualizada con `contest` `8196502f`).
La tabla de resultados con una captura por casilla está en [`funciones/index.html`](index.html); la genera
`scripts/contest/funciones-check.mjs` al recorrer cada casilla en Edge sin ventana.

**Cómo se lee este documento.** Cada fila es una casilla: un identificador (`G01`, `S02`, …), dónde vive,
qué debe hacer y cómo se comprueba. `funciones/index.html` dice el resultado de cada una:
**funciona**, **falla** o **se quitó** (con el motivo). Una casilla que falla es un problema real de la
app: se anota la ruta y el archivo probable y se devuelve al dueño de ese archivo.

> Nota de contratos: los contratos se tomaron de `PLAN-CIERRE-15dic.md`, `rastro-app/docs/STATUS.md`,
> los briefs de cierre y la app misma (queda `ciudad/C06-ficha-y-recorrido.md`).

## Cómo se corre

```
cd rastro-app && npm ci            # una vez: dependencias de la app (ajv, typescript, vitest)
node scripts/contest/funciones-check.mjs
```

- Abre la app en un puerto libre propio (nunca 4179 ni 4180) y Edge sin ventana con otro puerto libre.
- Recorre dos casos: la **corrida de ejemplo** («Ejemplo incluido», `bolsillo-a-1.1c`) y un **caso de usuario nuevo**
  creado desde `/start` sin llave: idea y precio, ficha llenada a mano, gente del país, sin llave, simulación
  «Formula only» de 300 Mins. Ese segundo caso produce una corrida propia (`sim-<proyecto>-formula`) cuyo proyecto
  es «Caja Verde».
- Guarda una captura por casilla en `funciones/capturas/<casilla>-<caso>.png`.
- Opciones: `--only G01,H01`, `--scenario ejemplo|usuario`, `--keep-runs`, `--no-subq-account` (arranca el servidor sin ver la cuenta SubQ para probar el camino sin llave sin gastar).
- No usa red: solo `127.0.0.1`. No escribe en la app (solo capturas y la tabla).
- No es `verify-all`: eso lo corre el integrador.

## Rutas y alias

| Ruta | Qué es | Casilla |
|---|---|---|
| `/` y `/index.html` | Historia (el parque), alias de `/story` | H01–H08 |
| `/story` | Historia: sigue un mensaje de la corrida elegida, día por día | H01–H08 |
| `/city` y `/ciudad` | Ciudad isométrica de 10,000 Mins (o de la corrida elegida) | C01–C07 |
| `/start` | Inicio: recorrido de seis pasos para alguien nuevo | S01–S09 |
| `/project` | Proyecto: cargar, leer, editar y guardar la ficha | P01–P03 |
| `/data` | Datos del país: Mins frente al dato oficial, pruebas y supuestos | D01–D03 |
| `/report` | Informe por sector de la corrida | R01–R05 |
| `/report/full` | Informe completo imprimible R·A·S·T·R·O (de `c/informe`, ya en contest) | R06–R10 |
| `/proof` | Prueba Savant: lectura de la corrida o la prueba LC-2 incluida | V01–V03 |
| `/i18n/config.json` | Idioma fijado por el servidor (`RASTRO_LANG`) para las pruebas | G02 |
| `/api/…` | Datos locales: runs, report, country, city, intake, start, model, jobs, proof, run, campaign, mesa, demo | indirecta |
| `/sprites/…`, `/fonts/…`, `/art/…` | Recursos estáticos del parque y la ciudad | H01/C01 |

## Barra común (en todas las salas)

La barra la dibuja `rastro-app/web/shell.js` (`mountShell`) y se antepone a cualquier página.

| Casilla | Control | Qué debe hacer |
|---|---|---|
| G01 | Selector de corrida (`#sh-run`) | Lista las corridas empaquetadas («Ejemplo incluido» + cada `runs/<id>`), muestra la corrida de la URL (`?run=`) y al cambiarla recarga la sala con esa corrida. |
| G02 | EN / ES (`.sh-lang`) | Cambia todo el idioma de la interfaz: EN (por omisión) y ES. La sala se recarga con `?lang=`, `<html lang>` cambia (en / es-MX) y la barra traduce sus salas («Start» ↔ «Inicio», «Report» ↔ «Informe»…). |
| G03 | Enlaces de sala (Inicio, Proyecto, Datos del país, Ciudad, Informe, Prueba Savant) | Cada uno lleva a su ruta conservando `run` y `lang` en la URL; «Informe» abre el informe de la corrida. |
| — | Aviso «Personas sintéticas» | Dice que todas las personas son sintéticas (Mins) hechas con estadística pública; sin casilla propia: es texto informativo. |

## Inicio · `/start` (seis pasos)

| Casilla | Control | Qué debe hacer |
|---|---|---|
| S01 | Paso 1 · tres puertas | Ofrece «Ver un ejemplo» (`replay`), «Prueba tu idea, rápido» (`quick`, 300) y «Corre la ciudad completa» (`full`, 10,000). El stepper tiene 6 pasos y marca el actual. |
| S02 | Paso 1 · idea y precio | «Una frase y un precio» carga el proyecto en el servidor local (sin llamadas a modelos) y avanza al paso 2. También acepta texto pegado, archivos, carpeta o zip. |
| S03 | Paso 2 · ficha | «Llenarlo a mano (sin modelo)» trae la ficha editable (nombre, promesa, precio, mensaje, pide, objeciones, contradicciones). «Next» guarda la ficha y pasa al paso 3; el enlace «Edita todo en la sala Proyecto» lleva a `/project?id=…`. |
| S04 | Paso 3 · gente | Elige dónde vive la gente (como el país o mezcla propia, que debe sumar 100 %), el tamaño (300 o 10,000) y muestra quiénes son frente al país con las pruebas de calibración («Ver cada prueba» → `/data#checks`). |
| S05 | Paso 4 · modelo | Panel de lector y decisor (base URL, modelo, contexto, llave o variable de entorno, guardar, probar, valores por omisión). Sin llave avisa «No key yet» y deja seguir: el ejemplo y la fórmula no la necesitan. |
| S06 | Paso 5 · simular | Panel de simulación: modo (replay, formula, quick, full), tamaño, tope de llamadas, estimación antes de gastar, «Run», «Cancel» y «Resume from the cache». En «Formula only» corre sin llave y al terminar pasa al paso 6 con la corrida nueva. |
| S07 | Paso 6 · informe | Pinta el informe de la corrida (mismo módulo que `/report`) dentro de Inicio, con su nombre de proyecto, y ofrece «Cambia el mensaje y vuelve a correr» / «Prueba tu idea» y «Empezar de nuevo». |
| S08 | Stepper y «Back» | Cada paso alcanzado es un enlace; «Back» vuelve al anterior; «Next» solo avanza si el paso lo permite. |
| S09 | «Start again» | Abre un recorrido nuevo en el paso 1 (sin borrar la corrida ya hecha). |
| S10 | Tamaño de la corrida | La corrida corre la gente elegida en el paso 3: 300 en modo rápido o 10,000 en completo (también con «Formula only»), y el título y el tamaño del bundle coinciden con esa cifra. |

## Proyecto · `/project`

| Casilla | Control | Qué debe hacer |
|---|---|---|
| P01 | Cargar | Pegar texto, archivos, carpeta o zip y «Load»: lista los archivos leídos y los omitidos con su razón, y ofrece leer o llenar a mano. También carga los ejemplos incluidos. |
| P02 | Ficha y guardar | Con `?id=…` (o `?run=sim-…`) abre el proyecto enlazado y su propuesta guardada. Los campos de la ficha y los catálogos se editan; «Save proposal.json» re-verifica cada cita y guarda. |
| P03 | Panel de modelo | Dos papeles (lector y decisor) con base URL, modelo, contexto, llave y variable de entorno; «Save», «Test connection» y «Defaults». Sin llave, «Test connection» dice que falta la llave, sin llamar a la red. |

## Datos del país · `/data`

| Casilla | Control | Qué debe hacer |
|---|---|---|
| D01 | La sala | Muestra el paquete de país y la versión de reglas de la corrida elegida, la distancia al dato oficial, y las secciones Fuentes, Quiénes son los Mins, Pruebas de calibración, Inseguridad/canales/enlaces y Supuestos no calibrados. |
| D02 | Ancla `#checks` | La sección de pruebas tiene id `checks`; `/data#checks` abre la sala en esa sección (enlace desde Inicio paso 3). |
| D03 | Selectores de reglas, paquete e idioma | Cambiar la versión de reglas vuelve a pintar la tabla y la URL la conserva (`?rules=`); el idioma recarga la página entera con `?lang=`. |

## Historia · `/story` (y `/`)

| Casilla | Control | Qué debe hacer |
|---|---|---|
| H01 | Abrir la corrida | Con `?run=<id>` sigue la cadena real de esa corrida: el nombre del proyecto en la cabecera, «Historia · N Mins de total», el titular del anuncio y el reloj por días. Si la corrida no existe, avisa y muestra el ejemplo incluido. |
| H02 | Panel Hilo / Mins / Datos | Las tres pestañas cambian el panel lateral: el hilo del mensaje, la lista de Mins y los datos de la corrida. |
| H03 | A / B | Cambia entre los dos anuncios de la corrida; el titular mostrado es el del anuncio elegido. Si la corrida no tiene B, B y Comparar se ocultan. |
| H04 | Comparar | Abre la comparación A/B de la misma corrida: titulares, señales y los casos que cambiaron su conducta. |
| H05 | Reproductor | «Día anterior / siguiente», reproducir/pausar, velocidad y las marcas de día cambian la ronda mostrada. |
| H06 | Escalas y zooms | Súper macro, Macro, Micro e Individual reencuadran el parque; + / − acercan y alejan; centrar vista encuadra. |
| H07 | Ficha de un Min | En Mins, cada fila abre la ficha de esa persona (nombre, ficha de la corrida, qué decidió, cómo le llegó y qué hizo) y «Volver al hilo» regresa. |
| H08 | Enlace a la Ciudad | «Ciudad de N Mins →» lleva a `/ciudad?run=<id>` con la misma corrida. |
| H09 | «Prueba Savant» | Abre `/proof?run=<id>`: la lectura de esa corrida si existe; si no, lo dice («This run has no reading…») y muestra la prueba incluida. |
| H10 | «Campaña» | Lleva a `/start?run=<id>` con la corrida elegida (no a un borrador vacío). |

Controles heredados de la portada (mercado, laboratorio, cuaderno de notas, evaluación de lectores): existen en `index.html`/`campaign.js` pero no forman parte del cierre del concurso; no tienen casilla automática en este recorrido. El botón «Campaña» sí: H10.

## Ciudad · `/city` y `/ciudad`

| Casilla | Control | Qué debe hacer |
|---|---|---|
| C01 | Abrir la corrida | Con `?run=<id>` lee el run bundle (`/api/city/run/*`), verifica por id y edad que los Mins son los residentes de las casas, dibuja la ciudad en el canvas y escribe la ubicación con el nombre del proyecto. La ciudad es de 10,000 hogares: una corrida de otro tamaño (por ejemplo 300 Mins) no se dibuja, y la sala lo dice claro («300 Mins in the run, 10000 homes in the city»). |
| C02 | Zooms | Ciudad, Barrio, Manzana encuadran cada nivel; − / + alejan y acercan; «Volver» regresa al punto anterior y se desactiva al principio. |
| C03 | Reproductor de días | ⏮ ◀ ▶ ▶▶ y la barra de día cambian la ronda mostrada; play anima y para. |
| C04 | Panel y pestañas | Lugar, Min, Hilo, Ruta y Mercado cambian el panel lateral con el detalle de esa pestaña. |
| C05 | Ficha del Min | Buscar un código `MIN-…` o un nombre abre la ficha del Min: quién es, qué decidió, entregas, enlace a sus datos y «Show their home on the map». |
| C06 | Selectores de caso, capa, segmento, lugar y papel | El caso incluye la corrida abierta (`run`), y capa/segmento/lugar/papel filtran lo que se ve. |
| C07 | Enlace desde el informe | «Ver en la Ciudad» (↗) del informe abre `/city?run=<id>&min=<Min>` con la ficha de ese Min. |
| — | Leyenda y exportar | La leyenda explica los colores de la capa; «Descargar todo el caso (JSON)» baja el caso. |
| — | Recorrido hb17 | «Recorrido hb17» lleva al día 1 con el hilo de Joel, Alba y Olga (caso Bolsillo incluido). |

## Reporte · `/report`

| Casilla | Control | Qué debe hacer |
|---|---|---|
| R01 | El informe | «Sector report · <proyecto>» con metadatos de la corrida (run, tamaño, modo, adopción, lectura verificada), afirmaciones verificadas por tipo (qué cambiar, hallazgos, casos raros, cómo viajó), secciones retenidas y las tablas exactas. |
| R02 | Números exactos | Una tabla por dimensión (lugar, edad, hogar, trabajo, ingreso, zona…), con Mins, métricas, intervalos bootstrap y marcas de diferencia significativa. |
| R03 | Enlaces a Min y a su dato | Cada cita de Min enlaza a `/api/runs/<id>/min/<Min>` y devuelve la ficha de ese Min con sus segmentos. |
| R04 | Exportar | «Export as one HTML file» arma un HTML autónomo (estilos y datos dentro, sin scripts) y lo descarga. |
| R05 | «What is not proven» | El pie lista lo que la corrida no demuestra y ancla en `#not-proven`. |
| R06 | «Full report» desde el informe | El enlace «Full report (print to PDF)» del informe abre `/report/full?run=<id>`: el informe completo imprimible con las secciones R·A·S·T·R·O y vuelta a la sala del informe. Mientras `c/informe` no esté fusionado en contest, la casilla dice «se quitó». |
| R07 | `/report/full?run=` sigue la corrida | El informe completo usa la corrida elegida (no otra): su encabezado lleva el nombre del proyecto, el id de la corrida, el tamaño, el modo, las reglas y la semilla. |
| R08 | «Generate the Savant reading» sin llave | El botón que pide la lectura de Savant, sin llave, debe responder con un mensaje claro de cómo poner la llave («add it in /start step 4 … or set SUBQ_API_KEY») y quedar activo como «Try again»; no debe quedarse deshabilitado ni en «Asking Savant…» para siempre. En esta máquina hay una cuenta SubQ con llave, así que este camino se prueba con `--no-subq-account` (el servidor arranca sin ver `opencode`) para no gastar llamadas al modelo. |
| R09 | «Try again» | Cuando la lectura existe pero ninguna recomendación pasó el verificador, «Try again» vuelve a pedirla; sin llave responde un mensaje y se rehabilita. |
| R10 | Imprimir | «Print or save as PDF» llama a la impresión del navegador (`window.print()`) sobre el informe ya armado, sin scripts dentro del documento. |

También: con `?b=<otra corrida>` el informe añade la tabla A/B por segmento; cada enlace de segmento de la tabla abre la Ciudad filtrada; las citas del proyecto llevan a `/project?run=…&file=…&line=…`.

## Prueba Savant · `/proof`

| Casilla | Control | Qué debe hacer |
|---|---|---|
| V01 | Lectura de la corrida | Con `?run=<id>`: «Savant reading of this run» con las afirmaciones verificadas contra los números exactos de esa corrida, cada una con su segmento y su métrica, y el enlace al informe. |
| V02 | Cada número con su fuente (ejemplo incluido) | Sin `?run=`: la prueba LC-2 incluida pinta sus cifras y cada `.pv` lleva `data-at` con el archivo y campo de donde se copió. |
| V03 | Enlaces a la Ciudad | Cada Min de la prueba enlaza a `/city?run=<id>&min=<Min>` y la Ciudad abre con esa ficha. |
| — | Enlace directo a un ítem | `/proof?item=K1:C03` abre ese ítem de la prueba incluida. |

## Convenciones

- Los textos de la interfaz van en inglés de origen y se traducen al español con `t()` (`web/i18n/en.json`, `web/shell.js`). Los textos de datos (titulares, citas de los Mins, salidas de modelos) no se traducen.
- La corrida elegida viaja en `?run=` y el idioma en `?lang=`; cada enlace interno los conserva.
- «Ejemplo incluido» es la corrida `bolsillo-a-1.1c` (y `/api/mesa` para el caso guiado de la portada). Fuera de eso, ninguna vista debe mostrar Nimbo ni proyectos anteriores.
- Una captura por casilla: `funciones/capturas/<casilla>-<ejemplo|usuario>.png`.
