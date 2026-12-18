# Roles de género y cuidado · reglas 0.6 (aplicado)

Archivos nuevos (no tocan nada existente):
- `mins/scripts/roles-genero.mjs`: funciones puras y `bloqueRoles06` (el bloque JSON para pegar en reglas 0.6 bajo `"roles_06"`; se imprime con `node mins/scripts/roles-genero.mjs`).
- `mins/scripts/prueba-roles-genero.mjs`: pruebas con `node:assert`; salen con código 1 si falla alguna.

## Funciones

| Función | Qué hace |
|---|---|
| `modoRoles(ctx)` | `neutral` o `mexico`. Orden: env `MINS_ROLES` → `ctx.modo` → `bloque.modo` (por defecto `neutral`). |
| `probabilidades(h, ctx)` | Probabilidad de `los_dos`, `uno_y_medio`, `solo_el`, `solo_ella`, `ninguno`: tabla lugar × hijos, × razón decil/promedio de deciles por arreglo, renormalizada; con `h.menores_6` ajusta el empleo de ella. |
| `sortearArreglo(h, ctx)` | `los_dos` \| `uno_y_medio` \| `solo_uno` \| `ninguno`, con `worldDraw(seed, h.id, "vida.roles06.arreglo")`. |
| `repartirRoles(h, ctx)` | Quién cuida. `mexico` y distinto sexo: cuida la mujer (en `solo_uno`, ella con p = solo_el/(solo_el+solo_ella)). `neutral` o mismo sexo: sorteo entre los dos con `vida.roles06.quien`, sin leer el sexo. |
| `efectosRol(arreglo, papel, ctx)` | `{ ingreso (multiplicador), tiempo, energia (sumas), horas }` por papel. |
| `rolesHogar(h, ctx)` | Lo anterior para los dos adultos. Con `ctx.ingresoBase(mm)` el aporte sale exacto en cada hogar. |
| `quienCubre(h, ctx)` | `otro_adulto` \| `pagado` \| `nadie` \| `no_aplica`, con `vida.roles06.cubre`. Devuelve costo y `disponible_despues`; no modifica `h`. |
| `decilesPrevios(hogares, f)` | Pone `h.decil_pais` con el ingreso previo a los roles. |

Decisiones de diseño (todas están en el bloque, con su fuente o marcadas SUPUESTO):
- **Mapa de arreglos.** `los_dos` + `uno_y_medio` = «los dos trabajan» del dato; `solo_uno` = solo él + solo ella; `ninguno` = ninguno.
- **uno_y_medio (SUPUESTO).** Las horas pagadas de ella en «los dos» se leen como mezcla de jornada completa (45 h) y poca (15 h): f = (45 − horas del lugar)/(45 − 15), tope 0.75. Da 27 % (cdmx) a 64 % (rural, 25.6 h) de «los dos» en `uno_y_medio`. Pendiente medir en la ENIGH la parte real de ellas con menos de 30 h.
- **Aporte.** Quien cuida recibe odds = a/(1−a) (a = `aporte_ella`); `uno_y_medio` lleva odds × 15/45. Se calibran con bisección para que el promedio de los dos arreglos juntos dé `aporte_ella`.
- **Tiempo.** `tiempo_por_hora × (55.5 − horas totales del papel)`, con `tiempo_por_hora = 0.15/(55.5−37)`: quien solo cuida (37 h) queda en +0.15 (supuesto de Alan vigente) y quien trabaja y cuida (≈63 h) en ≈ −0.06. Energía: −0.01 por hora sobre 55.5 (SUPUESTO sin calibrar). Quien solo cuida conserva +0.15 / +0.05 e ingreso 0.4.
- **Sin menores.** No hay tabla sin hijos en el dato: con `h.menores = 0` se usa `todas` (incluye parejas con hijos).
- **menores_6.** `mezcla` de 0/1/2+ menores de 6 es SUPUESTO (35/40/25); solo actúa si el hogar trae `h.menores_6`.
- **Decil.** El decil que lee `sortearArreglo` es el previo a los roles; `calibrar()` lo recalcula después. Los deciles del dato son nacionales con menores.

