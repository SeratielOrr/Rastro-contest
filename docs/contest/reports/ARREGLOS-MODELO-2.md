# Arreglos de la segunda crítica del modelo (17-dic)

Lista de origen: la segunda crítica del modelo (contest-p2), hecha sobre la copia `b764c8f`. Orden del coordinador: arreglar A–D en `contest-t01`, rama nueva desde `contest`, un commit por punto, prueba obligatoria en un clon nuevo de la copia limpia regenerada, `verify-all` verde, fusión en `contest` y regenerar `C:\Github\Rastro-contest`.

Rama: `c/arreglos-2`, desde `contest` en `3bec9306`. Fusionada en `contest` (fast-forward) en `f69ae45a`.

| Punto | Estado | Commit | Prueba |
|---|---|---|---|
| A. `{quien}` en la Historia | Hecho | `d6d698ef` | Clon nuevo, Chrome sin ventana: `bolsillo-a-1.1c` días 1–6 y `plausible-quick` días 1–2, en inglés y español, sin marcadores `{…}`. |
| B. README sobre los comandos sin archivo | Hecho (el README dice exactamente qué pasa) | `8285fc77` | Clon sin archivo: `probe` para con el mensaje claro; `npm test`, `test:web`, `proof:check` y `lc2:check` fallan con ENOENT, como ahora dice el README. |
| C. `fetch-archive.mjs` en Git Bash | Hecho | `3cc4d7af` | Git Bash en el clon: `node scripts/fetch-archive.mjs` → «Archivo restaurado». Después, `proof:check`, `lc2:check`, `npm test` (484) y `test:web` en 0. |
| D. Quick y Full sin llave | Hecho | `1d826fc7` | Clon sin llave: `/api/jobs/estimate` y `/api/jobs` en modo quick → 400 con el motivo; `mins/raw` 0 archivos antes y después. Fórmula sigue corriendo hasta `done`. |
| Opcionales: «oldest first», «About this copy» | Hecho (el párrafo de la copia, ver cierre) | `f69ae45a` | `proof2.mjs` 16 de 16; `claims-check` ok; la copia regenerada ya no dice la fecha ni «without history». |

## A. `{quien}` en la Historia

**Origen, no solo el texto:** la burbuja del mapa de la Historia (`rastro-app/web/map.js`) pintaba `event.label` crudo, sin pasar por `t()` ni por sus `vars`. Las demás rutas (lista de eventos, ficha) sí lo hacían; por eso solo se veía en la burbuja y solo en los días en que el evento enfocado era un «comparte». El arreglo: `mountMap` recibe el traductor de `app.js` y la etiqueta se traduce y se llena (`translateLabel(event.label, event.vars)`).

Comando en el clon nuevo (Chrome sin ventana, un día a la vez, escaneando todo texto visible):

```
node probe-quien3.mjs http://127.0.0.1:4179
```

Salida:

```
en bolsillo-a-1.1c · días 1,2,3,4,5,6 · sin marcadores {…}
en plausible-quick · días 1,2 · sin marcadores {…}
es bolsillo-a-1.1c · días 1,2,3,4,5,6 · sin marcadores {…}
es plausible-quick · días 1,2 · sin marcadores {…}
errores de consola: []
probe exit=0
```

Antes del arreglo, el mismo recorrido daba en el día 6 de `bolsillo-a-1.1c`: `SPAN.rm-quote: Passes it on to {quien}`.

## B. README: qué pasa sin el archivo de datos

Texto nuevo (igual en `README.md` y `docs/contest/README.contest.md`):

> Without the archive, `node mins/escala/probe.mjs` stops with a message that names the missing data; `npm test`, `npm run test:web`, `npm run proof:check` and `npm run lc2:check` fail with file-not-found errors for files the archive restores (for example under `mins/corridas-1.0/`), so restore it first.

Comandos en el clon sin archivo, con su salida:

