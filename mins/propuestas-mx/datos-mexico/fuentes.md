# Fuentes de `datos/mexico/`

Todo es **agregado y público**. No hay registros de personas, padrones ni nombres de personas. Los microdatos anónimos de la ENIGH 2024 y de la ENDUTIH 2024, y el archivo por casilla del PREP 2024, se descargan a una carpeta de caché **fuera del repo** (`MX_CACHE` o `%TEMP%/mx-datos`). En git solo quedan los scripts, las tablas resumidas y siete PDF oficiales pequeños. Permiso para usar microdatos anónimos: [internal message] (coordinador, 13-dic-2026).

Fecha de descarga de todo: **13-dic-2026**.

**Licencia INEGI:** «Términos de libre uso de la información del INEGI», https://www.inegi.org.mx/inegi/terminos.html. Permite copiar, distribuir y adaptar, citando la fuente.
**Licencia INE:** datos abiertos del PREP, publicados por el INE para descarga y análisis, sin restricción declarada (ver `LEEME.txt` del zip).

## Descargados por script (no se suben; pesan más de 20 MB o son microdatos)

| Archivo | Fuente | URL | Año del dato | Licencia | Script | Tablas que produce |
|---|---|---|---|---|---|---|
| `iter_00_cpv2020_csv.zip` (37 MB; 150 MB descomprimido) | INEGI, Censo de Población y Vivienda 2020, Principales resultados por localidad (ITER). Versión del 19-may-2022 | https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip | 2020 (15-mar) | INEGI libre uso | `scripts/censo2020_iter.py` | `tablas/censo2020_*.csv` |
| `enigh2024_ns_{concentradohogar,poblacion,trabajos,hogares,viviendas,ingresos,gastoshogar}_csv.zip` (34 MB en total; unos 200 MB descomprimidos) | INEGI, ENIGH 2024, nueva serie, microdatos anónimos | https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/ | 2024 (21-ago a 28-nov) | INEGI libre uso | `scripts/enigh2024.py`, `scripts/genero2024.py` (este último también usa gastoshogar, 54 MB) | `tablas/enigh2024_*.csv`, `tablas/genero2024_*.csv` |
| Descripción de la base de datos ENIGH 2024 (889463924494.pdf, 3 MB) | INEGI | https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/889463924494.pdf | 2024 | INEGI libre uso | (lectura: catálogos de tam_loc, claves de ingreso, ocupación) | — |
| `conjunto_de_datos_endutih_2024_csv.zip` (8.7 MB; 68 MB descomprimido) | INEGI, ENDUTIH 2024, datos abiertos, cifras definitivas (modificado 2-oct-2025) | https://www.inegi.org.mx/contenidos/programas/endutih/2024/datosabiertos/conjunto_de_datos_endutih_2024_csv.zip | 2024 | INEGI libre uso | `scripts/endutih2024.py` | `tablas/endutih2024_*.csv` |
| `20240603_2005_PREP.zip` (47 MB) | INE, Programa de Resultados Electorales Preliminares 2024, corte final 3-jun-2024 20:05 (93.18 % de actas contabilizadas). Datos por casilla, sin datos de personas | https://prep2024.ine.mx/publicacion/nacional/assets/20240603_2005_PREP.zip | 2024 (2-jun) | INE, datos abiertos | `scripts/prep2024.py` | `tablas/prep2024_*.csv` |

**Margen dentro del decil** (`scripts/margen2024.py`): usa solo `enigh2024_ns_concentradohogar_csv.zip` (el mismo de arriba; sha256 en `tablas/margen2024_origen.txt`). Produce `tablas/enigh2024_margen_dentro_de_decil.csv`: por lugar y decil de hogares dentro del lugar (mismos deciles de `enigh2024.py`), el % ponderado de hogares con gasto monetario mayor que el ingreso monetario y los cuantiles ponderados p05 a p95 del margen del hogar, (ingreso monetario − gasto monetario) / ingreso corriente. Comprobación en el script: el % por lugar da 29.28 / 25.59 / 29.78 / 35.08, igual que `enigh2024_ingreso_hogar_por_lugar.csv`. Los Mins lo leen desde `datos/mexico/mins/mx-2024-lugares.json` (`por_lugar[lugar].margen_cuantiles`); la app de campañas usa una copia idéntica en `rastro-app/src/campaign/mx-2024-lugares.json`.

Los sha256 de cada zip y las comprobaciones contra las cifras oficiales están en `tablas/*_origen.txt`.

