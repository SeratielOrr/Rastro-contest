# Item 240 · La Historia sigue la corrida elegida (y el flujo completo usa el caso vinculado)

Fecha: 15-dic-2026 · Rama `c/historia` (base `contest`) · Modelo subq/subq-savant-1.4.

## Qué hice
- **Adaptador de corrida** `GET /api/runs/<id>/story` (`src/runs/story.ts`, pruebas en `tests/story.test.ts`): cadena social más larga de `diffusion.jsonl` (desempate por id), día por día con los Mins de `decisions.jsonl`, A/B emparejados por id de mensaje (`bolsillo-a` ↔ `bolsillo-b`, `-1.1c` ↔ `-1.1c`), totales de `exact.json`, grupos por `place`, etiquetas del diccionario y sha256 fijo.
- **Lente Historia** (`web/app.js`): `?run=` carga la corrida; A/B, Comparar, Prueba Savant (`/proof?run=`), "+" (`/start?run=`), Ciudad (`/ciudad?run=`) y la ficha de Min leen esa corrida; sin segundo anuncio se ocultan B y Comparar; la ayuda de las lentes dice ahora lo que la Historia muestra ({n} Mins de la cadena, de {total}).
- **Catálogo estándar para fichas a mano** (`src/intake/catalogue.ts`, `read.ts`): una ficha llenada a mano en `/start` usa las mismas 8 objeciones y 7 palancas del informe (`GAPS`/`CHANGES` de `src/report/segments.ts` + `ninguno`/`ya_probaria`) con sus etiquetas de `src/report/labels.json`, marcadas como genéricas. Ya puede simular (el motor exigía ≥3 de cada una) sin inventar datos ni parches a mano.
- **Proyecto enlazado** (`web/views/start.js`, `project.js`, `src/server/routes/intake.ts`): el enlace de `/start` lleva `?id=`; Proyecto lee `?id=` o `?run=` (`sim-<proyecto>-<modo>`), carga los archivos por `/api/intake/project` y la propuesta guardada por el nuevo `GET /api/intake/proposal?id=`.
- **Prueba Savant con corrida** (`web/views/proof2.js`): con `?run=` muestra la lectura de esa corrida (`readings/sector-read.json`) si existe; si no, la prueba incluida con la etiqueta «Ejemplo incluido» y el aviso de que esa corrida no tiene lectura.
- **Recorrido de /start**: `syncRun` ahora pone la corrida en el selector de la barra y en `?run=` (antes no llegaba a la URL); el estimador del panel ya no truena cuando no hay costo de modelo.

## Controles de `/` con `?run=bolsillo-a`
- Shell: Saltar al contenido; Rastro; Inicio · Proyecto · Datos del país · Ciudad · Informe · Prueba Savant (cada enlace lleva `run`/`lang`); Historia · Ciudad; ayuda "?"; selector de corrida; EN/ES; insignia sintética (informativa).
- Cabecera: A/B (B oculto sin segundo anuncio); Comparar (oculto sin B); Campaña "+" → `/start?run=`; Prueba Savant → `/proof?run=`; selector de caso → diálogo con los titulares del run.
- Mapa: Súper macro · Macro · Micro · Individual; "Ciudad de 10,000 Mins →"; alejar · centrar · acercar; día anterior · reproducir · día siguiente; días 1–6; velocidad; burbujas y corrillos.
- Panel: Hilo · Mins · Datos · Ocultar; entradas del recorrido; "Simular con 300 →"; "Abrir ficha de …".
- **Retirados en la Historia**: Primer día/Último día (solo campaña) y B/Comparar sin segundo anuncio.
- `/ciudad`: barra del shell y controles de la ciudad del run (caso, capa, segmento, lugar, papel, búsqueda, recorrido, cámara, tiempo, pestañas), cubiertos por `city-bundle-web` dentro de `test:web`; sin `?run=` siguen los seis casos de siempre.

## Recorrido de un caso de usuario (encargo de the coordinator)
Sin llave y sin red, con el servidor local; capturas en `docs/contest/reports/item-240-flow/`:
1. `/start` rápido: texto del proyecto "Huerta del Sol" → lectura manual de la ficha → ficha editada a mano. El caso queda en `runs/user/<proyecto>/` y la sesión en `runs/user/<sid>/start.json` (`/api/start/<sid>`). `01-start.png`.
2. Simulación "Formula only" (sin modelo): corrida `sim-p-2026-12-15-ef70377a-formula`; `/start` la deja en el selector y en `?run=`.
3. `/project?id=…` y `/project?run=…`: cargan el proyecto ("1 files read"), la ficha y el catálogo estándar (Objections (9)). `02-project.png`.
4. `/data?run=…`: Datos del país lee las reglas del run. `03-data.png`.
5. `/city?run=…`: la ciudad abre el bundle de esa corrida. `04-city.png`.
6. `/story?run=…`: "Historia · 3 Mins de 10,000". `05-story.png`.
7. `/report?run=…`: "Informe por sector · Huerta del Sol". `06-report.png`.
8. `/proof?run=…`: sin lectura en esa corrida → «Ejemplo incluido» + aviso; con `/proof?run=bolsillo-a-1.1c` muestra "Savant reading of this run · 36 claims". `07-proof.png`.

## Capturas de la Historia
- `docs/contest/reports/item-240-story-a.png` (bolsillo-a, día 6) · `item-240-story-b.png` (bolsillo-b, abre en B) · `item-240-user-story.png`.

## Verificación
- `npm run check` (tsc + biome): termina sin errores.
- `npx vitest run tests/intake.test.ts`: 20/20 (catálogo estándar y rutas de intake) · `node --test tests/proof2.mjs tests/jobs-web.mjs`: 17/17.
- Suites completas de la ronda anterior: `npm run test:web` 94/94 · `npm run test:shell` 25/25 (con i18n) · `npm test` 473/473 · `npm run city:verify` con línea base idéntica.
- `npm run test:start`: con otras suites de navegador en la misma máquina no termina verde (timeouts esperando que /start quede listo en `open()`); una corrida anterior con la máquina libre dio 16/16. El recorrido Huerta del Sol (/start → 7 salas) sí completó el flujo de punta a punta.
- `node scripts/contest/verify-all.mjs`: no se esperó (the coordinator: lo corre el integrador al fusionar). Mi intento quedó esperando suites de navegador ajenas y su `test:web` falló por esa concurrencia; las vistas tocadas se probaron por separado arriba.

## Fallas y mejoras
- [F] A y B de la Historia son cadenas distintas; la comparación por persona puede tener un lado nulo (el diálogo lo dice).
- [F] Los puntos de hilo por distrito cuentan solo los hilos de la cadena; el hub muestra el total de la corrida.
- [I] La primera entrega se marca como anuncio directo (ronda 0); no se recalculan colapsos del motor.
- Mejoras: usar `readings/` del bundle por día en la Historia; dibujar ramas además de la cadena; llevar el filtro de segmento a la Historia.
