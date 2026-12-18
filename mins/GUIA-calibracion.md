# Guía: cambiar el país o la fuente de los datos de los Mins

Desde las reglas 0.7, todos los datos de país salen de **un solo archivo de calibración**. El código no tiene a ningún país fijo.

**El ejemplo que damos es México con INEGI:** `mins/datos-pais/mx-inegi-2024/calibracion.json`. Lo genera `node mins/scripts/calibracion-mx.mjs` desde las tablas de `datos/mexico/tablas/` (Censo 2020, ENIGH 2024, ENDUTIH 2024, PREP 2024 y WID 2026).

## Cómo usar otro país u otra fuente
1. Copia la carpeta del ejemplo: `mins/datos-pais/<id>/calibracion.json`.
2. Llena los bloques de la tabla de abajo con tus datos, en la misma forma. Puedes escribirlo a mano o con un script propio, como `calibracion-mx.mjs`.
3. Copia `mins/reglas-0.7.json` a una versión nueva (por ejemplo `reglas-0.7-co.json` o `0.8`) y cambia `calibracion.archivo` a tu ruta. Las reglas no llevan datos del país: solo efectos y supuestos.
4. Corre `MINS_REGLAS=<versión> node mins/scripts/revisar-reglas.mjs`, luego `node mins/harness.mjs --reglas <versión>` y `MINS_REGLAS=<versión> node mins/scripts/medir-07.mjs`. Las pruebas de `medir-07` comparan a los Mins con tu archivo, no con México.
5. Para usarla en decisiones, vuelve a pasar la puerta (`protocolo.json → reglas_07`).

## Lo que pide el archivo (formato `calibracion-1`)
Los lugares son libres: México usa 4 (`cdmx`, `ciudad_grande`, `ciudad_chica`, `rural`). Cada bloque por lugar debe traer todos los lugares de `lugares`.

| Bloque | Forma | Para qué | En el ejemplo |
|---|---|---|---|
| `formato`, `id`, `pais`, `es_ejemplo`, `nota` | texto | identificar la fuente | México, INEGI |
| `lugares` | lista de ids | tipos de lugar | por tamaño de localidad |
| `lugar_por_edad` | `[{ hasta: edad, p: { lugar: prob } }]` | sortear el lugar de cada Min según su edad | Censo 2020 |
| `p_mujer` | `{ lugar: [{ desde: edad, p }] }` | probabilidad de ser mujer por lugar y edad | Censo 2020 |
| `piramide` | `[{ desde, hasta, adultos }]` | peso por edad (la edad de los Mins no cambia) | Censo 2020, 18 a 75 |
| `ocupacion` | `{ lugar: [{ hasta: edad, p: { categoria: prob } }] }` | sortear la ocupación. Categorías: empleo, independiente, patron, estudia, hogar, sin_empleo, retiro, limitacion | ENIGH 2024 |
| `deciles` | `{ lugar: [10 × { decil, ingreso_corriente, ingreso_monetario, gasto_monetario, n_muestra }] }` | ingreso por decil dentro del lugar y margen (monetario − gasto) / corriente, que puede ser negativo | ENIGH 2024, pesos de 2024 al mes por hogar |
| `precios` | `{ factor, datos, destino }` | llevar el ingreso a pesos de hoy (`factor` = índice destino / índice de los datos) | INPC 2024-08 → 2026-11 = 1.0894 |
| `tamano_hogar` | `{ lugar: { "1": prop, …, "7+": prop } }` | comparar el tamaño de los hogares (no se sortea con él) | ENIGH 2024 |
| `escolaridad` | `{ lugar: { nivel: prop } }` con los niveles de `reglas.escolaridad.orden` | sortear la escolaridad | ENIGH 2024 |
| `patrimonio` | `vivienda_propia_por_lugar` (incluye `nacional`), `vivienda_propia_por_decil`, `auto_por_decil`, `tarjeta_por_decil` (10 valores cada uno) y `pareto_alfa_riqueza` | colchón del hogar | ENIGH 2024 y WID 2026 (α = 1.368) |
| `exposicion` | `horas_dia_por_persona: { lugar: { estrato: [{ hasta: edad, horas }] } }`, `horas_ref`, `estratos` y `estrato_por_decil_nacional` (10 estratos) | cuánto se expone cada Min a redes | ENDUTIH 2024 |
| `formalidad` | `{ lugar: prop }` | cobertura de salud del trabajo | ENIGH 2024 |
| `uso_tiempo` | horas de trabajo no pagado | documentar la doble jornada | ENIGH 2024 |
| `politica` | `por_lugar: { lugar: { media, desv } }` | inclinación del barrio (solo campañas políticas; nunca por ingreso) | PREP 2024 por sección |
| `salario_minimo` (0.8) | `diario: { general, frontera }`, `dias_mes`, `parte_frontera: { lugar: prop }`, `piso_para` (ocupaciones), y para comparar `ocupados_enoe` y `ocupados_enigh_2024` | piso de ingreso de los empleados formales | DOF 2026 (315.04 / 440.87), ENOE 3T-2026 |
| `cola_alta` (0.8) | `alfa_ingreso`, `parte` | ingreso de los que la encuesta no capta (Pareto) | WID 2026, α 1.571, 1 % |
| `efectos` (0.8) | medianas de ingreso por ocupación y escolaridad, horas totales por ocupación, hogares con gasto > ingreso monetario | calibrar los efectos de las reglas y medir los negativos | ENIGH 2024 |
| `fuentes_sha256` | `{ archivo: sha256 }` | rastrear de dónde salió cada número | 13 tablas |

