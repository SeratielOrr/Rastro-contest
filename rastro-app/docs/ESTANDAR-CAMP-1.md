# Estándar de simulación de campañas · camp-1

Rastro compara dos titulares sobre copias de la misma población sintética. Cada Min tiene un perfil, contactos y una sucesión de decisiones reproducibles. **El informe mide lo que ocurre bajo estas reglas.** Los coeficientes son hipótesis de diseño sin calibración con clientes. Ni el interés, ni la intención, ni la puntuación estiman ventas.

Para explicar una diferencia, conviene separar tres preguntas. ¿A quién llegó cada titular? ¿Qué decidió esa persona con la información que alcanzó a leer? ¿Cuántos puntos asigna el informe a esas decisiones? Una crítica publicada cuenta como participación. Por eso una variante puede tener más puntos y más críticas al mismo tiempo.

## 1. Contrato de entrada y comparación

`POST /api/campaign/plan` valida y devuelve `{campaign, basis}`. `POST /api/campaign` recibe la configuración, vuelve a validarla y ejecuta los dos mundos. La respuesta contiene `campaign`, `run`, `people`, `groups`, la promesa en `facts` con ID `f2` y, para A y B, `events`, `threads`, `metrics` y `traces`. Los perfiles de `people` corresponden al inicio. Para reconstruir cambios durante la simulación se usan los eventos.

| Entrada | Dominio y efecto |
|---|---|
| `version`, `name`, `brief` | Versión `camp-1`. Nombre de hasta 60 caracteres y descripción de hasta 8 000. Ambos intervienen en la selección de la categoría sugerida. |
| `headlines.A`, `headlines.B` | Hasta 180 caracteres cada uno. Cambian el esfuerzo por longitud, el texto que pueden citar las plantillas y, en modo sugerido, las señales de cada titular. |
| `promise`, `priceMXN`, `cta` | Promesa de hasta 180 caracteres, precio de la oferta e invitación de hasta 120. Compartidos por A y B. |
| `population`, `seed`, `bridges` | 90, 300, 1 000 o 10 000 personas por mundo. Semilla entera de 0 a 2 147 483 647. Booleano que habilita contactos entre segmentos. |
| `start`, `days` | Fecha válida AAAA-MM-DD de 1900 a 2199. Duración de 1 a 30 días. La fecha etiqueta el calendario. La duración cambia la distribución y la ventana de difusión. |
| `topics`, `ageFocus` | Intereses de la oferta y rango objetivo inclusivo. Por defecto se usan los temas de la categoría y el intervalo de 18 a 90 años. |
| `goal`, `mode`, `scoring`, `signalMode` | Objetivo y tres decisiones separadas sobre segmentos, pesos de evaluación y señales. |

Los textos se recortan en los extremos, se cuentan por puntos de código Unicode y se exige contenido. Solo `brief` admite varias líneas. Las cantidades monetarias de campaña están en MXN, de 0 a 1 000 000, con hasta dos decimales. Los porcentajes de configuración son enteros.

### Tres decisiones automáticas o manuales

| Objetivo | Mezcla sugerida de segmentos 1 / 2 / 3 | Pesos sugeridos de alcance / atención / participación / intención |
|---|---|---|
| `awareness` | 30 / 40 / 30 | 50 / 30 / 15 / 5 |
| `engagement` | 40 / 40 / 20 | 20 / 25 / 45 / 10 |
| `intent` | 55 / 30 / 15 | 10 / 20 / 15 / 55 |

- **Población** (`mode`). En `auto`, un peso positivo activa la proporción sugerida de esa fila. Cero la excluye. Si se omiten las filas, se activan las tres. En `manual`, los tres pesos elegidos deben sumar 100. Los identificadores internos son `fest`, `foto`, `org`, en ese orden. Se omiten de la simulación las filas sin habitantes.
- **Evaluación** (`scoring`). Por defecto hereda `mode`. En `manual`, `weights` requiere cuatro enteros entre 0 y 100 que sumen 100. Cambiar solo estos pesos conserva las decisiones. Con segmentos automáticos, cambiar el objetivo también puede cambiar la composición de la población.
- **Titulares** (`signalMode`). Por defecto `auto`. En `manual`, se especifican las tres señales de cada variante entre 0 y 100. Dos textos iguales con señales distintas comparan hipótesis distintas.

