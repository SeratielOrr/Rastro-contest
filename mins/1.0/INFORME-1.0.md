# Mins 1.0 y 1.1 · Informe para Alan

Item 242 · rama `mins-1-0` · 2026-12-13. **1.0 es una propuesta**: la forma oficial sigue siendo GH-P34 (b = 2) con reglas 0.8, y 0.9 también es propuesta. Nada de esto describe a personas reales: son 10,000 Mins sintéticos calibrados con el INEGI.

## En una mirada

| Objetivo | ¿Se logró? | Cómo se probó |
|---|---|---|
| 1. Oficio, rango y tope de ingreso, posición, sector | **sí** (con una brecha de posición frente a la ENOE) | `medir-10`: 0 de 6,274 Mins sobre el tope de su oficio; sectores ±3 puntos de la ENOE |
| 2. Inseguridad por estado y lugar, y su efecto | **sí** | colonia insegura ±4 puntos de la ENVIPE por lugar; dejar de comprar en línea 21 % → 33 % con colonia insegura (ENVIPE 21 → 31) |
| 3. Conexiones del DENUE | **sí, a escala** | 1,600 centros, 44 escuelas, tiendas, farmacias y consultorios; contactos por Min 5.2 → 12.5 |
| 4. Críticas que siguen la ficha, sin testimonios inventados | **sí** | crítica = hueco y cambio elegidos por Snap de listas cerradas; la «voz» se arma solo con la ficha |
| 5. Informe por sector y lectura larga contra corta | **sí** | Savant leyó las 10,000 filas en una petición (1,031,333 tokens) y se calificó contra el informe exacto |
| 6. No romper la puerta | **sí, en las dos muestras** | variante 10a fijada antes de correr; M4c 0.783 (umbral 0.73) y 0.678 (umbral 0.656); N1 12/12; N5 100 %; N6 0 |
| 7. Agregado de Alan (1.1): zonas, seguridad por zona, canales y casos raros | **sí**, y pasa la puerta en las dos muestras | zona INEGI por hogar (ENIGH), seguridad y confianza por zona (ENVIPE), medios por zona y edad (ENDUTIH); casos raros dentro del IC95 de la ENIGH; ver §9 |
| 8. Agregado de Alan: escala a 100,000 y 1,000,000 | **sí**, medido | §10: llamadas, tokens, tiempo, costo, memoria y disco desde la corrida real de 10,000 y una prueba sin red a 100,000; recomendación híbrida |

## 1. Oficio, dinero y posición

**Qué se hizo.** Cada Min ocupado tiene un oficio del SINCO 2019 (subgrupo de 3 dígitos), su posición (asalariado, empleador, por su cuenta, sin pago, desocupado o no activo) y un sector SCIAN. Para cada oficio y posición se guarda el rango de ingreso de la ENOE 3T-2026 (p10, mediana, p90) y su **tope (p99)**.

- El ingreso del Min **no se toca** (sigue siendo el de 0.9: ENIGH 2024 × INPC, salario mínimo y cola del WID).
- El oficio se sortea con el peso de la ENOE (posición × lugar × escolaridad) multiplicado por qué tan creíble es el ingreso del Min en ese oficio. Si gana más que el tope del oficio, ese oficio queda fuera: «un barrendero no llega a millonario».
- Catálogos: SINCO 2019 (9 divisiones, 52 grupos, 163 subgrupos, 490 grupos unitarios) y SCIAN 2023 (20 sectores, 1,086 clases). Hay Mins en 137 de los 163 subgrupos y en los 20 sectores.

**Datos.** ENOE 3T-2026, microdatos (60.2 M de ocupados; posición 68.4 / 6.2 / 22.2 / 3.2 %, igual al boletín 703/26). Tablas en `datos/mexico/tablas/`, script `datos/mexico/scripts/enoe2026_oficios.py`, calibración `mins/datos-pais/mx-inegi-2024/calibracion-1.0.json`.

**Cómo se probó** (`MINS_REGLAS=1.0 node mins/scripts/medir-10.mjs`, sin red):

| Prueba | ¿Pasa? | Detalle |
|---|---|---|
| 1.0 no cambia genotipo, fenotipo, hogares ni grupos de 0.9 (sha256 iguales) | sí | genotipos.jsonl igual, fenotipos.jsonl igual, hogares.jsonl igual, grupos.jsonl igual |
| posición de los ocupados con pago = ENIGH 2024 (fuente de la ocupación de los Mins) ±5 puntos | sí | asalariado 75.9 (ENIGH 77, ENOE 68.4); empleador 9.2 (ENIGH 8.9, ENOE 6.2); por_su_cuenta 14.9 (ENIGH 13.8, ENOE 22.2); sin pago 2.5 de todos los ocupados (ENOE 3.2) |
| ningún Min gana (ingreso equivalente ENOE) más que el tope p99 de su oficio | sí | 0 de 6274 sobre el tope; marcados «sobre el tope»: 0 |
| ingreso del Min más alto → mediana de su oficio más alta (ρ > 0.3) | sí | ρ de Spearman = 0.676 |
| ejemplo de Alan: ningún trabajador de limpieza (SINCO 962) está en el 1 % de ingreso de los Mins | sí | 175 Mins de limpieza; el que más gana: 30,745 MXN; tope ENOE del oficio (asalariado): 23,005 |
| reparto por sector = ENOE ±3 puntos en cada sector | sí | peor: Comercio al por menor 14.9 (ENOE 16.9); Agricultura, ganadería, forestal, pesca y caza 12.3 (ENOE 10.4); Otros servicios (excepto gobierno) 11.4 (ENOE 9.6) |
| Mins por estado dentro de cada lugar = Censo 2020 (error absoluto medio < 1 punto) | sí | error medio 0.32 puntos; 32 estados con Mins: 32 |
| parte que siente insegura su colonia = ENVIPE 2026 por lugar ±4 puntos | sí | cdmx 47.7 (ENVIPE 45.1); ciudad_grande 39.6 (ENVIPE 39); ciudad_chica 35.1 (ENVIPE 34.3); rural 26.1 (ENVIPE 26.4) |
| colonia segura → insegura → sube la parte que dejó de comprar en línea | sí | segura 21.1 %, insegura 33.3 % (ENVIPE nacional 21.1 y 30.7) |
| hábitos por miedo (comprar en línea, salir de noche, efectivo) = ENVIPE 2026 nacional ±3 puntos (sin peso por edad) | sí | dejo_comprar_en_linea 25.5 (ENVIPE 24.6); dejo_salir_noche 43.9 (ENVIPE 44.7); dejo_efectivo 43.4 (ENVIPE 43.1) |
| todo asalariado está en un centro; todo hogar con menores en una escuela si hay maestros en su lugar; todo hogar tiene tienda | sí | asalariados sin centro 0; hogares con menores sin escuela 0; sin tienda 0; centros 1600, escuelas 44 |
| con las capas de trabajo, escuela y comercio → suben los contactos por Min frente a 0.9 | sí | aristas 0.9 (hogar y grupo): 52311; nuevas 1.0: 36303 (trabajo 9833, jefe 1182, comercio 9315, salud 5141, escuela 10832); contactos por Min: 5.23 → 12.49 |
| la capa 1.0 es determinista (dos construcciones, mismo sha256) | sí | 9682078964df57f2 |

