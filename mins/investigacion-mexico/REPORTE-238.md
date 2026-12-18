# REPORTE-238 · Datos de México para calibrar a los Mins

**Pedido de Alan (item 238, vía the coordinator):**
- Reunir datos públicos de México para que la población de los Mins sea realista: edad, sexo, hogares, ocupación, ingreso y riqueza (incluidos los más ricos), escolaridad, pobreza, uso de medios y redes, y preferencia política.
- Ver cómo cambia todo esto entre la Ciudad de México, una ciudad grande, una ciudad chica y el campo.
- Decir qué se puede simular con 10,000 Mins y qué cambiaría en los genotipos y fenotipos.

**Qué hice:**
- Bajé cuatro fuentes oficiales y las resumí con scripts que se pueden volver a correr: Censo 2020 por localidad, ENIGH 2024 (microdatos anónimos), ENDUTIH 2024 y PREP 2024.
- Agregué las cifras de riqueza publicadas por el WID, la CEPAL, UBS y Forbes.
- Cada script compara su resultado con la cifra oficial y se detiene si no cuadra.
- Las tablas están en `datos/mexico/tablas/`, las cuotas para 10,000 Mins en `datos/mexico/cuotas/` y las fuentes en `datos/mexico/fuentes.md`.
- **No cambié las reglas ni el harness.** Las propuestas de la §6 no están aplicadas.

Leyenda: **[dato]** = lo que dice la fuente; **[interpreto]** = mi lectura; **[propongo]** = cambio sugerido, sin aplicar.

---

## 1. Los cuatro lugares

| Lugar | Definición | Población 2020 | % del país | Adultos 18+ | Mins si fuera proporcional (de 10,000 de 18 a 74 años) |
|---|---|---:|---:|---:|---:|
| Ciudad de México | entidad 09 (16 alcaldías) | 9.2 M | 7.3 | 7.2 M | 813 |
| Ciudad grande | localidad de 100,000 hab. o más (130 ciudades, fuera de la CDMX) | 52.2 M | 41.4 | 37.5 M | 4,317 |
| Ciudad chica | localidad de 2,500 a 99,999 hab. | 37.7 M | 29.9 | 25.5 M | 2,936 |
| Rural | localidad de menos de 2,500 hab. (184,644 localidades) | 26.9 M | 21.4 | 17.3 M | 1,934 |

[dato] Censo 2020, ITER. Las sumas cuadran con el total nacional: 126,014,024 personas.

[interpreto] Se usa el tamaño de la **localidad**, no la zona metropolitana. Por eso Ecatepec o Nezahualcóyotl cuentan como «ciudad grande» aparte de la CDMX, aunque en la vida diaria formen parte de la misma mancha urbana. Es la única definición que comparten el Censo, la ENIGH y la ENDUTIH. El INE solo distingue casilla urbana o no urbana.

---

## 2. Cómo se distribuye la población, variable por variable

Tablas completas en `datos/mexico/tablas/`. Aquí van las cifras que más mueven a un Min.

### 2.1 Edad y sexo (Censo 2020: `censo2020_edad_sexo_por_lugar.csv`)
| | CDMX | Ciudad grande | Ciudad chica | Rural | País |
|---|---:|---:|---:|---:|---:|
| % de 0 a 14 años | 18.0 | 23.0 | 26.8 | 29.8 | 25.2 |
| % de 60 años o más | 16.2 | 11.9 | 10.9 | 12.3 | 12.0 |
| % de mujeres | 52.2 | 51.3 | 51.4 | 50.7 | 51.3 |

- [dato] Entre los adultos de 18 a 74 años del país, el 30 % tiene de 18 a 29, el 57 % de 30 a 59 y el 13 % de 60 a 74.
- [dato] La CDMX es la más vieja; el campo tiene más niños.
- [dato] A partir de los 60 años, la proporción de mujeres sube: en la CDMX, 65 % de las personas de 85 o más son mujeres.
- [interpreto] **Los Mins de hoy sortean la edad uniforme entre 18 y 75.** Dan 20 % de 18-29, 52 % de 30-59 y **28 % de 60 o más: el doble de lo real.**

### 2.2 Hogares (ENIGH 2024: `enigh2024_tamano_hogar_por_lugar.csv` y `_clase_hogar_`)
| | CDMX | Ciudad grande | Ciudad chica | Rural | País |
|---|---:|---:|---:|---:|---:|
| Personas por hogar | 3.0 | 3.2 | 3.5 | 3.6 | 3.35 |
| % de hogares de 1 persona | 20.0 | 14.6 | 12.5 | 11.2 | 13.7 |
| % de hogares de 5 o más | 17.3 | 19.7 | 24.3 | 27.1 | 22.4 |
| % de hogares ampliados (con otros parientes) | 26.5 | 23.2 | 24.1 | 24.6 | 24.0 |
| % con jefa de hogar | 43.2 | 35.4 | 32.4 | 27.6 | 33.5 |

