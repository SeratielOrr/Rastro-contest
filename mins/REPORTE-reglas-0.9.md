# Propuesta 0.9: afinado de 0.8 con la ENIGH 2024 y el WID

**Encargo:** item 238 (task_33ee4dcf4236). **Alan:** «Sí, adoptar la 0.8 y seguir afinando».
**Estado:**
- 0.8 es la forma oficial (commit 54c6656; `DECISION-forma-oficial.md`).
- **0.9 es una PROPUESTA para Alan** y no reemplaza a 0.8 sin su sí. El harness sigue usando 0.8 por defecto.

## Resultado
**GH-P34 (b = 2) con reglas 0.9 pasa la puerta completa en las dos muestras** (`protocolo.json → reglas_09`, fijada antes). Es la primera variante (0.9a); no se ajustó nada mirando la puerta ni la réplica.

| GH-P34 (b = 2), reglas 0.9 (propuesta) | N1 (12 del plan) | N4 | M4c | Umbral | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.959 | 0.790 | 0.730 | 1.00 | 76 | 100 % | 0 | 0.756 (0.645) | [0.063, 0.161] | **sí** |
| Réplica | 12 | 1.900 | 0.688 | 0.656 | 1.00 | 76 | 100 % | 0 | 0.786 (0.590) | [0.127, 0.257] | **sí** |

- S1 a S12 pasan en las dos muestras; la más baja es S7, con 91 % en la original.
- El harness --sin-red de 0.9 es repetible.
- revisar-reglas da ok de 0.2 a 0.9, y los sha256 de --sin-red de 0.2, 0.3, 0.6, 0.7 y 0.8 no cambiaron.
- **Llamadas:** unas 2,976 a Snap (SubQ 2 y SubQ 3); Savant 0.

## Qué cambió frente a 0.8
| Lo débil de 0.8 | 0.8 (oficial) | 0.9 (propuesta) | Dato |
|---|---|---|---|
| Margen de M4c en la réplica | +0.021 | **+0.032** | — |
| Hogares con disponible negativo | 23.3 % | **28.9 %** | ENIGH 2024: 29.1 % |
| Parte del ingreso del 1 % de arriba | 12.8 % | **25.6 %** | WID 2026: 25.6 % (modelo); ENIGH 7.3 % |
| Hogares de 1 / 2 / 3 / 4 / 5+ personas | 12.5 / 22.3 / 24.4 / 20.6 / 20.3 % | **13.8 / 21.4 / 22.0 / 20.3 / 22.6 %** | ENIGH 2024: 13.7 / 21.7 / 21.2 / 21.0 / 22.4 % |
| «Por su cuenta» (ingreso / tiempo) | ×1.1 / −0.05 | **×0.481 / +0.016** | ENIGH: mediana 4,656 frente a 9,672; 54.4 horas frente a 56.2 |
| Colchón y peso de la exposición | supuestos | supuestos (sin cambio) | sin dato del INEGI (haría falta la ENFIH 2019) |

- **medir-07 de 0.9:** las 22 pruebas pasan, también las tres que en 0.8 no llegaban a su meta (negativos, cola alta y tamaños de hogar).

## Cómo entra
- **Por su cuenta:** mismo método que patrón y limitación en 0.8.
- **Cola alta:** el piso de la Pareto se escala por bisección hasta el objetivo de la calibración (`calibracion.cola_alta.objetivo_top1`). Otro país pone su propio objetivo.
- **Negativos:** dispersión del margen **entre** hogares del mismo lugar y decil (sorteo vida.margen_hogar). Conserva el margen medio del decil, que se sigue midiendo contra la ENIGH (error 0.005).
- **Hogares:** los menores extra empiezan desde 1 menor, con p0 0.85 y escala de «solo» 0.65 (rejilla fijada).

**Qué queda débil:**
- **El margen de la réplica sigue siendo chico:** +0.032. En m3, el valor del mensaje (0.661) queda apenas debajo de su umbral (0.664); la puerta se mide con la media de los 3.
- **Menos Mins a los que les alcanza Bolsillo:** |A| = 76 en las dos muestras, porque hay más hogares en negativo. Sigue arriba de 60. Discordancia de 8.3 % y 4.2 %, sin puerta.
- **La cola alta es un modelo:** el 25.6 % del WID está ajustado a cuentas nacionales. El ingreso más alto de los Mins llega a 7.0 millones al mes, y el piso de la Pareto se escaló ×2.57.
- **Sin dato del INEGI:** el colchón y el peso de la exposición siguen siendo supuestos.
- **Salario mínimo:** los ocupados hasta 1 SM son 40.4 %, entre la ENIGH (29.6 %) y la ENOE (45.2 %).
- **En medir_1b:** 2 casos al revés de miles, el mismo nivel que en 0.8.
- **Siguen abiertos:** el disponible, N10a (2 y 3 jóvenes con apoyo, que no sirven para medir) y el sexo sin efecto en la ocupación.

## Cómo reproducir
```
node mins/scripts/calibracion-mx.mjs
node mins/harness.mjs --reglas 0.9
MINS_REGLAS=0.9 node mins/scripts/medir-07.mjs
MINS_REGLAS=0.9 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs   (y con MINS_MUESTRA=replica)
node mins/scripts/concordancia-a.mjs mins/corridas-0.9 [--replica] --formas=P34-b2
```
