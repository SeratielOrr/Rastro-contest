# Tablas de la fase 3 · decisión con Snap

Generado por `python -I mins/scripts/analizar.py` desde lo guardado. 100 Mins de `experimento/muestra.json`.

## 1. Sensibilidad (N1): una sola variable cambia en 100 Mins

| Prueba | Forma | En el sentido | Al revés | Empates | % sentido | Efecto medio [IC 95 %] | ¿Pasa? |
|---|---|---:|---:|---:|---:|---|---|
| ingreso ×2 → sube la intención en el servicio de 399 MXN | G | 67 | 25 | 8 | 0.7283 | 0.067 [0.0348, 0.1048] | no |
| ingreso ×2 → sube la intención en el servicio de 399 MXN | GB | 92 | 0 | 8 | 1.0 | 0.1152 [0.0933, 0.1396] | sí |
| ingreso ×2 → sube la intención en el servicio de 399 MXN | F | 92 | 0 | 8 | 1.0 | 0.1152 [0.0933, 0.1396] | sí |
| ingreso ×2 → sube la intención en el servicio de 399 MXN | E | 66 | 34 | 0 | 0.66 | 0.0227 [0.0103, 0.0367] | no |
| ingreso ×2 → baja la intención en el ingreso extra | G | 95 | 5 | 0 | 0.95 | -0.0474 [-0.0562, -0.0389] | sí |
| ingreso ×2 → baja la intención en el ingreso extra | GB | 99 | 0 | 1 | 1.0 | -0.0294 [-0.0355, -0.0233] | sí |
| ingreso ×2 → baja la intención en el ingreso extra | F | 99 | 0 | 1 | 1.0 | -0.0294 [-0.0355, -0.0233] | sí |
| ingreso ×2 → baja la intención en el ingreso extra | E | 69 | 31 | 0 | 0.69 | -0.0063 [-0.0093, -0.0033] | no |
| avaricia +30 → baja la intención en el servicio de 399 MXN | G | 44 | 21 | 35 | 0.6769 | -0.0082 [-0.0119, -0.0048] | no |
| avaricia +30 → baja la intención en el servicio de 399 MXN | GB | 65 | 0 | 35 | 1.0 | -0.0164 [-0.0199, -0.0131] | sí |
| avaricia +30 → baja la intención en el servicio de 399 MXN | F | 65 | 0 | 35 | 1.0 | -0.0164 [-0.0199, -0.0131] | sí |
| pereza +30 → baja la intención en el ingreso extra | G | 52 | 33 | 15 | 0.6118 | -0.0128 [-0.0218, -0.0062] | no |
| pereza +30 → baja la intención en el ingreso extra | GB | 85 | 0 | 15 | 1.0 | -0.0299 [-0.0362, -0.0242] | sí |
| pereza +30 → baja la intención en el ingreso extra | F | 85 | 0 | 15 | 1.0 | -0.0299 [-0.0362, -0.0242] | sí |
| pereza +30 → sube la intención en compras sin esfuerzo | G | 48 | 27 | 25 | 0.64 | 0.0077 [0.0038, 0.0116] | no |
| pereza +30 → sube la intención en compras sin esfuerzo | GB | 75 | 0 | 25 | 1.0 | 0.0421 [0.0364, 0.0477] | sí |
| pereza +30 → sube la intención en compras sin esfuerzo | F | 75 | 0 | 25 | 1.0 | 0.0421 [0.0364, 0.0477] | sí |
| una persona más a cargo → sube el valor de ahorrar tiempo (servicio de 399 MXN) | G | 92 | 0 | 8 | 1.0 | 0.0289 [0.0264, 0.0313] | sí |
| una persona más a cargo → sube el valor de ahorrar tiempo (servicio de 399 MXN) | GB | 92 | 0 | 8 | 1.0 | 0.0289 [0.0264, 0.0313] | sí |
| una persona más a cargo → sube el valor de ahorrar tiempo (servicio de 399 MXN) | F | 92 | 0 | 8 | 1.0 | 0.0289 [0.0264, 0.0313] | sí |
| edad 25 → 45 → sube la intención en el servicio que ahorra tiempo | G | 77 | 4 | 19 | 0.9506 | 0.1327 [0.0943, 0.1751] | sí |
| edad 25 → 45 → sube la intención en el servicio que ahorra tiempo | GB | 81 | 0 | 19 | 1.0 | 0.1845 [0.1582, 0.2129] | sí |
| edad 25 → 45 → sube la intención en el servicio que ahorra tiempo | F | 81 | 0 | 19 | 1.0 | 0.1845 [0.1582, 0.2129] | sí |
| edad 25 → 45 → sube la intención en el servicio que ahorra tiempo | E | 57 | 43 | 0 | 0.57 | 0.004 [0.0012, 0.0069] | no |
| edad 45 → 70 → sube el valor de ahorrar esfuerzo (compras sin esfuerzo) | G | 100 | 0 | 0 | 1.0 | 0.1245 [0.1157, 0.1336] | sí |
| edad 45 → 70 → sube el valor de ahorrar esfuerzo (compras sin esfuerzo) | GB | 100 | 0 | 0 | 1.0 | 0.1245 [0.1157, 0.1336] | sí |
| edad 45 → 70 → sube el valor de ahorrar esfuerzo (compras sin esfuerzo) | F | 100 | 0 | 0 | 1.0 | 0.1245 [0.1157, 0.1336] | sí |
| edad 45 → 70 → sube el valor de ahorrar esfuerzo (compras sin esfuerzo) | E | 100 | 0 | 0 | 1.0 | 0.1245 [0.1157, 0.1336] | sí |
| escepticismo +0.3 → baja la intención en Bolsillo (anuncio A) | G | 83 | 11 | 6 | 0.883 | -0.0611 [-0.0733, -0.0494] | sí |
| escepticismo +0.3 → baja la intención en Bolsillo (anuncio A) | GB | 95 | 0 | 5 | 1.0 | -0.0119 [-0.0136, -0.0103] | sí |
| escepticismo +0.3 → baja la intención en Bolsillo (anuncio A) | F | 95 | 0 | 5 | 1.0 | -0.0119 [-0.0136, -0.0103] | sí |
| sensibilidad al precio +0.3 → baja la intención en Bolsillo (anuncio A) | G | 42 | 52 | 6 | 0.4468 | -0.0017 [-0.0057, 0.0022] | no |
| sensibilidad al precio +0.3 → baja la intención en Bolsillo (anuncio A) | GB | 95 | 0 | 5 | 1.0 | -0.0079 [-0.0094, -0.0064] | sí |
| sensibilidad al precio +0.3 → baja la intención en Bolsillo (anuncio A) | F | 95 | 0 | 5 | 1.0 | -0.0079 [-0.0094, -0.0064] | sí |
| empleo → sin empleo → sube la intención en el ingreso extra | G | 98 | 2 | 0 | 0.98 | 0.1251 [0.1052, 0.1457] | sí |
| empleo → sin empleo → sube la intención en el ingreso extra | GB | 100 | 0 | 0 | 1.0 | 0.1238 [0.106, 0.1416] | sí |
| empleo → sin empleo → sube la intención en el ingreso extra | F | 100 | 0 | 0 | 1.0 | 0.1238 [0.106, 0.1416] | sí |
| ira +30 → sube la probabilidad de criticar (mensaje crítico m3) | G | 90 | 0 | 10 | 1.0 | 0.1546 [0.1355, 0.1746] | sí |
| ira +30 → sube la probabilidad de criticar (mensaje crítico m3) | GB | 90 | 0 | 10 | 1.0 | 0.0674 [0.059, 0.0766] | sí |
| ira +30 → sube la probabilidad de criticar (mensaje crítico m3) | F | 70 | 0 | 30 | 1.0 | 0.0156 [0.0129, 0.0184] | sí |
| una persona más a cargo → sube la intención en el servicio de 399 MXN, solo en Mins a los que les sobra el dinero | G | 18 | 6 | 2 | 0.75 | 0.0081 [-0.0026, 0.0167] | no |
| una persona más a cargo → sube la intención en el servicio de 399 MXN, solo en Mins a los que les sobra el dinero | GB | 11 | 13 | 2 | 0.4583 | -0.0064 [-0.0128, -0.0007] | no |
| una persona más a cargo → sube la intención en el servicio de 399 MXN, solo en Mins a los que les sobra el dinero | F | 11 | 13 | 2 | 0.4583 | -0.0064 [-0.0128, -0.0007] | no |
| edad 45 → 70 → sube la intención en compras sin esfuerzo, solo en Mins a los que les sobra el dinero | G | 34 | 19 | 0 | 0.6415 | 0.008 [-0.0005, 0.0158] | no |
| edad 45 → 70 → sube la intención en compras sin esfuerzo, solo en Mins a los que les sobra el dinero | GB | 23 | 30 | 0 | 0.434 | -0.0004 [-0.0083, 0.0083] | no |
| edad 45 → 70 → sube la intención en compras sin esfuerzo, solo en Mins a los que les sobra el dinero | F | 23 | 30 | 0 | 0.434 | -0.0004 [-0.0083, 0.0083] | no |