- [dato] El promedio de 3.35 cuadra con el INEGI.
- [interpreto] Los hogares de los Mins (0.5) tienen como máximo 4 personas: **41 % son de 4 personas, cuando en el país son 21 %, y no hay hogares de 5 o más** (22 % en el país; 27 % en el campo).

### 2.3 Escolaridad (adultos; ENIGH 2024: `enigh2024_adultos_escolaridad_por_lugar.csv`)
| % de adultos | CDMX | Ciudad grande | Ciudad chica | Rural | País |
|---|---:|---:|---:|---:|---:|
| Sin escolaridad o con primaria incompleta | 4.5 | 7.5 | 13.2 | 26.8 | 12.8 |
| Secundaria como máximo | 23.8 | 26.9 | 29.1 | 29.9 | 27.9 |
| Licenciatura | 32.4 | 27.7 | 18.4 | 7.4 | 21.2 |
| Posgrado | 5.0 | 3.0 | 1.4 | 0.5 | 2.2 |

[dato] El Censo da lo mismo: 11.5 años de escuela en promedio en la CDMX y 7.3 en el campo. El ingreso por persona con posgrado es 5.9 veces el de quien tiene primaria (lámina 17 de la presentación de la ENIGH).

### 2.4 Ocupación (adultos; ENIGH 2024: `enigh2024_ocupacion_por_tramo_mins.csv` y `_ocupacion_edad_sexo_`)
Las columnas son los tramos de edad que ya usan los Mins.

| % | 18-24 país | 18-24 Mins 0.5 | 25-59 país | 25-59 Mins | 60-66 país | 60-66 Mins | 67+ país | 67+ Mins |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Empleado (con jefe) | 52.6 | 29 | 60.5 | 62 | 28.5 | 34 | 10.0 | 0 |
| Por su cuenta o patrón | 3.7 | 6 | 16.1 | 18 | 21.5 | 16 | 15.1 | 10 |
| Estudia | 22.8 | **54** | 0.7 | 0 | 0.2 | 0 | 0.3 | 0 |
| Hogar | 13.6 | **0** | 17.5 | 12 | 26.4 | 11 | 31.5 | 9 |
| Busca trabajo | 4.7 | 10 | 1.8 | **9** | 0.8 | 0 | 0.6 | 0 |
| Jubilado o pensionado | — | — | 0.9 | 0 | 17.3 | 39 | **27.3** | **81** |
| Con limitación u otra situación | 2.4 | 0 | 2.3 | 0 | 5.1 | 0 | 15.1 | 0 |

Por lugar:
- [dato] En el grupo de 25 a 59 años, el empleo con jefe baja de 66 % en la CDMX a 48 % en el campo. En el campo hay más gente que trabaja por su cuenta o es patrón (26 %).
- [dato] Entre los 18 y 24 años estudia el 44 % en la CDMX y el 10 % en el campo.
- [dato] Entre los mayores de 67, recibe pensión el 45 % en la CDMX y el 7 % en el campo.

Por sexo, entre los 25 y 59 años:
- [dato] Se dedica al hogar el 32 % de las mujeres y el 0.8 % de los hombres. Tiene empleo con jefe el 48 % de las mujeres y el 74 % de los hombres.

Formalidad:
- [dato] De quienes trabajan, el 40 % tiene servicio médico por su trabajo (formal): 52 % en la CDMX, 54 % en ciudad grande, 36 % en ciudad chica y 16 % en el campo.

[interpreto] Las tablas de ocupación de los Mins se alejan de los datos en cuatro puntos:
- Ponen a estudiar a demasiados jóvenes.
- Ponen a buscar trabajo a demasiados adultos.
- Jubilan a casi todos los mayores.
- No tienen a nadie dedicado al hogar entre los 18 y 24 años.

### 2.5 Uso del tiempo (adultos; ENIGH 2024: `enigh2024_uso_tiempo_adultos.csv`, horas por semana)
| | Trabajo pagado | Trabajo no pagado (cuidar y quehacer) | Total |
|---|---:|---:|---:|
| Hombre con empleo | 46.4 | 7.4 | 53.8 |
| Mujer con empleo | 38.6 | 21.0 | 59.6 |
| Mujer dedicada al hogar | 0.6 | 39.5 | 40.1 |
| Hombre dedicado al hogar | 1.2 | 19.3 | 20.5 |