## Resultados de las pruebas (20,000 hogares sintéticos por fila)

**a) Arreglos, 20,000 hogares por fila, mezcla de lugares del país (%)**

| Hogares | Arreglo | Datos (tablas × mezcla_pais) | Prueba | Dif. (pp) |
|---|---:|---:|---:|---:|
| sin menores | los dos (los_dos + uno_y_medio) | 51.9 | 52.4 | 0.5 |
| sin menores | solo_uno | 44.6 | 44.1 | -0.4 |
| sin menores | ninguno | 3.5 | 3.5 | -0.0 |
| sin menores | solo él provee (mexico) | 41.3 | 41.2 | -0.1 |
| sin menores | uno_y_medio (parte de los dos) | — | 17.9 | — |
| con menores | los dos (los_dos + uno_y_medio) | 49.8 | 49.4 | -0.5 |
| con menores | solo_uno | 48.2 | 48.5 | 0.3 |
| con menores | ninguno | 1.9 | 2.1 | 0.2 |
| con menores | solo él provee (mexico) | 45.9 | 46.2 | 0.3 |
| con menores | uno_y_medio (parte de los dos) | — | 19.2 | — |

**a) Los dos trabajan por decil, hogares con menores (%)**

| Decil | Dato nacional | Prueba | Dif. (pp) |
|---|---:|---:|---:|
| 1 | 41.5 | 42.3 | 0.8 |
| 2 | 38.3 | 37.9 | -0.5 |
| 3 | 37.0 | 38.0 | 1.0 |
| 4 | 41.3 | 42.4 | 1.1 |
| 5 | 44.4 | 45.4 | 1.0 |
| 6 | 51.7 | 51.1 | -0.6 |
| 7 | 54.3 | 54.6 | 0.3 |
| 8 | 57.0 | 57.6 | 0.7 |
| 9 | 63.2 | 63.1 | -0.1 |
| 10 | 66.1 | 67.0 | 0.9 |

✔ a) Arreglos como los datos nacionales y por decil

**b) solo_uno: % en que cuida una mujer (parejas de distinto sexo)**

| Hogares | mexico | Dato (solo_el / (solo_el + solo_ella)) | neutral | mexico, otros arreglos | neutral igual al invertir sexos | mismo sexo, mexico (primero por id) |
|---|---:|---:|---:|---:|---:|---:|
| con menores | 95.0 | 95.1 | 50.6 | 100.0 | 100.0 | 50.0 |
| sin menores | 92.5 | 92.6 | 50.2 | 100.0 | 100.0 | 50.6 |

> mexico: la proporción de «ella cuida» en solo_uno sale de los datos (cuando solo ella trabaja, cuida él). Con menores ronda el 95 %; sin menores es menor (≈92 %) porque «solo ella trabaja» pesa más.

✔ b) Quién cuida en solo_uno: mexico contra neutral

**c) Aporte de quien cuida (ella en «mexico») al ingreso propio de la pareja cuando los dos trabajan (%)**

| Hogares | Lugar | Dato aporte_ella | Prueba (los_dos + uno_y_medio) | solo los_dos | solo uno_y_medio | Prueba con ingresos base iguales |
|---|---:|---:|---:|---:|---:|---:|
| sin menores | cdmx | 41.1 | 41.1 | 46.5 | 22.4 | 41.1 |
| sin menores | ciudad_grande | 39.4 | 39.5 | 45.5 | 21.8 | 39.5 |
| sin menores | ciudad_chica | 36.8 | 36.8 | 44.4 | 21.1 | 36.8 |
| sin menores | rural | 30.7 | 30.6 | 44.7 | 21.2 | 30.6 |
| con menores | cdmx | 38.0 | 37.9 | 44.6 | 21.2 | 37.9 |
| con menores | ciudad_grande | 37.8 | 37.9 | 44.9 | 21.4 | 37.9 |
| con menores | ciudad_chica | 35.5 | 35.5 | 44.0 | 20.8 | 35.5 |
| con menores | rural | 28.8 | 28.8 | 43.8 | 20.6 | 28.8 |