## Guardados en git (`originales/`, PDF pequeños)

| Archivo | Fuente | URL | Año del dato | sha256 |
|---|---|---|---|---|
| `inegi-enigh2024-comunicado-112-25.pdf` | INEGI, comunicado 112/25 (30-jul-2025) | https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/enigh/ENIGH2024.pdf | 2024 | bbb2cf5acdaf58e624761a2b00a9cb507cb4f31d3e4d008b1e03ebed5c372e16 |
| `inegi-enigh2024-presentacion.pdf` | INEGI, ENIGH 2024, presentación de resultados | https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/doc/enigh2024_ns_presentacion_resultados.pdf | 2024 | 9cb9c927ba236c6be7218644a7a9f190d7024b7156f30cd7e6ed7263da1180ba |
| `inegi-pobreza2024-comunicado-118-25.pdf` | INEGI, Pobreza multidimensional 2024, comunicado 118/25 (13-ago-2025) | https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/pm/pm2025_08.pdf | 2024 | 3205c17132c0ca5e099ba0b8a5893ee8ae0dbe2eed32666f4b5304964cdc1ef3 |
| `coneval-lineas-pobreza-oct2024.pdf` | CONEVAL, Líneas de pobreza por ingresos, octubre 2024 | https://www.coneval.org.mx/Medicion/Documents/Lineas_de_Pobreza_por_Ingresos/Lineas_de_Pobreza_por_Ingresos_oct_2024.pdf | 2024 | 6e164d6f0a64bf4c57dc156c06e6020c667a8b9abbdd8cc60b35a7a2f2e6c585 |
| `inegi-endutih2024-comunicado-57-25.pdf` | INEGI, ENDUTIH 2024, comunicado 57/25 (6-may-2025) | https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/endutih/ENDUTIH_24.pdf | 2024 | e0c61aa10113b1ba15b261633615b9ba2661316729c8a36e237546a723966f81 |

| `inegi-enut2024-comunicado-121-25.pdf` | INEGI, ENUT 2024, comunicado 121/25 (28-ago-2025) | https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/enut/enut2024_CP.pdf | 2024 | 9874c345e9e6e3cd6b015ec48b20159234399c35378c2f85c896d690e09a93c3 |
| `inegi-cstnrhm2023-comunicado-680-24.pdf` | INEGI, Cuenta Satélite del Trabajo No Remunerado de los Hogares 2023, comunicado 680/24 | https://inegi.org.mx/contenidos/saladeprensa/boletines/2024/CSTNRHM/CSTNRHM2023.pdf | 2023 | 0d7d4703783c0c498695592247f5148f6d86261c9e1cabc7b38a685f76047737 |

## Estudios y cifras de género citados (sin descarga de datos; ver `mins/investigacion-mexico/REPORTE-genero-dinero.md`)