El clasificador de [standard.ts](../src/campaign/standard.ts) busca palabras en nombre, promesa y descripción completa, en minúsculas y sin acentos. Gana la primera categoría coincidente en este orden.

| Categoría | Ejemplos de palabras | Temas predeterminados |
|---|---|---|
| Aprendizaje | curso, ahorro, escuela | aprendizaje, ahorro, hábitos |
| Equipos y negocios | empresa, ventas, CRM | negocios, productividad, tecnología |
| Eventos y fotografía | fotos, álbum, festival | fotografía, eventos, comunidad |
| Comercio y consumo | tienda, comida, productos | consumo, ofertas, experiencias |
| Etapa de adopción | Si ninguna coincide | tecnología, bienestar, practicidad |

En automático, las filas reciben afinidades `fit` de 80, 55 y 30, aperturas `openness` de 70, 50 y 35, edades de 18 a 75 años, ingreso de referencia de 18 000 y margen de 5 %. En manual se requieren nombre único de hasta 40 caracteres, descripción de hasta 160, peso y afinidad. Se pueden ajustar las edades dentro de 18–90, la apertura y el margen dentro de 0–100 y el ingreso entero dentro de 0–1 000 000. Si se omiten estos campos se usan los valores anteriores, con apertura manual de 50.

Cada lista de intereses admite de uno a ocho términos distintos de hasta 30 caracteres. En ausencia de una lista manual se toman los primeros tres, dos o un tema de la oferta según la fila y se completa hasta cuatro, si es posible, con viajes, música, deporte, cultura, juegos, lectura y cocina, evitando temas de la oferta.

### Inversión y reparto

`coverage` es obligatorio entre 10 y 100 aun con presupuesto. Se calcula un cupo directo por variante.

| `delivery` | Cupo total de contactos directos |
|---|---|
| `coverage` por defecto | `round(population × coverage / 100)`. Se guarda inversión cero. |
| `budget` | `min(population, floor(centavos(budgetMXN) / centavos(unitCostMXN)))`. El coste unitario debe ser positivo y vale 2 por defecto. Se exige al menos un contacto. |

Se reparte primero el 100 % según las filas activas, después la población según esos porcentajes y al final los contactos directos según los tamaños enteros. Cada reparto asigna la parte entera de cada cuota y distribuye las unidades pendientes por mayor resto, con desempate por orden de fila. Se recalculan `count` y `direct`, aunque vengan en el archivo.

**Ejemplo.** Con 300 habitantes, objetivo de intención, tres filas automáticas y cobertura de 60 %, los segmentos tienen 165, 90 y 45 habitantes. Reciben 99, 54 y 27 contactos directos. Con 360 MXN y coste de 2 MXN por contacto se obtiene el mismo cupo. El precio del producto puede ser 500 MXN en ambos casos.

Esta entrada reproduce el reparto anterior y las señales de la sección 3.

```json
{
  "version": "camp-1",
  "name": "Curso de idiomas",
  "brief": "Clases cortas",
  "promise": "Practica a diario",
  "headlines": { "A": "Aprende francés", "B": "Prueba 3 clases hoy" },
  "priceMXN": 500,
  "cta": "Probar",
  "goal": "intent",
  "mode": "auto",
  "population": 300,
  "coverage": 60,
  "bridges": true,
  "start": "2026-12-12",
  "days": 7,
  "seed": 419
}
```

## 2. Qué cambia en cada Min

En [min.ts](../src/campaign/min.ts), cada `u` es un sorteo distinto en (0, 1) ligado a persona, semilla y campo. En las fórmulas se usa punto decimal, `clip` limita a [0, 1] y los indicadores valen 1 cuando se cumple la condición y 0 en otro caso.