Los oficios más comunes y sus rangos están en `mins/1.0/tablas-reglas-1.0.md`.

## 2. Inseguridad y su efecto

**Qué se hizo.** Cada hogar tiene estado (Censo 2020, adultos por estado y lugar) y cada Min siente su colonia segura o insegura (ENVIPE 2026 por estado × lugar). Además, cada Min tiene los hábitos que dejó por miedo: comprar en línea, salir de noche, llevar efectivo o tarjeta, banca en el celular, centros comerciales. También tiene su confianza en vecinos y compañeros y si fue víctima en 2025. Todo esto sale de la ENVIPE por lugar × edad × actividad × colonia.

**Datos.** ENVIPE 2026, microdatos. Nacional: el 74.0 % siente inseguro su estado, el 35.9 % su colonia; el 24.6 % dejó de comprar en línea y el 44.7 % de salir de noche; el 66.7 % confía en sus vecinos. Con colonia insegura, dejar de comprar en línea sube 9.6 puntos y la confianza en los vecinos baja 16.0. La comprobación con la ENVIPE 2025 da 75.6 %, igual que el boletín 33/25.

**Efecto en la decisión.** Entra por la ficha, en la línea SEGURIDAD que lee Snap. Ninguna fórmula nueva.
En Bolsillo, la adopción es 29 % con colonia segura y 27 % con colonia insegura. Entre quienes dejaron de comprar en línea es 26 %, y entre quienes compran sin miedo, 29 %. El hueco «miedo a fraude» pesa 28 % con colonia insegura frente a 14 % con colonia segura.

## 3. Conexiones del mundo real (DENUE)

**Qué se hizo.** Se agregaron cinco capas de red a las de 0.9 (hogar y barrio):
- **Trabajo y jefe:** centros de trabajo sintéticos del tamaño que da el DENUE por sector y estrato de personal. El empleador es dueño de su centro y conoce a sus empleados.
- **Escuela:** maestros (SINCO 23x) agrupados en escuelas, con las familias con menores y los estudiantes de su lugar.
- **Comercio y salud:** cada hogar tiene una tienda, una farmacia y un consultorio. Los comerciantes Min reciben un tipo de negocio según el DENUE (abarrotes 683,607; farmacias 80,406; otro comercio).

**Datos.** DENUE (25-nov-2026, 6,148,247 establecimientos, 25 descargas por sector; `denue_conexiones.py`).

**Cómo se probó.** Todo asalariado está en un centro, todo hogar con menores tiene escuela y todo hogar tiene tienda. Los contactos por Min pasan de 5.2 a 12.5. La capa es determinista. En Bolsillo, 3,854 Mins ven el anuncio y a 1,172 más les llega por un contacto (grupo 351, trabajo 185, escuela 177, hogar 170, salud 139, comercio 119, jefe 31). Con solo las capas de 0.9 llegaría a 467.

**Límite.** Cada Min vale por unos 8,700 adultos, así que la red está **a escala**: un centro junta de 2 a 12 Mins y una escuela 4 maestros. Las cercanías de cada capa (trabajo 0.7, jefe 0.8, escuela 0.5, comercio 0.4) son supuestos, no datos.

## 4. Críticas que siguen la ficha

**Qué se hizo.** Por cada Min, Snap lee su ficha P4 (con TRABAJO, SEGURIDAD y CONEXIONES) y elige su hueco principal y el cambio que pide de **listas cerradas**, a quién le cree y qué tan probable es que lo recomiende. No se pide texto libre, así que no hay testimonios inventados.
La «voz» del informe se arma con la ficha y esas respuestas (oficio, ingreso, tope, lugar, colonia, hábito, hueco, cambio). Script: `mins/scripts/informe-md-10.mjs`.

**Cómo se probó.** Las críticas cambian con la ficha:
- Agricultura: el hueco «precio» lo dice 38 %, frente a 24 % en general.
- Quintil más bajo frente al más alto: «precio» 46 % frente a 4 %.
- Colonia insegura: «miedo a fraude» 28 %.

## 5. Informe por sector y lectura larga contra corta (#BuiltWithSavant)

### Ejemplo real: Bolsillo, anuncio A («¡Controla tus gastos ahora! Ahorro garantizado.», 149 MXN)

Completo en `mins/1.0/informe-sector/m2_anuncioA/INFORME-SECTOR.md`. Sale de `exacto.json`, que se calcula con un script desde las decisiones de los Mins, sin modelo.

- **Adopción esperada:** 28 %. Le alcanza el dinero al 73 %; critica en público el 36 % y comparte o apoya el 9 %.
- **Huecos de la idea** (parte de los Mins): una promesa exagerada («ahorro garantizado») 27 %; el precio 24 %; falta de tiempo para registrar gastos 21 %; miedo a fraude o a dar datos 19 %; vivir con efectivo, sin tarjeta ni banca 2 %; un ingreso irregular, sin sobrante para ahorrar 2 %; no lo necesita 0 %; que es complicado 0 %.
- **Qué piden cambiar:** probarlo gratis sin tarjeta ni datos 29 %; una promesa más honesta y concreta 28 %; más barato o gratis 13 %; que lo recomiende alguien de confianza 11 %; más simple y rápido 10 %.
- **Hasta dónde llega:** 3,854 Mins ven el anuncio y a 1,172 más les llega por un contacto (grupo 351, trabajo 185, escuela 177, hogar 170, salud 139, comercio 119, jefe 31). Con solo las capas de 0.9 (hogar y barrio) llegaría a 467.