- [dato] En el campo, una mujer dedica en promedio 33 horas a la semana al trabajo no pagado; en la CDMX, 21.
- [interpreto] Esto **matiza el supuesto de Alan** («quien cuida tiene +0.15 de tiempo») y la advertencia del revisor:
  - Una mujer dedicada al hogar trabaja unas 40 horas a la semana en total; una mujer con empleo, unas 60. Frente a quien tiene empleo, el signo de Alan se sostiene: quien cuida a tiempo completo tiene más tiempo.
  - Pero una mujer con empleo suma 21 horas de trabajo no pagado a sus 39 pagadas (un hombre con empleo, 7). Quien trabaja **y** cuida tiene menos tiempo, no más.

### 2.6 Ingreso (ENIGH 2024, pesos de 2024 al mes por hogar: `enigh2024_ingreso_hogar_por_lugar.csv`)
| | CDMX | Ciudad grande | Ciudad chica | Rural | País |
|---|---:|---:|---:|---:|---:|
| Ingreso corriente medio | 36,895 | 30,884 | 22,910 | 15,992 | 25,955 |
| Mediana | 27,289 | 24,144 | 18,174 | 12,327 | 19,739 |
| Percentil 10 | 11,495 | 10,818 | 7,958 | 5,027 | 7,880 |
| Percentil 90 | 69,705 | 55,270 | 41,135 | 29,967 | 48,603 |
| Mediana por persona | 7,978 | 7,152 | 4,963 | 3,439 | 5,532 |
| Gasto monetario medio | 22,128 | 18,462 | 14,451 | 10,277 | 15,891 |
| % del ingreso de programas de gobierno | 2.8 | 2.5 | 3.3 | 6.3 | 3.2 |
| % del ingreso que es renta imputada de la vivienda propia | 16.3 | 11.9 | 10.0 | 9.9 | 11.6 |
| % de hogares con remesas | 0.6 | 1.8 | 3.7 | 9.9 | 3.9 |
| Gini de hogares | 0.40 | 0.37 | 0.37 | 0.39 | 0.40 |

[dato] Comprobación: la media trimestral nacional da 77,864, igual que el comunicado 112/25.

**Qué parte de cada lugar cae en cada decil del país** (`enigh2024_deciles_nacionales_por_lugar.csv`):
- En el campo, el 25 % de los hogares está en el decil I y solo el 2.7 % en el X.
- En la CDMX, el 22 % de los hogares está en el decil X.
- [interpreto] El lugar es el mejor predictor sencillo del decil. Un Min rural casi nunca es del decil X; uno de la CDMX lo es una vez de cada cinco.

**Margen (lo que sobra) por decil dentro de cada lugar** (`enigh2024_deciles_dentro_de_lugar.csv`):
- [dato] Si al ingreso se le quita lo que no es dinero en mano (renta imputada y regalos en especie), el gasto supera al ingreso en los deciles I y II de todos los lugares: en el decil I rural, el margen es de −79 %. En el decil X, el margen va de 36 % a 45 %.
- [dato] El 29 % de los hogares gasta más dinero del que recibe en efectivo: 35 % en el campo.
- [interpreto] El piso de 2 % de margen de las reglas 0.5 oculta a uno de cada tres hogares que viven endeudados o se desahorran.

**Ingreso de cada persona** (`enigh2024_ingreso_individual_por_lugar.csv`):
- [dato] Tienen algún ingreso el 92 % de los hombres adultos y el 73 % de las mujeres.
- [dato] La mediana del ingreso propio es de 9,457 pesos al mes para los hombres que reciben ingreso y de 6,114 para las mujeres.
- [dato] Comprobación: el ingreso trimestral medio por perceptor da 30,460; el INEGI publica 30,160.

### 2.7 Pobreza
- [dato] **Oficial** (INEGI, comunicado 118/25, 2024): pobreza multidimensional 29.6 %, extrema 5.3 %. Ingreso debajo de la línea de pobreza: 35.4 %. Pobreza en el campo: 45.8 %; en la ciudad: 25.0 %.
- [dato] **Mi aproximación por lugar** (solo ingreso, líneas de octubre de 2024: `enigh2024_pobreza_ingreso_aprox_por_lugar.csv`). Da 36.3 % nacional contra 35.4 % oficial (0.9 puntos de más):

| % de personas | CDMX | Ciudad grande | Ciudad chica | Rural |
|---|---:|---:|---:|---:|
| Debajo de la línea de pobreza por ingreso | 26.3 | 24.7 | 45.6 | 48.2 |
| Debajo de la línea de pobreza extrema | 4.6 | 3.8 | 11.2 | 18.9 |

