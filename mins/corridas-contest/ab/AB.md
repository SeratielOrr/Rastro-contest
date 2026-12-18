# A vs B at a glance (bolsillo-a vs bolsillo-b)

**For T08 and T17 only. Do not give this to T02:** bolsillo-b is the held-out run for LC-2.
Same 10,000 Mins, same world (seed 419), same offer and price (149 MXN), rules 1.1. Only the headline changes:
A «¡Controla tus gastos ahora! Ahorro garantizado.» · B «Prueba un plan de ahorro de 7 días con tus gastos.»
Source: `mins/corridas-contest/ab/ab.json` (script `scripts/estadistica.mjs --ab`, no model). Paired sign-permutation test (2,000) and bootstrap 95 % (2,000) per segment, Holm over the 40 fixed segments.

## Headline result [F]
- Adoption (age-weighted mean intention): A 0.282 → B 0.296, difference 0.014 [0.013, 0.015], p 0.0005.
- The difference is **small and uniform**: 39 of 40 segments pass the noise test, all in the same direction, between +0.8 and +2.3 points. No segment moves against the total. Do not tell a "B wins big in segment X" story: the data do not support it.
- The big change is in the **gap** Mins name. "Exaggerated promise" falls from 0.281 to 0.055; "no time" and "no problem" rise. This is the product's best story: the headline changes *why* people hesitate much more than *whether* they would try it.
- Diffusion: the same 3,107 Mins see the ad in both runs (same draws); word of mouth reaches 1,212 (A) vs 1,483 (B).

## Gaps (age-weighted share of Mins), sorted by change
| Gap | A | B | B − A |
|---|---|---|---|
| promesa_exagerada | 0.281 | 0.055 | -0.226 |
| sin_tiempo | 0.202 | 0.292 | 0.09 |
| ninguno | 0.045 | 0.102 | 0.057 |
| desconfianza_fraude | 0.175 | 0.207 | 0.032 |
| ingreso_irregular | 0.027 | 0.052 | 0.025 |
| precio | 0.238 | 0.257 | 0.019 |
| complicado | 0.002 | 0.006 | 0.004 |
| no_lo_necesita | 0.002 | 0.005 | 0.003 |
| sin_tarjeta_efectivo | 0.028 | 0.026 | -0.002 |

