# Reglas 1.1 · zona, seguridad por zona, canales y casos raros (pruebas)

Generado por `MINS_REGLAS=1.1 node mins/scripts/medir-11.mjs`. Sin red. Calibración: `mins/datos-pais/mx-inegi-2024/calibracion-1.1.json`. Zona = estrato socioeconómico del INEGI de la manzana (1 bajo … 4 alto).

Mins por zona: 1_bajo 1429, 2_medio_bajo 4497, 3_medio_alto 2467, 4_alto 1607. Casos raros: 47 Mins ricos (decil 10 del país) en zona baja y 8 pobres (decil 1) en zona alta.

| Prueba | ¿Pasa? | Detalle |
|---|---|---|
| 1.1 no cambia genotipo, hogares, fenotipo, grupos ni conexiones de 1.0 (sha256 iguales); oficio y posición iguales | **no** | genotipos.jsonl DISTINTO, fenotipos.jsonl DISTINTO, hogares.jsonl DISTINTO, grupos.jsonl DISTINTO, conexiones.jsonl DISTINTO |
| zona por lugar y decil = ENIGH 2024 (error absoluto medio < 3 puntos) | sí | error medio 1.6 puntos en 48 celdas |
| decil más alto → zona más alta (ρ de Spearman > 0.3) | sí | ρ = 0.422 (hogares) |
| casos raros: hogares del decil 10 en zona baja y del decil 1 en zona alta = ENIGH 2024 (dentro del IC95 binomial) | sí | rico en zona baja: 16 hogares de 5144 (ENIGH 0.3 % → esperado 13.7, IC [6.5, 21.0]); pobre en zona alta: 7 (ENIGH 0.2 % → 8.7, IC [3.0, 14.5]) |
| colonia insegura por lugar × zona = ENVIPE 2026 ±6 puntos (celdas con 200+ casos en la ENVIPE y 60+ Mins) | sí | 13 celdas; la más lejana ciudad_chica 1_bajo a 5.2 puntos |
| colonia insegura por lugar sigue = ENVIPE ±4 puntos (como en 1.0) | sí | cdmx 43.7; ciudad_grande 38.3; ciudad_chica 35.2; rural 26.5 |
| zona baja → alta: sube la confianza en vecinos y baja la confianza en el Ministerio Público (ENVIPE: 61.5 → 77.3 y 70.6 → 47.8) | sí | vecinos 61.9 → 80; Ministerio Público 73.5 → 48 |
| uso de cada canal por zona × edad = ENDUTIH 2024 ±5 puntos (celdas con 100+ Mins) | **no** | error medio 1.4 puntos en 96 celdas; la más lejana 1_bajo 18-29 tv a 8.1 |
| más edad → menos TikTok; zona más alta → más Instagram y más internet (ENDUTIH) | sí | TikTok por edad 39 / 18.7 / 2.9; Instagram por zona 10.1 / 20.6 / 30.9 / 45.1; internet por zona 59.3 / 75.6 / 84.8 / 93.1 |
| la capa 1.1 es determinista (dos construcciones, mismo sha256) | sí | c733dc4c6440dde3 |

## Zona por lugar y decil: Mins (ENIGH 2024), %

| Lugar | Deciles | Hogares | 1_bajo | 2_medio_bajo | 3_medio_alto | 4_alto |
|---|---|---:|---:|---:|---:|---:|
| cdmx | deciles 1-3 | 133 | 2.3 (2.3) | 41.4 (39.8) | 44.4 (46) | 12 (11.9) |
| cdmx | deciles 4-7 | 178 | 1.1 (0.8) | 28.1 (22.8) | 41 (43.7) | 29.8 (32.7) |
| cdmx | deciles 8-10 | 134 | 0 (0) | 9 (9) | 26.1 (28.1) | 64.9 (62.9) |
| ciudad_grande | deciles 1-3 | 651 | 4.9 (6.1) | 48.5 (51) | 35.2 (33.3) | 11.4 (9.6) |
| ciudad_grande | deciles 4-7 | 870 | 3.1 (3.2) | 37.5 (40.8) | 39.1 (38.1) | 20.3 (18) |
| ciudad_grande | deciles 8-10 | 652 | 1.2 (1.4) | 26.2 (24.6) | 32.5 (32.2) | 40 (41.9) |
| ciudad_chica | deciles 1-3 | 467 | 26.1 (23.4) | 60.4 (62.2) | 12.6 (13.4) | 0.9 (0.9) |
| ciudad_chica | deciles 4-7 | 624 | 12.5 (13.4) | 63.8 (63.7) | 22 (20.3) | 1.8 (2.6) |
| ciudad_chica | deciles 8-10 | 468 | 9.2 (7.6) | 51.9 (53.6) | 26.9 (28.4) | 12 (10.5) |
| rural | deciles 1-3 | 290 | 61 (63.8) | 37.9 (35.7) | 1 (0.5) | 0 (0) |
| rural | deciles 4-7 | 386 | 42.2 (47.1) | 56 (51.3) | 1.6 (1.4) | 0.3 (0.2) |
| rural | deciles 8-10 | 291 | 34 (31.3) | 58.8 (63.1) | 3.8 (3.8) | 3.4 (1.8) |