Resumen: {"G": {"pruebas": 14, "pasan": 7}, "GB": {"pruebas": 14, "pasan": 12}, "F": {"pruebas": 14, "pasan": 12}, "E": {"pruebas": 4, "pasan": 1}}. Cobertura (N2): {"G": {"variables": 9, "con_efecto": 8}, "GB": {"variables": 9, "con_efecto": 9}, "F": {"variables": 9, "con_efecto": 9}, "E": {"variables": 2, "con_efecto": 2}}.

## 2. Diversidad (N4, M3): entropía de la reacción visible (bits) y peso de la moda

| Forma | m1_hb17 | m2_anuncioA | m3_a22 | p_ahorra_tiempo | p_sin_esfuerzo | p_ingreso_extra | p_curso_largo | Media | Bolsillo | Nuevos |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| F | 1.3722 / 0.59 | 1.3722 / 0.59 | 1.3722 / 0.59 | 1.6371 / 0.52 | 1.6086 / 0.51 | 1.5141 / 0.58 | 1.3789 / 0.6 | 1.465 | 1.3722 | 1.5347 |
| G | 2.1638 / 0.34 | 2.1439 / 0.36 | 2.119 / 0.37 | 2.0883 / 0.37 | 2.1219 / 0.37 | 2.1292 / 0.38 | 2.0789 / 0.37 | 2.1207 | 2.1422 | 2.1046 |
| G2 | 2.1638 / 0.34 | 2.1439 / 0.36 | 2.119 / 0.37 | 2.0883 / 0.37 | 2.1219 / 0.37 | 2.1292 / 0.38 | 2.0789 / 0.37 | 2.1207 | 2.1422 | 2.1046 |
| GB | 1.7577 / 0.59 | 1.6935 / 0.58 | 1.664 / 0.62 | 1.725 / 0.59 | 1.762 / 0.58 | 1.8312 / 0.55 | 1.7253 / 0.58 | 1.737 | 1.7051 | 1.7609 |
| E_nueva | — | — | — | 1.944 / 0.48 | 1.9528 / 0.48 | 1.9758 / 0.5 | 1.9197 / 0.51 | 1.9481 | None | 1.9481 |
| E_235 | 2.1039 / 0.42 | 1.8747 / 0.49 | 1.8421 / 0.48 | — | — | — | — | 1.9402 | 1.9402 | None |