[interpreto] La ciudad chica se parece más al campo que a la ciudad grande.

### 2.8 Bienes y vivienda (ENIGH 2024: `enigh2024_vivienda_bienes_por_lugar.csv` y `_bienes_por_decil_nacional`)
| % de hogares | CDMX | Ciudad grande | Ciudad chica | Rural |
|---|---:|---:|---:|---:|
| Vivienda propia pagada | 54 | 49 | 60 | 81 |
| Rentada | 22 | 21 | 15 | 4 |
| Auto o camioneta | 46 | 56 | 45 | 38 |
| Tarjeta de crédito | 46 | 43 | 30 | 16 |
| Computadora o tableta | 60 | 49 | 34 | 15 |
| Internet en casa | 86 | 82 | 68 | 46 |

[dato] Del decil I al X, el auto pasa de 16 % a 88 %, la tarjeta de crédito de 8 % a 74 % y la computadora de 7 % a 81 %. La vivienda propia casi no cambia con el decil (57 % a 68 %): es el patrimonio de casi todos, incluidos los pobres.

### 2.9 Medios y redes (ENDUTIH 2024, adultos: `endutih2024_internet_redes_por_lugar_edad.csv` y `_por_estrato`)
| % de adultos | CDMX | Ciudad grande | Ciudad chica | Rural | País |
|---|---:|---:|---:|---:|---:|
| Usa internet | 87 | 88 | 83 | 67 | 82 |
| Horas al día (entre usuarios) | 5.5 | 5.3 | 4.2 | 3.2 | 4.6 |
| WhatsApp | 76 | 78 | 74 | 59 | 73 |
| Facebook | 63 | 72 | 68 | 51 | 66 |
| Instagram | 34 | 34 | 26 | 14 | 27 |
| TikTok | 18 | 23 | 19 | 14 | 19 |
| YouTube (declarado como red) | 20 | 34 | 25 | 20 | 27 |
| X | 14 | 9 | 6 | 3 | 7 |

Por edad:
- [dato] Usa internet el 97 % de las personas de 18 a 24 años y el 41 % de las de 65 o más (19 % en el campo).
- [dato] Las horas al día van de 5.7 (18-24) a 2.8 (65+).

Comprobación:
- [dato] El 83.2 % de las personas de 6 años o más usa internet; el comunicado 57/25 publica 83.1 %.

**Prueba del supuesto «menos dinero → más tiempo en redes» (reglas 0.5, §exposición).** Adultos del país, por estrato socioeconómico de la vivienda:

| Estrato | % usa internet | Horas al día entre usuarios | Horas al día por persona (todas) |
|---|---:|---:|---:|
| Bajo | 66 | 3.1 | 2.1 |
| Medio bajo | 81 | 4.2 | 3.4 |
| Medio alto | 88 | 5.3 | 4.7 |
| Alto | 94 | 6.1 | 5.8 |

- [dato] La relación se mantiene dentro de cada grupo de edad: entre los 18 y 29 años, 3.3 horas por persona en el estrato bajo y 7.3 en el alto.
- [interpreto] **Los datos van en contra del supuesto:**
  - A menos dinero, menos internet y menos horas, no más.
  - Puede ser cierto para quien ya tiene un celular con datos y tiempo libre, pero no para la población.
  - La TV abierta (75 % la ve, unas 2.5 horas al día, según la ENCCA 2023 del IFT) puede ser el canal que sí llega más a los hogares pobres, pero no tengo ese dato por estrato.

### 2.10 Preferencia política (PREP 2024, Presidencia: `prep2024_presidencia_por_lugar.csv` y `_por_entidad`)
| % de votos | CDMX | Resto urbano | Resto no urbano | País |
|---|---:|---:|---:|---:|
| Sheinbaum (Morena, PT, PVEM) | 55.1 | 57.6 | 64.0 | 59.3 |
| Gálvez (PAN, PRI, PRD) | 34.5 | 28.9 | 23.1 | 27.8 |
| Máynez (MC) | 8.4 | 11.2 | 9.5 | 10.4 |
| Participación | 69.4 | 59.1 | 59.3 | 60.0 |

Comprobación:
- [dato] El PREP contó el 93 % de las actas. Da 59.3 % para Sheinbaum, contra 59.8 % del cómputo oficial.

Por entidad:
- [dato] El voto por Sheinbaum va de 42 % en Aguascalientes a 80 % en Tabasco.
- [dato] MC pasa de 17 % en Jalisco y 18 % en Nuevo León.

