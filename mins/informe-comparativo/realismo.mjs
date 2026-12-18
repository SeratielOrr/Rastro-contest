// Qué tan parecidos son los Mins a México, por versión, con lo guardado (sin red).
// Uso: node mins/informe-comparativo/realismo.mjs → mins/informe-comparativo/realismo.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const L = (p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const cal = JSON.parse(readFileSync("mins/datos-pais/mx-inegi-2024/calibracion.json", "utf8"));
const pct = (x) => Math.round(1000 * x) / 10, med = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const TR = [["18-24", 24], ["25-59", 59], ["60-66", 66], ["67+", 999]], tr = (e) => TR.find(([, h]) => e <= h)[0];
const SMg = 315.04 * 30.4;
const out = {};
for (const v of ["0.2", "0.3", "0.5", "0.6", "0.7", "0.8", "0.9"]) {
	const D = v === "0.2" ? "mins/corridas" : `mins/corridas-${v}`;
	const gs = L(`${D}/bolsillo-10000/genotipos.jsonl`), fs = new Map(L(`${D}/bolsillo-10000/fenotipos.jsonl`).map((f) => [f.id, f]));
	const o = {};
	// Edad (con el peso por edad desde 0.7)
	const pesoP = existsSync(`${D}/peso-edad.json`) ? JSON.parse(readFileSync(`${D}/peso-edad.json`, "utf8")).grupos : null, w = (e) => (pesoP ? pesoP.find((p) => e >= p.desde && e <= p.hasta).peso : 1);
	let t60 = 0, tt = 0; for (const g of gs) { tt += w(g.edad); if (g.edad >= 60) t60 += w(g.edad); } o.mayores_60 = pct(t60 / tt); o.edad_con_peso = !!pesoP;
	// Ocupación
	const oc = (t, k) => { const s = gs.filter((g) => tr(g.edad) === t); return pct(s.filter((g) => g.ocupacion === k).length / s.length); };
	o.estudia_18_24 = oc("18-24", "estudia"); o.retiro_67 = oc("67+", "retiro"); o.sin_empleo_25_59 = oc("25-59", "sin_empleo"); o.hogar_18_24 = oc("18-24", "hogar");
	// Hogares
	const hp = `${D}/bolsillo-10000/hogares.jsonl`;
	if (existsSync(hp)) { const hs = L(hp); const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; for (const h of hs) c[Math.min(5, h.integrantes.length + h.menores)]++;
		o.hogares = Object.fromEntries(Object.entries(c).map(([k, x]) => [k === "5" ? "5+" : k, pct(x / hs.length)]));
		const ing = hs.map((h) => h.integrantes.reduce((n, i) => n + fs.get(i.min_id).ingresoMXN, 0)), disp = hs.map((h) => h.integrantes.reduce((n, i) => n + fs.get(i.min_id).disponibleMXN, 0));
		o.ingreso_mediano_hogar = Math.round(med(ing)); o.negativos_hogares = pct(disp.filter((d) => d < 0).length / disp.length); o.unidad = "hogar";
	} else { const ing = gs.map((g) => fs.get(g.id).ingresoMXN), disp = gs.map((g) => fs.get(g.id).disponibleMXN); o.hogares = null; o.ingreso_mediano_min = Math.round(med(ing)); o.negativos_mins = pct(disp.filter((d) => d < 0).length / disp.length); o.unidad = "Min (no hay hogares)"; }
	// 1 % de arriba (personas con ingreso)
	const ings = gs.map((g) => fs.get(g.id).ingresoMXN).filter((x) => x > 0).sort((a, b) => b - a), tot = ings.reduce((a, b) => a + b, 0);
	o.top1_personas = pct(ings.slice(0, Math.round(ings.length / 100)).reduce((a, b) => a + b, 0) / tot); o.ingreso_max = Math.round(ings[0]);
	// Salario mínimo: ocupados con ingreso ≤ 1 SM general de 2026
	const ocu = gs.filter((g) => ["empleo", "independiente", "patron"].includes(g.ocupacion)).map((g) => fs.get(g.id).ingresoMXN);
	o.ocupados_hasta_1sm = pct(ocu.filter((x) => x <= SMg).length / ocu.length);
	// Tiempo en redes: horas por persona por decil del país (solo desde 0.7)
	o.horas_redes = existsSync(`${D}/medir-07.json`) ? JSON.parse(readFileSync(`${D}/medir-07.json`, "utf8")).antes_despues.exposicion.horas_por_decil : null;
	out[v] = o;
}
const E = cal.tamano_hogar.nacional;
out.dato = { mayores_60: 13.3, estudia_18_24: 22.8, retiro_67: 27.3, sin_empleo_25_59: 1.8, hogar_18_24: 13.6, hogares: { 1: pct(E["1"]), 2: pct(E["2"]), 3: pct(E["3"]), 4: pct(E["4"]), "5+": pct(E["5"] + E["6"] + E["7+"]) },
	ingreso_mediano_hogar: Math.round(19739 * cal.precios.factor), negativos_hogares: pct(cal.efectos.hogares_gasto_mayor_monetario.nacional), top1: { enigh_hogares: 7.3, wid_personas: 25.6 }, ocupados_hasta_1sm: { enoe: 45.2, enigh_2024: 29.6 },
	horas_redes: "ENDUTIH 2024: estrato bajo 2.1 h, medio bajo 3.4, medio alto 4.7, alto 5.8 (por persona, 18+)", fuentes: "Censo 2020, ENIGH 2024 (×INPC a nov-2026), ENOE 3T-2026, ENDUTIH 2024, WID 2026" };
writeFileSync("mins/informe-comparativo/realismo.json", JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out));
