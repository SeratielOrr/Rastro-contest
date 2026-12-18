// Reglas 0.7: antes (0.6) y después (0.7) de los Mins en edad, hogares, ocupación, ingreso, margen y exposición,
// y las pruebas nuevas de las 13 propuestas (globales y de hogar). Sin red. Uso: MINS_REGLAS=0.7 node mins/scripts/medir-07.mjs → mins/tablas-reglas-0.7.md
import { readFileSync } from "node:fs";
import { calib, escribir, escribirJSON, leerJSONL, r3, reglas as R } from "./comun.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { tarjeta } from "./lectura.mjs";
import { mensaje } from "./estado.mjs";
if (!calib) throw Error("usa MINS_REGLAS=0.7");
const V = R.version, gs = leerJSONL(`mins/corridas-${V}/bolsillo-10000/genotipos.jsonl`), hs = leerHogares(gs);
const gs6 = leerJSONL("mins/corridas-0.6/bolsillo-10000/genotipos.jsonl"), hs6 = leerJSONL("mins/corridas-0.6/bolsillo-10000/hogares.jsonl"), fs6 = new Map(leerJSONL("mins/corridas-0.6/bolsillo-10000/fenotipos.jsonl").map((f) => [f.id, f]));
const peso = JSON.parse(readFileSync(`mins/corridas-${V}/peso-edad.json`, "utf8")).grupos, pesoDe = (e) => peso.find((p) => e >= p.desde && e <= p.hasta).peso;
const Z = new Map(); for (const h of hs) for (const z of procesar(h)) Z.set(z.g.id, { z, h });
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length, pct = (x) => Math.round(1000 * x) / 10;
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pe = (a, b) => { const ma = media(a), mb = media(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y); };
const out = { antes_despues: {}, pruebas: [] }, L = [`# Reglas ${V}: Mins con datos de país (${calib.id}${calib.es_ejemplo ? ", ejemplo" : ""})`, "", `Generado por \`MINS_REGLAS=${V} node mins/scripts/medir-07.mjs\`. Sin red. Calibración: \`${R.calibracion.archivo}\`.`, ""];
// 1. Edad (sin peso y con peso) frente al Censo
const tramo = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+"), cen = { "18-29": 0, "30-59": 0, "60+": 0 }; for (const p of calib.piramide) cen[tramo(p.desde)] += p.adultos; const ct = Object.values(cen).reduce((a, b) => a + b, 0);
const ed = (pesar) => { const c = { "18-29": 0, "30-59": 0, "60+": 0 }; let t = 0; for (const g of gs) { const w = pesar ? pesoDe(g.edad) : 1; c[tramo(g.edad)] += w; t += w; } return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, pct(v / t)])); };
out.antes_despues.edad = { mins_0_6: ed(false), mins_0_7_con_peso: ed(true), censo: Object.fromEntries(Object.entries(cen).map(([k, v]) => [k, pct(v / ct)])) };
// 2. Lugar
const lug = {}; for (const g of gs) lug[g.lugar] = (lug[g.lugar] ?? 0) + 1;
out.antes_despues.lugar = Object.fromEntries(calib.lugares.map((l) => [l, { mins: pct(lug[l] / gs.length) }]));
// 3. Hogares: tamaño (personas = Mins + menores)
const tam = (lista, n) => { const c = { "1": 0, "2": 0, "3": 0, "4": 0, "5+": 0 }; for (const h of lista) { const k = n(h); c[k >= 5 ? "5+" : String(k)]++; } return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, pct(v / lista.length)])); };
const enigh = calib.tamano_hogar.nacional, en5 = (enigh["5"] ?? 0) + (enigh["6"] ?? 0) + (enigh["7+"] ?? 0);
out.antes_despues.hogares = { "0.6": tam(hs6, (h) => h.integrantes.length + h.menores), "0.7": tam(hs, (h) => h.miembros.length + h.menores), enigh_2024: { "1": pct(enigh["1"]), "2": pct(enigh["2"]), "3": pct(enigh["3"]), "4": pct(enigh["4"]), "5+": pct(en5) }, n_0_6: hs6.length, n_0_7: hs.length };
// 4. Ocupación por tramo (todo el país)
const TR = [["18-24", 24], ["25-59", 59], ["60-66", 66], ["67+", 999]], tr = (e) => TR.find(([, h]) => e <= h)[0];
const ocu = (lista) => { const o = {}; for (const [t] of TR) o[t] = {}; for (const g of lista) { const t = tr(g.edad); o[t][g.ocupacion] = (o[t][g.ocupacion] ?? 0) + 1; } for (const t in o) { const n = Object.values(o[t]).reduce((a, b) => a + b, 0); for (const k in o[t]) o[t][k] = pct(o[t][k] / n); } return o; };
out.antes_despues.ocupacion = { "0.6": ocu(gs6), "0.7": ocu(gs) };
// 5. Ingreso y margen por hogar
const ingH = (h) => h.miembros.reduce((n, mm) => n + Z.get(mm.g.id).z.f.ingresoMXN, 0), dispH = (h) => h.miembros.reduce((n, mm) => n + Z.get(mm.g.id).z.f.disponibleMXN, 0);
const med = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const ing6 = hs6.map((h) => h.integrantes.reduce((n, i) => n + fs6.get(i.min_id).ingresoMXN, 0)), disp6 = hs6.map((h) => h.integrantes.reduce((n, i) => n + fs6.get(i.min_id).disponibleMXN, 0));
out.antes_despues.ingreso = { "0.6": { mediana_hogar: med(ing6), disponible_mediano: med(disp6), negativos: pct(disp6.filter((d) => d < 0).length / disp6.length) }, "0.7": { mediana_hogar: med(hs.map(ingH)), disponible_mediano: med(hs.map(dispH)), negativos: pct(hs.filter((h) => dispH(h) < 0).length / hs.length) },
	por_lugar: Object.fromEntries(calib.lugares.map((l) => { const s = hs.filter((h) => h.lugar === l); return [l, { hogares: s.length, mediana: med(s.map(ingH)), enigh_mediana_x_inpc: null, negativos: pct(s.filter((h) => dispH(h) < 0).length / s.length) }]; })) };
