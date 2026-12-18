# Guía de la ciudad «Bolsillo · 10,000 Mins»

> Esta guía es la misma que `rastro-app/docs/CIUDAD.md`. Desde el merge del 14-dic, la ciudad también vive en `mexico-datos`.

La ciudad muestra a los Mins de una campaña donde viven: barrios, manzanas y edificios. Se ve a quién le llegó el mensaje, quién lo pasó a quién y qué hizo cada uno, día por día y en los dos titulares (A y B).

## Abrir

1. En el worktree de `ciudad-mins`, desde `rastro-app`: `npm ci --ignore-scripts`, `npm run city:build` (genera los seis casos; solo la primera vez) y `npm start`.
2. Abre `http://127.0.0.1:4179/ciudad`. La primera carga de 10,000 Mins tarda de 4 a 6 segundos.
3. Otra entrada: en el informe de Bolsillo (`/?bolsillo`), **Mercado objetivo** → **Ver en la ciudad** abre la ciudad con la misma variante, día y segmento.

Abre con el caso de 10,000 Mins, en la variante B, el día 14 y el nivel Ciudad.

## Barra superior

- **Caso:** Mesa de seis, 90, 300, 1,000 o 10,000 Mins, y «Bolsillo · 10,000 Mins en México». Al cambiar, se reinician el hilo, la selección, el día, el salto, el lugar y el papel.
  - Los casos de 90, 300 y 1,000 son la misma campaña de Bolsillo con menos gente.
  - «Bolsillo en México» (`bolsillo-mexico`) es la misma campaña con los Mins repartidos como los adultos del país (CDMX 8, ciudad grande 43, ciudad chica 29 y rural 20 de cada 100) y con roles en el hogar como en México.
  - La mesa de seis es un guion didáctico, sin campaña.
- **A / B:** cambia de titular y conserva el Min y el día. Si el hilo abierto es de la otra variante, lo avisa.
- **Capa:** decide qué se pinta en los techos y en la leyenda:

| Capa | Qué muestra (proporción de residentes del lugar) |
|---|---|
| Residentes | Solo dónde vive la gente |
| Alcanzados | Recibieron el mensaje |
| Entregas sociales | Recibieron el mensaje de otro Min |
| Voces | Publicaron algo |
| Apoyo / Crítica | Publicaron a favor o en contra |
| Intención | Mostraron intención de comprar |
| Silencio | Fueron alcanzados y no participaron |

- **Segmento:** filtra los residentes, atenúa los edificios sin ese segmento, filtra las flechas y sincroniza la pestaña Mercado.
- **Lugar** y **Papel** (solo en «Bolsillo en México»): filtran por lugar de México (CDMX, ciudad grande, ciudad chica o rural) y por papel en el hogar (provee, trabaja, trabaja y cuida, cuida y trabaja poco, cuida, ninguno trabaja o sin pareja). Atenúan los edificios, filtran las cifras y las flechas, y se combinan con el segmento. La casa en el mapa no es la ubicación real del Min.
- **Buscar:** acepta el código completo (`MIN-0419-03975`), el final del código, el ID o el nombre. Con un resultado abre la ficha y lleva el mapa ahí. Con varios muestra una lista. Sin resultados lo avisa.
- **Recorrido hb17:** un ejemplo guiado. Va al día 1, salto 17, hilo hb17, con la ficha de Hugo. Con **Salto +** se sigue el hilo.

## Mapa

| Control | Qué hace |
|---|---|
| **Ciudad / Barrio / Manzana** | Encuadra la ciudad completa, el barrio seleccionado (o el del centro) o la manzana seleccionada (o la del centro) |
| **+ / −** | Acerca o aleja (×1.4) |
| **Volver** | Regresa a la cámara, la selección y la pestaña anteriores (hasta 30 pasos) |
| Rueda | Acerca o aleja hacia el cursor |
| Doble clic | Acerca ×1.4 hacia el punto (con el parche 02) |
| Arrastrar / dos dedos | Desplaza / acerca o aleja |
| Clic | Selecciona el barrio, la manzana, el edificio, la flecha o la figura bajo el cursor, y encuadra el nivel siguiente |
| Teclado (con el mapa enfocado) | Flechas: mover · **+** o **=**: acercar · **−**: alejar · **0**: ciudad completa · **Intro** o **Espacio**: seleccionar lo del centro · **Esc** o **Retroceso**: Volver |

