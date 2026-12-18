# H01 · Revisión de la mesa

El constructor recibió la tarea de producir el reductor sin acceso al repositorio. [Petición](../encargos/primer-bloque-subq.txt) · [respuesta original](../../rastro-app/docs/subq-original.txt) · [recibo con huellas](subq.json). La primera batería local de integración tenía 21 pruebas. Un segundo agente, con contexto separado del desarrollo, recibió el caso y el código para buscar fallos reproducibles. Es una adaptación del método de revisión estudiado en el [capítulo 09](../plan/09-elephant-goldfish.md). No se instaló ni se ejecutó el complemento de Google.

| Riesgo reproducido en memoria | Qué permitía la versión inicial | Corrección integrada |
|---|---|---|
| Alto · cambiar todo B y su hilo a A, intercambiar etiquetas o cambiar la ejecución | Los dos conjuntos eran internamente válidos y mantenían los mismos totales. | Comparar cada lote con su identidad esperada, tanto variante como ejecución. |
| Medio · semilla ajena, ronda 5 o cupos incompatibles | Los objetos valían por separado, pero contradecían la configuración. | Comprobar la semilla de la mesa, el máximo de rondas y las poblaciones por comunidad. |
| Medio · enlazar la respuesta be18 con la lectura privada be05 | El camino citado de A era válido y ocultaba el defecto de B. | Toda respuesta exige una publicación previa en el mismo hilo. La raíz puede nacer de una lectura. |
| Bajo · introducir NaN en la secuencia o la ronda desde TypeScript | La comparación numérica podía eludir la validación. La entrada JSON normal ya estaba protegida. | Exigir enteros seguros antes de comparar ambos campos. |

El agente de revisión reprodujo y luego corrigió los defectos. El integrador repitió las pruebas desde una instalación limpia. La versión resultante supera [35 pruebas](pruebas-app.json), entre ellas 14 nuevas. Se contrastó la salida fuente y compilada. Esto cierra el alcance de H01. El generador, el motor multicorrillo y la ejecución del proveedor dentro del producto todavía necesitan sus propias revisiones.