// Deciles por lugar contra la ENIGH × INPC (prueba global) y margen
const infl = calib.precios.factor; let maxErr = 0, maxErrM = 0; const dl = {};
for (const l of calib.lugares) { dl[l] = []; for (let d = 1; d <= 10; d++) { const s = hs.filter((h) => h.lugar === l && h.decil_lugar === d), D = calib.deciles[l][d - 1]; const ingC = (h) => R.salario_minimo || R.cola_alta ? procesar(h, { sinExtra: true }).reduce((n, z) => n + z.f.ingresoMXN, 0) : ingH(h); const mi = media(s.map(ingC)), ofi = infl * D.ingreso_corriente;
	const ofm = (D.ingreso_monetario - D.gasto_monetario) / D.ingreso_corriente;
	// margen medido como en la calibración: antes de salud y transferencias (con el rol)
	let ing = 0, disp = 0; for (const h of s) { const M = procesar(h, { sinTransferencias: true, salud: () => "sano", sinExtra: true }); for (const mm of h.miembros) { const z = M.find((q) => q.g.id === mm.g.id); ing += z.f.ingresoMXN; disp += z.f.disponibleMXN; } }
	maxErr = Math.max(maxErr, Math.abs(mi / ofi - 1)); maxErrM = Math.max(maxErrM, Math.abs(disp / ing - ofm)); dl[l].push({ d, oficial: Math.round(ofi), simulado: Math.round(mi), margen_oficial: r3(ofm), margen_simulado: r3(disp / ing), hogares: s.length }); } }
