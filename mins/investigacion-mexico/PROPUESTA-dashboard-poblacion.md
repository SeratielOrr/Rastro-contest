# Propuesta · Control de población en el dashboard

**Pedido:** que en el dashboard se pueda ajustar la proporción de la población (Ciudad de México, ciudad grande, ciudad chica, rural) y que quien lo use entienda cómo eso afecta, o podría afectar, a los resultados.

**Base:** los datos del item 238 (`REPORTE-238.md`, `datos/mexico/`).

**Estado:** solo es propuesta. No toqué `rastro-app`, las reglas ni el harness. Hay una maqueta que se abre en el navegador: `mins/investigacion-mexico/maqueta-control-poblacion.html`.

---

## 1. Qué haría el control

En el paso «Segmentos de la sociedad» del formulario de campaña (`web/campaign.js`) se agrega un bloque **«¿Dónde vive tu población?»** con:

1. **Cuatro barras** (CDMX, ciudad grande, ciudad chica, rural) que siempre suman 100 %. Se reusa `distribute()` de `campaign-form.js`, la misma que ya reparte el peso de los segmentos.
2. **Mezclas listas para elegir:**
   - «Como el país» (8 / 43 / 29 / 20; es la opción por defecto).
   - «Solo Ciudad de México».
   - «Solo ciudades».
   - «Solo rural».
   - «Partes iguales, para comparar».
   - «Personalizar».
3. **Una ficha que cambia en vivo:** muestra cómo es la población que se eligió y cuánto se aleja del país (§3).
4. **Avisos:**
   - Si un lugar queda con menos de 400 Mins, su lectura tiene más de ±5 puntos de error.
   - Si un lugar queda en 0 %, no habrá Mins de ese tipo.
5. **Un desplegable «¿Cómo afecta esto?»** con la tabla de la §4, en lenguaje llano.

En el **reporte** (`campaign-report.js`) se agrega la vista «Puntos por lugar», igual que la que ya existe por segmento. Así se puede ver si la campaña funciona en la ciudad y no en el campo.

Lugar y segmento **no se mezclan**: el segmento dice *qué le interesa* a la gente; el lugar dice *cómo vive* (dinero, tiempo, internet). Cada Min tiene las dos cosas.

## 2. Cómo se conecta con los Mins

| Paso | Qué hace | Estado hoy |
|---|---|---|
| a. La campaña guarda la mezcla | Campo opcional `places` en `camp-1`: `{cdmx, ciudad_grande, ciudad_chica, rural}`, enteros que suman 100. Si falta, «como el país». Se valida en `standard.ts` igual que `weight` | No existe |
| b. Cada Min recibe un lugar | Sorteo con clave propia (`min.place`), según la mezcla. No mueve ningún otro sorteo, así que las campañas viejas dan lo mismo | No existe (propuesta 1 del REPORTE-238) |
| c. El lugar cambia al Min | Decil de ingreso, margen, ocupación, edad, internet y horas, según las tablas del lugar | No existe (propuestas 4, 5, 6 y 10) |
| d. El reporte desglosa por lugar | Igual que por segmento | No existe |

**Importante:** si solo se hace la barra (a) sin (b) y (c), la barra **no cambia nada** en la simulación. Se puede salir antes con la ficha informativa (§3), pero hay que decir en pantalla «todavía no afecta a la simulación» para no engañar.

## 3. La ficha: qué cambia en la población (se calcula sin correr nada)

Cada indicador de la mezcla es el promedio de los lugares, ponderado por la mezcla. Los datos están en `datos/mexico/dashboard/indicadores_por_lugar.json` y salen de `scripts/mezclas_dashboard.py`.

| Indicador | Como el país | Solo CDMX | Solo ciudades | Solo rural | Partes iguales |
|---|---:|---:|---:|---:|---:|
| Ingreso mediano del hogar (MXN al mes) | 20,320 | 27,289 | 22,295 | 12,327 | 20,484 |
| Personas en pobreza por ingreso (%) | 35.6 | 26.3 | 32.5 | 48.2 | 36.2 |
| Hogares del decil más pobre del país (%) | 9.8 | 4.0 | 6.1 | 25.1 | 10.7 |
| Hogares del decil más rico del país (%) | 10.1 | 21.7 | 12.0 | 2.7 | 11.2 |
| Hogares a los que les sobran 1,500 MXN al mes (%) | 61 | 62 | 64 | 52 | 60 |
| Adultos con licenciatura o más (%) | 23.5 | 37.4 | 27.4 | 7.8 | 23.9 |
| Ocupados formales (%) | 41 | 52 | 47 | 16 | 39 |
| Adultos que usan internet (%) | 82 | 87 | 86 | 67 | 81 |
| Horas de internet al día (usuarios) | 4.6 | 5.5 | 4.9 | 3.2 | 4.5 |
| Hogares con tarjeta de crédito (%) | 34 | 46 | 39 | 16 | 34 |
| Voto por Sheinbaum 2024 (%) | 58.7 | 55.1 | 57.3 | 64.0 | 58.6 |

En pantalla se mostraría cada número con su diferencia contra el país (por ejemplo, «Internet 67 %, 15 puntos menos que el país»), con su fuente al pasar el cursor.

**Lo que hay que decir junto a la ficha:**
- «Partes iguales» da una ficha muy parecida a la del país: la CDMX y el campo se compensan. Sin embargo, la población es otra: hay el triple de Mins de la CDMX y más rurales. Por eso esta mezcla sirve para **comparar lugares**, no para cambiar el promedio. El reporte debe volver al país con pesos (escenario B del REPORTE-238).
- El ingreso mediano de una mezcla es aproximado: la mediana de una mezcla no es el promedio de las medianas. La simulación sí lo calcula bien, porque cada Min tiene su propio ingreso.
- El voto de ciudad grande y ciudad chica es el mismo dato («urbano» del INE). Solo es contexto: los Mins no votan.