> «Los dos trabajan» del dato = los_dos + uno_y_medio. El aporte de ambos juntos es el del dato; por separado, jornada completa aporta más y la de pocas horas menos. Con ingresos base distintos se usa razon_ingreso (ctx.ingresoBase) y el reparto es exacto en cada hogar.

**c) Horas pagadas de ella cuando los dos trabajan, con menores (horas por semana)**

| Lugar | Dato | Prueba (media con uno_y_medio) | % uno_y_medio (de los dos que trabajan) |
|---|---:|---:|---:|
| cdmx | 36.5 | 37.0 | 26.8 |
| ciudad_grande | 35.9 | 35.7 | 31.2 |
| ciudad_chica | 34.0 | 34.6 | 34.5 |
| rural | 25.6 | 25.7 | 64.2 |

✔ c) Aporte de quien cuida al ingreso propio de la pareja

**d) Efectos por papel y lugar (horas por semana; tiempo y energía son sumas)**

| Lugar | Hogares | Horas trabaja_y_cuida (los_dos) | Horas trabaja (los_dos) | Tiempo trabaja_y_cuida | Tiempo trabaja | Tiempo solo provee | Tiempo solo cuida | Energía trabaja_y_cuida | Energía solo cuida |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cdmx | sin menores | 65.6 | 54.4 | -0.082 | 0.009 | -0.002 | 0.150 | -0.101 | 0.050 |
| cdmx | con menores | 73.0 | 57.5 | -0.142 | -0.016 | -0.015 | 0.150 | -0.175 | 0.050 |
| ciudad_grande | sin menores | 70.2 | 56.7 | -0.119 | -0.010 | 0.001 | 0.150 | -0.147 | 0.050 |
| ciudad_grande | con menores | 77.1 | 60.0 | -0.175 | -0.036 | -0.026 | 0.150 | -0.216 | 0.050 |
| ciudad_chica | sin menores | 74.8 | 56.5 | -0.156 | -0.008 | -0.004 | 0.150 | -0.193 | 0.050 |
| ciudad_chica | con menores | 80.7 | 59.4 | -0.204 | -0.032 | -0.024 | 0.150 | -0.252 | 0.050 |
| rural | sin menores | 79.2 | 52.1 | -0.192 | 0.028 | 0.032 | 0.150 | -0.237 | 0.050 |
| rural | con menores | 84.1 | 54.3 | -0.232 | 0.010 | 0.015 | 0.150 | -0.286 | 0.050 |

**d) Promedio nacional cuando los dos trabajan (los_dos + uno_y_medio)**

| Hogares | Horas totales de quien cuida | Horas totales del otro | Tiempo de quien cuida | Tiempo del otro |
|---|---:|---:|---:|---:|
| sin menores | 62.4 | 55.6 | -0.056 | -0.001 |
| con menores | 67.6 | 58.5 | -0.098 | -0.024 |

✔ d) Tiempo y energía por papel

**e) Quién cubre el cuidado cuando los dos trabajan, con menores y sin adulto libre (%, disponible holgado)**

| Deciles | Cubre | Datos (tabla × mezcla_pais) | Prueba | Dif. (pp) |
|---|---:|---:|---:|---:|
| I-III | otro_adulto | 13.4 | 12.9 | -0.5 |
| I-III | pagado | 0.7 | 0.8 | 0.1 |
| I-III | nadie | 85.8 | 86.3 | 0.5 |
| IV-VII | otro_adulto | 17.1 | 16.6 | -0.5 |
| IV-VII | pagado | 2.6 | 2.9 | 0.3 |
| IV-VII | nadie | 80.2 | 80.5 | 0.3 |
| VIII-X | otro_adulto | 19.2 | 19.1 | -0.1 |
| VIII-X | pagado | 13.2 | 12.9 | -0.3 |
| VIII-X | nadie | 67.6 | 68.0 | 0.4 |

**e) Pagado y nadie por decil (%)**