### Sector de actividad del Min

| Segmento | Mins | Adopción | Le alcanza | Critica | Hueco principal | Cambio que más pide | Llega por la red |
|---|---:|---:|---:|---:|---|---|---:|
| (no trabaja por pago) | 3567 | 28 % | 68 % | 34 % | una promesa exagerada («ahorro garantizado») | probarlo gratis sin tarjeta ni datos | 9 % |
| Industrias manufactureras | 1058 | 28 % | 79 % | 37 % | falta de tiempo para registrar gastos | probarlo gratis sin tarjeta ni datos | 11 % |
| Comercio al por menor | 961 | 30 % | 75 % | 36 % | una promesa exagerada («ahorro garantizado») | una promesa más honesta y concreta | 12 % |
| Agricultura, ganadería, forestal, pesca y caza | 794 | 25 % | 57 % | 35 % | el precio | probarlo gratis sin tarjeta ni datos | 19 % |
| Otros servicios (excepto gobierno) | 736 | 26 % | 69 % | 34 % | el precio | probarlo gratis sin tarjeta ni datos | 10 % |
| Construcción | 522 | 24 % | 73 % | 37 % | falta de tiempo para registrar gastos | una promesa más honesta y concreta | 14 % |
| Hospedaje y preparación de alimentos | 478 | 29 % | 72 % | 35 % | el precio | probarlo gratis sin tarjeta ni datos | 9 % |
| Transportes, correos y almacenamiento | 341 | 28 % | 80 % | 39 % | una promesa exagerada («ahorro garantizado») | una promesa más honesta y concreta | 12 % |
| Servicios educativos | 290 | 34 % | 90 % | 36 % | falta de tiempo para registrar gastos | una promesa más honesta y concreta | 16 % |
| Actividades gubernamentales | 240 | 34 % | 90 % | 41 % | falta de tiempo para registrar gastos | probarlo gratis sin tarjeta ni datos | 15 % |
| Servicios profesionales, científicos y técnicos | 209 | 38 % | 93 % | 35 % | falta de tiempo para registrar gastos | una promesa más honesta y concreta | 10 % |
| Servicios de apoyo a los negocios y desechos | 206 | 27 % | 75 % | 40 % | falta de tiempo para registrar gastos | probarlo gratis sin tarjeta ni datos | 14 % |
| Servicios de salud y asistencia social | 183 | 34 % | 86 % | 34 % | falta de tiempo para registrar gastos | una promesa más honesta y concreta | 21 % |
| Comercio al por mayor | 168 | 25 % | 78 % | 37 % | falta de tiempo para registrar gastos | probarlo gratis sin tarjeta ni datos | 11 % |
| Servicios financieros y de seguros | 69 | 33 % | 91 % | 36 % | falta de tiempo para registrar gastos | una promesa más honesta y concreta | 6 % |
| Esparcimiento, cultura y deporte | 58 | 37 % | 83 % | 30 % | miedo a fraude o a dar datos | probarlo gratis sin tarjeta ni datos | 4 % |
| Servicios inmobiliarios y de alquiler | 46 | 20 % | 73 % | 38 % | una promesa exagerada («ahorro garantizado») | una promesa más honesta y concreta | 2 % |
| Información en medios masivos | 35 | 37 % | 91 % | 29 % | falta de tiempo para registrar gastos | probarlo gratis sin tarjeta ni datos | 6 % |

### Quintil de ingreso (Q1 el más bajo)

| Segmento | Mins | Adopción | Le alcanza | Critica | Hueco principal | Cambio que más pide | Llega por la red |
|---|---:|---:|---:|---:|---|---|---:|
| Q1 | 2001 | 20 % | 48 % | 36 % | el precio | probarlo gratis sin tarjeta ni datos | 11 % |
| Q2 | 2464 | 27 % | 66 % | 35 % | el precio | probarlo gratis sin tarjeta ni datos | 12 % |
| Q3 | 1608 | 27 % | 73 % | 36 % | una promesa exagerada («ahorro garantizado») | probarlo gratis sin tarjeta ni datos | 11 % |
| Q4 | 1928 | 33 % | 86 % | 37 % | una promesa exagerada («ahorro garantizado») | una promesa más honesta y concreta | 12 % |
| Q5 | 1999 | 35 % | 97 % | 35 % | falta de tiempo para registrar gastos | una promesa más honesta y concreta | 12 % |

### Posición en el trabajo

| Segmento | Mins | Adopción | Le alcanza | Critica | Hueco principal | Cambio que más pide | Llega por la red |
|---|---:|---:|---:|---:|---|---|---:|
| asalariado | 4761 | 29 % | 78 % | 36 % | falta de tiempo para registrar gastos | probarlo gratis sin tarjeta ni datos | 13 % |
| no trabaja por pago | 3385 | 27 % | 69 % | 34 % | una promesa exagerada («ahorro garantizado») | probarlo gratis sin tarjeta ni datos | 9 % |
| por su cuenta | 935 | 24 % | 63 % | 35 % | el precio | probarlo gratis sin tarjeta ni datos | 10 % |
| empleador (dueño) | 578 | 27 % | 71 % | 36 % | el precio | una promesa más honesta y concreta | 10 % |
| desocupado | 182 | 33 % | 63 % | 38 % | una promesa exagerada («ahorro garantizado») | probarlo gratis sin tarjeta ni datos | 4 % |
| sin pago | 159 | 33 % | 70 % | 36 % | una promesa exagerada («ahorro garantizado») | probarlo gratis sin tarjeta ni datos | 22 % |

#### Voces sacadas de la ficha (sin inventar)

Cada línea se arma con la ficha del Min y sus respuestas; no hay texto libre de un modelo.