```
### npm test (sin archivo)  exit=1
 Test Files  5 failed | 36 passed (41)
      Tests  6 failed | 468 passed (474)

### npm run test:web (sin archivo)  exit=1
proof-pack: Error: ENOENT: no such file or directory, open '...\rastro-clone2\mins\corridas-1.1\bolsillo-10000\trabajo.jsonl'

### npm run proof:check (sin archivo)  exit=1
proof-pack: Error: ENOENT: no such file or directory, open '...\mins\corridas-1.1\bolsillo-10000\trabajo.jsonl'

### npm run lc2:check (sin archivo)  exit=1
  path: '...\rastro-clone2\mins\corridas-1.0\diez-mil\m2_anuncioA\decisiones.jsonl'
lc2:check: 3 fallas

### node mins/escala/probe.mjs --n 10000 (sin archivo)  exit=2
Falta mins/corridas-0.6/bolsillo-10000/genotipos.jsonl.
Es del archivo de datos data-v1, que no viaja en git: descarga rastro-mins-archive.tar.gz del release, ponlo en release/ y corre node scripts/fetch-archive.mjs (ver release/ARCHIVE.md).
```

## C. `fetch-archive.mjs` en Git Bash

Causa: GNU tar de Git Bash toma `C:\...` por un host remoto (`tar (child): Cannot connect to C: resolve failed`). El script generado ahora corre `tar` desde la carpeta del archivo con nombres relativos (`cwd = release`, `tar -xzf <archivo> -C ..`), sin dos puntos en ningún argumento. También funciona en PowerShell/bsdtar.

Comando en el clon nuevo (Git Bash sobre Windows):

```
& 'C:\Program Files\Git\bin\bash.exe' -lc "cd '/c/.../rastro-clone2' && node scripts/fetch-archive.mjs"
```

Salida:

```
Archivo restaurado en <ruta-local>\AppData\Local\Temp\opencode\rastro-clone2
```

Y con el archivo restaurado, en el mismo clon:

```
### npm run proof:check (con archivo)  exit=0
proof:check: ok · 2 LC-2 run(s) re-graded, 2291 numbers equal their files

### npm run lc2:check (con archivo)  exit=0
lc2:check: todo bien

### npm test (con archivo)  exit=0
 Test Files  41 passed (41)
      Tests  484 passed (484)

### npm run test:web (con archivo)  exit=0
ℹ fail 0
```

## D. Quick y Full sin llave

Arreglo en tres capas: el servidor ya no cae a las cuentas de la máquina (sin llave en la app responde 400 y no lanza el runner); el panel deshabilita Run cuando la estimación falló por eso; el runner corta antes de escribir en `mins/raw` si pasó el límite de red del concurso; y un fallo borra el «Report ready» y el botón de abrir el informe de la corrida anterior.

Comandos en el clon sin llave (servidor recién arrancado):

```
raw antes: 0
/api/jobs/estimate => 400
{
  "error": "Quick and Full need a model key for the decider: add it in step 4 (Connect your model). Replay and Formula need no key."
}
/api/jobs => 400
{
  "error": "Quick and Full need a model key for the decider: add it in step 4 (Connect your model). Replay and Formula need no key."
}
raw después: 0
```

Fórmula sin llave sigue funcionando: `formula done bundle sim-bolsillo-formula error` (300 Mins; el informe sale sin lectura de Savant, como debe).

## Opcionales

- «oldest first» corregido en la sala (`Versions, the valid result first and both kept`), `README.md`, `README.contest.md` y `NOT-PROVEN.md`: ambas versiones se publican, la válida primero.
- «About this copy»: la plantilla ya no pone fecha ni «without history»; dice que la historia propia de la copia empieza en su primer commit.

## Cierre

- `verify-all` GREEN en `f69ae45a` (vitest 484, test:web 107, test:shell 25, test:start 17, bundles, proof, lc2, derechos, claims y brand-scan).
- Head de `contest` con los arreglos: `f69ae45a`. Este informe se comitea encima.
- Copia limpia: `C:\Github\Rastro-contest`, exportación `03c725e` + procedencia `17bbee6` + `ea9057b` (solo el párrafo «About this copy»); sin remoto.
- Archivo de release: `release/rastro-mins-archive.tar.gz`, sha256 `48ea8e1cc5842dad4167566c071a2218c01aebf8659553465e68399759bddcce`, 100.8 MB. El release `data-v1` no se crea (el repo aún no es público).
- Clon nuevo probado: clon de `17bbee6` en `%TEMP%` (la copia final solo añade `ea9057b`, README); `npm ci --ignore-scripts`, servidor propio, y toda la evidencia de A–D de arriba. La carpeta temporal se borró al terminar.