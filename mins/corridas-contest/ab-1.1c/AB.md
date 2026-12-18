# A vs B at a glance, rules 1.1c (bolsillo-a-1.1c vs bolsillo-b-1.1c)

**For T08 and T17 only. Do not give this to T02:** bolsillo-b-1.1c is the held-out run for LC-2.
Same 10,000 Mins, same world (seed 419, rules 1.1c), same offer and price (149 MXN). Only the headline changes:
A «¡Controla tus gastos ahora! Ahorro garantizado.» · B «Prueba un plan de ahorro de 7 días con tus gastos.»
Source: `mins/corridas-contest/ab-1.1c/ab.json` (`estadistica.mjs --ab --ids bolsillo-a-1.1c,bolsillo-b-1.1c`, no model). Paired sign-permutation (2,000) and bootstrap 95 % (2,000) per segment, Holm over the 40 fixed segments. The 1.1 table stays in `ab/AB.md` for comparison.

## Headline result [F]
- Adoption: A 0.291 → B 0.305, difference 0.014 [0.013, 0.016], p 0.0005.
- **Small and uniform**, as in 1.1: 39 of 40 segments pass the noise test, from 0.007 to 0.021. Not passing: S12 division = Funcionarios, directores y jefes (no pasa (IC incluye 0)).
- The big change is the **gap**: "exaggerated promise" 0.284 → 0.054; "no time" 0.208 → 0.3.
- Diffusion: the same 3118 Mins see the ad in both runs; word of mouth reaches 1025 (A) vs 1278 (B).

## Gaps (age-weighted share), sorted by change
| Gap | A | B | B − A |
|---|---|---|---|
| promesa_exagerada | 0.284 | 0.054 | -0.23 |
| sin_tiempo | 0.208 | 0.3 | 0.092 |
| ninguno | 0.045 | 0.101 | 0.056 |
| desconfianza_fraude | 0.168 | 0.204 | 0.036 |
| ingreso_irregular | 0.026 | 0.05 | 0.024 |
| precio | 0.226 | 0.244 | 0.018 |
| complicado | 0.001 | 0.005 | 0.004 |
| sin_tarjeta_efectivo | 0.04 | 0.038 | -0.002 |
| no_lo_necesita | 0.002 | 0.004 | 0.002 |

