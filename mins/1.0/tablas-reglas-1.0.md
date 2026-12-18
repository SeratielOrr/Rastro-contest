# Reglas 1.0 · trabajo, seguridad y conexiones (pruebas)

Generado por `MINS_REGLAS=1.0 node mins/scripts/medir-10.mjs`. Sin red. Calibración: `mins/datos-pais/mx-inegi-2024/calibracion-1.0.json`.

Mins con oficio: 6274 de 10000, en 137 de los 163 subgrupos del SINCO 2019; sectores con Mins: 20 de 20.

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

> Diferencia conocida con la ENOE 3T-2026: los Mins tienen más asalariados (75.9 % frente a 68.4 %) y menos por su cuenta (14.9 % frente a 22.2 %). Viene de la ENIGH, la fuente de la ocupación de los Mins desde 0.7. Corregirlo cambiaría el genotipo de 0.9 y, con él, la puerta.

## Los 15 oficios con más Mins

| SINCO | Oficio | Mins | Ingreso mediano del Min (MXN) | Mediana y tope de la ENOE (asalariado) |
|---|---|---:|---:|---|
| 421 | Empleados de ventas y vendedores por teléfono | 381 | 11,270 | 8,180 / 25,000 |
| 834 | Conductores de transporte terrestre con motor | 345 | 14,019 | 11,180 / 38,700 |
| 961 | Trabajadores domésticos | 343 | 5,283 | 5,375 / 15,480 |
| 911 | Trabajadores de apoyo en actividades agropecuarias | 316 | 6,212 | 6,450 / 15,050 |
| 611 | Trabajadores en actividades agrícolas | 289 | 3,774 | 7,740 / 18,060 |
| 511 | Trabajadores en la preparación y servicio de alimentos y bebidas en establecimientos | 265 | 10,009 | 8,600 / 25,000 |
| 411 | Comerciantes en establecimientos | 259 | 8,250 | 12,900 / 79,980 |
| 922 | Trabajadores de apoyo en la construcción y la plomería | 191 | 9,834 | 8,600 / 18,490 |
| 712 | Albañiles y otros trabajadores en la edificación de construcciones | 181 | 10,321 | 12,900 / 25,800 |
| 962 | Trabajadores de limpieza, recamaristas, mozos de limpieza y limpiadores de calzado | 175 | 10,370 | 8,800 / 23,005 |
| 311 | Secretarias, taquígrafos, mecanógrafos, capturistas de datos y operadores de máquinas de oficina | 169 | 21,907 | 12,000 / 40,000 |
| 751 | Trabajadores en la elaboración y procesamiento de alimentos, bebidas y productos de tabaco | 165 | 9,577 | 8,600 / 19,350 |
| 923 | Trabajadores de apoyo en la industria | 161 | 9,691 | 8,600 / 21,500 |
| 233 | Profesores de nivel básico | 142 | 27,813 | 14,000 / 36,000 |
| 263 | Mecánicos y técnicos en mantenimiento y reparación de equipos mecánicos, vehículos de motor, instru- | 134 | 16,257 | 12,900 / 43,000 |