| Fuente | URL | Año del dato | Uso |
|---|---|---|---|
| Aguilar-Gómez, Arceo-Gómez y De la Cruz Toledo, *Inside the black box of child penalties* (NBER SI 2020) | https://conference.nber.org/confer/2020/SI2020/GE/ToledoPaper.pdf | ENOE 2005-2015 | Efecto causal de la maternidad (−28 % empleo, −33 % ingreso laboral; +11 % padres), cifras vía CEEY: https://ceey.org.mx/castiga-el-mercado-laboral-a-las-mujeres-en-mexico |
| *Motherhood and flexible jobs: Evidence from Latin American countries*, World Development (2023) | https://www.sciencedirect.com/science/article/pii/S0305750X23000438 | 18 países | Paso a empleos flexibles e informales tras la maternidad |
| ENOE, 4.º trimestre 2025 (participación: 46 % mujeres y 75 % hombres) | https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/enoe/enoe2026_02.pdf (cifras por sexo vía https://zetatijuana.com/2026/02/inegi-reporta-61-3-millones-de-poblacion-economicamente-activa-durante-cuarto-trimestre-de-2025) | 2025 | Contexto |
| Trabajadoras del hogar (2.3 millones en el 2.º trimestre de 2025, ENOE) | https://www.eleconomista.com.mx/capital-humano/segundo-trimestre-2025-personas-ocuparon-trabajo-domestico-remunerado-20250826-774445.html | 2025 | Contexto (prensa con datos de la ENOE) |

## Cifras tomadas de publicaciones (sin descarga de datos; `tablas/riqueza_publicada.csv`)

Cada fila del CSV trae su fuente, URL y año. Resumen:

| Fuente | URL | Año | Licencia o uso | Confianza |
|---|---|---|---|---|
| World Inequality Report 2026 (WID), ficha de México, pág. 179 (PDF de 20 MB leído, no guardado) | https://wir2026.wid.world/www-site/uploads/2026/09/World_Inequality_Report_2026.pdf | 2024 | CC BY (WID) | Media: modelo que combina encuestas, cuentas nacionales y listas de ricos. México tiene «índice de transparencia» de 8.5/20 |
| M. del Castillo Negrete, *La distribución del ingreso y la riqueza*, CEPAL LC/TS.2023/44 | https://mexico.un.org/sites/default/files/2023-04/S2300345_es.pdf | 2019 | Naciones Unidas, cita permitida | Media: encuesta de hogares (ENFIH, de INEGI y Banxico) ajustada a cuentas nacionales |
| UBS Global Wealth Report 2025 (el PDF devolvió 403; cifras tomadas de prensa) | https://www.jornada.com.mx/2025/06/19/economia/016n1eco | 2024 | Cita de prensa | Baja: fuente secundaria, metodología de banco privado |
| UBS Global Wealth Databook 2023 (cifras vía un sitio terciario) | https://myfinancetools.io/insights/mexico/wealth/median-wealth | 2022 | Cita | **Muy baja**: terciaria, pendiente de verificar contra el Databook |
| Forbes 2025 (vía La Jornada) | https://www.jornada.com.mx/noticia/2025/04/01/economia/fortuna-de-los-22-empresarios-mas-poderosos-de-mexico-suma-1651-mil-mdd-forbes | 2025 | Cita de prensa | Baja: valoración de mercado de fortunas, no datos fiscales |
| INPC de agosto de 2024 = 136.013 (base 2.ª quincena de julio 2018 = 100), DOF 23-sep-2024 | https://dof.gob.mx/2024/INEGI/INEGI_230924.pdf | 2024 | DOF, público | Alta |
| INPC de noviembre de 2026 = 148.176 (ya en `mins/datos-pais/mx-inegi-inpc/`) | https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/inpc/inpc_2q2026_12.pdf | 2026 | INEGI libre uso | Alta |

## Archivos derivados (sin fuente propia)

`cuotas/` y `dashboard/` no tienen fuente nueva: los calculan `scripts/cuotas_mins.py` y `scripts/mezclas_dashboard.py` solo con `tablas/`, y heredan las fuentes de esas tablas (Censo 2020, ENIGH 2024, ENDUTIH 2024 y PREP 2024). La copia de la app, `rastro-app/web/mx-indicadores-lugar.json`, es idéntica a `dashboard/indicadores_por_lugar.json`.

## Fuentes consultadas y no usadas (y por qué)

- **Cómputos distritales 2024 del INE** (cifra oficial final): el sitio carga la descarga con JavaScript y no se obtuvo un enlace directo. Se usó el PREP (93 % de actas). La diferencia con el cómputo es menor de 1 punto (Sheinbaum: PREP 59.3 %, cómputo 59.8 %).
- **Lista nominal por edad y sexo del INE:** existe en datos abiertos (https://www.ine.mx/datos-rangos-edad-entidad-origen-y-sexo-del-padron-electoral-y-lista-nominal-2025), pero no se descargó: el Censo da la misma estructura de edad y sexo con tamaño de localidad, y la lista nominal no lo trae.
- **ENOE** (empleo e informalidad trimestral): la ENIGH 2024 ya da ocupación por tamaño de localidad con ingreso en la misma base. La ENOE queda como mejora (informalidad más fina y más reciente).
- **ENUT** (uso del tiempo): no se descargó; la ENIGH 2024 trae un módulo corto de uso del tiempo (`hor_1` a `hor_8`) que basta para calibrar el rol de cuidado.
- **CONAPO, proyecciones:** no se usaron; para 2024 a 2026 la estructura por edad cambia poco frente al Censo 2020 (ver REPORTE-238, datos débiles).
- **ENCCA 2023 del IFT** (consumo de TV y radio): solo se leyó el comunicado (75 % ve TV abierta, 2.5 horas al día; 54 % plataformas por internet, 3 horas). No hay tabla por tamaño de lugar en el comunicado. Fuente: https://www.ift.org.mx/sites/default/files/comunicacion-y-medios/comunicados-ift/comunicado113ift1.pdf