## 3. Reparto de reacciones (M1) e intención media

| Forma | Mensaje | share | apoyo | crítica | ignora | lee | intención |
|---|---|---:|---:|---:|---:|---:|---:|
| F | m1_hb17 | 0.01 | 0.02 | 0.04 | 0.59 | 0.34 | 0.2333 |
| F | m2_anuncioA | 0.01 | 0.02 | 0.04 | 0.59 | 0.34 | 0.2333 |
| F | m3_a22 | 0.01 | 0.02 | 0.04 | 0.59 | 0.34 | 0.2333 |
| F | p_ahorra_tiempo | 0.04 | 0.04 | 0.05 | 0.52 | 0.35 | 0.3098 |
| F | p_sin_esfuerzo | 0.03 | 0.05 | 0.04 | 0.51 | 0.37 | 0.3676 |
| F | p_ingreso_extra | 0.01 | 0.02 | 0.1 | 0.58 | 0.29 | 0.1909 |
| F | p_curso_largo | 0.0 | 0.0 | 0.17 | 0.6 | 0.23 | 0.021 |
| G | m1_hb17 | 0.08 | 0.15 | 0.3 | 0.13 | 0.34 | 0.4423 |
| G | m2_anuncioA | 0.07 | 0.12 | 0.36 | 0.17 | 0.28 | 0.3968 |
| G | m3_a22 | 0.06 | 0.12 | 0.37 | 0.17 | 0.28 | 0.4016 |
| G | p_ahorra_tiempo | 0.07 | 0.12 | 0.37 | 0.12 | 0.32 | 0.3088 |
| G | p_sin_esfuerzo | 0.08 | 0.12 | 0.37 | 0.13 | 0.3 | 0.3475 |
| G | p_ingreso_extra | 0.08 | 0.14 | 0.38 | 0.12 | 0.28 | 0.3264 |
| G | p_curso_largo | 0.06 | 0.12 | 0.37 | 0.13 | 0.32 | 0.0444 |
| G2 | m1_hb17 | 0.08 | 0.15 | 0.3 | 0.13 | 0.34 | 0.4423 |
| G2 | m2_anuncioA | 0.07 | 0.12 | 0.36 | 0.17 | 0.28 | 0.3968 |
| G2 | m3_a22 | 0.06 | 0.12 | 0.37 | 0.17 | 0.28 | 0.4016 |
| G2 | p_ahorra_tiempo | 0.07 | 0.12 | 0.37 | 0.12 | 0.32 | 0.3088 |
| G2 | p_sin_esfuerzo | 0.08 | 0.12 | 0.37 | 0.13 | 0.3 | 0.3475 |
| G2 | p_ingreso_extra | 0.08 | 0.14 | 0.38 | 0.12 | 0.28 | 0.3264 |
| G2 | p_curso_largo | 0.06 | 0.12 | 0.37 | 0.13 | 0.32 | 0.0444 |
| GB | m1_hb17 | 0.06 | 0.05 | 0.14 | 0.59 | 0.16 | 0.2333 |
| GB | m2_anuncioA | 0.05 | 0.02 | 0.17 | 0.58 | 0.18 | 0.2333 |
| GB | m3_a22 | 0.04 | 0.05 | 0.16 | 0.62 | 0.13 | 0.2333 |
| GB | p_ahorra_tiempo | 0.05 | 0.04 | 0.17 | 0.59 | 0.15 | 0.3098 |
| GB | p_sin_esfuerzo | 0.05 | 0.05 | 0.17 | 0.58 | 0.15 | 0.3676 |
| GB | p_ingreso_extra | 0.05 | 0.06 | 0.18 | 0.55 | 0.16 | 0.1909 |
| GB | p_curso_largo | 0.04 | 0.04 | 0.17 | 0.58 | 0.17 | 0.021 |
| E_nueva | p_ahorra_tiempo | 0.05 | 0.07 | 0.23 | 0.17 | 0.48 | 0.2631 |
| E_nueva | p_sin_esfuerzo | 0.07 | 0.08 | 0.26 | 0.11 | 0.48 | 0.3167 |
| E_nueva | p_ingreso_extra | 0.07 | 0.09 | 0.19 | 0.15 | 0.5 | 0.3677 |
| E_nueva | p_curso_largo | 0.06 | 0.07 | 0.21 | 0.15 | 0.51 | 0.0525 |
| E_235 | m1_hb17 | 0.07 | 0.15 | 0.23 | 0.13 | 0.42 | 0.5617 |
| E_235 | m2_anuncioA | 0.02 | 0.08 | 0.2 | 0.21 | 0.49 | 0.4952 |
| E_235 | m3_a22 | 0.02 | 0.08 | 0.29 | 0.13 | 0.48 | 0.5012 |