## 40 fixed segments
| Seg | Segment | n | A | B | B − A | 95 % CI | p (Holm) | Noise test C3 |
|---|---|---|---|---|---|---|---|---|
| S01 | sector = Industrias manufactureras | 1005 | 0.295 | 0.308 | 0.013 | [0.01, 0.017] | 0.02 | pasa |
| S02 | sector = Comercio al por menor | 994 | 0.311 | 0.324 | 0.013 | [0.009, 0.016] | 0.02 | pasa |
| S03 | sector = Agricultura, ganadería, forestal, pesca y caza | 755 | 0.242 | 0.252 | 0.01 | [0.006, 0.014] | 0.02 | pasa |
| S04 | sector = Otros servicios (excepto gobierno) | 722 | 0.265 | 0.278 | 0.013 | [0.009, 0.018] | 0.02 | pasa |
| S05 | sector = Construcción | 583 | 0.286 | 0.296 | 0.01 | [0.005, 0.015] | 0.02 | pasa |
| S06 | sector = Hospedaje y preparación de alimentos | 489 | 0.306 | 0.315 | 0.009 | [0.004, 0.015] | 0.02 | pasa |
| S07 | sector = Transportes, correos y almacenamiento | 326 | 0.299 | 0.312 | 0.013 | [0.006, 0.02] | 0.02 | pasa |
| S08 | sector = Servicios educativos | 283 | 0.344 | 0.365 | 0.021 | [0.013, 0.029] | 0.02 | pasa |
| S09 | sector = Actividades gubernamentales | 253 | 0.375 | 0.391 | 0.016 | [0.008, 0.025] | 0.02 | pasa |
| S10 | sector = Servicios de apoyo a los negocios y desechos | 207 | 0.277 | 0.291 | 0.014 | [0.006, 0.023] | 0.02 | pasa |
| S11 | division = Comerciantes, empleados en ventas y agentes de ventas | 832 | 0.313 | 0.327 | 0.014 | [0.01, 0.018] | 0.02 | pasa |
| S12 | division = Funcionarios, directores y jefes | 187 | 0.303 | 0.31 | 0.007 | [-0.002, 0.016] | 0.1599 | no pasa (IC incluye 0) |
| S13 | division = Operadores de maquinaria industrial, ensambladores, choferes y conductores de transporte | 713 | 0.323 | 0.336 | 0.013 | [0.009, 0.018] | 0.02 | pasa |
| S14 | division = Profesionistas y técnicos | 1071 | 0.36 | 0.377 | 0.018 | [0.014, 0.021] | 0.02 | pasa |
| S15 | division = Trabajadores artesanales, en la construcción y otros oficios | 681 | 0.26 | 0.271 | 0.01 | [0.006, 0.015] | 0.02 | pasa |
| S16 | division = Trabajadores auxiliares en actividades administrativas | 422 | 0.33 | 0.342 | 0.012 | [0.006, 0.018] | 0.02 | pasa |
| S17 | division = Trabajadores en actividades agrícolas, ganaderas, forestales, caza y pesca | 386 | 0.233 | 0.245 | 0.012 | [0.007, 0.017] | 0.02 | pasa |
| S18 | division = Trabajadores en actividades elementales y de apoyo | 1578 | 0.248 | 0.258 | 0.01 | [0.007, 0.012] | 0.02 | pasa |
| S19 | division = Trabajadores en servicios personales y de vigilancia | 563 | 0.307 | 0.321 | 0.014 | [0.009, 0.02] | 0.02 | pasa |
| S20 | posicion = asalariado | 4761 | 0.307 | 0.319 | 0.012 | [0.011, 0.014] | 0.02 | pasa |
| S21 | posicion = desocupado | 182 | 0.341 | 0.362 | 0.02 | [0.013, 0.028] | 0.02 | pasa |
| S22 | posicion = empleador (dueño) | 578 | 0.285 | 0.3 | 0.015 | [0.011, 0.02] | 0.02 | pasa |
| S23 | posicion = no trabaja por pago | 3385 | 0.269 | 0.287 | 0.018 | [0.016, 0.02] | 0.02 | pasa |
| S24 | posicion = por su cuenta | 935 | 0.241 | 0.253 | 0.012 | [0.008, 0.016] | 0.02 | pasa |
| S25 | posicion = sin pago | 159 | 0.339 | 0.352 | 0.013 | [0.005, 0.021] | 0.02 | pasa |
| S26 | quintil = Q1 | 2001 | 0.214 | 0.228 | 0.014 | [0.011, 0.016] | 0.02 | pasa |
| S27 | quintil = Q2 | 2485 | 0.268 | 0.282 | 0.015 | [0.012, 0.017] | 0.02 | pasa |
| S28 | quintil = Q3 | 1515 | 0.297 | 0.311 | 0.014 | [0.011, 0.017] | 0.02 | pasa |
| S29 | quintil = Q4 | 2000 | 0.314 | 0.329 | 0.014 | [0.012, 0.017] | 0.02 | pasa |
| S30 | quintil = Q5 | 1999 | 0.361 | 0.376 | 0.015 | [0.012, 0.017] | 0.02 | pasa |
| S31 | lugar = cdmx | 828 | 0.292 | 0.305 | 0.013 | [0.009, 0.017] | 0.02 | pasa |
| S32 | lugar = ciudad_grande | 4217 | 0.311 | 0.326 | 0.015 | [0.013, 0.017] | 0.02 | pasa |
| S33 | lugar = ciudad_chica | 2995 | 0.282 | 0.298 | 0.015 | [0.013, 0.018] | 0.02 | pasa |
| S34 | lugar = rural | 1960 | 0.258 | 0.27 | 0.012 | [0.009, 0.014] | 0.02 | pasa |
| S35 | colonia = segura | 6450 | 0.3 | 0.315 | 0.015 | [0.013, 0.016] | 0.02 | pasa |
| S36 | colonia = insegura | 3550 | 0.273 | 0.286 | 0.014 | [0.012, 0.016] | 0.02 | pasa |
| S37 | compra_linea = dejó de comprar en línea | 2451 | 0.272 | 0.285 | 0.013 | [0.01, 0.015] | 0.02 | pasa |
| S38 | compra_linea = compra en línea sin miedo | 7549 | 0.297 | 0.311 | 0.015 | [0.014, 0.016] | 0.02 | pasa |
| S39 | hogar = unipersonal | 708 | 0.217 | 0.226 | 0.009 | [0.006, 0.013] | 0.02 | pasa |
| S40 | hogar = nuclear con menores | 4804 | 0.289 | 0.303 | 0.014 | [0.012, 0.016] | 0.02 | pasa |