- **Industrias manufactureras** · MIN-0419-03798: 51 años, una ciudad grande (Nuevo León); mecánicos y técnicos en mantenimiento y reparación de equipos mecánicos, vehículos de motor, instru-, asalariado; gana 33,854 MXN al mes y en su oficio casi nadie pasa de 43,000; colonia segura. Hueco: falta de tiempo para registrar gastos. Pide: nada (ya lo probaría). Intención 1.00.
- **Comercio al por menor** · MIN-0419-07448: 64 años, una ciudad grande (México); comerciantes en establecimientos, por su cuenta; gana 15,229 MXN al mes y en su oficio casi nadie pasa de 38,700; colonia segura. Hueco: el precio. Pide: probarlo gratis sin tarjeta ni datos. Intención 0.00.
- **Agricultura, ganadería, forestal, pesca y caza** · MIN-0419-04463: 22 años, una localidad rural (Guanajuato); trabajadores de apoyo en actividades agropecuarias, asalariado; gana 1,264 MXN al mes y en su oficio casi nadie pasa de 15,050; colonia insegura. Hueco: el precio. Pide: probarlo gratis sin tarjeta ni datos. Intención 0.00.
- **Otros servicios (excepto gobierno)** · MIN-0419-02654: 57 años, una localidad rural (Chiapas); trabajadores domésticos, asalariado; gana 7,126 MXN al mes y en su oficio casi nadie pasa de 15,480; colonia segura. Hueco: una promesa exagerada («ahorro garantizado»). Pide: una promesa más honesta y concreta. Intención 0.00.
- **Construcción** · MIN-0419-04841: 41 años, una ciudad grande (Baja California); albañiles y otros trabajadores en la edificación de construcciones, empleador (dueño); gana 5,962 MXN al mes y en su oficio casi nadie pasa de 34,400; colonia insegura. Hueco: el precio. Pide: nada (no lo probaría). Intención 0.00.
- **Hospedaje y preparación de alimentos** · MIN-0419-09039: 21 años, una ciudad grande (Zacatecas); trabajadores en la preparación y servicio de alimentos y bebidas en establecimientos, sin pago; gana 5,978 MXN al mes y en su oficio casi nadie pasa de 0; colonia insegura. Hueco: una promesa exagerada («ahorro garantizado»). Pide: probarlo gratis sin tarjeta ni datos. Intención 0.00.
- **Transportes, correos y almacenamiento** · MIN-0419-08152: 33 años, una ciudad grande (Guanajuato); conductores de transporte terrestre con motor, empleador (dueño); gana 7,655 MXN al mes y en su oficio casi nadie pasa de 60,000; colonia segura. Hueco: un ingreso irregular, sin sobrante para ahorrar. Pide: nada (no lo probaría). Intención 0.00.
- **Servicios educativos** · MIN-0419-04478: 18 años, una ciudad chica (Puebla); profesores de nivel básico, asalariado; gana 19,283 MXN al mes y en su oficio casi nadie pasa de 36,000; colonia insegura, dejó de comprar en línea por miedo. Hueco: miedo a fraude o a dar datos. Pide: probarlo gratis sin tarjeta ni datos. Intención 0.24.
- **Ingreso Q1** · MIN-0419-08602: 61 años, una localidad rural (Veracruz de Ignacio de la Llave); no trabaja por pago; ingreso del hogar que le toca 835 MXN; colonia segura. Hueco: el precio. Pide: nada (no lo probaría). Intención 0.00.
- **Ingreso Q5** · MIN-0419-07529: 48 años, la CDMX (Ciudad de México); investigadores y profesionistas en ciencias sociales, asalariado; gana 36,637 MXN al mes y en su oficio casi nadie pasa de 100,000; colonia insegura. Hueco: falta de tiempo para registrar gastos. Pide: más simple y rápido. Intención 0.12.
- **Colonia insegura y sin compras en línea** · MIN-0419-07463: 68 años, una ciudad chica (Baja California); no trabaja por pago; ingreso del hogar que le toca 3,741 MXN; colonia insegura, dejó de comprar en línea por miedo. Hueco: miedo a fraude o a dar datos. Pide: probarlo gratis sin tarjeta ni datos. Intención 0.12.

### ¿Qué gana Savant al leer todo de una vez?

**Protocolo** (fijado antes en `protocolo.json → informe_10`). Savant (subq-savant-1.4, cuenta SubQ 3) recibe la misma tarea y el mismo esquema JSON en tres condiciones:
- **L:** las 10,000 filas en una sola petición.
- **C1:** 400 filas al azar.
- **C2:** un resumen de 4,000 caracteres, como una recuperación corta.

La tarea: estimar la adopción, el hueco y el cambio de 40 segmentos fijos, más los huecos generales, el alcance por la red y citas de min_id. Se califica contra el informe exacto.

| Medida | L (todo) | C1 (400 filas) | C2 (resumen) | Mejor |
|---|---:|---:|---:|---|
| Contexto de entrada (tokens) | 1,031,333 | 42,204 | 2,468 | — |
| Caracteres de entrada | 2,697,008 | 109,611 | 5,819 | — |
| Error medio de adopción por segmento (MAE) | **0.036** | 0.077 | 0.094 | L |
| Orden de los segmentos (ρ de Spearman) | 0.204 | **0.610** | 0.386 | C1 |
| Hueco principal correcto (de 40) | **63 %** | 57 % | 45 % | L |
| Cambio principal correcto (de 40) | **40 %** | 30 % | 35 % | L |
| Error en segmentos chicos (n < 150) | — | — | — | — |
| Error en la parte de cada hueco general | 0.041 | 0.037 | **0.000** | C2 |
| Top 3 de alcance por la red acertados | **1** | **1** | **1** | L, C1, C2 |
| Citas de min_id válidas | 20 de 20 | 20 de 20 | 20 de 20 | — |
| Citas cuyo hueco coincide con el del Min | 10 de 10 | 10 de 10 | 7 de 10 | — |

| Desviación de la adopción entre segmentos (real: 0.038) | 0.035 | 0.092 | 0.086 | — |

**Qué se ganó con el contexto largo:**
- **Usó 1,031,333 tokens de entrada en una sola petición** (24 veces C1 y 418 veces C2), con las 10,000 filas completas.
- **Error de adopción por segmento:** L 0.036, frente a 0.077 con 400 filas (−53 %) y 0.094 con el resumen (−62 %).
- **Hueco y cambio por segmento:** L acierta 63 % y 40 %, frente a 57 % y 30 % (C1) y 45 % y 35 % (C2).
- **Rango:** L ve el rango real de los segmentos (desviación 0.035 frente a 0.038 real); con 400 filas el ruido lo infla al doble (0.092).

