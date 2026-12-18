# OmniGraph en el sistema

El motor de Node se ejecuta sin la CLI. En cada demostración exporta el archivo `graph.jsonl`. La base estructurada permite consultar las decisiones de diseño, las tareas y la trayectoria de un mensaje. Las imágenes y sprites se mantienen fuera del almacenamiento del motor.

## Lo que ya se comprobó

- En `main` del **grafo** se cargaron 33 tareas, cuatro escalas, siete componentes y la mesa de 40 eventos, 20 por variante. Hay seis publicaciones en total. La persona p3 tiene catorce rasgos que suman 700.
- La rama `nimbo419` hereda la mesa e incorpora la ejecución generada de 300 perfiles. Se consultaron por separado 587 eventos de A y 599 de B. La rama principal conserva 40. El historial anterior a cargar la mesa conserva cero eventos.
- Pasaron las 17 consultas del catálogo. Se rechazaron una relación con una tarea inexistente y una carga duplicada sin modificar la versión principal. La copia de la raíz en otra carpeta devolvió los mismos resultados. [Recibos y versiones](../evidencia/omnigraph.json) · [filas devueltas](../evidencia/consultas.json).

## Reconstruir desde un clon

Se usó la [CLI oficial 0.18.1](https://github.com/ModernRelay/omnigraph/releases/tag/v0.18.1) en Windows x86-64. La huella SHA-256 del archivo `omnigraph-windows-x86_64.zip` contrastada para esta edición es `afb9b46df5f809f51967d59caa5d7a345dde11953394a746b8f4fccafa529497`. Mantén el ejecutable fuera del repositorio. Usa un volumen local compatible con enlaces físicos. El [análisis de arquitectura](../plan/10-omnigraph.md) identifica la revisión del código estudiado y sus diferencias respecto al binario.

En la raíz de Git, con Node, npm, Python 3.11 o posterior y la CLI en PATH, ejecuta estas órdenes. Si ya existe la raíz nativa, pasa a la sección de consulta o elige un destino nuevo. El ZIP conserva un grafo precargado y Git conserva las fuentes portables.

```powershell
Set-Location .\rastro-app
npm ci --ignore-scripts
npm run demo
npm run replay
$caso = (Resolve-Path (Join-Path .runs (Get-Content .runs/latest.txt))).Path
Set-Location ..\Rastro-Parque-Central
python .\omnigraph\proyectar.py --check
python .\omnigraph\crear.py --ejecucion "$caso"
```

Sin `--ejecucion` se crea únicamente el diseño y la mesa. `--cli` acepta una ruta absoluta al ejecutable y `--destino` permite escoger una raíz inexistente, por ejemplo `./omnigraph/ensayo.omni`. Cada carga se comprueba antes de su publicación local. Si una carga falla, conserva su diagnóstico, corrige la causa y vuelve a probar en una carpeta nueva. El importador de esta versión no reanuda transacciones incompletas.

## Consultar

Desde `Rastro-Parque-Central`, con el ejecutable en PATH.

```powershell
$g = "./omnigraph/rastro.omni"
$q = "./omnigraph/consultas.gq"
omnigraph query disponibles --target $g --query $q --json
omnigraph query dependencias --target $g --query $q --json
omnigraph query escalas --target $g --query $q --json
omnigraph query evidencia --target $g --query $q --json
omnigraph query rectificaciones --target $g --query $q --json
omnigraph query mundos --target $g --query $q --branch nimbo419 --json
```

Usa `voces`, `cronologia` y `relaciones` con el parámetro `mundo` igual a `mesa419-A` o `mesa419-B`. En la rama de Nimbo, toma el identificador de la columna `corrida` y añade `-A` o `-B`. Para evitar problemas con comillas en distintas versiones de PowerShell, el ejemplo siguiente pasa parámetros mediante Python desde la misma carpeta.

```powershell
python -c "import subprocess,json; subprocess.run(['omnigraph','query','voces','--target','./omnigraph/rastro.omni','--query','./omnigraph/consultas.gq','--params',json.dumps(dict(mundo='mesa419-A')),'--json'],check=True)"
```

La sintaxis de `desbloquea` y `ficha` usa la clave `clave`, por ejemplo R02 o p3. Para `verificar_regla` pasa `regla` con el valor `conservacion`. Consultar un identificador histórico con `--snapshot` excluye usar `--branch` simultáneamente.

## Cambiar el plan sin perder el historial

Revisar fichas y `tareas/backlog.json`. `proyectar.py` sin `--check` vuelve a producir los dos JSONL y comprueba los requisitos antes de escribirlos. Crear otra raíz o trabajar en una rama desde la versión vigente. El nombre de una rama Git no cambia la rama interna del grafo. El caso didáctico usa IDs breves. Las corridas generadas llevan un prefijo que identifica la ejecución y el brazo correspondiente. Nunca atribuyas una muestra de 10 000 habitantes a los seis personajes de la mesa.