Por sección electoral:
- [dato] El voto por Sheinbaum cambia mucho de una sección a otra: en la CDMX va de 31 % (percentil 10) a 71 % (percentil 90); en las secciones no urbanas, de 42 % a 85 % (`prep2024_dispersion_seccion_sheinbaum.csv`).

Lo que este dato no permite:
- [interpreto] Es voto de casillas, no de personas. No se puede decir «los pobres votan X» con estos datos: sería una falacia ecológica.
- [interpreto] Sirve para darle a cada barrio de Mins una inclinación distinta, no para asignarla por ingreso.

---

## 3. Cómo se distribuye la riqueza, y qué tan confiable es el dato de los más ricos

`datos/mexico/tablas/riqueza_publicada.csv` (cada fila trae su fuente).

### Riqueza (patrimonio neto)
| Grupo | % de la riqueza total | Fuente |
|---|---:|---|
| 50 % de abajo | **2.3** | WID, World Inequality Report 2026, 2024 |
| 40 % de en medio | 27.1 | WID 2026 |
| 10 % de arriba | **70.6** | WID 2026 |
| 1 % de arriba | **38.0** | WID 2026 |
| 1 % de los hogares | 41.2 | CEPAL (del Castillo Negrete, 2023), datos de 2019 |
| 1 % de los hogares, solo activos financieros | 87.9 | CEPAL 2023 |

- [dato] Las dos fuentes, con métodos distintos, coinciden: el 1 % más rico tiene alrededor de 40 % de la riqueza.
- [dato] Según UBS, unos 399 mil adultos (0.4 %) tienen más de un millón de dólares. Según Forbes 2025, 22 personas tienen más de mil millones de dólares, con 167 mil millones en total.

### Ingreso: lo que capta la encuesta y lo que no
| | ENIGH 2024 (hogares, ingreso corriente) | WID 2026 (personas, antes de impuestos, ajustado a cuentas nacionales) |
|---|---:|---:|
| 10 % de arriba | 30.3 % | 59.1 % |
| 1 % de arriba | 7.3 % | 25.6 % |
| 50 % de abajo | 23.3 % | 7.7 % |

### Qué tan confiable es
- **[dato] La ENIGH no capta a los ricos.** El ingreso total que suma la ENIGH es la tercera parte del ingreso de los hogares en las cuentas nacionales (factor de 2.86 en 2020, según la CEPAL).
  - La diferencia se concentra arriba: los muy ricos no entran en la muestra o declaran de menos.
  - El percentil 99 de la ENIGH es de 114,500 pesos al mes por hogar. Es un hogar acomodado, no uno rico.
- **[interpreto] Confianza por tramo:**
  - Del decil I al VIII: alta.
  - Decil IX: buena.
  - Decil X: media para su piso y baja para su forma.
  - 1 % de arriba: baja en la ENIGH. Para ese tramo, el WID y la CEPAL son mejores, pero son **modelos**: el WID le da a México 8.5 de 20 en transparencia, porque el SAT no publica datos fiscales por tramo como otros países.
  - Las cifras de UBS y Forbes valen como orden de magnitud y nada más.
- **[interpreto] Forma de la cola alta:**
  - Si el 10 % tiene el 70.6 % de la riqueza y el 1 % tiene el 38 %, la cola sigue una ley de Pareto con α ≈ 1.37.
  - En ingreso, con las cifras del WID, α ≈ 1.57. Con las de la ENIGH, α ≈ 2.6: demasiado plana, porque le faltan los ricos.
  - Un α menor significa una cola más pesada: unos pocos concentran mucho.
- **Lo que no hay:**
  - Ningún dato público reparte la riqueza por tamaño de lugar.
  - La mejor fuente sería la **ENFIH 2019** (Encuesta Nacional de Finanzas de los Hogares, de INEGI y Banxico), que tiene microdatos públicos y es la base de la CEPAL. No la descargué: queda como siguiente paso (§7).

---

## 4. Qué se puede simular con 10,000 Mins

[dato] Cada Min de un país a escala representa a unos **8,700 adultos**. En la CDMX sola, a unos **720**.

Cuotas calculadas por `scripts/cuotas_mins.py` (determinista, sin azar), en `datos/mexico/cuotas/`.

### A. País proporcional (`pais_proporcional_*`)
- **Reparto:** 813 Mins en la CDMX, 4,317 en ciudades grandes, 2,936 en ciudades chicas y 1,934 en el campo.
- **Error en una proporción de 50 % (IC95):**
  - ±3.4 puntos en la CDMX.
  - ±1.5 en ciudades grandes.
  - Rural: ±2.2.