out.deciles_lugar = dl;
// 6. Exposición: horas y atención media en Bolsillo por decil del país (antes con el supuesto, después con el dato)
const MB = mensaje("m2_anuncioA");
const aten = (h, mm, o = {}) => { const M = procesar(h, o), z = M.find((q) => q.g.id === mm.g.id); return tarjeta(z.g, z.f, MB.prop).p_atencion; };
const porDec = {}; for (const h of hs) for (const mm of h.miembros) (porDec[h.decil_nacional] ??= []).push(aten(h, mm));
out.antes_despues.exposicion = { "0.7_atencion_por_decil_pais": Object.fromEntries(Object.entries(porDec).map(([d, v]) => [d, r3(media(v))])), horas_por_decil: Object.fromEntries(Object.entries(porDec).map(([d]) => [d, r3(media(hs.filter((h) => String(h.decil_nacional) === d).flatMap((h) => h.miembros.map((mm) => Z.get(mm.g.id).z.f.horas_internet))))])) };
// Pruebas nuevas
const P = (nombre, pasa, detalle) => out.pruebas.push({ nombre, pasa, detalle });
const cenL = calib.lugar_por_edad; // reparto esperado = mezcla por la edad de los Mins
const espL = {}; for (const g of gs) { const t = cenL.find((x) => g.edad <= x.hasta); for (const [k, v] of Object.entries(t.p)) espL[k] = (espL[k] ?? 0) + v / gs.length; }
P("lugar: reparto de Mins por lugar = Censo (dada su edad), ±2 puntos", calib.lugares.every((l) => Math.abs(lug[l] / gs.length - espL[l]) <= 0.02), JSON.stringify(Object.fromEntries(calib.lugares.map((l) => [l, [pct(lug[l] / gs.length), pct(espL[l])]]))));
P("lugar: el ingreso mediano por hogar sube de rural a CDMX", out.antes_despues.ingreso.por_lugar.rural.mediana < out.antes_despues.ingreso.por_lugar.ciudad_chica.mediana && out.antes_despues.ingreso.por_lugar.ciudad_chica.mediana < out.antes_despues.ingreso.por_lugar.cdmx.mediana, JSON.stringify(Object.fromEntries(calib.lugares.map((l) => [l, out.antes_despues.ingreso.por_lugar[l].mediana]))));
P("peso por edad: con el peso, la parte de 60+ = Censo (±1 punto)", Math.abs(out.antes_despues.edad.mins_0_7_con_peso["60+"] - out.antes_despues.edad.censo["60+"]) <= 1, JSON.stringify(out.antes_despues.edad));
P("deciles: ingreso medio por lugar y decil = ENIGH 2024 × INPC (±1 %)", maxErr <= 0.01, `error máximo ${pct(maxErr)} %`);
P("margen: margen por lugar y decil = (monetario − gasto) / corriente (±0.01), con negativos", maxErrM <= 0.01, `error máximo ${r3(maxErrM)}`);
P("margen: hay hogares con disponible negativo (ENIGH: 29 % gasta más de lo que recibe en efectivo)", out.antes_despues.ingreso["0.7"].negativos > 0, `${out.antes_despues.ingreso["0.7"].negativos} % (0.6: ${out.antes_despues.ingreso["0.6"].negativos} %)`);
const viv = Object.fromEntries(calib.lugares.map((l) => { const s = hs.filter((h) => h.lugar === l); return [l, [pct(s.filter((h) => h.patrimonio?.vivienda).length / s.length), pct(calib.patrimonio.vivienda_propia_por_lugar[l])]]; }));
P("patrimonio: vivienda propia por lugar = ENIGH 2024 (±3 puntos)", Object.values(viv).every(([a, b]) => Math.abs(a - b) <= 3), JSON.stringify(viv));
{ const s = hs.filter((h) => h.miembros.length >= 1).slice(0, 2000); let bien = 0, mal = 0; for (const h of s) for (const mm of h.miembros.slice(0, 1)) { const a = procesar(h, { colchon: 0 }).find((q) => q.g.id === mm.g.id).f.teme_riesgo, b = procesar(h, { colchon: 1 }).find((q) => q.g.id === mm.g.id).f.teme_riesgo; if (b < a - 1e-12) bien++; else if (b > a + 1e-12) mal++; }
	P("patrimonio: colchón 0 → 1 → baja el temor al riesgo", mal === 0 && bien > 0, `${bien} en sentido, ${mal} al revés`); }
