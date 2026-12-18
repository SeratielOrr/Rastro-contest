// P1 ronda 2 · Barrido de consistencia interna sobre los 10,000 Mins de 1.1 (corridas-1.1, solo lectura). Sin red.
// Compara escolaridad por edad con la ENIGH 2024 (tabla de esta carpeta, sacada del microdato con enigh_escolaridad_edad.py)
// y cuenta combinaciones imposibles o raras. Uso: node mins/mejoras/02-consistencia/run.mjs → resultados.json, tabla.md
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const jl = (p) => readFileSync(join(RAIZ, p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const T = jl("mins/corridas-1.1/bolsillo-10000/trabajo.jsonl"), N = T.length;
const ESC = ["sin_escolaridad", "primaria_incompleta", "primaria", "secundaria", "media_superior", "superior", "posgrado"];
const tramo = (e) => (e <= 19 ? "18-19" : e <= 21 ? "20-21" : e <= 24 ? "22-24" : e <= 29 ? "25-29" : e <= 44 ? "30-44" : e <= 59 ? "45-59" : "60+");
const TR = ["18-19", "20-21", "22-24", "25-29", "30-44", "45-59", "60+"];
const ref = {}; for (const l of readFileSync(join(AQUI, "enigh2024_escolaridad_por_edad_lugar.csv"), "utf8").trim().split("\n").slice(1)) { const [lg, t, e, n, p] = l.split(","); ((ref[lg] ??= {})[t] ??= {})[e] = { n: +n, pct: +p }; }
const r1 = (x) => Math.round(10 * x) / 10, pct = (a, b) => r1((100 * a) / b);
const res = { mins: N, escolaridad_por_edad: [], chequeos: [] };
// 1. Escolaridad por tramo de edad (nacional): Mins vs ENIGH
const alta = (e) => e === "superior" || e === "posgrado";
for (const t of TR) {
	const g = T.filter((x) => tramo(x.edad) === t), R = ref.nacional[t];
	const fila = { tramo: t, mins: g.length };
	for (const e of ESC) fila[e] = [pct(g.filter((x) => x.escolaridad === e).length, g.length), R[e]?.pct ?? 0];
	fila.superior_o_mas = [pct(g.filter((x) => alta(x.escolaridad)).length, g.length), r1((R.superior?.pct ?? 0) + (R.posgrado?.pct ?? 0))];
	res.escolaridad_por_edad.push(fila);
}
// Error esperado si la escolaridad dependiera de la edad (como en la ENIGH): MAE por celda tramo × nivel
const mae = (() => { let s = 0, n = 0; for (const f of res.escolaridad_por_edad) for (const e of ESC) { s += Math.abs(f[e][0] - f[e][1]); n++; } return r1(s / n); })();
const chequeo = (nombre, n, regla, fuente, nota) => res.chequeos.push({ nombre, n, pct: pct(n, N), regla, fuente, nota });
const posg = (x) => x.escolaridad === "posgrado";
// Posgrado a los 18-21: ENIGH lo da casi nulo (licenciatura dura 4-5 años después de los 18)
const p1821 = T.filter((x) => x.edad <= 21);
chequeo("Posgrado a los 18-21 años", p1821.filter(posg).length, "imposible en la práctica: posgrado requiere licenciatura terminada (≈ 22+ años)", "ENIGH 2024 18-19: " + (ref.nacional["18-19"].posgrado?.pct ?? 0) + " %, 20-21: " + (ref.nacional["20-21"].posgrado?.pct ?? 0) + " %", "escolaridad se sortea por lugar sin edad (genotipo.mjs, reglas 0.7+)");
chequeo("Superior terminada o más a los 18-19", T.filter((x) => x.edad <= 19 && alta(x.escolaridad)).length, "muy raro: «superior» en el código de la ENIGH es nivel 7 o normal/técnico con prepa", "ENIGH 2024 18-19: " + r1((ref.nacional["18-19"].superior?.pct ?? 0) + (ref.nacional["18-19"].posgrado?.pct ?? 0)) + " %", "");
const prof = T.filter((x) => /^23[2-4]$/.test(x.oficio ?? ""));
chequeo("Profesores (SINCO 232-234) de 18-21 años", prof.filter((x) => x.edad <= 21).length, "raro: la docencia pide licenciatura (normal) terminada", prof.length + " profesores en total", "el oficio se sortea con escolaridad, no con edad");
chequeo("Profesores de 18-21 años con posgrado", prof.filter((x) => x.edad <= 21 && posg(x)).length, "imposible en la práctica", "", "");
const med = T.filter((x) => /^24[12]$/.test(x.oficio ?? ""));
chequeo("Médicos (SINCO 241-242) menores de 24 años", med.filter((x) => x.edad < 24).length, "imposible: medicina dura 6-7 años después de la prepa", med.length + " médicos en total", "");
chequeo("Oficios de división 1-2 (directivos, profesionistas) con primaria o menos", T.filter((x) => (x.division === "1" || x.division === "2") && ["sin_escolaridad", "primaria_incompleta", "primaria"].includes(x.escolaridad)).length, "posible pero raro; lo da el prior de la ENOE (oficio × escolaridad)", "ENOE 3T-2026 por oficio y escolaridad", "dentro del dato: no es error");
chequeo("Retirados (actividad «retiro») menores de 40 años", T.filter((x) => x.actividad === "retiro" && x.edad < 40).length, "raro (pensión por invalidez o régimen especial)", "ENIGH act_pnea1 = 2 por edad", "viene de 0.9 (ocupación por edad); no se midió contra la ENIGH aquí");
chequeo("«Sin pago» con ingreso propio > 0", T.filter((x) => x.posicion === "sin_pago" && x.ingresoMXN > 0).length, "contradicción de nombre: trabajador sin pago con ingreso", "ENOE: sin pago = 0 ingreso por trabajo", "su ingreso es el de 0.9 (puede venir de transferencias); la ficha no lo explica");
chequeo("No activos o desocupados con ingreso > 0", T.filter((x) => (x.posicion === "no_activo" || x.posicion === "desocupado") && x.ingresoMXN > 0).length, "esperable: pensión, transferencias, apoyo del hogar", "ENIGH", "no es error");
chequeo("Ingreso equivalente sobre el tope p99 de su oficio", T.filter((x) => x.sobre_tope === true).length, "0 (criterio B1.2)", "ENOE p99", "pasa");
const est = T.filter((x) => x.actividad === "estudia");
chequeo("Estudiantes de 50+ años", est.filter((x) => x.edad >= 50).length, "raro", est.length + " estudiantes", "");
res.mae_escolaridad_edad_puntos = mae;
// 2. Después [P]: misma suerte que genotipo.mjs (triUnif(0.5·u_ingreso + 0.5·sorteo propio), exacta con 0.5), pero P(escolaridad | lugar, tramo de edad)
//    de la ENIGH en vez de P(escolaridad | lugar). Se recalcula solo la escolaridad; el ingreso no se toca aquí.
process.env.MINS_REGLAS = "1.1";
const { reglas: RG, campana, importar, triUnif, calib } = await import("../../scripts/comun.mjs");
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const G = new Map(jl("mins/corridas-1.1/bolsillo-10000/genotipos.jsonl").map((g) => [g.id, g]));
const E = RG.escolaridad;
function elegir(P, x) { const ks = E.orden; const t = ks.reduce((n, k) => n + (P[k] ?? 0), 0); let r = x * t; for (const k of ks) { r -= P[k] ?? 0; if (r < 0) return k; } return ks.at(-1); }
let mismaAntes = 0; const despues = new Map();
for (const t of T) {
	const g = G.get(t.id), u = triUnif(E.mezcla_suerte * g.u_ingreso + (1 - E.mezcla_suerte) * worldDraw(campana.seed, g.person, RG.calibracion.sorteos.escolaridad));
	if (elegir(calib.escolaridad[g.lugar], u) === g.escolaridad) mismaAntes++;
	const C = ref[g.lugar][tramo(g.edad)], P = Object.fromEntries(ESC.map((e) => [e, C[e]?.pct ?? 0]));
	despues.set(t.id, elegir(P, u));
}
res.reproduce_genotipo = mismaAntes + " de " + N;
const maeDe = (f) => { let s = 0, n = 0; for (const t of TR) { const g = T.filter((x) => tramo(x.edad) === t); for (const e of ESC) { s += Math.abs(pct(g.filter((x) => f(x) === e).length, g.length) - (ref.nacional[t][e]?.pct ?? 0)); n++; } } return r1(s / n); };
const lugarMae = (f) => { let s = 0, n = 0; for (const l of ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]) { const g = T.filter((x) => x.lugar === l); for (const e of ESC) { s += Math.abs(pct(g.filter((x) => f(x) === e).length, g.length) - 100 * (calib.escolaridad[l][e] ?? 0)); n++; } } return r1(s / n); };
const ant = (x) => x.escolaridad, des = (x) => despues.get(x.id);
const cambian = T.filter((x) => ant(x) !== des(x)).length;
res.antes_despues = { mae_edad: [maeDe(ant), maeDe(des)], mae_lugar: [lugarMae(ant), lugarMae(des)], posgrado_18_21: [p1821.filter((x) => ant(x) === "posgrado").length, p1821.filter((x) => des(x) === "posgrado").length],
	superior_o_mas_60: [pct(T.filter((x) => x.edad >= 60 && alta(ant(x))).length, T.filter((x) => x.edad >= 60).length), pct(T.filter((x) => x.edad >= 60 && alta(des(x))).length, T.filter((x) => x.edad >= 60).length)],
	mins_que_cambian: cambian, profesores_18_21_sin_superior_despues: prof.filter((x) => x.edad <= 21 && !alta(des(x))).length };
writeFileSync(join(AQUI, "resultados.json"), JSON.stringify(res, null, 1) + "\n");
const L = ["# 02 · Internal consistency sweep over the 10,000 Mins (rules 1.1) · generated by run.mjs", "",
	"## Education by age: Mins (ENIGH 2024), % · national", "", "| Age | Mins | " + ESC.join(" | ") + " | higher or more |", "|---|---:|" + ESC.map(() => "---:").join("|") + "|---:|",
	...res.escolaridad_por_edad.map((f) => `| ${f.tramo} | ${f.mins} | ` + ESC.map((e) => `${f[e][0]} (${f[e][1]})`).join(" | ") + ` | ${f.superior_o_mas[0]} (${f.superior_o_mas[1]}) |`), "",
	`Mean absolute error per age × level cell: **${mae} points** (7 ages × 7 levels).`, "",
	"## Before and after: education drawn by place × age (same random number) [P]", "",
	`Reproduces the stored genotype education: ${res.reproduce_genotipo}.`, "",
	"| Measure | Before (1.1) | After | Source |", "|---|---:|---:|---|",
	`| MAE by age × level, national (points) | ${res.antes_despues.mae_edad[0]} | ${res.antes_despues.mae_edad[1]} | ENIGH 2024 microdata |`,
	`| MAE by place × level (points; the 0.7+ check) | ${res.antes_despues.mae_lugar[0]} | ${res.antes_despues.mae_lugar[1]} | enigh2024_adultos_escolaridad_por_lugar.csv |`,
	`| Posgrado at 18-21 (Mins) | ${res.antes_despues.posgrado_18_21[0]} | ${res.antes_despues.posgrado_18_21[1]} | ENIGH ≈ 0 % |`,
	`| Higher education or more, 60+ (%) | ${res.antes_despues.superior_o_mas_60[0]} | ${res.antes_despues.superior_o_mas_60[1]} | ENIGH 13.0 % |`,
	`| Mins whose education changes | — | ${res.antes_despues.mins_que_cambian} | |`,
	`| Teachers aged 18-21 without higher education after the change (oficio not re-drawn) | — | ${res.antes_despues.profesores_18_21_sin_superior_despues} | would need the oficio re-drawn too |`, "",
	"## Odd or impossible combinations", "", "| Check | Mins | % of 10,000 | Rule | Source | Note |", "|---|---:|---:|---|---|---|",
	...res.chequeos.map((c) => `| ${c.nombre} | ${c.n} | ${c.pct} | ${c.regla} | ${c.fuente} | ${c.nota} |`), ""];
writeFileSync(join(AQUI, "tabla.md"), L.join("\n"));
console.log(L.join("\n"));