**Leyenda:**
- la forma y el color de la capa;
- las flechas de entrega social (las discontinuas cruzan de un segmento a otro);
- desde el nivel de manzana, el estado de cada vivienda: sin exposición, alcanzada por el anuncio, recibió de otro Min o publicó;
- las franjas de color de cada segmento.

**Flechas:** de lejos se ven las 12 rutas más usadas y de cerca 40. Al seguir un hilo se ven todas. Un clic en una flecha abre la pestaña Ruta.

## Línea de días

- **⏮** día 1 · **◀** día anterior · **▶ / ⏸** reproducir (un día cada 1.4 s, o 2.5 s con movimiento reducido) · **▶▶** día siguiente.
- El deslizador elige cualquier día.
- **Lo futuro no se ve:** el mapa, la ficha, el hilo y los contadores solo muestran lo que pasó hasta ese día.
- **Salto − / Salto +** aparecen al seguir un hilo. Recorren sus eventos uno por uno y mueven el día, la ficha y la cámara.

## Panel lateral

- **Lugar:**
  - en la ciudad, 11 cifras y la tabla de barrios;
  - en «Bolsillo en México», además, la tabla por lugar, la ficha del lugar contra el país (cada indicador con su fuente; el país es el promedio de los cuatro lugares ponderado por sus adultos) y la tabla por papel en el hogar. Un clic en un lugar o un papel aplica el filtro;
  - en un barrio o una manzana, sus cifras y la lista de manzanas o edificios;
  - en un edificio, sus 10 viviendas con su estado y los filtros por estado.
  - La plaza no tiene personas presentes: la ciudad solo sabe dónde vive cada Min.
- **Min:** la ficha.
  - Alias, código, dirección, segmento, edad, gustos y capacidad de pago, con los rasgos plegados. En «Bolsillo en México», también su lugar y su papel en el hogar.
  - La bandeja: lo que recibió, publicó, reaccionó y no respondió.
  - Quién lo alcanzó primero y cuándo, y si esa entrega no existe en la otra variante.
  - **Ubicar su casa** lleva el mapa a su edificio.
- **Hilo:** los contadores hasta el corte y el total al cierre, el último autor y la lista de eventos. Los futuros salen atenuados y sin texto.
- **Ruta:** la evidencia de una flecha. Cada fila es una entrega (autor, receptor, texto e hilo), con páginas.
- **Mercado:** la tabla de A contra B con el mismo corte, con un selector de segmento. Separa el presupuesto del precio.
  - Filas: residentes, alcanzados, por el anuncio, por difusión espontánea, publicaron, apoyo, crítica, silencio, intención y entregas sociales recibidas.
  - El enlace del final vuelve al informe de la campaña y abre **Mercado objetivo** con la misma variante, día y segmento.
  - **Descargar todo el caso (JSON):** la dirección de cada Min y todos los eventos de A y B con su huella (`version`, `run`, `scheme`, `addresses`, `A`, `B`). No depende de la vista ni del día.

Los avisos salen abajo, en el centro, durante unos 4.5 segundos.

## Dirección (URL)

La barra de direcciones se actualiza con cada cambio, también al abrir un Min, un hilo o una pestaña, o al dar un salto. Copiarla reproduce lo que se ve:

| Parámetro | Valores |
|---|---|
| `caso` | `mesa`, `bolsillo-90`, `bolsillo-300`, `bolsillo-1000`, `bolsillo` (10,000), `bolsillo-mexico` (10,000 con lugares y roles) |
| `arm` | `A` o `B` |
| `dia` | 1 al número de días del caso |
| `capa` | `residentes`, `alcance`, `entregas`, `voces`, `apoyo`, `critica`, `intencion`, `silencio` |
| `segmento` | El ID de un segmento de la campaña |
| `lugar` | `cdmx`, `ciudad_grande`, `ciudad_chica` o `rural` (solo en `bolsillo-mexico`) |
| `papel` | `provee`, `trabaja`, `trabaja_y_cuida`, `cuida_y_trabaja_poco`, `cuida`, `sin_empleo` o `sin_pareja` (solo en `bolsillo-mexico`) |
| `min` | El ID de un Min (`p00088`) |
| `hilo` | El ID de un hilo (`hb17`) |
| `salto` | El evento del hilo en el que va el recorrido (`17`) |
| `pestana` | `place`, `min`, `thread`, `route` o `market` |
| `run` | La corrida esperada; si no coincide, la ciudad lo avisa |
| `medir`, `prueba` | Solo para pruebas de rendimiento |