P("hogares: hay hogares de 5 o más (ENIGH: " + pct(en5) + " %)", out.antes_despues.hogares["0.7"]["5+"] > 0, `${out.antes_despues.hogares["0.7"]["5+"]} % (0.6: ${out.antes_despues.hogares["0.6"]["5+"]} %)`);
{ let bien = 0, mal = 0; for (const h of hs.slice(0, 3000)) { const mm = h.miembros[0]; const a = aten(h, mm, { decilNacional: 1 }), b = aten(h, mm, { decilNacional: 10 }); if (b > a + 1e-12) bien++; else if (b < a - 1e-12) mal++; }
	P("exposición: decil del país I → X → sube la probabilidad de ver el mensaje (Bolsillo)", mal === 0 && bien > 0, `${bien} en sentido, ${mal} al revés`); }
{ const parejas = hs.filter((h) => h.miembros.filter((m) => m.rel === "adulto").length === 2 && h.miembros.every((m) => m.rel !== "adulto" || m.rol_pareja === "ambos"));
	const ef = (h, cond) => { const a = h.miembros.find((m) => m.rel === "adulto"); if (!cond(a.g.ocupacion)) return null; const z = procesar(h).find((q) => q.g.id === a.g.id), DJ = R.roles.doble_jornada, doble = DJ.ocupaciones.includes(a.g.ocupacion);
		const cl = (x) => Math.max(0, Math.min(1, x)); return cl(z.f.tiempo + (doble ? DJ.tiempo : R.roles.efectos.cuida.tiempo) - R.roles.efectos.ambos.tiempo) - z.f.tiempo; };
	const c1 = parejas.map((h) => ef(h, (o) => R.roles.doble_jornada.ocupaciones.includes(o))).filter((x) => x !== null), c2 = parejas.map((h) => ef(h, (o) => !R.roles.doble_jornada.ocupaciones.includes(o))).filter((x) => x !== null);
	P("doble jornada (salud congelada): quien cuida y tiene trabajo pagado → baja el tiempo", c1.length > 0 && c1.every((x) => x <= 0) && c1.some((x) => x < 0), `n = ${c1.length}, bajan ${c1.filter((x) => x < 0).length}, suben ${c1.filter((x) => x > 0).length}`);
	P("supuesto de Alan (salud congelada): quien cuida sin trabajo pagado → sube el tiempo", c2.length > 0 && c2.every((x) => x >= 0) && c2.some((x) => x > 0), `n = ${c2.length}, suben ${c2.filter((x) => x > 0).length}, bajan ${c2.filter((x) => x < 0).length}`); }
{ let bien = 0, mal = 0, n = 0; for (const h of hs) for (const mm of h.miembros) { if (!["empleo", "patron"].includes(mm.g.ocupacion) || mm.g.salud !== "grave" || h.lugar !== "rural") continue; n++;
	const a = procesar(h, { lugar: "rural", sinTransferencias: true }).find((q) => q.g.id === mm.g.id).f.disponibleMXN, b = procesar(h, { lugar: "cdmx", sinTransferencias: true }).find((q) => q.g.id === mm.g.id).f.disponibleMXN; if (b > a + 1e-9) bien++; else if (b < a - 1e-9) mal++; }
	P("cobertura: empleado enfermo grave, formalidad rural → CDMX → sube su disponible", mal === 0 && bien > 0, `n = ${n}, ${bien} en sentido, ${mal} al revés`); }
{ const pol = Object.fromEntries(calib.lugares.map((l) => { const s = hs.filter((h) => h.lugar === l && h.politica !== null && h.politica !== undefined); return [l, [r3(media(s.map((h) => h.politica))), calib.politica.por_lugar[l].media]]; }));
	P("política: media por lugar = PREP 2024 por sección (±0.03)", Object.values(pol).every(([a, b]) => Math.abs(a - b) <= 0.03), JSON.stringify(pol));
	const rh = calib.lugares.map((l) => { const s = hs.filter((h) => h.lugar === l); return pe(rank(s.map((h) => h.politica)), rank(s.map(ingH))); });
	P("política: no se correlaciona con el ingreso dentro del lugar (|ρ| < 0.1)", rh.every((x) => Math.abs(x) < 0.1), JSON.stringify(rh.map(r3))); }
{ const g = gs.find((x) => x.ocupacion === "empleo"); P("escolaridad: secundaria → superior → sube el ingreso (vía la fórmula)", R.escolaridad.ingreso.superior > R.escolaridad.ingreso.secundaria, "multiplicador " + R.escolaridad.ingreso.secundaria + " → " + R.escolaridad.ingreso.superior + " (también en sensibilidad.mjs)"); }
// Reglas 0.8: salario mínimo y cola alta
if (R.salario_minimo || R.cola_alta) {
	const SMc = calib.salario_minimo, per = []; for (const h of hs) for (const z of procesar(h)) per.push({ z, h, mm: h.miembros.find((q) => q.g.id === z.g.id) });
	const smDe = (x) => (x.mm.extra_motivo?.includes("piso_sm") ? x.z.f.ingresoMXN : null);
	const formales = per.filter((x) => SMc.piso_para.includes(x.z.g.ocupacion) && x.mm.extra_motivo !== undefined);
	const SMg = SMc.diario.general * SMc.dias_mes, SMf = SMc.diario.frontera * SMc.dias_mes;
	const enPiso = per.filter((x) => x.mm.extra_motivo?.includes("piso_sm"));
	P("salario mínimo: ningún empleado con piso gana menos de 1 SM", enPiso.every((x) => x.z.f.ingresoMXN >= SMg - 1), `${enPiso.length} Mins suben al piso (de ${per.filter((x) => x.z.g.ocupacion === "empleo").length} con empleo)`);
	const ocu = per.filter((x) => ["empleo", "independiente", "patron"].includes(x.z.g.ocupacion)), sm = (x) => (x.h.lugar && x.mm.extra_motivo?.includes("piso_sm") && x.z.f.ingresoMXN >= SMf - 1 ? SMf : SMg);
	const h1 = ocu.filter((x) => x.z.f.ingresoMXN <= sm(x)).length / ocu.length, h12 = ocu.filter((x) => x.z.f.ingresoMXN > sm(x) && x.z.f.ingresoMXN <= 2 * sm(x)).length / ocu.length;
	out.salario_minimo = { ocupados_hasta_1: pct(h1), de_1_a_2: pct(h12), enoe: SMc.ocupados_enoe, enigh_2024: SMc.ocupados_enigh_2024.nacional, en_piso: enPiso.length };
	P("salario mínimo (informativa): ocupados hasta 1 SM y de 1 a 2 SM frente a la ENOE 3T-2026 (45.2 % y 32.5 %) y la ENIGH 2024 (29.6 % y 32.1 %)", true, `Mins: ${pct(h1)} % y ${pct(h12)} % (el ingreso de los Mins es total, no solo laboral)`);
	{ const R2 = structuredClone(R); } 
	const ings = per.map((x) => x.z.f.ingresoMXN).filter((v) => v > 0).sort((a, b) => b - a), tot = ings.reduce((a, b) => a + b, 0), t1 = ings.slice(0, Math.round(ings.length / 100)).reduce((a, b) => a + b, 0) / tot;
	const hogI = hs.map(ingH), medioH = media(hogI), masQue = per.filter((x) => x.z.f.ingresoMXN > medioH).length, p90H = [...hogI].sort((a, b) => a - b)[Math.floor(0.9 * hogI.length)], masQueP90 = per.filter((x) => x.z.f.ingresoMXN > p90H).length;
	out.cola_alta = { top1_pct: pct(t1), top1_enigh: 7.3, top1_wid: 25.6, max: Math.round(ings[0]), ingreso_medio_hogar: Math.round(medioH), personas_mas_que_hogar_medio: masQue, personas_mas_que_p90_hogar: masQueP90 };
	if (R.cola_alta.calibrar_top1) P("cola alta (0.9): la parte del 1 % de arriba = objetivo de la calibración ±3 puntos", Math.abs(t1 - calib.cola_alta.objetivo_top1) <= 0.03, `${pct(t1)} % frente a ${pct(calib.cola_alta.objetivo_top1)} % (factor del piso ${r3(hs[0].factor_cola ?? 1)})`);
	else P("cola alta: la parte del ingreso del 1 % de arriba queda entre la ENIGH (7.3 %) y el WID (25.6 %), meta ≥ 15 %", t1 >= 0.15 && t1 <= 0.256, `${pct(t1)} % (máximo ${Math.round(ings[0]).toLocaleString("en")} MXN al mes)`);
	P("cola alta: hay personas que ganan más que el ingreso medio de un hogar completo", masQue > 0, `${masQue} Mins ganan más que el hogar medio (${Math.round(medioH)} MXN); ${masQueP90} más que el percentil 90 de los hogares`);
	const negs = hs.filter((h) => dispH(h) < 0).length / hs.length, obj = calib.efectos.hogares_gasto_mayor_monetario.nacional;
	P("negativos: parte de hogares con disponible < 0 = ENIGH (gasto > ingreso monetario) ±3 puntos", Math.abs(negs - obj) <= 0.03, `${pct(negs)} % frente a ${pct(obj)} %`);
	const tm = out.antes_despues.hogares["0.7"], te = out.antes_despues.hogares.enigh_2024;
	P("hogares: cada tamaño (1, 2, 3, 4, 5+) = ENIGH 2024 ±3 puntos", ["1", "2", "3", "4", "5+"].every((k) => Math.abs(tm[k] - te[k]) <= 3), JSON.stringify(Object.fromEntries(["1", "2", "3", "4", "5+"].map((k) => [k, [tm[k], te[k]]]))));
}
// Tabla
const T = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(" · ");
L.push("## 1. Antes (0.6) y después (0.7)", "", "| Qué | 0.6 | 0.7 | Dato |", "|---|---|---|---|",
	`| Edad 18-29 / 30-59 / 60+ (%) | ${T(out.antes_despues.edad.mins_0_6)} | con peso: ${T(out.antes_despues.edad.mins_0_7_con_peso)} | Censo 2020: ${T(out.antes_despues.edad.censo)} |`,
	`| Lugar (% de Mins) | — | ${calib.lugares.map((l) => l + " " + out.antes_despues.lugar[l].mins).join(" · ")} | Censo 2020 (dada la edad): ${calib.lugares.map((l) => l + " " + pct(espL[l])).join(" · ")} |`,
	`| Hogares por tamaño (%) | ${T(out.antes_despues.hogares["0.6"])} | ${T(out.antes_despues.hogares["0.7"])} | ENIGH 2024: ${T(out.antes_despues.hogares.enigh_2024)} |`,
	`| Ocupación 18-24 (%) | ${T(out.antes_despues.ocupacion["0.6"]["18-24"])} | ${T(out.antes_despues.ocupacion["0.7"]["18-24"])} | tabla por lugar (ENIGH 2024) |`,
	`| Ocupación 25-59 (%) | ${T(out.antes_despues.ocupacion["0.6"]["25-59"])} | ${T(out.antes_despues.ocupacion["0.7"]["25-59"])} | |`,
	`| Ocupación 67+ (%) | ${T(out.antes_despues.ocupacion["0.6"]["67+"])} | ${T(out.antes_despues.ocupacion["0.7"]["67+"])} | |`,
	`| Ingreso mediano por hogar (MXN/mes) | ${out.antes_despues.ingreso["0.6"].mediana_hogar} | ${out.antes_despues.ingreso["0.7"].mediana_hogar} | ENIGH 2024 × INPC: ${Math.round(19739 * infl)} |`,
	`| Disponible mediano por hogar | ${out.antes_despues.ingreso["0.6"].disponible_mediano} | ${out.antes_despues.ingreso["0.7"].disponible_mediano} | |`,
	`| Hogares con disponible negativo (%) | ${out.antes_despues.ingreso["0.6"].negativos} | ${out.antes_despues.ingreso["0.7"].negativos} | ENIGH 2024: 29 % gasta más que su ingreso monetario |`,
	`| Exposición | supuesto: menos dinero → más atención | dato ENDUTIH: horas por decil del país ${T(out.antes_despues.exposicion.horas_por_decil)} | |`, "");
