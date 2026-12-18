# Rastro · Motor de sociedad sintética

**Campañas con Mins.** [Crear una campaña](http://127.0.0.1:4179/?campana) · [Explorar 10,000 Mins](http://127.0.0.1:4179/?bolsillo) · [Ciudad de 10,000 Mins](http://127.0.0.1:4179/ciudad) ([guía](docs/CIUDAD.md)) · [Guía de Nimbo](docs/NIMBO.md) · [Guía práctica](docs/CAMPANAS.md) · [Fórmulas](docs/ESTANDAR-CAMP-1.md) · [Pruebas de sensibilidad](docs/SENSIBILIDAD.md) · [Preparar la evaluación de modelos](docs/COMPARACION.md). Ejecuta `npm run campaign:check` para reconstruir el expediente adicional de Bolsillo.

Un titular promete fotos «incluso sin internet». El segundo precisa cuándo se comparten. ¿Quién lee la oferta, quién la comenta y hasta dónde llega? El motor construye una población común para dos mundos independientes, entrega mensajes en rondas y reconstruye las cifras desde el registro de eventos.

**Versión jugable.** Tras instalar las dependencias, ejecuta `npm start` y abre [el parque](http://127.0.0.1:4179/). Desde **Nimbo** puedes comparar titulares y elegir hasta 10 000 habitantes. Haz clic en un personaje para ver sus catorce rasgos, decisiones y mensajes. Los habitantes siguen reglas locales y hablan con plantillas. El caso de seis personajes es un guion didáctico.

[Prueba Savant](http://127.0.0.1:4179/?savant) reproduce lecturas guardadas y permite abrir las fuentes en el mapa. [Cuaderno privado](http://127.0.0.1:4179/?cuaderno) prepara una consulta con tus propias notas y verifica las citas de una respuesta que tú pegues. Las notas permanecen en memoria hasta borrarlas o recargar. Descargar el archivo guarda una copia local.

Ejecuta `npm run check`, `npm run build`, `npm test`, `npm run test:web` y `npm run evidence:check` para probar el sistema y cotejar las siete lecturas. [Reproducción con OpenCode](docs/RERUN.md) · [Comprobación de notas](docs/NOTEBOOK.md) · [Resultados y plan de competencia](docs/PLAN-COMPETENCIA.md).

## Primera ejecución

Usa Node 24.12 o posterior de la serie 24 con npm. La instalación descarga las dependencias fijadas en `package-lock.json` si faltan en la caché. Una vez instalado puedes desconectarte.

```powershell
npm ci --ignore-scripts
npm run demo
npm run replay
npm run rastro -- --persona p010 --mundo A
```

El comando de demostración conserva una carpeta nueva en `.runs`. La reproducción recalcula el caso y coteja cada archivo. La última orden enseña el perfil completo de p010, lo que recibió y lo que hizo. En la semilla 419, recibe el comentario de p012 y lo ignora. [Guía de operación](docs/operacion.md).

| Nimbo · semilla 419 | Titular A | Titular B |
|---|---:|---:|
| Destinatarios iniciales | 180 | 180 |
| Impresiones | 210 | 214 |
| Personas únicas alcanzadas | 188 | 190 |
| Personas que leyeron en su primer contacto | 85 | 87 |
| Alcanzadas sin acción pública | 171 | 172 |
| Personas del grupo inicial que leyeron el valor | 37 | 36 |
| Hilos públicos | 14 | 15 |
| Eventos totales | 587 | 599 |

**Cómo leer la diferencia.** La población tiene 300 personas y 1 800 conexiones dirigidas. El segundo mensaje llegó a dos personas adicionales. Una persona menos de la cohorte inicial llegó a leer el valor de la oferta. El esfuerzo depende de la longitud del texto. Faltan etiquetas de comprensión exhaustivas para recomendar un titular. [Resultados de las cinco semillas](../Rastro-Parque-Central/evidencia/cinco-semillas.json).

## Probar otro titular y auditar el resultado

```powershell
npm run demo -- --seed 911 --a "Guarda las fotos de tu grupo" --b "Guarda ahora. Comparte cuando vuelvas a tener señal."
npm run replay
npm run aa
npm run comparar
npm run verificar
npm run escala
```

`comparar` contrasta las cinco semillas de la configuración. `verificar` añade A/A, intercambio de brazos y aislamiento sin puentes. `escala` mide una pareja de diez mil habitantes en memoria sin guardar las trazas. El experimento de texto conserva el producto, sus etiquetas y su precio. Para regresar al caso inicial ejecuta `npm run demo`.

## Pruebas del código

```powershell
npm run check
npm run build
npm test
npm run mesa
npm run critica
```

- `mesa` reproduce cuarenta eventos manuales de seis personas. En cada brazo hay siete impresiones y seis personas expuestas. Es una prueba distinta de la población generada.
- `critica` verifica el ejemplo manual contra hechos, publicaciones permitidas y padres. También acepta `npm run critica -- informe.json` para contrastar un [informe estructurado](spec/v1/contratos/lectura.schema.json) con la última ejecución. Valida las referencias y su cronología. La veracidad de una afirmación exige revisión semántica.
- `.runs/<ejecución>/A/index.json` y su equivalente en B contienen publicaciones, decisiones, candidatos de voz por ronda y árboles de difusión. [OmniGraph](../Rastro-Parque-Central/omnigraph/README.md) permite inspeccionar el archivo `graph.jsonl` de cada pareja sin exponer credenciales.

## Quién hizo qué

[SubQ Savant 1.4](docs/subq.json) programó el reductor de audiencia. [Tres encargos simultáneos](docs/subq-paralelo.json) produjeron los módulos de cascadas, selección de voces y control de citas. Los originales están en `docs/` y sus revisiones en `src/`. El equipo integró aparte el mundo, las rondas, la comparación y las pruebas. El [adaptador](docs/proveedor.md) admite pruebas locales y reproducción. Su modo de red aún necesita una prueba de cuenta independiente. La simulación funciona sin red. Solo el comando explícito `npm run savant -- all .private/lectura --send` y las variantes de envío descritas en la guía de OpenCode solicitan nuevas lecturas de los datos sintéticos. Pueden generar coste.

Las notas de avance anteriores al tablero son históricas. Savant programó también [dos módulos de visualización](docs/savant-ui/receipt.json) y analizó tres conjuntos de texto en [siete lecturas](evidence/).