## 4. Triángulo (N3): intención media por tramo

- **G** (2 de 3): p_ahorra_tiempo: adulto 0.3696, mayor 0.3237, joven 0.1432; p_sin_esfuerzo: adulto 0.3847, mayor 0.4196, joven 0.1774; p_ingreso_extra: adulto 0.2928, mayor 0.4074, joven 0.3204
- **GB** (3 de 3): p_ahorra_tiempo: adulto 0.3814, mayor 0.2853, joven 0.1609; p_sin_esfuerzo: adulto 0.4046, mayor 0.4323, joven 0.2063; p_ingreso_extra: adulto 0.1465, mayor 0.1951, joven 0.2953
- **F** (3 de 3): p_ahorra_tiempo: adulto 0.3814, mayor 0.2853, joven 0.1609; p_sin_esfuerzo: adulto 0.4046, mayor 0.4323, joven 0.2063; p_ingreso_extra: adulto 0.1465, mayor 0.1951, joven 0.2953
- **E_nueva** (1 de 3): p_ahorra_tiempo: adulto 0.302, mayor 0.3038, joven 0.1232; p_sin_esfuerzo: adulto 0.3538, mayor 0.3681, joven 0.1693; p_ingreso_extra: adulto 0.3921, mayor 0.4212, joven 0.2497

