# Reporte 236-F1 · ok · pasos 20/60
Hice: harness `node mins/harness.mjs` (revisar → mundo → genotipo → fenotipo → sensibilidad) con `mins/reglas-0.2.json` como única fuente de números; tablas en `mins/tablas-fase-1.md`.
Cambié (todo nuevo, solo en `mins/`): `reglas-0.2.json`, `config.json`, `harness.mjs`, `.gitignore`, `scripts/{comun,mundo,genotipo,fenotipo,sensibilidad,revisar-reglas}.mjs`, `corridas/*`, `tablas-fase-1.md` y este reporte.
Comprobé:
- `node mins/harness.mjs` dos veces, la segunda tras borrar `mins/corridas` → los mismos sha256 de manifiesto (10,000: `7f0311c6…1d33`; 1,000: `eb2631e1…5ff1`; 100: `2de4f68d…f449`; mundo: `65f733f7…472c`).
- `node mins/harness.mjs --sin-red` → los mismos cuatro sha256.
- Triángulo de los 10,000 contra `prototipo-formulas.md` §1 → diferencia máxima por celda de 0 (joven 0.686/0.273/0.867; adulto 0.274/0.454/0.611; mayor 0.724/0.446/0.359).
- Sensibilidad en 2,000 Mins → 42 pruebas, **0 al revés** en total. Una prueba queda diferida, ver «Falta o riesgo».
- Identidad (`mins/corridas/identidad.json`): sha256 de [min_id, edad, rasgos, modificadores, sensibilidad al precio] de un `makeWorld`+`minProfile` recién generado = sha256 del genotipo en los tres casos (10,000: `c11df66a…b2dc`).
- `node mins/scripts/revisar-reglas.mjs <reglas + variable_de_prueba>` → exit 1, «variable_de_prueba: decorado (sin influye_en, sin pruebas)». Sin ella → exit 0, «29 variables, 14 rasgos de 14». La variable vive en una copia temporal y nunca entró al registro.
Falta o riesgo:
- Los 7 campos nuevos de rasgos existen en el fenotipo y tienen prueba, pero **todavía no entran a ninguna decisión**. Los consumirán Snap (fase 3), la voz (fase 4) y las rondas (fase 5).
- La prueba de `presion_social` es de rondas y quedó declarada con `fase: 5`. Aquí no se mide.
- Los JSONL de 10,000 y del mundo no van en git (`mins/.gitignore`). Se rehacen con el harness y se comprueban por sha256.

## Decisiones de Alan aplicadas (provisionales)
La edad fija el tiempo, el dinero y la energía mediante `curvas`, con la suerte individual del plan; esto vale solo en `mins/`, y rastro-app sigue en 0.1. Cortes de edad: 18–29, 30–59 y 60+ (`cortes_edad`). Rama `mins-deciden`.

## Los 14 rasgos y su papel
Las fórmulas siguen el estilo del plan: x = (rasgo − 10)/90; los campos nuevos son `0.2 + 0.8·(suma ponderada)` (de 0.2 a 1) y `peso_estatus` es un multiplicador de 0.5 a 1.5. Ningún valor de rasgo cambió. `indices.D` e `indices.C` son copia sin cambio de `derive()` (rules.ts, 0.1).

| Rasgo | Papel | Fórmula (campo del fenotipo) | Prueba (+30) | Origen |
|---|---|---|---|---|
| soberbia | Valor del estatus | vale.estatus 0.6; D 0.2; C 0.25 | sube gana.estatus (curso) | plan |
| envidia | Valor del estatus; menos apoyo a otros | vale.estatus 0.4; D 0.15; propension.apoyar −0.3 | sube gana.estatus; baja apoyar | plan + nuevo |
| avaricia | Dolor de pagar; valor de ganar dinero | duele.dinero 0.6; vale.dinero | baja intención (399 MXN); sube dolor del precio | plan |
| pereza | Energía y costo del esfuerzo | energía −0.12; duele/vale.energia | baja interés (ingreso extra); sube interés (sin esfuerzo) | plan |
| diligencia | Energía | energía +0.12 | sube energía; baja costo de esfuerzo | plan |
| paciencia | Dolor del tiempo; menos crítica | duele/vale.tiempo (inverso); propension.criticar −0.3 | baja valor de ahorrar tiempo; baja criticar | plan + nuevo |
| templanza | Temor al riesgo; freno; menos impulso | teme_riesgo 0.2; freno_impulso 0.3; vale.inmediato −0.3; D −0.25 | sube costo del riesgo | plan |
| **ira** | Propensión a criticar | propension.criticar = 0.2+0.8·(0.7·ira + 0.3·(1−paciencia)); D 0.4 | sube criticar; sube D | nuevo |
| **generosidad** | Compartir y recomendar | propension.compartir = 0.2+0.8·(0.7·generosidad + 0.3·caridad); C 0.45 | sube compartir; sube C | nuevo |
| **caridad** | Apoyar y comentar a favor | propension.apoyar = 0.2+0.8·(0.7·caridad + 0.3·(1−envidia)) | sube apoyar | nuevo |
| **gula** | Valor del placer inmediato | vale.inmediato = 0.2+0.8·(0.7·gula + 0.3·(1−templanza)) | sube vale.inmediato | nuevo |
| **lujuria** | Atracción por lo novedoso, sensorial o la imagen | vale.novedad = 0.2+0.8·(0.7·lujuria + 0.3·(1−castidad)) | sube vale.novedad | nuevo |
| **castidad** | Freno ante lo impulsivo | freno_impulso = 0.2+0.8·(0.7·castidad + 0.3·templanza) | sube freno; baja novedad | nuevo |
| **humildad** | Le quita peso al estatus | peso_estatus = 0.5 + (1−humildad) | baja peso_estatus | nuevo |

Por qué así: cada rasgo nuevo es el motor principal (0.7) de un solo campo, y su pareja natural del par pecado–virtud lo modula (0.3). Así el campo se explica con dos rasgos. Ira y generosidad toman las ideas del encargo. A caridad le di «apoyar», el lado positivo de criticar, para que las cinco reacciones del experimento 235 (crítica, apoyo, compartir…) tengan cada una su rasgo. Para humildad elegí un multiplicador y dejé intacta la fórmula de vale.estatus del plan.

## Fallas y mejoras
- Fallas: el ajuste del tope de `a_cargo` (máximo 3) y la comprobación de identidad contra un mundo recién generado (no contra lo guardado) se corrigieron después de la primera corrida; ningún resultado previo se usó.
- Mejora: la fase 2 debe pasar `peso_estatus`, `vale.inmediato` y `vale.novedad` a `lectura`. Para eso hace falta que la propuesta tenga ejes «inmediato» y «novedad»; hoy el plan no los tiene, así que lo decide Alan.
- Mejora: `sensibilidad.mjs` guarda la tabla de referencia del prototipo dentro del script. Convendría leerla de `prototipo-formulas.json` o del registro.
- Mejora: `mundo` tarda 2 s; los 3 min del plan venían del prototipo, no de esto.
