# Reglas 1.1 · zona, seguridad por zona, canales y casos raros (pruebas)

Generado por `MINS_REGLAS=1.1 node mins/scripts/medir-11.mjs`. Sin red. Calibración: `mins/datos-pais/mx-inegi-2024/calibracion-1.1.json`. Zona = estrato socioeconómico del INEGI de la manzana (1 bajo … 4 alto).

Mins por zona: 1_bajo 1549, 2_medio_bajo 4413, 3_medio_alto 2272, 4_alto 1766. Casos raros: 56 Mins ricos (decil 10 del país) en zona baja y 10 pobres (decil 1) en zona alta.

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

## Zona por lugar y decil: Mins (ENIGH 2024), %

| Lugar | Deciles | Hogares | 1_bajo | 2_medio_bajo | 3_medio_alto | 4_alto |
|---|---|---:|---:|---:|---:|---:|
| cdmx | deciles 1-3 | 133 | 1.5 (2.3) | 43.6 (39.8) | 42.1 (46) | 12.8 (11.9) |
| cdmx | deciles 4-7 | 178 | 0.6 (0.8) | 33.7 (22.8) | 30.9 (43.7) | 34.8 (32.7) |
| cdmx | deciles 8-10 | 134 | 0 (0) | 13.4 (9) | 25.4 (28.1) | 61.2 (62.9) |
| ciudad_grande | deciles 1-3 | 651 | 5.8 (6.1) | 46.7 (51) | 33.5 (33.3) | 14 (9.6) |
| ciudad_grande | deciles 4-7 | 870 | 3.6 (3.2) | 39.2 (40.8) | 33.6 (38.1) | 23.7 (18) |
| ciudad_grande | deciles 8-10 | 652 | 1.5 (1.4) | 29.1 (24.6) | 27.3 (32.2) | 42 (41.9) |
| ciudad_chica | deciles 1-3 | 467 | 28.7 (23.4) | 53.7 (62.2) | 16.7 (13.4) | 0.9 (0.9) |
| ciudad_chica | deciles 4-7 | 624 | 15.7 (13.4) | 59.6 (63.7) | 21.6 (20.3) | 3 (2.6) |
| ciudad_chica | deciles 8-10 | 468 | 10 (7.6) | 50.6 (53.6) | 25.6 (28.4) | 13.7 (10.5) |
| rural | deciles 1-3 | 290 | 61 (63.8) | 39 (35.7) | 0 (0.5) | 0 (0) |
| rural | deciles 4-7 | 386 | 45.1 (47.1) | 51.8 (51.3) | 2.1 (1.4) | 1 (0.2) |
| rural | deciles 8-10 | 291 | 36.4 (31.3) | 52.9 (63.1) | 6.5 (3.8) | 4.1 (1.8) |

## Colonia insegura por lugar × zona: Mins y ENVIPE 2026, %

| Lugar | Zona | Mins | Mins | ENVIPE |
|---|---|---:|---:|---:|
| cdmx | 2_medio_bajo | 227 | 55.9 | 53.1 |
| cdmx | 3_medio_alto | 265 | 48.7 | 51.3 |
| cdmx | 4_alto | 332 | 34 | 29.2 |
| ciudad_grande | 1_bajo | 142 | 50.7 | 46.8 |
| ciudad_grande | 2_medio_bajo | 1573 | 46.6 | 46.6 |
| ciudad_grande | 3_medio_alto | 1309 | 39 | 37.6 |
| ciudad_grande | 4_alto | 1193 | 24 | 23.5 |
| ciudad_chica | 1_bajo | 508 | 40.4 | 34 |
| ciudad_chica | 2_medio_bajo | 1647 | 39.2 | 36.7 |
| ciudad_chica | 3_medio_alto | 639 | 23.9 | 27.2 |
| ciudad_chica | 4_alto | 201 | 18.9 | 17.8 |
| rural | 1_bajo | 895 | 24.1 | 25.2 |
| rural | 2_medio_bajo | 966 | 27.4 | 27.6 |

## Canales por zona × edad: Mins (ENDUTIH 2024), %

| Zona | Edad | Mins | tv | radio | internet | whatsapp | facebook | youtube | tiktok | instagram |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1_bajo | 18-29 | 323 | 72.8 (76.6) | 26.6 (30.2) | 90.7 (91) | 84.5 (84.3) | 80.5 (82.4) | 35.3 (31.7) | 32.5 (27.1) | 35 (32.9) |
| 1_bajo | 30-59 | 761 | 74.9 (78.8) | 37.2 (36.1) | 67.7 (68.2) | 61.2 (60.8) | 50.3 (51.6) | 20.5 (20.4) | 10.9 (9.9) | 6.7 (6.8) |
| 1_bajo | 60+ | 465 | 72.9 (71.5) | 35.7 (37.7) | 26.7 (22.4) | 20.6 (17) | 13.3 (10.2) | 5.8 (5.3) | 1.7 (1.4) | 0.6 (0.3) |
| 2_medio_bajo | 18-29 | 931 | 92.8 (92.6) | 35.6 (33.2) | 97.5 (97.1) | 88.1 (88.9) | 90.1 (88.5) | 35.3 (34.5) | 37.1 (36.5) | 53.8 (53.6) |
| 2_medio_bajo | 30-59 | 2250 | 93.8 (93.1) | 39.1 (38.9) | 86.9 (87.6) | 77.6 (78.3) | 70.6 (70) | 27.9 (27) | 17.2 (16.1) | 17.5 (16.3) |
| 2_medio_bajo | 60+ | 1232 | 93.3 (92) | 44.2 (46.8) | 40.7 (41.8) | 32.6 (32.8) | 22.6 (21.8) | 10.8 (11) | 1.8 (2.3) | 2.4 (2) |
| 3_medio_alto | 18-29 | 439 | 95 (95.6) | 33 (32.8) | 97.7 (98.2) | 88.6 (88) | 88.6 (87.3) | 39.4 (39.7) | 43.5 (41.3) | 72 (70.2) |
| 3_medio_alto | 30-59 | 1209 | 96.4 (95.8) | 41.7 (41.7) | 94.6 (94.5) | 85.6 (84.8) | 78.4 (79.1) | 29.9 (30.2) | 20.5 (20.8) | 29.7 (31.5) |
| 3_medio_alto | 60+ | 624 | 94.6 (96.9) | 52.4 (53.3) | 58 (60.8) | 47 (49.2) | 28.8 (32.2) | 14.9 (17.3) | 4.8 (4.4) | 2.6 (4.7) |
| 4_alto | 18-29 | 300 | 95 (96.4) | 34 (33.6) | 99.3 (99) | 88.7 (87.8) | 87 (84.6) | 47.7 (45.9) | 44.7 (45.5) | 74.3 (77.1) |
| 4_alto | 30-59 | 987 | 96.8 (97.3) | 35.9 (36.8) | 98.4 (97.5) | 82.8 (83.5) | 81.4 (80) | 35.7 (34.3) | 25.6 (24.7) | 49.8 (48.8) |
| 4_alto | 60+ | 479 | 98.1 (96.9) | 50.7 (51.2) | 75.8 (78.9) | 64.3 (66.6) | 39.9 (43.2) | 23.2 (24.4) | 6.1 (6.7) | 12.3 (12.5) |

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