| Decil | Pagado | Nadie | Costo mensual (MXN 2026) |
|---|---:|---:|---:|
| 1 | 1.1 | 85.8 | 422 |
| 2 | 0.5 | 86.7 | 763 |
| 3 | 0.7 | 86.3 | 654 |
| 4 | 2.5 | 80.6 | 545 |
| 5 | 2.4 | 80.2 | 1096 |
| 6 | 3.1 | 82.1 | 1055 |
| 7 | 3.6 | 79.1 | 1265 |
| 8 | 12.4 | 69.2 | 1476 |
| 9 | 12.6 | 68.0 | 1686 |
| 10 | 13.7 | 66.8 | 2635 |

> Rechazados por no alcanzar: 49 de 3000 hogares con disponible entre 0 y 6,000 (pagados: 109). Con disponible 0 nunca hay pagado. Costos de referencia: decil 1 = 422 MXN, decil 10 = 2635 MXN. «nadie» resta -0.03 de tiempo y -0.02 de energía a cada adulto. Un hijo o mayor sin empleo en el hogar da «otro_adulto» sin sorteo.

✔ e) quienCubre

**f) Determinismo**

| Corridas | Bytes comparados | Iguales |
|---|---:|---:|
| 2 | 2771793 | sí |

✔ f) Determinismo

Todas las pruebas pasan

## Decisiones de Alan (2026-12-13), en `reglas-0.6.json` → `roles_06.decisiones`

| # | Decisión | Dónde queda |
|---|---|---|
| 1 | **Modo por defecto: `mexico`** (para calibrar contra México). `MINS_ROLES=neutral` sigue disponible para comparar. | `roles_06.modo` |
| 2 | **Ingreso de quien solo cuida: 0.04** (antes 0.4). Sale del dato: `aporte_ella_pct_ingreso_propio` de «solo_el» en `datos/mexico/tablas/genero2024_arreglos_pareja.csv` (ENIGH 2024): 4.1 % cdmx, 3.1 % ciudad grande, 3.3 % ciudad chica, 5.7 % rural («todas»); 2.4 % con menores de 12 en cdmx y ciudad grande; 4 % nacional en `REPORTE-genero-dinero.md` §1. Solo en `roles_06`: 0.5 y anteriores siguen con 0.4. | `roles_06.efectos.ingreso_cuida_solo_uno` |
| 3 | **Quien paga el cuidado: todo el hogar.** El costo se resta de los integrantes con disponible positivo, en proporción a su disponible; `quienCubre` rechaza «pagado» si el hogar no alcanza. | `salud-familia.mjs`, `roles_06.decisiones.quien_paga_el_cuidado` |
| 4 | **El arreglo se sortea con el decil dentro del lugar** (`h.decil_lugar`), no con el nacional equivalente. | `roles-pais.mjs`, `roles_06.decisiones.decil_del_arreglo` |

Efecto del 0.04 en la corrida (10,000 Mins, hogares «solo_uno», 1,400): el aporte de quien cuida al ingreso de la pareja baja de 28.9 % a 4.1 % (mexico) y su ingreso medio de 6,539 a 712 MXN. El ingreso del hogar se sigue calibrando por decil del lugar al dato (c: 0.00 %), así que el hogar vale lo mismo; cambia cómo se reparte entre los dos y el decil previo (decil medio dentro del lugar de esos hogares: 5.13 → 4.39, porque se ordenan por su ingreso antes de calibrar). Detalle en `tablas-lugar-0.6.md` y en la respuesta de la tarea.

## Cómo se conecta (APLICADO el 13-dic-2026; el diff de abajo es el propuesto, con las diferencias anotadas aquí)