- La edad resulta de `minAge + floor(u × (maxAge − minAge + 1))`. Se eligen hasta dos intereses por orden de sorteo. `interestFit` es la proporción de esos intereses que coincide exactamente con los temas de la oferta, ignorando acentos, mayúsculas y espacios extremos.
- La afinidad efectiva es `F = clip(0.70 × fit/100 + 0.30 × interestFit − 0.15 × fueraDeFoco)`. La edad solo interviene aquí por el intervalo explícito de la oferta. Con el intervalo predeterminado nadie recibe la reducción. Con `fit=80` y una coincidencia entre dos, F vale 0,71 dentro del intervalo y 0,56 fuera.
- La disposición es `readiness = clip(0.40 × openness/100 + 0.25 × apertura + 0.20 × (1 − escepticismo) + 0.15 × receptividad)`. Se etiqueta como Cautela por debajo de 0,40, Evaluación desde 0,40 hasta antes de 0,60 y Exploración a partir de 0,60. El cálculo usa el número una sola vez como ajuste directo de la atención.
- El multiplicador de ingreso es `r = 2^(4u − 2)`. El ingreso individual es `round(income × r)`. El dinero disponible es `round(incomeMXN × margin/100 × (0.5 + otro_u))`. El margen es una referencia con variación individual. Las etiquetas Bajo, Medio bajo, Medio alto y Alto usan cortes de r en 0,5, 1 y 2. No se estima ingreso a partir de la edad.

El nombre y la descripción del segmento, el alias, el código, el avatar y las etiquetas de mentalidad e ingreso sirven para identificar y explicar. El texto de la descripción se copia a `context.need` sin darle un coeficiente. Los intereses usados para F son `person.min.interests`. Los intereses genéricos de `context`, la experiencia escrita, el estilo estético y la descripción de actividad no sustituyen ese cálculo.

Un ingreso redondeado a cero se etiqueta **Sin ingreso**. En ese caso el disponible es cero y una oferta con precio positivo impide registrar intención. El nivel indica posición frente al ingreso de referencia del segmento. No mide patrimonio.

### Rasgos y estado

Cada persona reparte 700 puntos entre 14 rasgos sintéticos. El reparto empieza en 10 por rasgo, usa pesos `−ln(u)` y redistribuye excedentes por encima de 100. En el bloque siguiente los nombres de los 14 rasgos representan `(puntos − 10)/90`. Los modificadores individuales, la sensibilidad al precio y las variables de estado ya están entre 0 y 1.

```text
D = 0.40 ira + 0.20 soberbia + 0.15 envidia + 0.25 (1 − templanza)
C = 0.45 generosidad + 0.30 caridad + 0.25 soberbia
P = 0.40 diligencia + 0.25 paciencia + 0.20 (1 − pereza) + 0.15 gula
I = 0.45 lujuria + 0.25 (1 − castidad) + 0.30 (1 − templanza)
R = 0.40 apertura + 0.35 humildad + 0.25 escepticismo
K = 0.75 sensibilidadAlPrecio + 0.25 avaricia
T = (energía + tiempo + pacienciaActual + receptividad + ánimo + 1 − estrés) / 6
```

D interviene en crítica, respuesta y defensa. C interviene en difusión y recomendación. P entra en la continuidad de lectura, I en la atención, R en la revisión de postura, K en el coste percibido y T en la disponibilidad. Son parámetros de [las reglas](../src/engine/rules.ts) sin validez psicométrica demostrada.

## 3. De las palabras a las señales

En automático, `suggestCues` calcula tres hipótesis por titular. Cada condición suma o resta una sola vez, aunque se repita una palabra. Se normalizan acentos y mayúsculas para el vocabulario. La prueba de mayúsculas utiliza el original.

