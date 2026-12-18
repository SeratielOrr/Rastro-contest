# Preparar la evaluación de modelos

**Estado del repositorio**. La referencia archivada de Savant permite inspeccionar la fuente de cada cita. Los dos espacios de prueba quedan sin modelo asignado y sin resultados. Tú eliges los modelos, el momento de la prueba y las condiciones. Esta herramienta no solicita claves ni invoca proveedores.

## Preparación en el navegador

![Formulario para elegir los dos lectores y guardar el plan sin ejecutar las pruebas](../../demo/Preparacion.png)

1. Arranca la aplicación según la [guía de campañas](CAMPANAS.md) y abre [Preparar una evaluación](http://127.0.0.1:4179/?lectores).
2. Introduce nombres y versiones o déjalos vacíos. Pulsa **Expediente común** para descargar `campaign.txt`. **Guardar plan de prueba** descarga `rastro-plan-lectores.json`. El plan incluye la huella, dos recibos vacíos, los campos C1 a C10 y espacio para observaciones.
3. Antes de hacer una prueba, define los modelos y la configuración de cada cliente. Conserva el texto íntegro y los saltos de línea. El archivo tiene 362,914 bytes UTF-8, 1,444 publicaciones y la huella SHA-256 `78399f17c3b35a08e7d23ad3b76f877c3c0bdc7ce2adf9d5ba5533e0236f1777`. El ID es `c419-5e5ee60de5053065`.
4. Cuando decidas ejecutar la prueba, abre una sesión nueva por candidato, sin herramientas ni las respuestas de otros lectores. Guarda la primera respuesta tal como llega. Documenta rechazos de contexto, errores y reintentos. Si un cliente obliga a recortar el archivo, registra esa condición por separado.
5. Para una verificación rápida, abre **Informe → Abrir lector** en Bolsillo, pega la respuesta JSON y pulsa **Verificar citas**. Inspecciona las fuentes en el mapa. Evalúa por separado las afirmaciones según la [rúbrica](RUBRICA.md).

## Archivos opcionales para reproducir la revisión

Dentro de `rastro-app` puedes guardar cada ensayo en una carpeta privada, por ejemplo `.private/lector1` o `.private/lector2`. El repositorio ignora `.private`. Conserva los siguientes tres archivos en cada carpeta.

| Archivo | Contenido |
|---|---|
| `campaign.txt` | Copia byte a byte del expediente que entregaste. |
| `campaign-response.txt` | Solo el texto original devuelto por el modelo. Conserva su formato, incluso si el JSON resulta inválido. |
| `campaign-receipt.json` | El objeto `receipt` del espacio correspondiente del plan, completado con los valores reportados por el cliente. |

Registra proveedor en `provider`, modelo exacto en `model` y versión del cliente en `client`. Deja `name` como `campaign`. Para una finalización satisfactoria registra `exit` igual a 0 y `finish` igual a `stop`. Si el cliente informa otra denominación equivalente, documenta también su valor original. Deja un fallo registrado como tal. El archivo de respuesta se coteja usando `sha256_stdout_text`. Para calcular la huella local de cualquier archivo usa, por ejemplo, este comando desde la carpeta del ensayo.

```sh
node --input-type=module -e "import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';console.log(createHash('sha256').update(readFileSync('campaign-response.txt')).digest('hex'))"
```

Desde `rastro-app` puedes revisar solo la referencia y el estado vacío de los dos espacios con `npm run campaign:compare`. Cuando hayas completado tus pruebas, pasa una carpeta o ambas.

```sh
npm run campaign:compare -- --lector1 .private/lector1 --lector2 .private/lector2
```

El [validador local](../scripts/compare-readers.mjs) reconstruye el mismo expediente y coteja las huellas, la terminación, el esquema, el ID y las citas literales. Cada espacio puede estar pendiente, ser válido o presentar errores. Una carpeta omitida queda pendiente. Una respuesta alterada, un recibo repetido o una cita inventada provocan un error. El origen de un recibo y la interpretación del modelo requieren revisión humana.

## Cómo documentar el costo

Registra segundos de pared en `durationSeconds`, la estimación informada por el cliente en `estimatedUSD`, y por separado `tokens.input`, `tokens.output`, `tokens.reasoning`, `tokens.cache.read` y `tokens.cache.write`. Usa `null` si falta una métrica. Reserva el cero para un cero explícito. Los clientes pueden incluir la caché dentro de la entrada o el razonamiento dentro de la salida. No sumes categorías sin conocer esa convención. Indica si el valor procede de una factura, una tarifa estimada o una suscripción sin costo unitario reportado.

La referencia guardada incluye el [recibo del cliente](../evidence/campaign/campaign-receipt.json), la [respuesta original](../evidence/campaign/campaign-response.txt) y la [entrada](../evidence/campaign/campaign.txt). Se revisó antes de escribir la rúbrica. Para una evaluación ciega separada, congela los criterios y reserva casos nuevos antes de mostrar los nombres a los revisores.