- **Deciles del país:**
  - Hay 975 Mins en el decil I (485 de ellos rurales) y 1,017 en el X (601 en ciudades grandes, 177 en la CDMX y solo 52 rurales).
- **Sirve para:** resultados nacionales.

### B. País con 2,500 por lugar (`pais_por_lugar_*`) **[recomendado para comparar lugares]**
- **Reparto:** 2,500 Mins en cada lugar. Cada Min lleva un peso para volver a la proporción del país: 0.33 en la CDMX, 1.73 en ciudad grande, 1.17 en ciudad chica y 0.77 en el campo.
- **Error:** ±2.0 puntos en todos los lugares.
- **Costo:** pierde poca precisión nacional y gana el poder de comparar la CDMX con el campo.

### C. Ciudad de México sola (`cdmx_*`)
- **Reparto:** 10,000 Mins repartidos por alcaldía, según sus adultos.
  - Hay 1,930 en Iztapalapa, 519 en Benito Juárez y 151 en Milpa Alta.
- **Edad y sexo:** los de la CDMX.
- **Ingreso:** los deciles **propios** de la CDMX (`cdmx_deciles_propios.csv`, 1,000 Mins por decil). El decil I de la CDMX gana 8,270 pesos al mes por hogar; el X, 112,962.
- **Diferencias entre alcaldías (Censo):**
  - Escolaridad promedio: 14.6 años en Benito Juárez y 10.0 en Milpa Alta.
  - Seguro médico privado: 16 % de la población en Benito Juárez y 0.9 % en Milpa Alta.
  - Esto basta para darle a cada barrio de Mins su perfil.
- **Límite:** la ENIGH tiene 2,576 hogares de la CDMX. Sirve para los deciles, pero no para cruzar alcaldía con decil.

### Lo que no se puede a esta escala
- **1 % más rico:** son 100 Mins. Alcanza para ver cómo reaccionan como grupo, pero no para ver diferencias entre ellos.
- **0.1 % más rico:** son 10 Mins, y 40 si se cuenta a los millonarios en dólares. Son anécdotas, no estadística.
- **Los 22 multimillonarios de Forbes:** valen 0.002 Mins. No se simulan como personas.
  - [propongo] Si importan, que entren como **actores** del mundo, con un peso fuera de proporción, no como Mins sorteados.
- **Grupos pequeños:** los mayores de 65 que usan internet en el campo son unos 48 Mins. Las mujeres jóvenes de la CDMX dedicadas al hogar son menos de 20. Cualquier lectura de esos grupos tiene un error de ±10 a 20 puntos.
- **Regla práctica:** un grupo necesita unos **400 Mins** para tener ±5 puntos de error, y unos **100** para ±10.

---

## 5. Lo que ya está bien en los Mins (no tocar)

- [interpreto] La proporción de hogares de una persona se parece a la de la ENIGH: 15.5 % en los Mins y 13.7 % en el país (20 % en la CDMX).
- [interpreto] La calibración del ingreso por decil (reglas 0.4 y 0.5) ya usa la ENIGH correctamente. Solo hay que pasarla a 2024 y abrirla por lugar.

## 6. Qué cambiaría en los genotipos y fenotipos [propongo, no aplicado]

Ordenado por efecto esperado. Ninguno cambia reglas, harness ni `rastro-app` hasta que Alan lo decida.