**Lo que no ganó:**
- **El orden de los segmentos lo ve mejor C1** (ρ 0.610 frente a 0.204). L se acerca al promedio y pierde parte de las diferencias finas.
- **Línea base dura:** decir la adopción general exacta (28 %) en los 40 segmentos da un error de 0.029, menor que L (0.036). Los segmentos se parecen mucho (desviación real 0.038): en este anuncio casi todo el valor está en el nivel general, y ninguna lectura le gana a esa base en adopción.
- **Ruido:** una sola petición por condición, a temperatura 1. En hueco y cambio, la ventaja de L sobre C1 es de 2 y 4 segmentos de 40.
- Todos los segmentos tienen 159 Mins o más, así que la medida «segmentos chicos» (n < 150) quedó vacía.

**Para el informe de Alan:** la lectura larga sirve para redactar (nivel, huecos, cambios y citas verificables), pero los números por segmento deben salir del cálculo exacto (`exacto.json`).

## 6. La puerta (no se rompe)

Variante 10a, fijada en `protocolo.json → reglas_10` antes de correr. 1.0 no cambia genotipo, hogares, fenotipo ni grupos de 0.9 (mismo sha256); solo agrega tres líneas a las fichas P3 y P4. Las 1.0 viven en `mins/reglas-1.0.json` y los datos de país en `calibracion-1.0.json`.

| GH-P34 (b = 2) | N1 (12 del plan) | N4 | M4c (umbral) | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---|---:|---:|---:|---:|---|---|---|
| 0.9 original (antes) | 12 | 1.959 | 0.790 (0.730) | 1 | 76 | 100 % | 0 | 0.756 (0.645) | [0.063, 0.161] | sí |
| **1.0 original** | 12 | 1.951 | **0.783** (0.73) | 1 | 76 | 100 % | 0 | 0.759 (0.645) | [0.066, 0.162] | **sí** |
| 0.9 réplica (antes) | 12 | 1.900 | 0.688 (0.656) | 1 | 76 | 100 % | 0 | 0.786 (0.590) | [0.127, 0.257] | sí |
| **1.0 réplica** | 12 | 1.895 | **0.678** (0.656) | 1 | 76 | 100 % | 0 | 0.781 (0.59) | [0.122, 0.255] | **sí** |

Con 1.0, en el anuncio A la reacción cambia en 3 de 100 Mins y la lectura de Snap se mueve 0.028 en promedio. F1 (fuera de las 12 del plan) sigue sin pasar, igual que en 0.8 y 0.9. Detalle: `mins/1.0/REPORTE-reglas-1.0.md`.

## 7. Qué no se logró y por qué

1. **Posición frente a la ENOE.** Los Mins tienen 14.9 % por su cuenta (ENOE 22.2 %) y 9.2 % empleadores (ENOE 6.2 %). Viene de la ocupación de 0.9, que sale de la ENIGH. Cuadra con la ENIGH (13.8 y 8.9 %), pero no con la ENOE. Corregirlo cambia el genotipo y obliga a repetir la puerta.
2. **La red es a escala, con cercanías supuestas.** Un Min vale por unos 8,700 adultos, así que los centros de trabajo y las escuelas son pequeños. Las cercanías por capa no tienen dato.
3. **Los miedos se correlacionan por un supuesto** (factor común 0.6). Cada hábito por separado sí cuadra con la ENVIPE.
4. **El salario mínimo de cada oficio no se usa como piso**, solo el tope p99. El ingreso de la ENOE es de la ocupación principal y subdeclara arriba; por eso se usa solo como rango relativo.
5. **Difusión:** quien oye de Bolsillo por un contacto decide como si viera el anuncio. No hay dato de cuánto pesa una recomendación.
6. **Todo se mide contra modelos, no contra personas.** CA compara con Savant, y el informe exacto es lo que deciden los Mins. Nada de esto prueba que la gente real adopte en esa proporción.
7. **Pocos maestros y farmacéuticos:** 44 escuelas y 26 farmacias atendidas por Mins. Los segmentos chicos tienen mucho ruido.
8. **Margen de la réplica:** +0.022 con 1.0, más chico que el +0.032 de 0.9 (con 1.1 sube a +0.027).
9. **1.1: el efecto de vecindario sobre el sueldo no se aplica.** La zona está en la ficha, pero el ingreso de cada Min sigue siendo el de 0.9; con el mismo decil, en zona alta se gana el doble y eso no lo tienen los Mins.
10. **1.1: tres pruebas de la capa quedan justo fuera de su tolerancia** (zona por decil 3.0 puntos frente a < 3; una celda de colonia insegura a 6.4 frente a 6; TikTok 18-29 en zona baja a 5.4 frente a 5).
11. **1.1: la exposición a publicidad por canal es un supuesto.** El anuncio se supone digital y se ve según el uso del canal; no hay dato público de quién ve qué anuncio. Tampoco se usaron CONAPO, CONEVAL ni ENSU (no traen estrato o ingreso para unirlos).
12. **Lectura larga:** ninguna de las tres lecturas le gana a decir la adopción general en todos los segmentos; sirve para huecos, cambios y citas, no para los números finos por segmento.

## 8. Cómo mejorarlo

- Calibrar la posición con la ENOE y no con la ENIGH (una 1.1 que cambie el genotipo y vuelva a pasar la puerta).
- Usar el salario mínimo profesional (CONASAMI) como piso por oficio.
- Medir el peso de una recomendación con un piloto: cuántos prueban por un conocido frente a un anuncio.
- Calibrar las cercanías de red con la ENAPROCE o la ENCO (con quién se habla de compras) y la correlación de los miedos con los microdatos de la ENVIPE (hábito × hábito).
- Correr más Mins en oficios raros (maestros, médicos, farmacias) para segmentos chicos.
- Validar con personas: una encuesta o un piloto con el mismo mensaje y precio, para medir el error real del informe por sector.
- 1.1: llevar el efecto de vecindario al ingreso (ingreso según decil y zona de la ENIGH) y volver a pasar la puerta; unir el índice de marginación urbana del CONAPO por AGEB para tener zonas con nombre.
- Medir la exposición por canal con un panel de audiencias o con el piloto, en vez del supuesto «uso del canal».
- Lectura larga: repetir cada condición 5 veces para tener intervalos, y pedirle al modelo solo huecos, cambios y citas (los números, del cálculo exacto).

## 9. Agregado de Alan (13-dic): zonas, seguridad por zona, canales y casos raros (reglas 1.1)