L.push("## 2. Ingreso mediano y negativos por lugar (0.7)", "", "| Lugar | Hogares | Mediana (MXN/mes) | Negativos (%) |", "|---|---:|---:|---:|", ...calib.lugares.map((l) => { const x = out.antes_despues.ingreso.por_lugar[l]; return `| ${l} | ${x.hogares} | ${x.mediana} | ${x.negativos} |`; }), "");
L.push("## 3. Pruebas de las 13 propuestas", "", "| Prueba | ¿Pasa? | Detalle |", "|---|---|---|", ...out.pruebas.map((p) => `| ${p.nombre} | ${p.pasa ? "sí" : "**no**"} | ${p.detalle} |`), "");
L.push("## 4. Deciles por lugar (ingreso corriente × INPC y margen monetario)", "", "| Lugar | Decil | Oficial | Simulado | Margen oficial | Margen simulado | Hogares |", "|---|---:|---:|---:|---:|---:|---:|", ...calib.lugares.flatMap((l) => dl[l].map((d) => `| ${l} | ${d.d} | ${d.oficial} | ${d.simulado} | ${d.margen_oficial} | ${d.margen_simulado} | ${d.hogares} |`)), "");
escribir(`mins/tablas-reglas-${V}.md`, L.join("\n"));
escribirJSON(`mins/corridas-${V}/medir-07.json`, out);
console.log(JSON.stringify({ pruebas: out.pruebas.map((p) => [p.nombre.slice(0, 50), p.pasa]), ad: out.antes_despues.ingreso, h: out.antes_despues.hogares }));