| Señal | Regla en escala 0–100 |
|---|---|
| Claridad | 80 hasta 65 caracteres, 60 de 66 a 110 y 35 desde 111. Resta 20 si hay `!!`, `??` o cinco letras mayúsculas consecutivas del conjunto A–Z, ÁÉÍÓÚÜÑ. Mínimo 5. |
| Respaldo | 35 de base, más 40 por indicio de evidencia, más 10 por algún dígito, menos 25 por exageración. Mínimo 0. |
| Presión | 10 de base, más 50 por urgencia, más 30 por exageración. |

Los indicios de evidencia son demo, demostración, ejemplo, prueba, muestra, verifica, paso a paso, simulador o compara. Urgencia reconoce ya, ahora, solo hoy, corre, urgente, última oportunidad, quedan, apúrate o `!!`. Exageración reconoce garantizado y sus variantes de género y número, infalible, siempre, nunca, perfecto, perfecta, mejor del mundo, sin riesgo o milagro. El programa detecta expresiones literales sin interpretar negaciones ni verificar promesas.

Por ejemplo, «Aprende francés» obtiene 80/35/10 y «Prueba 3 clases hoy» obtiene 80/85/10. «Hoy» por sí solo no activa urgencia en el titular. La llamada a la acción usa otra lista.

### Qué alcanza a leer la persona

El orden es titular → promesa → explicación → precio → invitación. La explicación usa como máximo los primeros 180 caracteres del `brief` después de compactar espacios. El precio visible es el número seguido de ` MXN`. La decisión de avanzar usa la **última etapa vista**. Salir antes del precio impide que el precio numérico afecte esa lectura. Un precio escrito además en el titular sí puede influir por longitud o por la regla de dígitos.

Se usan `c = clarity/100`, `Q = proof/100`, `p = pressure/100`, `s = escepticismo` y `h = presion_social` individual. La presión del texto y la susceptibilidad social son variables distintas. Las señales del titular se conservan durante la lectura. Solo en la invitación se aplican estos dos ajustes léxicos.

- Si contiene hoy, ahora, última, último o ya, se usa `p' = p + 0.25(1 − p)`. En los demás casos `p' = p`.
- `b = 1` si contiene comprar, compra, pagar, paga, contratar, contrata, suscribirse, suscríbete, reservar o reserva. Fuera de esos casos `b = 0`.

```text
E = 0.50 min(1, longitudVisible/160) + 0.30 (1 − c) + 0.10 p' s + 0.10 b
N = 0.35 + 0.30 c − 0.35 p' s
V = 0.5
L = 0 antes del precio o si es gratuito
L = priceMXN / (priceMXN + availableMXN) desde el precio si es positivo
```

E representa esfuerzo y N la necesidad percibida del modelo. V permanece neutral. L aumenta suavemente con el precio y se conserva en la invitación. La inversión publicitaria no entra en L.

## 4. Sorteos, lectura e intención

Cada sorteo usa SHA-256 de la lista JSON `[semilla, "0.1", día, persona, etapa, decisión, ancla, ordinal]`. Se convierten los primeros 13 dígitos hexadecimales en un entero k y se usa `u = (k + 0.5)/2^52`. El ancla es `direct` o la referencia lógica del mensaje principal. La variante y el ID de ejecución quedan fuera del sorteo. Si cambia el día, el ancla o la etapa, puede cambiar u. El control A/A exige secuencias equivalentes cuando coinciden titulares y señales.

Sea `σ(x) = 1/(1 + exp(−x))`. Cada decisión binaria positiva exige `u < probabilidad`. La señal social S vale cero en la entrega directa y se calcula en la sección 6 para las demás. La postura m está entre −1 y 1 e inicia en cero.

```text
Pr(leer titular) = σ(−1.65 + 1.7 F + 0.9 T + 0.8 curiosidad + 0.35 I
                     − 0.9 E + 0.35 h S + 0.55 (readiness − 0.5))
Pr(observar si no leyó) = 0.25 + 0.5 T
Pr(avanzar) = σ(−0.55 + P + T + 0.8 m − 1.3 E − estrés)
```