## API local (solo lectura, solo desde `127.0.0.1`)

`GET /api/city` lista los casos.

`GET /api/city/<caso>/<operación>` admite estas operaciones:

| Operación | Qué devuelve |
|---|---|
| `summary` | El resumen urbano |
| `tally` | Recuentos por nivel |
| `block` | Una manzana con sus residentes |
| `min` | La ficha de un Min (`id`) |
| `search` | Búsqueda (`q`) |
| `thread` | Un hilo |
| `routes` | Las rutas |
| `route` | Una ruta |
| `export` | Todo el caso, con sus direcciones y los eventos de A y B |

Parámetros comunes:
- `arm`, `day` y `seq`: el corte;
- `segment`, `level` (`barrio`, `block` o `building`), `scope` e `index`: el ámbito;
- `place` y `role`: lugar y papel en el hogar (solo en `bolsillo-mexico`; `summary`, `tally` y `routes`). En ese caso `summary` trae además `mexico` con las cifras por lugar y por papel, y `min` trae `place` y `role`;
- `page` y `size`: las páginas.

Un valor inválido responde 400 con un mensaje en español, por ejemplo «Caso desconocido», «Segmento desconocido» o «Lugar desconocido en este caso». La variante, el nivel, la página y el día se revisan antes de cargar el caso, así que un error de escritura no hace esperar a que se construyan los 10,000 Mins. Una manzana o un ámbito (`index`) donde no vive nadie responde «Fuera del caso».

## Datos y comprobaciones

- `npm run city:build` genera los seis casos con un script determinista.
- `npm run city:verify` los vuelve a generar dos veces y los compara con el manifiesto y la línea base.
- Las pruebas de la auditoría están en `docs/auditoria/pruebas-ciudad/`. Se corren desde `mexico-datos` con `$env:CIUDAD_DIR="<worktree de ciudad-mins>"; node --test docs/auditoria/pruebas-ciudad/*.test.mjs`.

## Lo que la ciudad todavía no tiene

- Quién está presente en un lugar en cada momento: hoy solo se sabe dónde vive cada Min.
- Los arreglos anotados como pendientes en [AUDITORIA-dashboards.md](AUDITORIA-dashboards.md).

## City lens of a run bundle (T11, contest)

`/city?run=<id>` opens the city from the run bundle `rastro-app/runs/<id>/` (for example `bolsillo-a`, `bolsillo-b`, `bolsillo-a-1.0`). The homes are those of the case `bolsillo` (seed 419, scheme `domicilios-1`). Before anything is shown, the server checks every Min of the run against the resident of its home by id and by age; if one differs, the run does not open.

| Parameter | Values |
|---|---|
| `run` | The id of a run bundle. Without `caso`, it opens that run; with a campaign `caso`, it is the expected run as before |
| `min` | A Min code of the run (`MIN-0419-00012`): opens its card and centres its home |
| `segment` | `dimension:value`, the same form the Report uses (`place:rural`, `sector:Construcción`, `arrived:contact`, `link:salud`) |
| `chain` | 2 to 50 Min codes separated by commas: draws the chain link by link (`Hop +` and `Hop −` follow it) |
| `capa` | In a run: `llegada`, `contacto`, `voces`, `apoyo`, `critica`, `intencion`, `silencio` |

- **Layers of a run:** *How it arrived* colours each home by its first contact (saw the ad, through a contact, not reached). The others reuse the colours of the campaign layers.
- **Segment control:** in a run it lists every dimension of the bundle: how it arrived, contact link, sector, occupation division, work position, income quintile, type of place, household, neighbourhood safety, buying online, zone, occupation, state, rare case, trust in the public prosecutor, main gap, change asked and reaction. Each count equals `exact.json` where exact.json has the dimension.
- **Open in report:** goes to `/report?run=<id>&segment=<dimension:value>`.
- **Min card:** the 1.x profile and decision fields, who told them and by which link, and whom they told.
- **Market tab:** the exact numbers of the run (exact.json), for everyone and for the filter.
- **API:** `GET /api/city/run/<op>?run=<id>` with `summary`, `tally`, `block`, `min`, `search`, `routes`, `route`, `chain` (`ids`) and `check`. A run has no threads.
- A run has one message: A and B are disabled. The time line counts rounds of diffusion (round 0 = the ad).
- **Main channel** (`channel:<value>`) appears only when the bundle rows carry `channel`. Today's bundles do not; the patch for `bundle.mjs` is `docs/contest/proposals/T11-1.patch`.