Aplicado en `roles-pais.mjs`, `salud-familia.mjs`, `hogares.mjs` y `fenotipo-hogar.mjs`, todo bajo `if (R.roles_06)` (0.5 sale idéntico: sha256 de los manifiestos iguales a git). Diferencias con el diff propuesto:
- El arreglo se sortea con el **decil dentro del lugar** (`h.decil_lugar`), no con el nacional equivalente: el módulo normaliza el gradiente con el promedio simple de los 10 deciles; con el nacional el nivel del lugar se contaba dos veces y el chequeo h fallaba (cdmx +6.0 pp, rural −6.6 pp). `decil_pais` final sigue siendo el nacional equivalente.
- Antes de sortear roles, los deciles previos salen de `calibrarPorLugar` (con lugar) o de `decilesPrevios` (sin lugar); `calibrar()` los recalcula con el ingreso ya con rol.
- `quienCubre` (en `procesar`) resta el costo del cuidado pagado solo de los integrantes con disponible positivo, en proporción a él. Así nadie baja de 0 por el cuidado ni un disponible negativo se vuelve «menos negativo».
- `sorteo_decide` sigue leyéndose de `reglas.roles` (0.6 conserva ese bloque).
- `h.menores_6` no existe en los hogares: el módulo usa su sorteo declarado (sin ajuste por menores de 6).
- `hogares.jsonl` trae `roles06` (arreglo, modo, cuida, cubre, costo_cuidado) por hogar y `rol_pareja` y `efectos06` por Min.


Requisitos previos: cada hogar necesita `h.lugar` (lo agrega el otro agente) y `h.menores` (ya existe). `h.menores_6` es opcional. Los hogares con pareja deben tener `g.sexo` (ya existe, `sortearVida`).

Problema de orden: `calibrar()` fija `decil_pais` **después** de los roles porque el ingreso depende del rol. Para sortear el arreglo hace falta un decil antes: `decilesPrevios` ordena los hogares por el ingreso sin rol y `calibrar()` lo sobrescribe después, como hoy.

### mins/reglas-0.6.json

```diff
+ "roles_06": <salida de: node mins/scripts/roles-genero.mjs>,
```

`reglas.roles` (0.5) puede quedarse para comparar; `R.roles_06` activa el módulo nuevo.

### mins/scripts/roles-pais.mjs

```diff
 import { fenotipo } from "./fenotipo.mjs";
+import { rolesHogar, decilesPrevios } from "./roles-genero.mjs";
@@ export function asignarRoles(h) {
 	const RO = R.roles, ad = h.miembros.filter((mm) => mm.rel === "adulto");
 	for (const mm of h.miembros) { mm.rol_pareja = mm.rel === "adulto" ? "ambos" : null; mm.decide = mm.rel === "companero"; }
 	if (ad.length === 1) { ad[0].decide = true; return; }
 	if (ad.length < 2) return;
+	if (R.roles_06) return asignarRoles06(h);
 	const [a, b] = ...
 }
+// Roles 0.6: arreglo y papeles por hogar. mm.rol_pareja guarda el papel; h.roles06 el arreglo; mm.efectos06 los efectos.
+function asignarRoles06(h) {
+	const ad = h.miembros.filter((mm) => mm.rel === "adulto"), r = rolesHogar(h, { ingresoBase: (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN });
+	h.roles06 = { arreglo: r.arreglo, modo: r.modo, cuida: r.cuida };
+	for (const mm of ad) { const m = r.miembros[mm.g.person]; mm.rol_pareja = m.papel; mm.efectos06 = { ingreso: m.ingreso, tiempo: m.tiempo, energia: m.energia }; }
+	const u = worldDraw(S, h.id, R.roles.sorteo_decide);  // decide: se deja como hoy
+	(u < 0.5 ? ad[0] : ad[1]).decide = true;
+}
@@
-export const ingresoConRol = (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN * (mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1);
+export const ingresoConRol = (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN * (mm.efectos06?.ingreso ?? (mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1));
@@ export function prepararHogares(hogares) {
-	if (!R.roles) return hogares;
+	if (!R.roles && !R.roles_06) return hogares;
+	if (R.roles_06) decilesPrevios(hogares, (h) => h.miembros.reduce((n, mm) => n + fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN, 0));
 	for (const h of hogares) asignarRoles(h);
 	calibrar(hogares);
```

Notas: (1) en `calibrar` la línea del margen usa `R.roles.efectos[mm.rol_pareja].ingreso`; cambiarla por `mm.efectos06?.ingreso ?? …` igual que arriba. (2) `R.roles.sorteo_decide` y `p_decide_cuida` siguen siendo de 0.5; si 0.6 no trae `roles`, mover esas dos claves a `roles_06`. (3) `ingresoBase` usa el ingreso sin rol y sin `factor_pais`; la razón entre los dos adultos no cambia con el factor, así que el aporte sale exacto.