Si falla también la observación, se registra `ignore`. Ninguna de esas dos salidas sortea una reacción. Tras cada lectura, se actualiza la postura, se restan 0,04 de tiempo y 0,02 de energía con mínimo cero, y se recalcula la disponibilidad para el siguiente paso.

```text
z = 1.4 (F − 0.5) + 0.8 (V − 0.5) + 0.8 (N − 0.5) + 0.9 (Q − 0.5)
    − 0.6 s (1 − Q) − K L + 0.6 h S
α = 1 en la primera lectura, 0.2 + 0.6 R en revisiones
m nueva = (1 − α) m anterior + α tanh(z)
```

Solo tras leer la invitación se sortea intención. Si el precio supera el disponible, la probabilidad efectiva es cero. En otro caso vale `σ(−1.1 + 1.7 m + N − K L − 0.4 E)`. Con precio 500 y disponible 500, L es 0,5 y la intención sigue siendo posible. Con disponible 499, L es 500/999 y la barrera de gasto impide la intención. La barrera por sí sola no genera una crítica.

Una reexposición social revisa la postura sin volver a recorrer el anuncio, sin otra intención y sin otra reacción. Usa F individual, la nueva S, V, N y Q iguales a 0,5, E y L iguales a cero. Se registra `shift` al pasar de m ≥ 0,25 a m ≤ −0,25 o viceversa. Un cambio menor puede quedar como observación.

## 5. Reacciones y explicación de la ficha

Tras al menos una lectura, se sortea una única acción, haya o no intención. Sea `pos = max(m, 0)`, `neg = max(−m, 0)` y `a = 1` si hay publicación social de origen, cero en exposición directa. T ya refleja las lecturas.

| Acción, en orden del sorteo | Peso |
|---|---|
| Silencio | 3 |
| Me gusta | pos |
| No me gusta | neg |
| Comentario | 0.4 T |
| Crítica publicada | D × neg |
| Pregunta | curiosidad × (1 − Q) |
| Respuesta | a × D × T |
| Defensa | a × pos × D |
| Difusión | C × valor absoluto de m |
| Recomendación | C × pos |

Se omiten pesos cero. Cada probabilidad es el peso dividido por la suma de todos. Gana la primera acción cuya probabilidad acumulada excede el sorteo. Así, aumentar Q reduce el peso de preguntar, también cambia la postura y puede modificar todas las probabilidades por normalización.

En `A.traces[id]` o `B.traces[id]`, `day`, `attention`, `draw`, `initialE` y `read` explican el primer contacto. `stage` y `stance` son la última lectura de ese contacto y su postura, o nulos si no leyó. F, E, Q, N y L reflejan la última etapa considerada. `budgetBlocked` es nulo si no vio precio. `intent` e `intentDraw` son probabilidad y sorteo al llegar a la invitación. `socialDraw` y `action` documentan la reacción. Sin exposición no hay traza.

**Hay dos definiciones de apoyo y crítica.** En la traza, `criticize` es la probabilidad de publicar una crítica y `support` suma las probabilidades de defender y recomendar. El informe cuenta personas que realizaron esas acciones e incluye además los «no me gusta» y «me gusta», respectivamente. La traza no sustituye la postura final tras reexposiciones.

## 6. Calendario y red de contactos

Se selecciona sin reemplazo la cohorte de cada segmento por sorteo `direct`. Otro sorteo, `campaign.day`, ordena los seleccionados dentro de cada segmento. Los segmentos se concatenan en orden fijo. Si hay n contactos y d días, la posición i empieza en cero y recibe el día `1 + (i mod d)`. Si `1 < n < d`, recibe `1 + floor(i × (d − 1)/(n − 1))`. Un único contacto va el día 1.

Hasta su día directo inclusive, cada miembro de la cohorte queda reservado. Se descartan sus entregas sociales de esos días sin sumar impresiones. Las demás personas pueden entrar por difusión desde el segundo día. Una entrega posterior a una persona ya alcanzada aumenta impresiones sin aumentar alcance. Tras dos días sin publicaciones nuevas, el motor puede detenerse si no quedan entregas directas futuras. La ventana termina el día d, aunque alguna publicación todavía pudiera circular.