## Qué NO está en el archivo (vive en las reglas y lo decide el usuario)
- Los efectos de cada categoría (`ocupacion.tiempo` e `ingreso`, `escolaridad.ingreso`, `patrimonio.colchon`), la doble jornada y el peso de la exposición (`exposicion.datos.peso`).
- Los supuestos de Alan: quien cuida (`roles.efectos.cuida`) y `exposicion.parametro.sin_dinero`, que en 0.7 está en 0 porque Alan cambió su supuesto por el dato.
- Si un país no tiene algún dato, puedes dejar fuera el bloque de reglas que lo usa (por ejemplo, `politica`). Así esa parte no corre.

## Desde 1.0: el archivo de trabajo, seguridad y conexiones (formato `calibracion-trabajo-1`)
Las reglas 1.0 leen un **segundo archivo de país**, aparte del de 0.7–0.9: `reglas.trabajo.calibracion` (México: `mins/datos-pais/mx-inegi-2024/calibracion-1.0.json`, generado por `node mins/scripts/calibracion-mx-10.mjs` desde las tablas de `datos/mexico/tablas/`). El código de `trabajo.mjs` no tiene a ningún país fijo.

| Bloque | Forma | Para qué | En el ejemplo |
|---|---|---|---|
| `lugares`, `posiciones`, `sectores` | listas | los mismos lugares que el archivo de 0.7; posiciones (asalariado, empleador, por su cuenta, sin pago); nombres de los sectores | ENOE 3T-2026, SCIAN |
| `catalogo` | conteos y nombres | cuántas ocupaciones y sectores hay en el clasificador del país | SINCO 2019 (9 / 52 / 163 / 490), SCIAN 2023 (20 / 94 / 305 / 610 / 1,086) |
| `oficios` | `{ clave: { nombre, division, posiciones: { pos: { p10, p25, mediana, p75, p90, tope_p99, n_muestra, … } }, sectores: { sector: ocupados } } }` | el rango y el tope de ingreso de cada oficio por posición, y en qué sectores trabaja | ENOE 3T-2026 (ingreso de la ocupación principal) |
| `prior_oficio` | `{ "posición|lugar|escolaridad": { clave: ocupados } }` | qué oficios son comunes según posición, lugar y escolaridad | ENOE 3T-2026 |
| `ingreso_percentiles_por_posicion` | 99 percentiles por posición | llevar el rango de ingreso de un Min a la escala de la encuesta de empleo | ENOE 3T-2026 |
| `escolaridad_mins_a_enoe` | mapa | unir los niveles de escolaridad de los Mins con los de la encuesta de empleo | — |
| `posicion_lugar` | `{ lugar: { tramo: { estado_lab: % } } }` | parte «sin pago» y para comparar | ENOE 3T-2026 |
| `entidades` | `por_lugar: { lugar: { entidad: adultos } }`, `nombres` | sortear el estado o provincia de cada hogar | Censo 2020 |
| `seguridad` | `colonia_insegura[lugar][entidad]`, `habitos_por_grupo["lugar|tramo|actividad|colonia"]`, `habitos_por_lugar_colonia`, `victima_2025`, `espacios_inseguros_por_lugar`, `nacional` | colonia segura o insegura y hábitos dejados por miedo (comprar en línea, salir de noche, efectivo, tarjeta, banca, centros comerciales) y confianza | ENVIPE 2026 |
| `denue` | `personal_por_sector_estrato["lugar|sector"]`, `establecimientos_por_sector`, `tipos[tipo][lugar]` | tamaño de los centros de trabajo y tipos de comercio, escuela y farmacia | DENUE (25-nov-2026) |
| `fuentes_sha256` | `{ archivo: sha256 }` | rastrear cada número | 17 tablas |