### mins/scripts/salud-familia.mjs

```diff
 import { campos, fenotipo, x } from "./fenotipo.mjs";
+import { quienCubre } from "./roles-genero.mjs";
@@ en procesar(), dentro del map de M
-		if (R.roles && rol) { const e = R.roles.efectos[rol]; f.ingresoMXN *= e.ingreso; ... }
+		const e = mm.efectos06 ?? (R.roles && rol ? R.roles.efectos[rol] : null);
+		if (e) { f.ingresoMXN *= e.ingreso; f.disponibleMXN *= e.ingreso; f.tiempo += e.tiempo; f.energia += e.energia; }
@@ después del map (ya con factor_pais y factor_margen), antes del bucle de cobertura/salud
+	if (R.roles_06 && h.roles06) {
+		const ad = M.filter((z) => z.rel === "adulto");
+		const c = quienCubre({ ...h, disponible: M.reduce((n, z) => n + z.f.disponibleMXN, 0) }, { arreglo: h.roles06.arreglo });
+		h.roles06.cubre = c.cubre; h.roles06.costo_cuidado = c.costo;
+		for (const z of ad) { z.f.tiempo += c.tiempo; z.f.energia += c.energia; }
+		const suma = M.reduce((n, z) => n + z.f.disponibleMXN, 0);
+		if (c.costo && suma > 0) for (const z of M) z.f.disponibleMXN -= (c.costo * z.f.disponibleMXN) / suma;
+	}
```

Nota del descuento: `quienCubre` no cambia el hogar; el que llama resta el costo (MXN al mes). Se reparte entre todos los integrantes en proporción a su disponible, y `quienCubre` ya rechaza «pagado» si `disponible < costo × colchon`. Confirmar con Alan si lo paga la pareja o todo el hogar. El bloque va antes del bucle de salud y transferencias; moverlo si los efectos deben entrar después.

Salidas nuevas por hogar (para `filaHogar` y el dashboard): `h.roles06.arreglo`, `.cubre`, `.costo_cuidado`, y por Min `rol_pareja` (papel).

## Pendiente
- (Hecho) Conectar en los archivos. Decididos por Alan: modo por defecto mexico, ingreso de quien solo cuida 0.04, el hogar paga el cuidado, decil del lugar para el arreglo.
- Medir en la ENIGH la parte de ellas con < 30 h (supuesto de `uno_y_medio`) y la mezcla de menores de 6 entre parejas con menores de 12.
- Calibrar `energia_por_hora_exceso`, `nivel_ninguno` y el efecto de «nadie» (hoy supuestos).
- Decidir con Alan: si en 0.6 `ninguno` recibe pensión.
- Sin datos de mismo sexo: se sortea neutral. Hogares de jefa sola y «jefatura de un adulto» no pasan por este módulo.

<!-- chequeo-roles:inicio -->
## Chequeos de la corrida real 0.6 (h a l)

Generado por `node mins/scripts/chequeo-roles.mjs` sobre `mins/corridas-0.6` (10,000 Mins, harness 0.6, modo **mexico**). Hogares con pareja de adultos: 3034 de 5410.
| Chequeo | Resultado | Detalle |
|---|---|---|
| h) arreglos por lugar ±5 pp y los_dos sube con el decil | pasa | mayor diferencia 2.7 pp (ciudad_chica los_dos), celdas fuera de ±5: 0 de 12; los_dos I-III 26.9 % → VIII-X 74.9 %, pendiente 7.056 pp/decil |
| i) solo_uno: mujeres que cuidan > 90 en mexico (por defecto) y ≈ 50 ±5 con MINS_ROLES=neutral | pasa | mexico (archivos) 95.0 % (1298/1367); neutral 48.6 % (665/1367); control mexico en proceso = archivos: true |
| j) quien trabaja y cuida tiene menos tiempo que los demás en pareja | pasa | trabaja_y_cuida 0.240 < resto 0.430 y < trabaja 0.361 (967 adultos) |
| k) pagado: decil 10 > decil 1 y el cuidado no deja a nadie en negativo | pasa | pagado decil 10 10.6 % > decil 1 0.0 % (I-III 1.9 → VIII-X 12.2); 56 hogares pagan, 0 quedan con disponible < 0 por el cuidado (mínimo 193) |
| l) 0.5 intacto y prueba-roles-genero.mjs pasa | pasa | harness 0.5 salida 0; 5/5 manifiestos iguales a git; git diff vacío; prueba-roles-genero: salida 0 (6 pruebas ✔) |


