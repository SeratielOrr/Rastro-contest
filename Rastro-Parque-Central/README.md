# Rastro · Parque central

**Plan de ciudad para revisar** · [Documento visual local](Ciudad-Mins.html) · [Diseño y 30 pendientes](plan/13-ciudad.md) · [Tareas y dependencias](tareas/ciudad.json). Esta propuesta toma como base la revisión `b48fd1d`. El video y la evaluación de lectores quedan para después. Las 33 fichas y el estado inicial que siguen son históricos.

## Archivo de la primera entrega

**La prioridad es el motor.** La versión local ya compara dos titulares en una población sintética, calcula las métricas y permite seguir la experiencia de cada persona por ID. La ilustración de la ciudad corresponde a la siguiente etapa.

- [Arrancar el sistema](../rastro-app/README.md) y [seguir el ejemplo de p010](../rastro-app/docs/operacion.md).
- [Plan interactivo](Plan.html) y [resumen ilustrado de ocho páginas](Resumen.pdf). Los HTML se abren en el navegador desde una copia local.
- [Pruebas de integración](evidencia/motor.json), [cinco semillas](evidencia/cinco-semillas.json) y [medición con diez mil perfiles](evidencia/escala.json).
- [Consultas de OmniGraph](omnigraph/README.md), [resultados de la CLI](evidencia/omnigraph.json) y [control de integridad](evidencia/revision.md).
- [Recibo inicial de SubQ](evidencia/subq.json) y [los tres encargos en paralelo](evidencia/subq-paralelo.json). Se guardan la solicitud, la respuesta original y la huella de la versión integrada.
- [Encargo siguiente para SubQ](01-ENCARGO-SUBQ.txt) · [33 fichas y dependencias](tareas/backlog.json) · [manual reunido en un solo archivo](encargos/contexto-subq.md).
- [Galería de las cuatro escalas](Visuales.html) · [decisiones de arte y prompts](visual/arte.md) · [inventario de recursos](recursos/inventario.json).

## Qué leer primero

| Objetivo | Capítulos |
|---|---|
| Entender la pregunta de producto | [01 · Hipótesis](plan/01-producto.md) y [05 · Evaluación](plan/05-validacion.md) |
| Mantener y ampliar el motor | [02 · Arquitectura](plan/02-arquitectura.md), [03 · Sociedad](plan/03-sociedad.md) y [12 · Coordinación y resultados](plan/12-coordinacion.md) |
| Integrar lenguaje y crítica | [04 · SubQ](plan/04-subq.md) y [09 · Elephant-Goldfish Model](plan/09-elephant-goldfish.md) |
| Consultar la evidencia | [10 · OmniGraph](plan/10-omnigraph.md) y [filas de ejemplo](evidencia/consultas.json) |
| Organizar el desarrollo | [07 · Prioridades, riesgos y alcance](plan/07-entrega.md) |
| Construir la interfaz después del motor | [06 · Experiencia](plan/06-experiencia.md), [08 · Escena](plan/08-mundo-visual.md) y [11 · Escalas y rendimiento](plan/11-parque-central.md) |

## Estado de esta entrega

Nueve tareas verificadas en su alcance local. R03 acredita el adaptador con transporte simulado. La lectura de Savant sobre una pareja completa no se ha ejecutado en la aplicación. Hay tres líneas listas para iniciarse o completarse en paralelo.

| Trabajo | Lo que hay | Prueba pendiente |
|---|---|---|
| [R08](tareas/R08.md) | Verificador de citas, selección de candidatos, adaptador. | Construir el expediente ciego completo y probar la lectura con reproducción. |
| [G02](tareas/G02.md) | Exportación de ambos mundos, carga en una rama y consultas. | Reintentar tras una confirmación interrumpida sin duplicar registros. |
| [S01](tareas/S01.md) | Selección acotada y determinista de voces por comunidad. | Medir colas, latencia y cobertura bajo saturación. |

Se mantienen separados el caso manual de seis habitantes, las ejecuciones de Nimbo y la maqueta visual de diez mil. La medición de diez mil personas en memoria excluye el dibujo. El repositorio privado contiene las fuentes originales del proyecto, sus dependencias declaradas y los sprites facilitados. No se importó el código de MiroFish ni el de la oficina. No se ha enviado una candidatura.