**Qué vive en las reglas (`reglas-1.0.json → trabajo`) y lo decide el usuario:** los sorteos, cuánto se correlacionan los miedos (`seguridad.mezcla_miedo`), cuántos Mins junta un centro de trabajo por estrato de tamaño (`conexiones.mins_por_estrato`), las cercanías de cada capa de la red y cuántos maestros tiene una escuela. Si un país no tiene encuesta de victimización o directorio de negocios, deja fuera `seguridad` o `denue` y esa parte de la ficha no aparece.

Para usar otro país en 1.0: escribe su `calibracion-trabajo-1`, copia `reglas-1.0.json` y cambia `trabajo.calibracion`; corre `MINS_REGLAS=<versión> node mins/scripts/trabajo.mjs` y `medir-10.mjs`, y vuelve a pasar la puerta (`protocolo.json → reglas_10`).

## Desde 1.1: el archivo de zona, seguridad por zona y medios (formato `calibracion-zona-1`)
Las reglas 1.1 leen un **tercer archivo de país**, `reglas.zona.calibracion` (México: `mins/datos-pais/mx-inegi-2024/calibracion-1.1.json`, generado por `node mins/scripts/calibracion-mx-11.mjs` desde las tablas que escribe `datos/mexico/scripts/zonas_canales.py`). `zona.mjs` no tiene a ningún país fijo. Para usar otro país hace falta una variable de **zona** que venga en las tres encuestas (ingreso, seguridad y medios), para unirlas sin un puente inventado.

| Bloque | Forma | Para qué | En el ejemplo |
|---|---|---|---|
| `zonas`, `nombres_zona` | lista y nombres | las zonas, de la más marginada a la más alta | estrato socioeconómico INEGI (1 bajo … 4 alto) |
| `zona_por_decil` | `{ lugar: { decil: { zona: % } } }` | sortear la zona de cada hogar según su decil de ingreso en su lugar | ENIGH 2024 (`est_socio`) |
| `servicios` | `{ lugar: { zona: { servicio: % } } }` | agua, drenaje, internet y otros servicios de la casa por zona | ENIGH 2024 |
| `casos_raros` | `{ lugar: { pct_decil10_en_zona_baja, pct_decil1_en_zona_alta, pct_hogares_…, n_muestra } }` | medir que los casos raros (rico en zona baja, pobre en zona alta) salen con la frecuencia real | ENIGH 2024 |
| `seguridad_zona` | `{ lugar: { zona: { colonia_insegura, victima, habitos…, confia_policia, confia_mp, … } } }` | la razón zona/lugar que multiplica la colonia, la víctima y los hábitos de 1.0, y la confianza | ENVIPE 2026 |
| `resolucion_zona` | `{ zona: { n_delitos, denuncio, carpeta, nada, resuelto, tramite_mas_4h, … } }` | qué pasa con un delito según la zona (se informa; no entra a la ficha) | ENVIPE 2026 |
| `canales` | `{ lugar: { zona \| "todas": { tramo_edad: { tv, radio, internet, whatsapp, facebook, youtube, tiktok, instagram } } } }` | qué medios usa cada Min por lugar, zona y edad | ENDUTIH 2024 |
| `fuentes_sha256` | `{ archivo: sha256 }` | rastrear cada número | 7 tablas |

**Qué vive en las reglas y no en el archivo:** `mezcla_cuadra` (0.7: cuánto del sorteo de zona comparten los hogares de un barrio; es un supuesto), `campana.canales_anuncio` (en qué medios sale el anuncio; supuesto de cada campaña) y si la zona ajusta los hábitos (`ajusta_habitos`). El ingreso no se cambia por zona: el efecto del vecindario sobre el sueldo se informa, no se aplica.