## 40 fixed segments
| Seg | Segment | n | A | B | B − A | 95 % CI | p (Holm) | Noise test C3 |
|---|---|---|---|---|---|---|---|---|
| S01 | sector = Industrias manufactureras | 1058 | 0.287 | 0.3 | 0.013 | [0.01, 0.017] | 0.02 | pasa |
| S02 | sector = Comercio al por menor | 961 | 0.3 | 0.311 | 0.011 | [0.008, 0.014] | 0.02 | pasa |
| S03 | sector = Agricultura, ganadería, forestal, pesca y caza | 794 | 0.249 | 0.26 | 0.012 | [0.008, 0.016] | 0.02 | pasa |
| S04 | sector = Otros servicios (excepto gobierno) | 736 | 0.266 | 0.281 | 0.015 | [0.011, 0.019] | 0.02 | pasa |
| S05 | sector = Construcción | 522 | 0.244 | 0.252 | 0.008 | [0.004, 0.013] | 0.02 | pasa |
| S06 | sector = Hospedaje y preparación de alimentos | 478 | 0.289 | 0.304 | 0.015 | [0.009, 0.021] | 0.02 | pasa |
| S07 | sector = Transportes, correos y almacenamiento | 341 | 0.285 | 0.3 | 0.015 | [0.008, 0.023] | 0.02 | pasa |
| S08 | sector = Servicios educativos | 290 | 0.343 | 0.365 | 0.023 | [0.015, 0.031] | 0.02 | pasa |
| S09 | sector = Actividades gubernamentales | 240 | 0.347 | 0.363 | 0.016 | [0.008, 0.025] | 0.02 | pasa |
| S10 | sector = Servicios profesionales, científicos y técnicos | 209 | 0.381 | 0.39 | 0.009 | [0.001, 0.017] | 0.047 | pasa |
| S11 | division = Comerciantes, empleados en ventas y agentes de ventas | 790 | 0.306 | 0.318 | 0.012 | [0.008, 0.016] | 0.02 | pasa |
| S12 | division = Funcionarios, directores y jefes | 185 | 0.301 | 0.309 | 0.009 | [-0.001, 0.018] | 0.082 | no pasa (IC incluye 0) |
| S13 | division = Operadores de maquinaria industrial, ensambladores, choferes y conductores de transporte | 759 | 0.309 | 0.322 | 0.013 | [0.009, 0.018] | 0.02 | pasa |
| S14 | division = Profesionistas y técnicos | 1074 | 0.353 | 0.37 | 0.017 | [0.014, 0.022] | 0.02 | pasa |
| S15 | division = Trabajadores artesanales, en la construcción y otros oficios | 680 | 0.254 | 0.263 | 0.01 | [0.006, 0.014] | 0.02 | pasa |
| S16 | division = Trabajadores auxiliares en actividades administrativas | 418 | 0.321 | 0.337 | 0.016 | [0.01, 0.022] | 0.02 | pasa |
| S17 | division = Trabajadores en actividades agrícolas, ganaderas, forestales, caza y pesca | 403 | 0.254 | 0.268 | 0.013 | [0.009, 0.018] | 0.02 | pasa |
| S18 | division = Trabajadores en actividades elementales y de apoyo | 1577 | 0.239 | 0.249 | 0.009 | [0.007, 0.012] | 0.02 | pasa |
| S19 | division = Trabajadores en servicios personales y de vigilancia | 547 | 0.286 | 0.304 | 0.018 | [0.013, 0.024] | 0.02 | pasa |
| S20 | posicion = asalariado | 4761 | 0.296 | 0.308 | 0.012 | [0.011, 0.014] | 0.02 | pasa |
| S21 | posicion = desocupado | 182 | 0.324 | 0.341 | 0.017 | [0.01, 0.024] | 0.02 | pasa |
| S22 | posicion = empleador (dueño) | 578 | 0.271 | 0.286 | 0.014 | [0.01, 0.019] | 0.02 | pasa |
| S23 | posicion = no trabaja por pago | 3385 | 0.265 | 0.282 | 0.017 | [0.015, 0.019] | 0.02 | pasa |
| S24 | posicion = por su cuenta | 935 | 0.24 | 0.254 | 0.015 | [0.011, 0.018] | 0.02 | pasa |
| S25 | posicion = sin pago | 159 | 0.332 | 0.348 | 0.016 | [0.007, 0.025] | 0.02 | pasa |
| S26 | quintil = Q1 | 2001 | 0.203 | 0.214 | 0.011 | [0.009, 0.014] | 0.02 | pasa |
| S27 | quintil = Q2 | 2464 | 0.269 | 0.285 | 0.015 | [0.013, 0.018] | 0.02 | pasa |
| S28 | quintil = Q3 | 1608 | 0.272 | 0.283 | 0.012 | [0.009, 0.015] | 0.02 | pasa |
| S29 | quintil = Q4 | 1928 | 0.326 | 0.344 | 0.018 | [0.015, 0.021] | 0.02 | pasa |
| S30 | quintil = Q5 | 1999 | 0.348 | 0.362 | 0.014 | [0.011, 0.017] | 0.02 | pasa |
| S31 | lugar = cdmx | 828 | 0.279 | 0.29 | 0.011 | [0.007, 0.015] | 0.02 | pasa |
| S32 | lugar = ciudad_grande | 4217 | 0.302 | 0.317 | 0.015 | [0.013, 0.017] | 0.02 | pasa |
| S33 | lugar = ciudad_chica | 2995 | 0.276 | 0.291 | 0.015 | [0.013, 0.017] | 0.02 | pasa |
| S34 | lugar = rural | 1960 | 0.25 | 0.262 | 0.012 | [0.01, 0.015] | 0.02 | pasa |
| S35 | colonia = segura | 6475 | 0.292 | 0.306 | 0.014 | [0.013, 0.016] | 0.02 | pasa |
| S36 | colonia = insegura | 3525 | 0.264 | 0.279 | 0.014 | [0.012, 0.016] | 0.02 | pasa |
| S37 | compra_linea = dejó de comprar en línea | 2545 | 0.26 | 0.274 | 0.014 | [0.011, 0.016] | 0.02 | pasa |
| S38 | compra_linea = compra en línea sin miedo | 7455 | 0.29 | 0.304 | 0.014 | [0.013, 0.016] | 0.02 | pasa |
| S39 | hogar = unipersonal | 708 | 0.217 | 0.227 | 0.01 | [0.006, 0.013] | 0.02 | pasa |
| S40 | hogar = nuclear con menores | 4804 | 0.278 | 0.291 | 0.014 | [0.012, 0.016] | 0.02 | pasa |