Cada persona tiene hasta seis contactos salientes. Si hay puentes y más de un grupo, `max(1, round(0.15 × tamaño))` personas por grupo reservan un contacto para otro grupo. Una red pequeña puede tener menos contactos. Cada arista pesa `w = 0.2 + 0.8u`.

Las publicaciones de ayer pueden llegar hoy. El receptor usa `clip(w × (0.25 + 0.55 F + 0.20 × hiloDesconocido))` como probabilidad de pasar el primer filtro de entrega. La memoria considera hasta ocho mensajes vistos y tres propios. Se prioriza por `0.5 F + 0.3 w + 0.2u` descendente, con desempate por ancla. Se conservan hasta tres entregas sin repetir hilo ni segmento de origen de la raíz. Cada entrega admitida suma una impresión. Solo se decide una vez por persona y día.

S es la media de las posturas de los emisores ponderada por w, con una contribución por autor. La entrega principal fija padre e hilo. La publicación usa una plantilla y el texto de la última etapa leída por su autor. Puede diferir de lo que decía el padre. El motor no interpreta semánticamente los comentarios ni infiere comprensión de una pregunta.

## 7. Informe y puntuación

El [informe acumulado](../web/campaign-report.js) cuenta cada persona una vez por variante e indicador hasta el día elegido. La base H es **toda la población del ámbito seleccionado**, incluidas las personas sin exposición.

| Indicador | Primera condición que lo acredita |
|---|---|
| Alcance | Cualquier exposición directa o social |
| Atención | Lectura del titular |
| Participación | Me gusta, no me gusta o publicación con texto |
| Intención | Evento sintético `intent` |

`score = (pesoAlcance × alcance + pesoAtención × atención + pesoParticipación × participación + pesoIntención × intención) / H`. Los pesos suman 100 y los conteos son personas. Se compara B menos A sin redondear. El panel usa empate si la diferencia absoluta es menor que 10⁻⁹. Los tamaños de segmento ya se incorporan al total.

Como ejemplo aritmético independiente de la corrida anterior, supongamos H = 300, conteos 180, 90, 30 y 6 y pesos 10, 20, 15 y 55. Se obtienen 6 + 6 + 1,5 + 1,1 = **14,6 puntos**. El silencio sería 150 personas. El número de publicaciones cuenta mensajes. La intención puede coexistir con silencio público.

El campo `metrics.attention` del motor usa como base los expuestos únicos, mientras el informe divide lectores del titular entre H. En el ejemplo serían 50 % y 30 %, respectivamente. `initial` cuenta primeros contactos directos de todos los días. `first_social` cuenta primeras exposiciones sociales. `cross_first` exige además que el emisor principal pertenezca a otro segmento. Las impresiones incluyen repeticiones.

Al cierre general, si existe inversión positiva, el coste por alcance o intención divide el presupuesto completo de la variante entre su conteo único. Incluye cualquier remanente por redondeo o límite de población. Si el divisor vale cero, se presenta un guion.

### Cómo auditar una diferencia

Conserve el plan validado, la semilla y la versión del código. Compare primero el mismo titular con las mismas señales. Después cambie una sola entrada y siga el mismo ID desde su primer evento hasta la última lectura. Una diferencia de probabilidad puede dejar intacto el resultado si el sorteo sigue al mismo lado del umbral. Cambiar la composición, las conexiones o el calendario también puede cambiar quién influye sobre quién. El identificador de ejecución incluye la configuración completa y puede cambiar incluso al editar una etiqueta.

Las [pruebas de campaña](../tests/campaign/run.test.ts) cubren reservas, A/A, segmentos pequeños, presupuesto y trazas. Las implementaciones de [campaña](../src/campaign/run.ts), [lectura](../src/engine/funnel.ts), [rondas](../src/engine/rounds.ts) y [difusión](../src/engine/social.ts) permiten reproducir el cálculo. Las reglas descritas corresponden a `camp-1`. Los expedientes históricos de Nimbo conservan su configuración original.

