# Cómo probar un producto con Mins

**Decisión de ejemplo.** ¿A quién conviene entrevistar primero para una app de ahorro de $149 MXN? [Abre Bolsillo](http://127.0.0.1:4179/?bolsillo), entra en **Mercado objetivo** y elige **B**. Al día 14, *Aprendices activos* reúne 433 reacciones favorables entre 2,752 Mins alcanzados. 78 Mins de ese grupo muestran intención simulada. Usa este dato para preparar una entrevista y contrastarlo con *Principiantes*.

![Resultado por segmento del titular B](../../demo/Mercado.png)

## De un texto a dos campañas comparables

Desde `rastro-app` usa Node 24.12 o superior de la serie 24, `npm ci --ignore-scripts` y `npm start`. Entra en [Nueva campaña](http://127.0.0.1:4179/?campana). El cálculo se ejecuta en tu equipo. El ejemplo editable usa 1,000 Mins para probar rápido. **Ver ensayo** reconstruye la versión de 10,000 con una lectura archivada.

1. **Proyecto.** Pega la propuesta o carga TXT o MD en UTF-8 de hasta 8,000 caracteres. Puedes recuperar una configuración completa JSON. Los archivos admiten hasta 64 KiB. Revisa nombre, promesa, precio del producto en MXN y objetivo. El sistema usa una frase inicial si faltan campos y propone dos titulares editables. Usa una sola oferta y evita datos de personas reales.
2. **Audiencia.** La opción sugerida usa palabras del proyecto y una de cinco plantillas. Marca uno, dos o tres segmentos. Con **Personalizar** o **Importar CSV** eliges tamaños, necesidades, edades de 18 a 90, gustos, afinidad, apertura, ingreso de referencia y margen. Descarga **Plantilla CSV** para conservar las columnas. Los pesos activos deben sumar 100 %. Separa intereses con `|` en el CSV y con comas en la pantalla. Los nombres y las descripciones identifican perfiles. Las variables numéricas y los gustos alimentan el cálculo.
3. **Campaña.** Ajusta A y B. Revisa claridad, respaldo y presión o fija las señales a mano. Define invitación, inicio, duración de 1 a 30 días, población de 90, 300, 1,000 o 10,000 Mins y semilla. Escoge cobertura directa o presupuesto por variante y coste por contacto. Los puentes permiten que una publicación cruce a otro segmento. La fecha rotula el calendario. La duración sí cambia las oportunidades de propagación.
4. **Evaluación.** Revisa el reparto diario y los Mins por segmento. Acepta los pesos del objetivo o reparte el 100 % entre alcance, atención, participación e intención. **Guardar campaña JSON** conserva el experimento. **Control A/A** copia texto y señales de A a B para comprobar un empate. **Lanzar simulación** abre el parque.

Para empezar sin preparar una tabla, usa **Usar ejemplo**. Para una prueba manual de una sola audiencia, copia este texto como CSV UTF-8.

```csv
nombre,descripcion,peso,afinidad,edad_min,edad_max,intereses,apertura,ingreso_mxn,margen
Aprendizaje,Quiere practicar un presupuesto semanal,100,50,18,75,ahorro|hábitos|lectura,50,18000,5
```

El **peso del segmento** decide cuántos Mins nacen en ese grupo. El **peso del indicador** decide cuántos puntos otorga una conducta que ya ocurrió. Cambiar únicamente este segundo peso deja intactos los eventos. Cambiar el objetivo con reparto automático también puede cambiar la población. Para aislar la puntuación, fija el reparto.


## Dónde vive tu población y roles en el hogar

En el paso **Audiencia**, debajo de los segmentos, está el bloque **«¿Dónde vive tu población?»**. El segmento dice qué le interesa a la gente; el lugar dice cómo vive: dinero, tiempo e internet. Cada Min tiene las dos cosas.

- **Mezcla de lugares.** Cuatro barras que siempre suman 100 %: Ciudad de México, ciudad grande (100,000 habitantes o más), ciudad chica (2,500 a 99,999) y rural (menos de 2,500). Las mezclas listas son «Como el país» (8 / 43 / 29 / 20, Censo 2020), «Solo Ciudad de México», «Solo ciudades», «Solo rural» y «Partes iguales». Junto a cada barra se ve cuántos Mins quedan en ese lugar.
- **Casilla «Usar lugares y roles en la simulación».** Sin ella, la campaña se simula como antes: sin lugares ni roles, y con el mismo resultado de siempre. Al elegir cualquier mezcla distinta de la del país, la casilla se activa sola. Si quieres los lugares con la mezcla del país, actívala a mano.
- **Ficha contra el país.** Muestra, sin correr nada, cómo es la población elegida contra el país: ingreso, pobreza, deciles, internet, escolaridad, formalidad, tarjeta de crédito y voto. Cada cifra es el promedio de los lugares ponderado por tu mezcla, y al pasar el cursor se ve su fuente.
- **Avisos.** Un lugar con menos de 400 Mins tiene una lectura con más de ±5 puntos de error; un lugar en 0 % no tendrá Mins.
- **«¿Cómo afecta esto?»** Dice en qué dirección se esperan los cambios. Los números salen de correr la simulación.
- **Roles en el hogar.** «Como en México» (por defecto), «Neutral» o «Comparar las dos». Solo funciona con la casilla activa.
  - En «Como en México», quien cuida o trabaja menos en las parejas de distinto sexo es casi siempre la mujer, como en la ENIGH 2024.
  - En «Neutral» no se lee el sexo.
  - «Comparar las dos» corre la misma campaña dos veces, una con cada modo y con la misma semilla.

**Qué cambia en los Mins cuando hay lugares.** Su ingreso, lo que les queda después de gastar (puede no alcanzar ni para un precio bajo) y si usan internet. Quien no usa internet no recibe la entrega directa digital. Con roles, cada adulto en pareja tiene un papel: provee, cuida, los dos trabajan, trabaja y cuida, cuida y trabaja poco, o sin empleo. Quien trabaja y cuida tiene menos tiempo y energía. Los datos están en `src/campaign/mx-2024-lugares.json` y salen de `datos/mexico/` (Censo 2020, ENIGH 2024 y ENDUTIH 2024).

**En el informe**, con lugares aparecen, en la vista «Toda la campaña»:
- **Resultados por lugar:** alcance, intención y Mins a los que no les alcanza el precio, con su cifra final.
- **Con tu mezcla / Si la población fuera como el país:** el total reponderado con la mezcla del país. Si falta algún lugar, dice «sin datos».
- **Botón «Comparar con el país»:** corre la misma campaña con la mezcla del país y muestra la diferencia.
- **Resultados por papel en el hogar** y **Roles: como en México contra neutral** (este solo con «Comparar las dos»).
- Un aviso si alguna entrega directa no se hizo porque en el segmento no había suficientes personas con internet.

**Cómo leer las tablas nuevas del informe.**
- **Resultados por lugar.** Cada fila es un lugar: cuántos Mins viven ahí y cuántos usan internet; qué parte fue alcanzada y mostró intención en A (y en B debajo); y a qué parte no le alcanza el precio. Son cifras al final de la campaña, no por día. Sirve para ver si la campaña funciona en la ciudad y no en el campo.
- **Con tu mezcla / Si la población fuera como el país.** Toma la tasa de cada lugar y la vuelve a pesar con la mezcla del país (8.19 / 42.84 / 29.15 / 19.82). Úsala cuando elegiste «Partes iguales» o una mezcla extrema para comparar lugares y quieres saber cuánto daría en todo el país. Si algún lugar quedó en 0 %, ese total dice «sin datos»: no se puede estimar lo que no se simuló. No aparece si tu mezcla ya es la del país.
- **Comparar con el país.** Corre otra vez la misma campaña, con la misma semilla, pero con la mezcla del país, y muestra «tu mezcla − país» en alcance, intención, «no les alcanza el precio» y puntos, para A y B. Dice además si el titular ganador cambia. Con pocos Mins (1,000 o menos) parte de la diferencia es azar. Solo aparece si la campaña usa lugares.
- **Resultados por papel en el hogar.** Lo mismo que la tabla por lugar, pero por papel: provee, trabaja (los dos trabajan), trabaja y cuida, cuida y trabaja poco, cuida, ninguno trabaja y sin pareja. Los papeles son una hipótesis de la simulación, no una medición de personas reales.
- **Roles: como en México contra neutral.** Solo con «Comparar las dos». Cada celda muestra el resultado «como en México» y debajo el neutral con la diferencia en puntos, para toda la población.

**Mensajes de error de lugares y roles.** La pantalla no deja que las barras sumen otra cosa que 100, así que estos mensajes salen sobre todo al cargar un JSON:

| Mensaje | Qué corregir |
|---|---|
| «Los porcentajes de los lugares deben sumar 100 %.» | Los cuatro valores de `places` |
| «Cada porcentaje de lugar…» (entero de 0 a 100) | Un valor con decimales, negativo o mayor que 100 |
| «…no pertenecen…» | Una clave distinta de `cdmx`, `ciudad_grande`, `ciudad_chica` y `rural` |
| «Elige los roles en el hogar: como en México, neutral o comparar.» | El valor de `roles` |
(ESTANDAR-CAMP-1.md#8-lugares-y-roles-en-el-hogar).

## Seguir una decisión en el parque

Cambia entre A y B y elige un día. Al acercarte, los grupos se abren en personajes. Desde **Informe → Mercado objetivo** puedes comparar segmentos, edades, gustos, mentalidad, nivel económico y el cruce de edad, mentalidad y nivel. Elige una fila, filtra por reacción y pulsa un Min. La ficha conserva la variante y el día. Abre **Presupuesto** y revisa el primer contacto, el sorteo, la reacción y los rasgos. En el hilo, contrasta la publicación con su origen.

![Hugo, una de las fichas individuales de la simulación](../../demo/Min.png)

Para reconstruir una decisión, conserva **ejecución + variante + código del Min + día + ID del evento**. El código `MIN-0419-00088` identifica al mismo Min en los dos mundos de este ensayo. Puede reaparecer en otro diseño con una sociedad distinta. El nombre, el sprite y el código por sí solos no son identificadores globales. La semilla permite reproducir sorteos con la misma configuración y versión del motor.

| Pregunta | Cómo influye en la conducta |
|---|---|
| ¿Comparte gustos con el producto? | La afinidad efectiva combina un 70 % de afinidad declarada y un 30 % de coincidencia de gustos. Un foco de edad explícito resta 15 puntos fuera del intervalo. Deja 18–90 para explorar edades sin esa preferencia. |
| ¿Qué significa «mentalidad»? | Cautela, evaluación y exploración resumen una disposición sintética. Combina apertura del grupo, apertura individual, escepticismo y receptividad. Cambia la probabilidad de leer. No representa inteligencia ni un diagnóstico. |
| ¿Puede pagarlo? | El ingreso individual se sortea alrededor de la referencia de su segmento. El margen y otro sorteo fijan el disponible. El nivel es relativo. Con ingreso cero se indica «Sin ingreso». Al ver un precio mayor que su disponible, la intención queda bloqueada. Puede haber apoyado el titular. |
| ¿Por qué critica o guarda silencio? | Las señales de la oferta, la afinidad, el coste y la influencia social modifican la postura. Energía, tiempo y estrés afectan la atención. Un sorteo ponderado decide entre silencio y reacciones. El hilo puede influir en otros Mins en días posteriores. |
| ¿Qué ve el modelo de lenguaje? | Recibe el proyecto, los supuestos, cortes diarios y por segmento, perfiles agregados y publicaciones públicas de las dos variantes. El motor conserva los sorteos y las trazas. Savant interpreta el expediente después de la simulación. |

Consulta las [fórmulas completas de camp-1](ESTANDAR-CAMP-1.md) para auditar condiciones, coeficientes y denominadores.

## Cómo leer el mercado objetivo

Un **caso favorable** requiere exposición, lectura del titular, presupuesto suficiente, apoyo o intención y ausencia de crítica. La tasa usa como denominador los Mins alcanzados. Para ordenar se calcula `100 × favorables / (alcanzados + 30)`. El ajuste reduce la ventaja de muestras diminutas. Solo se propone un candidato con al menos 30 alcanzados y 3 casos favorables. Es una regla de exploración, sin garantía estadística. Los gustos se superponen. No sumes esas filas ni combines los ganadores de distintas tablas como si describieran a la misma persona.

En Bolsillo, B consigue un 15.73 % favorable en Aprendices activos, 8.07 % en Principiantes y 1.68 % en Facilitadores. Entre gustos destaca hábitos, 239 de 1,374. El cruce 65–90, exploración, nivel alto da 22 de 70. La plantilla solo generó edades hasta 75 años. La base pequeña y los supuestos de entrada desaconsejan descartar otras edades.

**Una señal favorable puede preceder al precio.** De los 662 casos favorables de B, 484 se quedaron antes de leerlo y 123 expresaron intención. B suma 124 intenciones totales porque una coincidió con crítica. El [control de mercado](../scripts/market-audit.mjs) muestra otra limitación. Al intercambiar afinidad, apertura y gustos entre las dos primeras filas de la plantilla de 1,000 Mins, cambia el grupo líder. Prueba varios repartos, iguala afinidad y apertura, repite con otras semillas y entrevista a personas de los dos grupos antes de invertir.

## Probar un cambio

En **Informe → Probar un cambio** elige precio, cobertura, ingreso de referencia, afinidad, claridad, respaldo o presión. Se mantiene la semilla. Las dos variantes conservan los titulares. Las hipótesis de segmento se aplican a todos los grupos activos y las señales a ambos titulares. Al variar cobertura se sustituye el presupuesto por una cuota directa. Descarga los resultados con las dos configuraciones y abre el mapa alternativo.

![Cambio de precio, manteniendo los dos mensajes y la semilla](../../demo/Laboratorio.png)

En la versión de 10,000, con semilla 419 y precio de $149 a $1,490 MXN, el número de Mins con presupuesto suficiente pasa de 9,917 a 3,014. La intención cambia de 13 a 5 en A y de 124 a 36 en B. La [prueba de sensibilidad](SENSIBILIDAD.md) repite el ejercicio con cinco semillas independientes de 1,000 Mins, 16 condiciones y el [resultado por semilla](sensibilidad.json). En ese conjunto B pasa de 52 a 14 intenciones sobre 5,000 Mins por condición. Las dos pruebas usan poblaciones distintas.

## Qué aporta Savant

El objetivo de conversación otorga un 45 % a la participación, incluidas las reacciones negativas. En el [ensayo de 10,000](http://127.0.0.1:4179/?bolsillo), A logra 27.985 puntos y B 26.7725. Sin embargo, en A critican 464 Mins y solo 13 expresan intención. En B critican 6 y 124 expresan intención. Savant enlazó esta inversión con mensajes concretos de un expediente de 1,444 publicaciones y señaló excepciones por segmento. Pulsa **Ver lectura real de Savant** y abre una de sus citas para revisar al autor.

En un proyecto propio entra en **Informe → Abrir lector → Descargar expediente**. La descarga incluye todos los días y segmentos aunque hayas filtrado el informe. Revísala antes de compartirla. Si decides consultar un lector externo, usa una conversación nueva con el expediente completo, sin herramientas. Pega el JSON devuelto y pulsa **Verificar citas**. El navegador coteja referencias y texto. Revisa por separado las afirmaciones numéricas, las inferencias y las limitaciones.

[Comparación de lectores y consumos](COMPARACION.md) · [Rúbrica](RUBRICA.md) · [Expediente y recibo](../evidence/campaign)

## Reproducción local

```sh
npm run check
npm run build
npm test
npm run test:web
npm run evidence:check
npm run campaign:check
node scripts/market-audit.mjs
npm run campaign:lab
npm run campaign:compare
```

Las verificaciones locales reconstruyen casos y cotejan archivos guardados sin invocar modelos. Conserva la carpeta de recursos junto a `rastro-app`.