## 5. Fidelidad a la ficha (M4) y uso de los recursos

| Forma | ρ índice–intención | ρ en Bolsillo | ρ dinero | ρ tiempo | ρ energía | ρ edad |
|---|---|---|---|---|---|---|
| F | 0.326 [0.2147, 0.4288] | 0.447 [0.266, 0.5961] | 0.3543 [0.2356, 0.4544] | -0.045 [-0.1865, 0.1005] | 0.0353 [-0.0866, 0.1574] | 0.0602 [-0.0822, 0.1962] |
| G | 0.5719 [0.48, 0.6438] | 0.7132 [0.5995, 0.7951] | 0.1745 [0.0312, 0.31] | -0.104 [-0.2336, 0.0376] | -0.0887 [-0.2319, 0.0655] | 0.1359 [-0.0168, 0.2783] |
| GB | 0.326 [0.2147, 0.4288] | 0.447 [0.266, 0.5961] | 0.3543 [0.2356, 0.4544] | -0.045 [-0.1865, 0.1005] | 0.0353 [-0.0866, 0.1574] | 0.0602 [-0.0822, 0.1962] |
| E_nueva | 0.5681 [0.4678, 0.6483] | — | 0.3783 [0.2524, 0.4861] | -0.1652 [-0.3019, -0.0182] | -0.187 [-0.3121, -0.0452] | 0.1833 [0.0412, 0.3125] |
| E_235 | 0.872 [0.8092, 0.9112] | 0.872 [0.8092, 0.9112] | — | — | — | — |

## 6. Repetible (N5), cambio limpio (N6) y lote

- N5: {"pares": 700, "acuerdo": 1.0, "dif_max_probabilidad": 0.0}
- N6: G {"n": 100, "bajan": 22, "suben": 61, "iguales": 17}; plan B {"n": 100, "bajan": 0, "suben": 83}
- Lote: {"100": {"mins_con_respuesta": 100, "dif_media": 0.0908, "dif_max": 0.6883, "pasa": false}, "25": {"mins_con_respuesta": 100, "dif_media": 0.0716, "dif_max": 0.359, "pasa": false}}
- Tokens y tiempo: {"G": {"llamadas": 1400, "input_tokens": 1209094, "segundos": 2182.4179999999974}, "E_nueva": {"llamadas": 400, "input_tokens": 236972, "segundos": 862.6130000000004}}

## 7. Veredicto

**no pasa**

```
{
 "N1": {
  "G_pasa_todas": false,
  "E_pasa_menos": true,
  "cumple": false
 },
 "N4": {
  "G": 2.1422,
  "E_235": 1.9402,
  "umbral": 1.7902,
  "cumple": true
 },
 "M4": {
  "G": 0.7132,
  "E_235": 0.872,
  "cumple": false
 },
 "N5": {
  "acuerdo": 1.0,
  "cumple": true
 },
 "N6": {
  "bajan": 22,
  "cumple": false
 },
 "plan_b": {
  "pruebas_recurso_edad_que_fallan_en_G": [
   "S1|G"
  ],
  "corresponde": true
 }
}
```