> «la seguridad se divide en sectores… la frustración no es la misma en gente con dinero que en gente sin recursos. Tiene que haber agrupación por zonas marginadas… afecta en las variables y en los sueldos, oportunidades, medios de comunicación… pueden haber casos especiales… alguien muy rico en una zona pobre».

**Cómo se hizo.** Reglas 1.1 = 1.0 más un bloque `zona` (`mins/reglas-1.1.json`, `calibracion-1.1.json`, `zona.mjs`). La **zona** es el estrato socioeconómico de la manzana del INEGI (1 baja o marginada … 4 alta), que traen la ENIGH 2024, la ENVIPE 2026 y la ENDUTIH 2024, así que se unen sin puente inventado.
- Cada hogar recibe su zona con la probabilidad de su decil de ingreso en su lugar (ENIGH).
- Los hogares del mismo barrio comparten 70 % del sorteo (supuesto): el 83 % de los vecinos comparten la zona más común de su cuadra.
- Con la zona cambian la colonia insegura, la víctima en 2025 y los hábitos por miedo (razón zona/lugar de la ENVIPE). Se agregan la confianza en la policía y en el Ministerio Público, los servicios de la casa y los medios de cada Min.
- Entra en la decisión por la ficha: dos líneas nuevas, ZONA y MEDIOS. Ningún peso nuevo.

### Lo que dicen los datos (no la simulación)

| | Zona baja | Media baja | Media alta | Alta | Fuente |
|---|---:|---:|---:|---:|---|
| Hogares | 15.58 % | 46.35 % | 24.3 % | 13.77 % | ENIGH 2024 |
| Ingreso mediano por ocupado (MXN/mes) | 4,724 | 8,283 | 10,385 | 16,304 | ENIGH 2024 |
| … con el mismo decil (4 a 7 de su lugar) | 5,456 | 8,478 | 10,080 | 12,466 | ENIGH 2024 |
| Jefe de hogar con prepa o más | 14 % | 29 % | 52 % | 80 % | ENIGH 2024 |
| Drenaje / internet en casa | 35 / 40 % | 80 / 67 % | 96 / 83 % | 98 / 94 % | ENIGH 2024 |
| Siente insegura su colonia | 47 % | 47 % | 38 % | 24 % | ENVIPE 2026, ciudad grande |
| Fue víctima en 2025 | 19 % | 21 % | 21 % | 25 % | ENVIPE 2026, ciudad grande |
| Confía en vecinos / en el Ministerio Público | 56 % / 62 % | 61 % / 60 % | 69 % / 57 % | 78 % / 52 % | ENVIPE 2026, ciudad grande |
| Delitos con carpeta que se resolvieron | 13 % | 14 % | 12 % | 15 % | ENVIPE 2026, por delito |
| No denunció por pérdida de tiempo o desconfianza | 50 % | 59 % | 61 % | 65 % | ENVIPE 2026, por delito |
| Usa internet / TikTok / Instagram (18+) | 66 % / 13 % / 13 % | 81 % / 19 % / 23 % | 88 % / 22 % / 35 % | 93 % / 24 % / 45 % | ENDUTIH 2024 |
| TV / radio en casa (18+) | 77 % / 35 % | 93 % / 39 % | 96 % / 42 % | 97 % / 40 % | ENDUTIH 2024 |

**La idea de Alan contra el dato:**
- **Se confirma:** en zona alta se siente menos insegura la colonia y se confía más en los vecinos. El sueldo, la escuela y los servicios suben mucho con la zona, aun con el mismo decil de ingreso (efecto de vecindario).
- **No se confirma del todo:** en zona alta hay **más** víctimas declaradas, la resolución de los delitos es casi igual en todas las zonas y la confianza en el Ministerio Público **baja**. La frustración con la autoridad crece con el dinero.
- **Canales:** la TV llega a casi todos, menos en zona baja. TikTok es de jóvenes (37 % de 18-29, 3 % de 60+), Instagram sube con la zona y la radio es de mayores.
- **Casos raros:** el 0.267 % de los hogares es del 10 % más rico y vive en zona baja (sobre todo rural), y el 0.17 % es del 10 % más pobre y vive en zona alta. En los Mins salen del mismo sorteo, sin forzarlos, y la ficha lo dice («aunque su hogar está entre el 10 % de más dinero del país»).

### Pruebas de la capa 1.1 (`medir-11`)

| Prueba | ¿Pasa? | Detalle |
|---|---|---|
| 1.1 no cambia genotipo, hogares, fenotipo, grupos ni conexiones de 1.0 (sha256 iguales); oficio y posición iguales | sí | genotipos.jsonl igual, fenotipos.jsonl igual, hogares.jsonl igual, grupos.jsonl igual, conexiones.jsonl igual |
| zona por lugar y decil = ENIGH 2024 (error absoluto medio < 3 puntos) | **no** | error medio 3 puntos en 48 celdas |
| decil más alto → zona más alta (ρ de Spearman > 0.3) | sí | ρ = 0.406 (hogares) |
| casos raros: hogares del decil 10 en zona baja y del decil 1 en zona alta = ENIGH 2024 (dentro del IC95 binomial) | sí | rico en zona baja: 19 hogares de 5144 (ENIGH 0.3 % → esperado 13.7, IC [6.5, 21.0]); pobre en zona alta: 9 (ENIGH 0.2 % → 8.7, IC [3.0, 14.5]) |
| colonia insegura por lugar × zona = ENVIPE 2026 ±6 puntos (celdas con 200+ casos en la ENVIPE y 60+ Mins) | **no** | 13 celdas; la más lejana ciudad_chica 1_bajo a 6.4 puntos |
| colonia insegura por lugar sigue = ENVIPE ±4 puntos (como en 1.0) | sí | cdmx 44.6; ciudad_grande 38; ciudad_chica 34.8; rural 26.1 |
| zona baja → alta: sube la confianza en vecinos y baja la confianza en el Ministerio Público (ENVIPE: 61.5 → 77.3 y 70.6 → 47.8) | sí | vecinos 60.9 → 80; Ministerio Público 74 → 48.5 |
| uso de cada canal por zona × edad = ENDUTIH 2024 ±5 puntos (celdas con 100+ Mins) | **no** | error medio 1.3 puntos en 96 celdas; la más lejana 1_bajo 18-29 tiktok a 5.4 |
| más edad → menos TikTok; zona más alta → más Instagram y más internet (ENDUTIH) | sí | TikTok por edad 38.9 / 18.7 / 3.2; Instagram por zona 10.8 / 21 / 30.4 / 43.8; internet por zona 60.2 / 76.3 / 85.2 / 92.4 |
| la capa 1.1 es determinista (dos construcciones, mismo sha256) | sí | 4ee3bc7307bb825b |

