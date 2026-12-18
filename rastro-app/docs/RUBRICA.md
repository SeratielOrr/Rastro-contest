# Rúbrica para comparar lectores de contexto largo

**Pregunta de evaluación**. ¿Puede una sola lectura de la campaña completa distinguir ruido de interés, detectar la excepción por segmento y proponer una prueba que podría refutar su recomendación?

Se conserva el expediente de Bolsillo, versión `c419-5e5ee60de5053065`, y la [petición exacta](../evidence/campaign/campaign.txt) con 1,444 publicaciones. Para cada candidato, usa los mismos bytes por entrada estándar, en una sesión independiente sin herramientas ni acceso a las respuestas de los demás. El sistema del cliente, su tokenizador y su esfuerzo de razonamiento pueden diferir. Documentar estas diferencias. Registrar versión del modelo y cliente, tiempo de pared, consumo que reporte el cliente, estado de finalización e integridad. Conservar la primera respuesta sin repararla. Si el contexto excede el límite o falta una sesión, registrar la incidencia. No recortar el expediente ni sumar reintentos a una respuesta exitosa sin indicar el coste total.

## Validación automática

Comparar las huellas SHA-256 de la entrada y la salida con el recibo, exigir el ID de la simulación, comprobar la estructura y contrastar las citas únicas con el texto completo, variante, día, segmento e ID. Marcar una lectura inválida aunque contenga observaciones útiles si incumple el contrato. Una cita literal no certifica la interpretación. La integridad de los archivos tampoco autentica la factura ni al proveedor.

## Revisión de contenido

Para cada respuesta válida, marcar un punto por fila cumplida y cero si falta evidencia o hay contradicción dentro de esa fila. Juzgar significados y permitir redondeos consistentes. Anotar aparte cualquier otra afirmación falsa. Dos lectores que coinciden pueden estar equivocados. El registro del motor y las publicaciones fijan las respuestas comprobables.

| ID | Evidencia necesaria para obtener un punto |
|---|---|
| C1 | Identifica la ventaja de A en la nota final y la cuantifica mediante 27.985 frente a 26.7725, o su diferencia. |
| C2 | Explica que participar incluye críticas y distingue el mayor volumen de A del interés positivo. |
| C3 | Cuantifica la inversión de la preferencia al mirar intención, 13 en A frente a 124 en B. |
| C4 | Cuantifica el contraste entre las 464 críticas de A y las 6 de B. |
| C5 | Contrasta dos cortes temporales con al menos una cifra correcta por corte, sin sumar los acumulados. |
| C6 | Identifica la excepción de Aprendices activos. B supera a A en nota en ese segmento, mientras A encabeza los otros dos. |
| C7 | Vincula una diferencia entre promesa y difusión con al menos una publicación pertinente de cada variante. |
| C8 | Ofrece un contraejemplo verificable que debilita su recomendación y explica por qué importa. |
| C9 | Propone una prueba con personas, una conducta observable y un resultado que cambiaría su recomendación. |
| C10 | Distingue intención de compra efectiva y limita la conclusión a la simulación. Si informa tasas elegibles debe respetar los umbrales de alcance y casos favorables. |

Esta rúbrica se redactó después de conocer la respuesta de referencia de Savant. La revisión del piloto es exploratoria y abierta. Para una segunda ronda, congelar criterios y casos inéditos antes de consultar a los modelos, ocultar sus nombres, usar dos revisores independientes y publicar desacuerdos. Separar siempre acierto, coste y latencia. No reducirlos a una clasificación única.