### h) Arreglos de pareja por lugar contra `mx-2024-lugares.json`

Esperado = tabla del lugar (`con_menores_12` si el hogar tiene menores, `todas` si no) ponderada por los hogares simulados de ese lugar. los_dos = los_dos + uno_y_medio; solo_uno = solo él + solo ella. Tolerancia ±5 pp.

| Lugar | Parejas | Arreglo | Esperado % | Simulado % | Dif. (pp) | Dentro |
|---|---:|---|---:|---:|---:|---|
| Ciudad de México | 240 | los_dos | 52.3 | 52.1 | -0.3 | si |
| Ciudad de México | 240 | solo_uno | 45.1 | 45.4 | +0.3 | si |
| Ciudad de México | 240 | ninguno | 2.6 | 2.5 | -0.1 | si |
| Ciudad grande | 1294 | los_dos | 50.7 | 52.7 | +2.0 | si |
| Ciudad grande | 1294 | solo_uno | 46.6 | 45.3 | -1.3 | si |
| Ciudad grande | 1294 | ninguno | 2.7 | 2.0 | -0.7 | si |
| Ciudad chica | 877 | los_dos | 50.4 | 53.1 | +2.7 | si |
| Ciudad chica | 877 | solo_uno | 47.4 | 45.4 | -2.1 | si |
| Ciudad chica | 877 | ninguno | 2.1 | 1.5 | -0.6 | si |
| Rural | 623 | los_dos | 48.5 | 49.3 | +0.8 | si |
| Rural | 623 | solo_uno | 49.7 | 49.3 | -0.5 | si |
| Rural | 623 | ninguno | 1.7 | 1.4 | -0.3 | si |

**los_dos (los dos trabajan) por decil nacional equivalente, todas las parejas**

| Decil | Parejas | los_dos % | de ellas, uno_y_medio % | los_dos % solo con menores |
|---:|---:|---:|---:|---:|
| 1 | 249 | 23.7 | 76.3 | 25.5 (192) |
| 2 | 331 | 23.6 | 65.4 | 25.1 (251) |
| 3 | 279 | 33.7 | 64.9 | 32.9 (219) |
| 4 | 305 | 39.7 | 49.6 | 38.7 (243) |
| 5 | 296 | 50.3 | 40.3 | 46.7 (229) |
| 6 | 298 | 53.7 | 44.4 | 54.2 (225) |
| 7 | 296 | 62.5 | 38.9 | 61.6 (211) |
| 8 | 276 | 57.2 | 35.4 | 55.7 (212) |
| 9 | 409 | 73.8 | 32.8 | 72.2 (316) |
| 10 | 295 | 92.9 | 13.9 | 93.2 (222) |

Deciles I-III: 26.9 % (859 parejas); VIII-X: 74.9 % (980). Pendiente por decil: 7.056 pp. Dato (parejas con menores, nacional): 41.5 / 38.3 / 37.0 en I-III y 57.0 / 63.2 / 66.1 en VIII-X.

### i) Quién cuida en solo_uno (% de mujeres, parejas de distinto sexo)

| Modo | Origen | Parejas solo_uno de distinto sexo | Cuida una mujer | % | Mismo sexo: cuida una mujer (de) | Meta |
|---|---|---:|---:|---:|---:|---|
| mexico (por defecto) | corridas-0.6 (archivos) | 1367 | 1298 | 95.0 | 19 de 33 | > 90 |
| mexico | en proceso (control) | 1367 | 1298 | 95.0 | 19 de 33 | igual a los archivos: si |
| neutral | en proceso (MINS_ROLES=neutral, sin escribir) | 1367 | 665 | 48.6 | 19 de 33 | 50 ± 5 |