## Colonia insegura por lugar × zona: Mins y ENVIPE 2026, %

| Lugar | Zona | Mins | Mins | ENVIPE |
|---|---|---:|---:|---:|
| cdmx | 2_medio_bajo | 191 | 50.3 | 53.1 |
| cdmx | 3_medio_alto | 304 | 50.7 | 51.3 |
| cdmx | 4_alto | 328 | 33.5 | 29.2 |
| ciudad_grande | 1_bajo | 122 | 49.2 | 46.8 |
| ciudad_grande | 2_medio_bajo | 1526 | 46.9 | 46.6 |
| ciudad_grande | 3_medio_alto | 1485 | 39.4 | 37.6 |
| ciudad_grande | 4_alto | 1084 | 23.6 | 23.5 |
| ciudad_chica | 1_bajo | 446 | 39.2 | 34 |
| ciudad_chica | 2_medio_bajo | 1751 | 39.6 | 36.7 |
| ciudad_chica | 3_medio_alto | 632 | 25 | 27.2 |
| ciudad_chica | 4_alto | 166 | 16.3 | 17.8 |
| rural | 1_bajo | 856 | 25.5 | 25.2 |
| rural | 2_medio_bajo | 1029 | 27.3 | 27.6 |

## Canales por zona × edad: Mins (ENDUTIH 2024), %

| Zona | Edad | Mins | tv | radio | internet | whatsapp | facebook | youtube | tiktok | instagram |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1_bajo | 18-29 | 286 | 68.5 (76.6) | 26.9 (30.2) | 92 (91) | 86.4 (84.3) | 81.1 (82.4) | 35.3 (31.7) | 33.6 (27.1) | 35.3 (32.9) |
| 1_bajo | 30-59 | 682 | 74.8 (78.8) | 37.2 (36.1) | 68 (68.2) | 61.6 (60.8) | 50.7 (51.6) | 20.7 (20.4) | 11.1 (9.9) | 5.9 (6.8) |
| 1_bajo | 60+ | 461 | 72 (71.5) | 34.3 (37.7) | 26.2 (22.4) | 20.6 (17) | 12.8 (10.2) | 5.6 (5.3) | 1.5 (1.4) | 0.7 (0.3) |
| 2_medio_bajo | 18-29 | 940 | 93.6 (92.6) | 35.2 (33.2) | 96.9 (97.1) | 87.2 (88.9) | 90.4 (88.5) | 34.9 (34.5) | 36.6 (36.5) | 53 (53.6) |
| 2_medio_bajo | 30-59 | 2286 | 93.8 (93.1) | 38.5 (38.9) | 86.6 (87.6) | 77.3 (78.3) | 70 (70) | 28.1 (27) | 17 (16.1) | 17.5 (16.3) |
| 2_medio_bajo | 60+ | 1271 | 93.2 (92) | 44.8 (46.8) | 40.1 (41.8) | 32.5 (32.8) | 22 (21.8) | 10.1 (11) | 1.9 (2.3) | 2.2 (2) |
| 3_medio_alto | 18-29 | 473 | 94.1 (95.6) | 35.3 (32.8) | 98.1 (98.2) | 89 (88) | 87.7 (87.3) | 38.5 (39.7) | 45 (41.3) | 70.2 (70.2) |
| 3_medio_alto | 30-59 | 1334 | 96.3 (95.8) | 43 (41.7) | 94.1 (94.5) | 84.6 (84.8) | 78 (79.1) | 29.6 (30.2) | 21.4 (20.8) | 30.8 (31.5) |
| 3_medio_alto | 60+ | 660 | 95.9 (96.9) | 50.6 (53.3) | 56.4 (60.8) | 45.5 (49.2) | 27.6 (32.2) | 14.8 (17.3) | 3.9 (4.4) | 2.9 (4.7) |
| 4_alto | 18-29 | 294 | 96.3 (96.4) | 32.3 (33.6) | 98.6 (99) | 88.1 (87.8) | 85 (84.6) | 49.7 (45.9) | 42.5 (45.5) | 75.5 (77.1) |
| 4_alto | 30-59 | 905 | 96.8 (97.3) | 35.2 (36.8) | 98.5 (97.5) | 83 (83.5) | 81.8 (80) | 35 (34.3) | 24.6 (24.7) | 49.1 (48.8) |
| 4_alto | 60+ | 408 | 97.1 (96.9) | 52 (51.2) | 77.2 (78.9) | 64.2 (66.6) | 42.6 (43.2) | 24.3 (24.4) | 6.1 (6.7) | 14.2 (12.5) |

