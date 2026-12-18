# Propuesta 0.8: salario mínimo, los más ricos y efectos calibrados con el INEGI

**Encargo:** item 238 (task_e18aa338442e). **Alan:** «deja que el savant coordine; recuerda también ver el salario mínimo y cuánto gana el salario mínimo, también influye, y hay ricos que ganan mucho más que lo que un hogar junto».
**Estado:** **PROPUESTA para Alan.** La forma oficial sigue siendo GH-P34 con reglas 0.7, y el harness sigue usando 0.7 por defecto.

## Resultado
**GH-P34 (b = 2) con reglas 0.8 pasa la puerta completa en las dos muestras**, la misma de 0.7 (`protocolo.json → reglas_08`, fijada antes). Es la primera variante (0.8a); no se ajustó nada después de mirar la puerta.

| GH-P34 (b = 2), reglas 0.8 (propuesta) | N1 (12 del plan) | N4 | M4c | Umbral | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.975 | 0.741 | 0.687 | 1.00 | 85 | 100 % | 0 | 0.744 (0.626) | [0.060, 0.192] | **sí** |
| Réplica | 12 | 1.923 | 0.675 | 0.654 | 1.00 | 74 | 100 % | 0 | 0.794 (0.608) | [0.114, 0.242] | **sí** |

S1 a S12 pasan en las dos muestras: la más baja es 92 % (S1 y S7 en la original). El harness --sin-red de 0.8 es repetible.

**Llamadas:** unas 2,976 a Snap (1,490 en la muestra original y unas 1,486 en la réplica), con SubQ 2 y SubQ 3. Savant: 0.

## Qué cambia frente a 0.7
| Qué | 0.7 (oficial) | 0.8 (propuesta) | Dato |
|---|---|---|---|
| Hogares de 1 / 2 / 3 / 4 / 5+ personas | 18.3 / 22.9 / 20.4 / 12.8 / 25.6 % | 12.5 / 22.3 / 24.4 / **20.6** / 20.3 % | ENIGH 2024: 13.7 / 21.7 / 21.2 / 21.0 / 22.4 % |
| Hogares con disponible negativo | 20.7 % | 23.3 % | ENIGH 2024: 29.1 % |
| Empleados formales que suben al salario mínimo | no existía | 711 de 4,761 con empleo | DOF: 315.04 diarios (440.87 en la frontera) |
| Ocupados hasta 1 SM / de 1 a 2 SM | — | 39.7 / 30.9 % | ENOE 3T-2026: 45.2 / 32.5 %; ENIGH 2024: 29.6 / 32.1 % |
| Parte del ingreso del 1 % de arriba | 6.1 % | 12.8 % | ENIGH 7.3 %; WID 25.6 % |
| Personas que ganan más que un hogar medio | — | 929 (172 más que el percentil 90 de los hogares); el máximo, 2.7 millones al mes | — |
| Patrón (ingreso / tiempo) | ×1.5 / −0.08 (arranque) | ×0.80 / 0 | ENIGH: mediana 7,775 frente a 9,672 del empleo; mismas horas |
| Limitación (ingreso / tiempo) | ×0.45 / +0.10 | ×0.20 / +0.45 | ENIGH: 1,978; 6.2 horas frente a 56.2 |
| Escolaridad superior / posgrado | ×1.6 / ×2.8 | ×1.48 / ×2.61 | ENIGH frente a media superior |
| Doble jornada | −0.10 | −0.03 | ENIGH: 59.6 horas frente a 56.2 |
| Peso de la exposición | 0.5 | 1 (proporcional; supuesto) | — |
| Margen de M4c en la réplica | +0.018 | +0.021 | — |

## Lo nuevo de país, en el archivo de calibración (otro país trae los suyos)
`mins/datos-pais/mx-inegi-2024/calibracion.json` agrega tres bloques:
- **`salario_minimo`:** diario general y de frontera, la parte de cada lugar en la frontera, ENOE y ENIGH.
- **`cola_alta`:** α del ingreso y la parte que se modela.
- **`efectos`:** medianas de ingreso por ocupación y escolaridad, horas de trabajo y hogares con gasto mayor que su ingreso monetario.