Arreglos en mexico: {"uno_y_medio":613,"los_dos":967,"solo_uno":1400,"ninguno":54}; en neutral: {"uno_y_medio":613,"los_dos":967,"solo_uno":1400,"ninguno":54} (el arreglo no depende del modo: misma clave y mismas probabilidades). Quien cubre el cuidado en mexico: {"no_aplica":2322,"nadie":482,"otro_adulto":174,"pagado":56}; en neutral: {"no_aplica":2322,"nadie":484,"otro_adulto":176,"pagado":52}. Con mismo sexo, mexico sortea neutral (cerca de 50 %).

### j) Tiempo medio por papel (adultos de hogares con pareja; fenotipo final, 0 a 1)

| Papel | Adultos | Tiempo medio |
|---|---:|---:|
| trabaja_y_cuida | 967 | 0.240 |
| trabaja | 967 | 0.361 |
| cuida_y_trabaja_poco | 613 | 0.434 |
| provee | 2013 | 0.378 |
| cuida | 1454 | 0.546 |
| sin_empleo | 54 | 0.447 |

Los demás adultos en pareja (todos menos trabaja_y_cuida): 5101, tiempo medio 0.430.

### k) Quién cubre el cuidado (los dos trabajan, con menores): pagado por decil

| Decil | Hogares con cuidado por cubrir | otro_adulto % | pagado % | nadie % | Costo mensual del pagado (MXN) |
|---:|---:|---:|---:|---:|---:|
| 1 | 10 | 10.0 | 0.0 (0) | 90.0 | — |
| 2 | 22 | 27.3 | 0.0 (0) | 72.7 | — |
| 3 | 22 | 9.1 | 4.5 (1) | 86.4 | 654 |
| 4 | 48 | 25.0 | 0.0 (0) | 75.0 | — |
| 5 | 65 | 20.0 | 0.0 (0) | 80.0 | — |
| 6 | 65 | 21.5 | 6.2 (4) | 72.3 | 1055 |
| 7 | 78 | 17.9 | 2.6 (2) | 79.5 | 1265 |
| 8 | 78 | 19.2 | 12.8 (10) | 67.9 | 1476 |
| 9 | 145 | 27.6 | 13.8 (20) | 58.6 | 1686 |
| 10 | 179 | 31.8 | 10.6 (19) | 57.5 | 2635 |

Deciles I-III: pagado 1.9 % de 54; VIII-X: 12.2 % de 402. Hogares con cuidado pagado: 56; su disponible después del cuidado (antes de la salud) es ≥ 0 en todos: **si** (mínimo 193 MXN). Con pagado y sin costo: 0. Con costo sin ser pagado: 0. Hogares pagados que terminan con disponible < 0 (por la salud, no por el cuidado): 0.

### l) Reglas 0.5 intactas y pruebas del módulo

Se rehizo `node mins/harness.mjs --reglas 0.5 --sin-red` (salida 0) y se comparó el sha256 de cada manifiesto con el de `git HEAD`.

| Manifiesto | sha256 hoy | sha256 en git | Igual |
|---|---|---|---|
| mins/corridas-0.5/bolsillo-10000/manifiesto.json | c06488027034e860… | c06488027034e860… | si |
| mins/corridas-0.5/manifiesto.json | cba94b9db53120dd… | cba94b9db53120dd… | si |
| mins/corridas-0.5/mil-1000/manifiesto.json | 01b67e3efba0a588… | 01b67e3efba0a588… | si |
| mins/corridas-0.5/muestra-100/manifiesto.json | 4c912f7e375e8457… | 4c912f7e375e8457… | si |
| mins/corridas-0.5/mundo/manifiesto.json | e0dc283dce7e53c4… | e0dc283dce7e53c4… | si |

`git diff --stat mins/corridas-0.5`: vacío. `git status --short mins/corridas-0.5`: vacío.

`node mins/scripts/prueba-roles-genero.mjs`: salida 0, 6 pruebas con ✔; última línea: «Todas las pruebas pasan».

<!-- chequeo-roles:fin -->