## 4. «¿Cómo afecta esto?»: lo que se espera en los resultados

Esto es lo que se mostraría en el desplegable, con una etiqueta de confianza. **Mover la población hacia el campo**:

| Qué cambia en los Mins | Por qué (dato) | Efecto que puede tener en la campaña | Confianza |
|---|---|---|---|
| Más Mins a los que no les alcanza el precio | Al 48 % de los hogares rurales no les sobran 1,500 MXN; en las ciudades grandes, al 34 % | **Baja la intención** en productos de pago, sobre todo los caros. Los gratuitos casi no cambian | Alta en la dirección; el tamaño depende del precio |
| Menos Mins con internet, y con menos horas | 67 % usa internet (82 % en el país), 3.2 h al día | **Baja el alcance y la atención** en campañas digitales | Alta |
| Más gente que trabaja por su cuenta, menos formalidad | 16 % de ocupados formales (41 % en el país) | Ingreso más variable; **pesa más el riesgo** de pagar por adelantado | Media |
| Menos escolaridad | 7.8 % con licenciatura (23.5 % en el país) | Mensajes complejos o con jerga **se entienden menos** (claridad) | Media: hoy los Mins no tienen escolaridad |
| Más ingreso de programas y remesas | 6.3 % del ingreso es de programas de gobierno; 9.9 % de los hogares recibe remesas | Un ingreso más fijo y chico, con fechas de pago; puede cambiar **cuándo** compran | Baja: no está modelado |

**Mover la población hacia la Ciudad de México**:

| Qué cambia | Dato | Efecto posible | Confianza |
|---|---|---|---|
| Más ingreso y más deciles altos | 22 % de los hogares en el decil X del país | **Sube la intención** en productos de pago; el precio frena menos | Alta |
| Más internet y más horas, más X e Instagram | 87 % usa internet, 5.5 h al día | **Sube el alcance** digital; la conversación se mueve más rápido | Alta |
| Población más vieja, más hogares de una persona | 21 % de los adultos tiene 60 o más; 20 % de los hogares es de una persona | **Menos influencia del hogar** (pareja, hijos) en la decisión | Media |
| Más competencia por la atención | Más horas en pantalla y más plataformas de paga | Puede **bajar la atención por mensaje**, aunque suba el alcance | Baja: hipótesis, sin dato directo |

**La regla general que el dashboard debería decir en una frase:**
> El lugar cambia sobre todo **cuánta gente puede pagar** y **cuánta gente ve el mensaje por internet**. Si tu producto es caro o tu campaña es solo digital, la mezcla de lugares puede cambiar el resultado más que el texto del anuncio.

**Lo que el dashboard no debe prometer:**
- No decir «la gente del campo es menos abierta» ni nada sobre personalidad: los datos no dicen eso, y los rasgos de los Mins no dependen del lugar.
- No inferir el voto ni la ideología de cada Min a partir del lugar.
- No mostrar el efecto como un número («+12 % de intención») antes de correr la simulación. La ficha da las **causas**; el número sale de correrla.

## 5. Cómo leer el resultado sin engañarse

- **Mínimo por lugar:** con 10,000 Mins y la mezcla del país, la CDMX tiene unos 800 Mins (±3.4 puntos de error). Si alguien baja la CDMX a 2 % (unos 200 Mins), mostrar el aviso «lectura poco confiable (±7 puntos)».
- **Comparar lugares:** recomendar la mezcla de partes iguales y leer el total con pesos. El reporte debe mostrar los dos totales: el de la mezcla elegida y el que tendría el país.
- **Botón «Comparar con el país»:** corre la misma campaña con la mezcla del país y con la elegida, con la misma semilla, y muestra la diferencia. Es la forma honesta de responder «¿cuánto afecta?».

## 6. Orden sugerido

1. **Ficha informativa** (§1 y §3) con el aviso «todavía no afecta a la simulación». Es poco trabajo y usa `indicadores_por_lugar.json` tal cual.
2. **Gen `lugar` y campo `places`** (§2 a y b), con reparto determinista y sin mover otros sorteos.
3. **Que el lugar mueva el dinero:** deciles y margen por lugar (propuestas 5 y 6 del REPORTE-238). Es lo que más afecta.
4. **Que el lugar mueva la exposición:** internet y horas de la ENDUTIH (propuesta 10).
5. **Reporte por lugar y botón «Comparar con el país»** (§5).
6. Después, ocupación, edad y escolaridad por lugar.

Cada paso se puede probar solo: con la mezcla del país, el resultado de las campañas viejas no debe cambiar más que por el sorteo del lugar.

## 7. Qué decide Alan

- Si el control va en el formulario de campaña (propuesto) o como ajuste global del mundo.
- Si se permite ir a nivel de alcaldía cuando la mezcla es «Solo Ciudad de México» (los datos están en `cuotas/cdmx_alcaldias.csv`).
- Si se sale primero con la ficha informativa, aunque todavía no mueva la simulación.
- Si el voto se muestra en la ficha como contexto o se quita.

## Archivos
- `datos/mexico/scripts/mezclas_dashboard.py`: genera la ficha y las mezclas de ejemplo.
- `datos/mexico/dashboard/indicadores_por_lugar.json` y `mezclas_ejemplo.csv`.
- `datos/mexico/tablas/enigh2024_alcanza_precio_por_lugar.csv` (nuevo): a qué parte de los hogares le sobran 0, 149, 249, 399 o 1,500 MXN al mes, en pesos de noviembre de 2026.
- `mins/investigacion-mexico/maqueta-control-poblacion.html`: maqueta sin servidor; se abre con doble clic.