**Fuentes:**
- **Salario mínimo:** DOF del 9-dic-2025 (CONASAMI), en `mins/datos-pais/mx-inegi-2024/originales/dof-salarios-minimos-2026.html` (sha256 a44a2095…).
- **ENOE 3T-2026:** boletín 703/26, en `originales/inegi-enoe-3t2026-boletin.pdf` (sha256 8b2fbffa…).
- **Frontera norte:** los 45 municipios del DOF cruzados con el Censo 2020 (44 claves; San Felipe estaba dentro de Ensenada) dan 6.8 % de los adultos del país.
- **Microdatos de la ENIGH 2024:** `datos/mexico/scripts/salario_cola.py` genera `enigh2024_efectos_mins.csv` y `zlfn_poblacion_por_lugar.csv`.
- **Cola alta:** α del ingreso = 1.571, con el top 10 % (59.1 %) y el top 1 % (25.6 %) del WID 2026.

## Cómo entra en los Mins
- **Piso del salario mínimo:** un Min con empleo formal (sorteo vida.formal según la formalidad del lugar) gana al menos 1 SM mensual (diario × 30.4), y el de la frontera con la probabilidad de su lugar. Los informales y los que trabajan por su cuenta no tienen piso, como en la ENOE. El disponible sube la diferencia × el margen del decil.
- **Cola alta:** el 1 % de los adultos con más ingreso recibe percentil 99 × U^(−1/α), con su sorteo vida.cola y un tope de 200 veces el percentil 99. Va después de calibrar los deciles, porque es lo que la ENIGH no capta.
- **Efectos nuevos:** se calibraron con las medianas y las horas de la ENIGH 2024 (método fijado antes). El patrón pasa de ganar 1.5 veces lo del empleado a 0.80, porque el dato iba en contra del valor de arranque.
- **Hogares y negativos:** rejillas sin red, con los objetivos fijados antes.

**Qué queda débil:**
- **El margen de la réplica sigue justo.** Pasa por +0.021: apenas más que en 0.7 (+0.018), y no lo busqué mirando la réplica. En m3, el valor del mensaje (0.646) sigue debajo de su umbral (0.653).
- **Negativos:** 23.3 % frente a 29.1 %. La rejilla fijada (dispersión dentro del decil) no llega a ±3 puntos. Para acercarse habría que mover el gasto entre hogares, no dentro de ellos.
- **Cola alta:** el 1 % de arriba se lleva 12.8 % del ingreso, debajo de la meta de 15 % (WID 25.6 %). Con 10,000 Mins el 1 % son 100 personas; un α de WID aplicado solo a ese 1 % no reproduce toda la parte del WID, que además es un modelo.
- **Hogares de 3 personas:** 24.4 % frente a 21.2 % (+3.2 puntos).
- **Salario mínimo:** la parte de ocupados hasta 1 SM (39.7 %) queda entre la ENIGH (29.6 %) y la ENOE (45.2 %). El ingreso de los Mins es total, no solo laboral.
- **Sin dato del INEGI:** el colchón del patrimonio sigue con el valor de arranque (haría falta la ENFIH 2019), y el peso 1 de la exposición es un supuesto de proporcionalidad.
- **Hallazgo pendiente:** en la ENIGH, «por su cuenta» gana la mitad que «empleo» (0.48), pero las reglas le dan ×1.1 desde 0.2. No es un efecto nuevo y no lo toqué.
- **Siguen abiertos, sin cambios:** el disponible, N10a (grupos de 4 y 5 jóvenes con apoyo) y el sexo sin efecto en la ocupación.

## Cómo reproducir
```
python datos/mexico/scripts/salario_cola.py        (microdatos en la caché MX_CACHE)
node mins/scripts/calibracion-mx.mjs
node mins/harness.mjs --reglas 0.8
MINS_REGLAS=0.8 node mins/scripts/medir-07.mjs     → mins/tablas-reglas-0.8.md
MINS_REGLAS=0.8 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs   (y con MINS_MUESTRA=replica)
node mins/scripts/concordancia-a.mjs mins/corridas-0.8 [--replica] --formas=P34-b2
```