## 8. Lugares y roles en el hogar

Dos entradas opcionales. Si faltan, la campaña es la misma de siempre: mismos sorteos, mismo `run` y la respuesta no trae ninguna de las claves de esta sección.

| Entrada | Dominio y efecto |
|---|---|
| `places` | Objeto `{cdmx, ciudad_grande, ciudad_chica, rural}` con enteros de 0 a 100 que suman 100 y al menos uno mayor que 0. Activa el lugar, el ingreso por lugar, el internet y los roles. |
| `roles` | `"mexico"`, `"neutral"` o `"comparar"`. Solo tiene efecto con `places`. Con `places` y sin `roles` se usa `"mexico"`. |

**Qué cambia en cada Min** (`src/campaign/places.ts` y `min.ts`). Cada sorteo tiene su clave propia, así que no mueve los demás:
- **Lugar** (`min.place`), según la mezcla.
- **Decil dentro del lugar** (`min.decile`). El ingreso del hogar es el promedio del decil (ENIGH 2024) por el factor de precios a noviembre de 2026 (1.0894). El ingreso del Min es esa cifra entre 2.2 perceptores, por un ruido individual de ×0.71 a ×1.41.
- **Disponible:** `max(0, ingreso × margen × (0.5 + u))`. El margen es (ingreso monetario − gasto monetario) / ingreso corriente del decil, y puede ser negativo.
- **Internet** (`min.online`), con la probabilidad de uso por edad y lugar de la ENDUTIH 2024, y sus horas al día.

**Exposición.** La entrega directa digital solo se asigna a Mins con internet. Si un segmento no tiene suficientes, el cupo se recorta y queda en `offlineSkipped`.

**Roles** (`src/campaign/roles.ts`):
- **Pareja** (`min.couple`): 0.2 antes de los 25 años, 0.55 de 25 a 59 y 0.45 después. Es un SUPUESTO.
- **Arreglo de la pareja** (`min.arrangement`), por lugar y decil (ENIGH 2024): los dos trabajan, uno y medio, solo uno o ninguno.
- **Quién cuida** (`min.carer`). En `mexico` lo decide el sexo (`min.sex`, con la proporción por edad y lugar). En `neutral` se sortea.
- **Cobertura del cuidado** (`min.cover`): otro adulto, pagado (solo si alcanza; lo paga el hogar) o nadie (−0.03 de tiempo y −0.02 de energía, SUPUESTO).
- **Efectos del papel** sobre el ingreso, el tiempo y la energía, que entran en `availability()`:
  - Quien solo cuida gana 0.04 del ingreso completo (ENIGH 2024) y tiene +0.15 de tiempo y +0.05 de energía (supuesto de Alan).
  - En la doble jornada, el tiempo baja 0.0081 por hora sobre 55.5 horas totales.

**Claves nuevas de la respuesta** (solo con `places`):

| Clave | Contenido |
|---|---|
| `byPlace.A`, `byPlace.B` | Por lugar: `population`, `online`, `reached`, `intent`, `priceBlocked` y `priceBlockedReached`. Son cifras finales. |
| `byRole.A`, `byRole.B` | Por papel (`trabaja_y_cuida`, `trabaja`, `cuida_y_trabaja_poco`, `provee`, `cuida`, `sin_empleo`, `sin_pareja`): `population`, `reached`, `intent` y `priceBlocked`. |
| `rolesCompare` | Solo con `roles: "comparar"`: `{mexico, neutral}`, cada uno con `A` y `B` y los campos `population`, `reach`, `reached`, `intent` y `priceBlocked`. El resultado principal es el de `mexico`. |
| `offlineSkipped` | `{total, bySegment}`: las entregas directas que no se hicieron por falta de Mins con internet. |

Los perfiles de `people` traen además `min.place`, `decile`, `online`, `hoursOnline` y `roles`.
