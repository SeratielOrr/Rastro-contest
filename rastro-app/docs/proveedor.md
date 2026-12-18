# R03 · Adaptador de Savant para el servidor

**Comprobación local superada. La compatibilidad real con la cuenta sigue pendiente.** La suite de ocho pruebas usa datos ficticios y dobles del transporte. No se leyeron claves, no se hizo una generación en red ni se comprobó la facturación. La participación de SubQ al escribir el módulo de audiencia corresponde a otra actividad.

## Usar los tres modos

En Node, importar `createProvider` de `src/provider/index.ts`. El objeto expone `phrase(batch)`, `read(ledger)` y `report()`. Los dos primeros métodos devuelven una promesa de `{ output, receipt }`. El tercero devuelve una copia del registro con las reservas y los códigos de fallo. El adaptador separa el contenido validado del recibo, que solo conserva códigos, modo de origen, hashes, estados HTTP, modelo, reserva y conteos. Los errores se reducen a códigos locales. Las validaciones de entrada previas a toda operación no generan recibo.

- `createProvider()` usa las respuestas manuales de la mesa de seis. Para otra muestra pasar `{ mode: "fixture", samples: { frases, lectura } }`. Los IDs deben corresponder a la entrada.
- `createProvider({ mode: "replay", records })` recibe un mapa local. La clave es `receipt.requestHash`, derivada de la versión del encargo y el cuerpo canónico con modelo, esquema y parámetros. Cada valor contiene `{ output, responseHash: receipt.responseHash }`. Faltantes y modificaciones interrumpen la reproducción antes de cualquier acceso HTTP.
- `live` requiere una instancia por experimento, autorización explícita, clave del servidor suministrada en memoria, modelo exacto, límites y tarifas actualizadas. Una falta de configuración deja el gasto habilitado en cero. El adaptador no lee el entorno ni escribe archivos. El servidor se encargará de suministrar la credencial, guardar solo respuestas autorizadas y excluir de cualquier exportación sus opciones, cabeceras y cuerpo de entrada. El valor `double` distingue un transporte inyectado de la API.

Cada lote incluye de una a doce voces, IDs únicos y un mismo brazo que se retira antes del envío. Se descartan respuestas con omisiones, duplicados, texto vacío o más de 240 caracteres por voz. La entrada de lectura admite producto, hechos, titulares y publicaciones públicas. Las citas deben pertenecer al mismo brazo y seguir padres en orden creciente. Una abstención válida contiene cero hallazgos. R08 debe preparar el expediente ciego completo, medir cobertura, enriquecerlo con entregas y silencios, gestionar la persistencia y comprobar las interpretaciones.

## Presupuesto y fallos

Una instancia procesa una operación a la vez. Se rechaza la concurrencia con `BUSY`. El límite `max_calls` cuenta cada intento HTTP, incluida la primera consulta del catálogo. El primer ensayo exige al menos dos solicitudes disponibles. Los precios enteros en `nanoUsdPerToken` representan milmillonésimas de dólar por token de entrada y de salida. El servidor debe revisar los precios y la cuota de la cuenta antes de autorizar acceso. La estimación conservadora de entrada usa bytes UTF-8 del cuerpo, margen del 10 % y 512 unidades adicionales. Hay que contrastarla con el tokenizador real cuando esté disponible.

Antes de generar se reserva el tope de entrada y la salida solicitada. El consumo declarado sustituye la reserva sin sumar de nuevo el razonamiento. Cuando no se conoce el resultado se mantiene la reserva. Los estados 401 y 403 bloquean la instancia. En 429 se permiten dos reintentos con espera creciente y variación aleatoria, siempre que quede cuota. No hay reenvío automático ante timeout ni 5xx. El tiempo predeterminado es de 120 segundos. La cola global, las cuotas por minuto y una reserva persistente entre procesos siguen fuera de este adaptador local.

## Comprobación reproducible

Desde la raíz con dependencias instaladas, ejecutar `npm test -- tests/provider`. El transporte HTTP global se sustituye y se comprueba al final de cada prueba que recibió cero solicitudes. Se cubren catálogo, contratos de ambas operaciones, truncamiento, modo sin red, presupuesto, fallos y depuración del registro. La ejecución observada en la copia de prueba con Node 24.12.0 pasó ocho de ocho casos.

Para cerrar la prueba real en una ejecución autorizada, verificar primero el [catálogo de modelos](https://docs.subq.ai/endpoints/models-api), después enviar un lote ficticio mínimo de acuerdo con [Chat Completions](https://docs.subq.ai/endpoints/chat-completions-api) y [salida estructurada](https://docs.subq.ai/using-the-api/structured-outputs). Conservar el recibo depurado de origen `api` y revisar la respuesta validada antes de abrir la siguiente fase.