Pasan 7 de 10. Las que no pasan quedan cerca del límite y se informan tal cual: no se movió ninguna tolerancia.

### La puerta con 1.1 (variante 11a, fijada antes de correr)

| Muestra | N1 (12 del plan) | N4 | M4c (umbral) | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---|---:|---:|---:|---:|---|---|---|
| Original | 12 | 1.957 | 0.786 (0.73) | 1 | 76 | 100 % | 0 | 0.77 (0.645) | [0.079, 0.173] | **sí** |
| Réplica | 12 | 1.919 | 0.683 (0.656) | 1 | 76 | 100 % | 0 | 0.777 (0.59) | [0.122, 0.248] | **sí** |

Frente a 1.0, la reacción cambia en 4 de 100 Mins (anuncio A); Snap se mueve 0.024 en promedio. El margen de la réplica sube de +0.022 a +0.027.

### Bolsillo con 1.1: por zona, medio y casos raros (10,000 Mins)

Adopción total 28 % (con 1.0: 28 %).

| Segmento | Mins | Adopción | Le alcanza | Hueco principal | Cambio que más pide | Le llega el anuncio |
|---|---:|---:|---:|---|---|---:|
| zona 1 baja (marginada) | 1,549 | 22 % | 57 % | el precio | promesa honesta | 42 % |
| zona 2 media baja | 4,413 | 27 % | 70 % | el precio | probar sin tarjeta | 49 % |
| zona 3 media alta | 2,272 | 29 % | 77 % | promesa exagerada | promesa honesta | 51 % |
| zona 4 alta | 1,766 | 35 % | 89 % | promesa exagerada | promesa honesta | 52 % |
| usa Facebook (sin TikTok ni Instagram) | 3,147 | 27 % | 72 % | el precio | promesa honesta | 53 % |
| sin internet, ve TV | 1,856 | 22 % | 68 % | promesa exagerada | recomendación de confianza | 19 % |
| usa TikTok | 1,836 | 32 % | 76 % | promesa exagerada | promesa honesta | 61 % |
| usa Instagram (sin TikTok) | 1,770 | 31 % | 76 % | promesa exagerada | promesa honesta | 60 % |
| internet sin esas redes | 1,111 | 26 % | 72 % | promesa exagerada | probar sin tarjeta | 28 % |
| sin internet ni TV | 280 | 24 % | 66 % | el precio | recomendación de confianza | 22 % |
| confía en el MP | 6,089 | 28 % | 72 % | promesa exagerada | promesa honesta | 48 % |
| no confía en el MP | 3,911 | 29 % | 75 % | promesa exagerada | promesa honesta | 51 % |
| rico en zona baja | 56 | 47 % | 100 % | promesa exagerada | promesa honesta | 71 % |
| pobre en zona alta | 10 | 0 % | 0 % | el precio | más barato | 71 % |

**El mismo anuncio por cada canal** (valor esperado: usuarios del canal × atención × intención):

| Canal | Mins que lo usan | Lo verían | Lo adoptarían | Adopción entre quienes lo ven |
|---|---:|---:|---:|---:|
| tv | 9,152 | 3,584 | 1,148 | 32 % |
| whatsapp | 6,912 | 2,939 | 969 | 33 % |
| facebook | 6,182 | 2,721 | 899 | 33 % |
| radio | 3,966 | 1,497 | 475 | 32 % |
| instagram | 2,557 | 1,269 | 444 | 35 % |
| youtube | 2,620 | 1,161 | 387 | 33 % |
| tiktok | 1,836 | 893 | 320 | 36 % |

Con el anuncio solo en facebook, instagram, tiktok, youtube (supuesto de 1.1), lo ven 3,107 Mins y a 1,212 les llega por un contacto (con 1.0, sin canales: 3,854 y 1,172).

### Qué no se logró del agregado

- **El sueldo no cambia con la zona.** El dato existe (mismo decil: 5,456 MXN por ocupado en zona baja frente a 12,466 en alta), pero cambiar el ingreso toca la base de 0.9 y la puerta. La ficha lo dice; el ingreso no se toca.
- **CONAPO y CONEVAL no se usaron.** El índice de marginación urbana y el rezago social por AGEB no vienen en las encuestas ni traen ingreso, así que habría que inventar el puente. El estrato del INEGI sí está en las tres.
- **ENSU no se usó.** Es trimestral, solo urbana y sin estrato; la ENVIPE ya trae estrato y delitos.
- **Exposición a publicidad por canal:** no hay dato público por persona (el IFT publica audiencias por empresa). El «cómo llega» usa el uso del canal y la atención de la fórmula; el anuncio va solo por redes (supuesto).
- **Rapidez de resolución:** la ENVIPE da la duración del trámite y si se resolvió, no los días hasta resolver.
- **Supuestos sin calibrar:** la agrupación por cuadra (70 %), las apps sin correlación entre sí y la razón zona/lugar aplicada a cada probabilidad de 1.0.

## 10. Escala: 10,000, 100,000 y 1,000,000 de Mins (agregado de Alan)

> «veamos qué implicaría aumentar más Mins, como 100,000 o 1,000,000».