## Lo que dice la zona fuera de los Mins (datos, no simulación)

| Zona | Hogares (ENIGH) | Ingreso mediano del hogar | Por ocupado | Por ocupado, deciles 4-7 | Drenaje | Internet | Jefe con prepa o más |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1_bajo | 15.58 % | 11,543 | 4,724 | 5,456 | 35.1 % | 40.3 % | 14.4 % |
| 2_medio_bajo | 46.35 % | 17,832 | 8,283 | 8,478 | 79.5 % | 66.9 % | 29.2 % |
| 3_medio_alto | 24.3 % | 23,422 | 10,385 | 10,080 | 95.5 % | 83.2 % | 51.8 % |
| 4_alto | 13.77 % | 37,884 | 16,304 | 12,466 | 97.7 % | 94.1 % | 79.7 % |

Mismo decil (4 a 7 de su lugar), distinta zona: el ingreso por ocupado va de 5,456 (zona baja) a 12,466 MXN (zona alta). Es el efecto de vecindario que pide Alan; en 1.1 los Mins lo heredan solo por su decil, no se agrega encima (ver INFORME, «qué no se logró»).

### Resolución de delitos por zona (ENVIPE 2026, por delito)

| Zona | Delitos en la muestra | Se denuncia | Se abre carpeta | «No pasó nada» | Se resolvió (recuperó, reparación o ante juez) | Trámite > 4 h | Trato malo | No denunció por tiempo o desconfianza |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1_bajo | 3,712 | 7.7 | 70.2 | 41.6 | 13.1 | 28.1 | 46.6 | 50 |
| 2_medio_bajo | 16,687 | 8.3 | 72.7 | 36.6 | 13.7 | 36.2 | 41.6 | 59 |
| 3_medio_alto | 11,965 | 8.4 | 75.1 | 37.3 | 11.5 | 34.7 | 47 | 61.1 |
| 4_alto | 7,835 | 9.1 | 76.1 | 41.1 | 14.8 | 30.9 | 44.2 | 65.2 |
| nacional | 40,199 | 8.4 | 73.9 | 38.1 | 13.2 | 34.1 | 44.1 | 60 |

> Lo que dice el dato sobre la idea de Alan: en zona alta hay **menos** colonia insegura (24 % frente a 31-40 %) pero **más** victimización declarada (25 % frente a 11 %), y la resolución es parecida en todas las zonas (13-15 %). La diferencia grande está en la **confianza**: en zona alta se confía más en los vecinos y mucho menos en el Ministerio Público.

## Ejemplo de ficha 1.1

```
ZONA: vive en una zona baja (marginada), aunque su hogar está entre el 10 % de más dinero del país. En su zona un trabajador típico gana 3,769 MXN al mes y 12 de cada 100 jefes de hogar terminaron la prepa. Su casa: sin drenaje, sin agua dentro. De 100 delitos denunciados en zonas así, en 42 no pasa nada. Confía en la policía: no; en el Ministerio Público: no.
MEDIOS: ve televisión; en internet usa WhatsApp, YouTube, Instagram.
```