| # | Cambio | Capa | Tabla que lo alimenta | Por qué |
|---|---|---|---|---|
| 1 | **Gen nuevo `lugar`** (cdmx, ciudad grande, ciudad chica, rural), con clave propia `vida.lugar` y la cuota del escenario A, B o C | genotipo | `cuotas/*` | Todo lo demás depende de él. Cambia el decil, la escolaridad, el internet y la pensión más que cualquier rasgo |
| 2 | **Peso por Min según su edad** para corregir el 28 % de mayores de 60 (real: 13 %). La edad viene de `minProfile` en rastro-app y no se toca. Opción mejor: generar un mundo más grande y escoger 10,000 con la pirámide del Censo | genotipo (selección) | `censo2020_edad_sexo_por_lugar.csv` | Hoy hay el doble de Mins mayores |
| 3 | **Sexo por edad y lugar** (en vez de p_mujer = 0.51 fijo): 55 % de mujeres entre los 60 y 64 en la CDMX, 65 % en los 85+ | genotipo | ídem | Pequeño, pero gratis |
| 4 | **Ocupación por lugar × tramo** (y por sexo si Alan lo decide; ver nota). Agregar `patron` y `limitacion`; bajar `estudia` en 18-24 (54 → 23 %) y `sin_empleo` en 25-59 (9 → 2 %); subir `hogar` en 18-24 (0 → 14 %); bajar `retiro` en 67+ (81 → 27 %, y 7 % en el campo) | genotipo | `enigh2024_ocupacion_*` | Las tablas actuales son de arranque y se alejan mucho de los datos |
| 5 | **Ingreso con la ENIGH 2024 por lugar.** Nuevo `datos-pais` con deciles 2024 en pesos de nov-2026 (factor 148.176 / 136.013 = 1.0894): 6,099; 10,276; 13,380; 16,430; 19,722; 23,459; 28,126; 34,604; 44,925; 85,736 al mes por hogar. Y uno por lugar (`enigh2024_deciles_dentro_de_lugar.csv`) | fenotipo (calibración) | ídem | La ENIGH 2022 llevada a 2026 da entre 7 % y 13 % menos en todos los deciles: el ingreso real subió más que la inflación |
| 6 | **Margen con ingreso monetario** (sin renta imputada) y con margen negativo permitido en los deciles I y II, en lugar del piso de 2 % | fenotipo | `margen_sobre_monetario` | El 29 % de los hogares gasta más de lo que recibe en efectivo; hoy ninguno de los Mins |
| 7 | **Patrimonio** (gen nuevo), con tres piezas: (a) vivienda propia, sorteada por decil y lugar (81 % en el campo); (b) auto y tarjeta de crédito por decil; (c) cola de Pareto con α ≈ 1.4 en el decil X para la riqueza financiera | genotipo | `enigh2024_bienes_*` y `riqueza_publicada.csv` | Da un «colchón» que hoy no existe: a igual ingreso, quien tiene casa y tarjeta aguanta más riesgo. Puede entrar en `teme_riesgo` y en el candado de pago |
| 8 | **Hogares de 5 o más** (`hogar.tamano_max` de 4 a 7 u 8) y hogares ampliados | genotipo (hogar) | `enigh2024_tamano_hogar_*` y `_clase_hogar_` | Hoy hay 41 % de hogares de 4; en el país, 21 %, y 22 % de 5 o más |
| 9 | **Escolaridad** (gen nuevo) por lugar y edad. Afecta al ingreso (tabla por escolaridad) y al uso de internet | genotipo | `enigh2024_adultos_escolaridad_*` | Explica parte del ingreso y de la exposición que hoy se reparten al azar |
| 10 | **Exposición con datos:** que el uso de internet y las horas salgan de la ENDUTIH por edad × estrato × lugar. Que Alan revise el supuesto `sin_dinero = 0.5`, porque los datos dan el signo contrario (§2.9). Si quiere conservar la idea, una opción es aplicarla solo a quienes ya usan internet, o usar la TV abierta como canal para los hogares sin internet | fenotipo | `endutih2024_*` | Hoy los Mins pobres ven más mensajes; en México ven menos por internet |
| 11 | **Cuidar con dos efectos:** el supuesto de Alan (+tiempo) vale para quien cuida a tiempo completo, frente a quien trabaja por sueldo (40 contra 60 horas a la semana). Para quien tiene empleo **y** cuida, el efecto es −tiempo (unas 14 horas más que un hombre con empleo) | fenotipo | `enigh2024_uso_tiempo_adultos.csv` | Resuelve el desacuerdo entre Alan y el revisor con datos |
| 12 | **Cobertura de salud por formalidad y lugar** (en vez de empleo = 0.7): 52 % en la CDMX y 16 % en el campo; afiliación pública (IMSS-Bienestar) de 56 % en el campo | fenotipo (salud) | `censo2020_indicadores_*` y `enigh2024_adultos_resumen_*` | El 0.7 actual es el doble de la formalidad real |
| 13 | **Inclinación política** (opcional, solo para campañas políticas): por sección o barrio, sorteada de la dispersión del PREP por lugar y entidad. Nunca por ingreso | genotipo (barrio) | `prep2024_*` | Evita la falacia ecológica y da barrios distintos |

**Nota sobre el sexo (decisión de Alan).**
- [dato] Hoy los roles se sortean sin leer el sexo, por decisión de Alan.
- [dato] La ENIGH muestra que la ocupación «hogar» es casi solo femenina (32 % contra 0.8 %), igual que la brecha de ingreso (6,114 contra 9,457 de mediana).
- [propongo] Alan puede escoger entre tres opciones:
  - (a) Seguir sin leer el sexo y aceptar que los Mins no reproducen esa brecha.
  - (b) Usar las tablas por sexo para que la reproduzcan.
  - (c) Correr las dos versiones y comparar.
  - No elijo.