**De dónde salen los números.** Lo medido sale de la caché de las corridas de 10,000 con 1.0 y 1.1 (`escala-medir.mjs`: 59,213 llamadas a Snap, 59,213 `ok`; las fichas de 1.1 traen dos líneas más) y de una prueba corta sin red ni modelo que arma el mundo y su red a 10,000 y a 100,000 (`escala-prueba.mjs`). Para 100,000 y 1,000,000 se multiplica lo medido por Min; nada más se supone. Precios después de la promoción (terminó el 13-dic): Snap 1.3, 0.04 USD por millón de tokens de entrada y salida gratis ([subq.ai/subq-snap-1-3](https://subq.ai/subq-snap-1-3)); Savant 1.4, 0.10 de entrada y 0.50 de salida por millón ([subq.ai/pricing](https://subq.ai/pricing)). Límites ([docs.subq.ai/using-the-api/rate-limits](https://docs.subq.ai/using-the-api/rate-limits)): Snap 100 a la vez y 1,200 por minuto por organización; Savant 10 a la vez y 250 por minuto por cuenta, 4 M de contexto.

### Lo medido por Min (corrida de 10,000)

| Medida | Valor |
|---|---:|
| Llamadas a Snap por Min (reacción P4, intención P3, crítica) | 3 |
| Tokens de entrada por Min (P3 + P4 + crítica) | 3,006 (873 + 891 + 1,242) |
| Tokens de salida de Snap | 0 (Snap devuelve probabilidades) |
| Latencia mediana por llamada / p90 | 0.93 s / 1.61 s |
| Ritmo real con 20 a la vez (2 cuentas × 10) | 489 llamadas por minuto |
| Disco de caché por Min | 13.7 KB |
| Lectura larga L: tokens por fila de Min | 103.1 (1,031,333 por 10,000; 91 s) |
| Mundo y red sin modelo: 10,000 / 100,000 | 2.1 s, 161 MB / 18.8 s, 534 MB, 600,000 aristas |
| Difusión, informe exacto y capa de trabajo a 10,000 | 1.3 s, 0.5 s y 1.5 s |

### Por tamaño

| | 10,000 | 100,000 | 1,000,000 |
|---|---:|---:|---:|
| Llamadas a Snap | 30,000 | 300,000 | 3,000,000 |
| Tokens de entrada a Snap | 30.1 M | 300.6 M | 3006.0 M |
| Tiempo al ritmo medido (489/min) | 61 min | 10.2 h | 102.2 h |
| Tiempo al límite de Snap (1,200/min por organización, 100 a la vez) | 25 min | 4.2 h | 41.7 h |
| Costo Snap después de la promoción | $1.20 | $12 | $120 |
| Lectura larga: tokens de las filas | 1.03 M | 10.31 M | 103.13 M |
| ¿Cabe en 4 M de contexto? | sí, una lectura | no: 3 partes o resumir por capas | no: 28 partes o resumir por capas |
| Costo Savant (lectura larga) | $0.11 | $1.04 | $10 |
| Disco de caché de llamadas | 0.13 GB | 1.31 GB | 13.07 GB |
| Mundo y red sin modelo (tiempo) | 2.1 s (medido) | 18.8 s (medido) | 188.0 s (10 mundos de 100,000, ×10 de lo medido) |
| Memoria del mundo | 161 MB (medido) | 534 MB (medido) | 5,340 MB (×10 de lo medido, si se carga entero) |

### Qué escala sin modelo y qué no

- **Sin modelo y casi lineal:** mundo y red (2.1 s a 10,000, 18.8 s a 100,000; 10× la gente cuesta 9.0× el tiempo), genotipo, hogares, capas de trabajo y zona, fórmula, difusión por la red e informe exacto por sector. Son segundos o minutos aun a 1,000,000.
- **Límite duro medido:** el generador de rastro-app (`makeWorld`) rechaza más de 100,000 personas («population inválida»). Para 1,000,000 hay que armar 10 mundos de 100,000 con semillas distintas o cambiar rastro-app (fuera de este encargo). Con 10 mundos se pierden las aristas entre mundos.
- **Memoria:** los scripts cargan todo en memoria (`leerJSONL`). A 100,000 cabe (534 MB el mundo); a 1,000,000 habría que leer por partes.
- **Con modelo:** Snap es lo que manda en tiempo, no en dinero: 3 llamadas por Min. A 1,000,000 son 3 millones de llamadas, unas 42 horas aun al límite de 1,200 por minuto, y unas 100 horas al ritmo que medimos con 20 a la vez.
- **Lectura larga:** 10,000 filas usaron 1.03 M de 4 M. 100,000 ya no caben (10.3 M) y 1,000,000 menos (103.1 M). Hay que leer por capas: una lectura por sector o por lugar con todas sus filas, y una lectura final de los resúmenes. Eso le quita a Savant justo lo que se midió como su ventaja (ver todo junto).

### Qué recomiendo: híbrido

- **Todos los Mins sin modelo:** el mundo, la red, la fórmula y la difusión corren sobre los 100,000 o 1,000,000.
- **Snap para una muestra estratificada con pesos:** por ejemplo 10,000 a 20,000 Mins, con más peso a los segmentos chicos (zona alta, casos raros, cada sector). Con 10,000 el error de muestreo de la adopción total ya es de ±0.9 puntos (IC95), cuatro veces menor que el error por segmento de la propia lectura larga (MAE 0.036).
- **Savant lee la muestra completa en una sola petición**, que es lo que cabe en 4 M y donde ganó a los controles cortos. La adopción por segmento se calcula exacta, no se le pide al modelo.
- **Todos con modelo** solo tiene sentido si se quiere la crítica de cada Min (por ejemplo para alimentar la red con lo que dice cada uno). Cuesta poco en dinero, pero mucho en tiempo y no mejora las cifras por segmento, que ya son estables con 10,000.

## Cómo reproducir

```
MINS_REGLAS=1.0 node mins/harness.mjs --reglas 1.0 --sin-red        (mundo, capa de trabajo y medir-10)
MINS_REGLAS=1.0 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs   (puerta; y con MINS_MUESTRA=replica)
MINS_REGLAS=1.0 MINS_PLANTILLA=P1 node mins/scripts/diez-mil.mjs --n 10000 [--red]
MINS_REGLAS=1.0 node mins/scripts/difusion-10.mjs
MINS_REGLAS=1.0 node mins/scripts/informe-sector-10.mjs
MINS_REGLAS=1.0 node mins/scripts/informe-md-10.mjs
MINS_REGLAS=1.0 node mins/scripts/lectura-larga.mjs [--red]
node mins/scripts/escala-medir.mjs; node mins/scripts/escala-prueba.mjs 10; node mins/scripts/escala-informe.mjs   (escala, §10)
MINS_REGLAS=1.0 node mins/scripts/informe-10.mjs
```

Sin red, todo se repite desde la caché `mins/raw` (no está en el repositorio). Preguntas y fuentes en `mins/1.0/PREGUNTAS.md`; bitácora en `mins/1.0/BITACORA.md`.