**Cómo entraría sin romper lo que existe.**
- [propongo] Cada cambio sería una variable con su sorteo `vida.*` propio, como se hizo en 0.3. La regla de «una sola cosa por ciclo» del otro bucle se respeta si se aplican de a uno.
- [propongo] El orden sugerido es 1 → 5 → 4 → 2 → 6 → 10; los demás después.

## 7. Qué datos faltan o son débiles

| Tema | Problema | Qué haría |
|---|---|---|
| Riqueza por persona y por lugar | No hay tablas públicas; WID y CEPAL son modelos nacionales | Bajar la **ENFIH 2019** (INEGI y Banxico, microdatos públicos) y repetir el resumen por tamaño de localidad |
| 1 % más rico | La ENIGH no lo capta (factor de 2.86 contra cuentas nacionales); no hay datos fiscales públicos por tramo | Usar la cola de Pareto del WID (α ≈ 1.4 en riqueza, 1.6 en ingreso) y decir siempre que es un modelo |
| UBS (mediana, % de adultos por tramo de riqueza) | La cifra de 2022 viene de un sitio terciario; el PDF de 2025 devolvió 403 | Verificar contra el Global Wealth Databook; mientras, no usarla para calibrar |
| Edad y sexo | Censo de 2020; la ENIGH 2024 estima 130 M de personas (Censo: 126 M) | Para 2026, ajustar con las proyecciones de CONAPO o la ENOE; el cambio de estructura en 6 años es pequeño |
| CDMX en la ENIGH | 2,576 hogares; con 200 a 300 por decil, las celdas por edad × sexo × ocupación quedan con menos de 30 casos | Usar las tablas de la CDMX solo en márgenes simples; las celdas con `n_muestra` < 30 están marcadas |
| Zonas metropolitanas | «Ciudad grande» es por localidad: el Estado de México conurbado no entra en «CDMX» | Si Alan quiere el Valle de México completo, agregar la lista de municipios metropolitanos de CONAPO |
| Voto | PREP (93 %), no cómputo final; el INE solo distingue urbano y no urbano, no las cuatro categorías | Bajar los cómputos distritales (la página carga con JavaScript) y cruzar sección con localidad mediante el Marco Geoestadístico |
| TV y radio | Solo el comunicado nacional de la ENCCA 2023 (IFT); nada por lugar ni por estrato | Bajar los microdatos de la ENCCA si existen, o usar el Censo (TV y radio en la vivienda, ya en las tablas) |
| Informalidad y empleo mensual | La ENIGH es anual; la ENOE es trimestral y más fina | Agregar un script de ENOE si los Mins necesitan desempleo o informalidad actuales |
| Uso del tiempo | La ENIGH trae un módulo corto | La ENUT 2024 tiene el detalle, si se necesita afinar el cuidado |
| Pobreza por lugar | Es mi aproximación (solo ingreso, 0.9 puntos de más), no la cifra oficial multidimensional por tamaño de localidad | Para la cifra oficial, usar los programas del INEGI de pobreza 2024 (R o Stata) sobre los mismos microdatos |

## 8. Flujo y estadística: qué mejoré
- **Todo es reproducible:** cinco scripts de Python. Cada uno descarga, guarda el sha256 y se compara con la cifra oficial (`*_origen.txt`). Si la media de la ENIGH no da 77,864, el script se detiene.
- **Todas las cifras están ponderadas** con el factor de expansión. Los cuantiles también son ponderados, no medianas simples.
- **Cada celda de encuesta trae su `n_muestra`,** para no leer como dato lo que es ruido.
- **Las cuotas se reparten sin azar** (mayor residuo) y suman exactamente 10,000.
- **Corrección del factor de inflación:** para datos de 2024 se usa el INPC de agosto de 2024 = 136.013, tomado del DOF del 23-sep-2024 (fuente primaria). El factor de 2022 de las reglas 0.5 usaba una fuente secundaria.
- **Privacidad:** los microdatos se quedan en la caché fuera del repo. Ninguna tabla tiene menos de 30 casos sin marcar ni identifica hogares.

## 9. Cómo reproducir
```
python datos/mexico/scripts/censo2020_iter.py
python datos/mexico/scripts/enigh2024.py
python datos/mexico/scripts/endutih2024.py
python datos/mexico/scripts/prep2024.py
python datos/mexico/scripts/cuotas_mins.py
```
Caché en `MX_CACHE` (por defecto `%TEMP%/mx-datos`); son unos 130 MB de descarga.
