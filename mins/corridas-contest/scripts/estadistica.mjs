// Concurso (T19) · Estadística sin modelo de las corridas bolsillo-a y bolsillo-b: salud (B1.3), bootstrap por segmento (B3.2),
// dirección de las críticas (B1.4) y A frente a B por segmento con permutación pareada y Holm (B5.3). Sorteos por semilla fija.
// Uso: MINS_REGLAS=1.1 node mins/corridas-contest/scripts/estadistica.mjs [--corrida bolsillo-a] [--ab]
//   → mins/corridas-contest/<corrida>/{salud.json, bootstrap.json, criticas.json}; con --ab → mins/corridas-contest/ab/ab.json
import { createHash } from "node:crypto";
import { CORRIDAS, campana, escribirJSON, existe, leerJSON, leerJSONL, manifiesto } from "../../scripts/comun.mjs";
import { mensaje } from "../../scripts/estado.mjs";
import { leerHogares } from "../../scripts/hogares.mjs";
import { procesar } from "../../scripts/salud-familia.mjs";
import { tarjeta } from "../../scripts/lectura.mjs";
import { DIMS, quintil, segmentos } from "../../scripts/informe-sector-10.mjs";
import { leerTrabajo } from "../../scripts/trabajo.mjs";

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
import { PC, REG } from "./registro.mjs";
const NB = 2000, r3 = (x) => (x === null ? null : Math.round(x * 1000) / 1000), r4 = (x) => Math.round(x * 10000) / 10000;
// Generador fijo (mulberry32) con semilla derivada por sha256 de una etiqueta: el mismo número de sorteos da el mismo resultado.
export function gen(etiqueta) {
	let a = createHash("sha256").update(`${campana.seed}|${etiqueta}`).digest().readUInt32LE(0);
	return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const peso = leerJSON(`${CORRIDAS}/peso-edad.json`).grupos, pesoDe = (e) => peso.find((p) => e >= p.desde && e <= p.hasta).peso;
const T = leerTrabajo(), ZN = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z]));
const ZNOM = { "1_bajo": "1 baja (marginada)", "2_medio_bajo": "2 media baja", "3_medio_alto": "3 media alta", "4_alto": "4 alta" };
const medio = (z) => (!z.internet ? (z.canales.tv ? "sin internet, ve TV" : "sin internet ni TV") : z.canales.tiktok ? "usa TikTok" : z.canales.instagram ? "usa Instagram (sin TikTok)" : z.canales.facebook ? "usa Facebook (sin TikTok ni Instagram)" : "internet sin esas redes");
const POS = { asalariado: "asalariado", empleador: "empleador (dueño)", por_su_cuenta: "por su cuenta", sin_pago: "sin pago", desocupado: "desocupado", no_activo: "no trabaja por pago" };
export function filas(id) {
	const dec = leerJSONL(`mins/corridas-contest/${id}/decisiones.jsonl`);
	const ings = dec.map((d) => d.ingresoMXN).sort((a, b) => a - b), cortes = [0.2, 0.4, 0.6, 0.8].map((q) => ings[Math.floor(q * ings.length)]);
	return dec.map((d) => { const t = T.get(d.min_id), z = ZN.get(d.min_id);
		return { min_id: d.min_id, intent: d.intent, hueco: d.hueco, le_alcanza: d.le_alcanza, w: pesoDe(d.edad), lugar: t.lugar, posicion: POS[t.posicion], sector: t.sector_nombre ?? "(no trabaja por pago)", division: t.division_nombre ?? "(sin oficio)",
			quintil: "Q" + quintil(d.ingresoMXN, cortes), colonia: t.colonia, compra_linea: t.habitos.dejo_comprar_en_linea ? "dejó de comprar en línea" : "compra en línea sin miedo", hogar: d.tipo_hogar + (d.menores ? " con menores" : ""),
			zona: ZNOM[z.zona], medio: medio(z), caso_raro: z.raro ?? "ninguno", confia_mp: z.confia_mp ? "confía en el MP" : "no confía en el MP" }; });
}
const wmedia = (G, fn) => { let s = 0, W = 0; for (const f of G) { s += f.w * fn(f); W += f.w; } return s / W; };
// Bootstrap 95 % de la adopción ponderada dentro de un grupo (remuestreo de Mins).
function boot(G, etiqueta, fn = (f) => f.intent) {
	const rnd = gen(etiqueta), n = G.length, v = new Float64Array(NB);
	for (let b = 0; b < NB; b++) { let s = 0, W = 0; for (let i = 0; i < n; i++) { const f = G[(rnd() * n) | 0]; s += f.w * fn(f); W += f.w; } v[b] = s / W; }
	v.sort(); return [r3(v[Math.floor(0.025 * NB)]), r3(v[Math.ceil(0.975 * NB) - 1])];
}
function grupos(F) {
	const out = [];
	for (const d of DIMS) { const g = {}; for (const f of F) (g[f[d]] ??= []).push(f); for (const [k, G] of Object.entries(g).sort()) out.push({ dim: d, valor: k, G }); }
	return out;
}
// B1.3 · salud de la corrida: precio más bajo nunca baja la intención de la fórmula; candado K = 1.
export function salud(id) {
	const C = PC.corridas[id], dec = new Map(leerJSONL(`mins/corridas-contest/${id}/decisiones.jsonl`).map((d) => [d.min_id, d]));
	const precios = [149, 99, 49, 0], props = precios.map((p) => mensaje("m2_anuncioA", { precioMXN: p }).prop);
	let baja = 0, alcanza_pierde = 0, candado = 0, n = 0, intent_mal = 0;
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`);
	for (const h of leerHogares(gs)) for (const z of procesar(h)) {
		const d = dec.get(z.g.id); if (!d) continue; n++;
		const ts = props.map((p) => tarjeta(z.g, z.f, p));
		for (let i = 1; i < ts.length; i++) { if (ts[i].p_intencion < ts[i - 1].p_intencion - 1e-12) baja++; if (ts[i - 1].le_alcanza && !ts[i].le_alcanza) alcanza_pierde++; }
		if (!d.le_alcanza && d.intent !== 0) candado++;
		if (Math.abs(ts[0].p_intencion - d.intent_formula) > 1e-12 || ts[0].le_alcanza !== d.le_alcanza) intent_mal++;
	}
	const res = { corrida: id, mensaje: C.mensaje, mins: n, precios, violaciones_precio: baja, pierde_le_alcanza_al_bajar: alcanza_pierde, violaciones_candado: candado, formula_distinta_a_la_corrida: intent_mal,
		pasa: baja === 0 && alcanza_pierde === 0 && candado === 0 && intent_mal === 0, nota: "Snap ve el precio solo en el texto; la prueba es sobre la parte de fórmula y el candado, que son los que fija el script." };
	escribirJSON(`mins/corridas-contest/${id}/salud.json`, res);
	return res;
}
export function bootstrap(id, F) {
	const segs = segmentos(F).map((s) => { const G = F.filter((f) => f[s.dim] === s.valor); return { seg: s.seg, dim: s.dim, valor: s.valor, n: G.length, adopcion: r3(wmedia(G, (f) => f.intent)), ic95: boot(G, `${id}|${s.seg}`), pocos: G.length < 30 }; });
	const dims = grupos(F).map(({ dim, valor, G }) => ({ dim, valor, n: G.length, adopcion: r3(wmedia(G, (f) => f.intent)), ic95: boot(G, `${id}|${dim}|${valor}`), pocos: G.length < 30 }));
	const res = { corrida: id, remuestreos: NB, semilla: campana.seed, total: { n: F.length, adopcion: r3(wmedia(F, (f) => f.intent)), ic95: boot(F, `${id}|total`) }, segmentos: segs, por: dims };
	escribirJSON(`mins/corridas-contest/${id}/bootstrap.json`, res);
	return res;
}
// Diferencia de partes entre dos grupos independientes: bootstrap 95 % y permutación de etiquetas (2,000).
function difGrupos(G1, G2, fn, etiqueta) {
	const m = (G) => wmedia(G, fn), d0 = m(G1) - m(G2);
	const rb = gen(etiqueta + "|boot"), bs = new Float64Array(NB);
	const rs = (G, r) => Array.from(G, () => G[(r() * G.length) | 0]);
	for (let b = 0; b < NB; b++) bs[b] = m(rs(G1, rb)) - m(rs(G2, rb));
	bs.sort();
	const rp = gen(etiqueta + "|perm"), todo = [...G1, ...G2]; let ext = 0;
	for (let b = 0; b < NB; b++) { const p = [...todo]; for (let i = p.length - 1; i > 0; i--) { const j = (rp() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } if (Math.abs(m(p.slice(0, G1.length)) - m(p.slice(G1.length))) >= Math.abs(d0) - 1e-12) ext++; }
	return { dif: r3(d0), ic95: [r3(bs[Math.floor(0.025 * NB)]), r3(bs[Math.ceil(0.975 * NB) - 1])], p: r4((ext + 1) / (NB + 1)) };
}
// B1.4 · las críticas siguen al perfil (dirección esperada y prueba de ruido C3; Holm sobre las dos pruebas).
export function criticas(id, F) {
	const pr = [
		{ prueba: "hueco precio: Q1 > Q5", G1: F.filter((f) => f.quintil === "Q1"), G2: F.filter((f) => f.quintil === "Q5"), fn: (f) => (f.hueco === "precio" ? 1 : 0) },
		{ prueba: "hueco desconfianza_fraude: colonia insegura > segura", G1: F.filter((f) => f.colonia === "insegura"), G2: F.filter((f) => f.colonia === "segura"), fn: (f) => (f.hueco === "desconfianza_fraude" ? 1 : 0) },
		{ prueba: "hueco precio o ingreso_irregular: zona baja > zona alta", G1: F.filter((f) => f.zona === ZNOM["1_bajo"]), G2: F.filter((f) => f.zona === ZNOM["4_alto"]), fn: (f) => (f.hueco === "precio" || f.hueco === "ingreso_irregular" ? 1 : 0) },
	].map((x) => ({ prueba: x.prueba, n1: x.G1.length, n2: x.G2.length, parte1: r3(wmedia(x.G1, x.fn)), parte2: r3(wmedia(x.G2, x.fn)), ...difGrupos(x.G1, x.G2, x.fn, `${id}|${x.prueba}`) }));
	holm(pr);
	for (const x of pr) x.pasa = x.dif > 0 && x.ic95[0] > 0 && x.p_holm < 0.05;
	const res = { corrida: id, regla: "C3: IC bootstrap 95 % excluye 0 y permutación p < 0.05 con Holm; dirección esperada", pruebas: pr };
	escribirJSON(`mins/corridas-contest/${id}/criticas.json`, res);
	return res;
}
function holm(lista) {
	const o = lista.map((x, i) => [x.p, i]).sort((a, b) => a[0] - b[0]); let mx = 0;
	o.forEach(([p, i], k) => { mx = Math.max(mx, Math.min(1, p * (o.length - k))); lista[i].p_holm = r4(mx); });
}
// B5.3 · A frente a B por segmento (mismos Mins: permutación pareada por signo, 2,000) con Holm sobre los 40 segmentos fijos.
export function ab(FA, FB, DAB = "mins/corridas-contest/ab") {
	const B = new Map(FB.map((f) => [f.min_id, f]));
	const par = FA.map((a) => ({ ...a, d: B.get(a.min_id).intent - a.intent, hB: B.get(a.min_id).hueco }));
	const prueba = (G, et) => {
		const W = G.reduce((s, f) => s + f.w, 0), d0 = G.reduce((s, f) => s + f.w * f.d, 0) / W;
		const rp = gen(et + "|perm"); let ext = 0;
		for (let b = 0; b < NB; b++) { let s = 0; for (const f of G) s += (rp() < 0.5 ? -1 : 1) * f.w * f.d; if (Math.abs(s / W) >= Math.abs(d0) - 1e-12) ext++; }
		const rb = gen(et + "|boot"), bs = new Float64Array(NB), n = G.length;
		for (let b = 0; b < NB; b++) { let s = 0, w = 0; for (let i = 0; i < n; i++) { const f = G[(rb() * n) | 0]; s += f.w * f.d; w += f.w; } bs[b] = s / w; }
		bs.sort();
		return { adopcion_A: r3(wmedia(G, (f) => f.intent)), adopcion_B: r3(wmedia(G, (f) => B.get(f.min_id).intent)), dif_B_menos_A: r3(d0), ic95: [r3(bs[Math.floor(0.025 * NB)]), r3(bs[Math.ceil(0.975 * NB) - 1])], p: r4((ext + 1) / (NB + 1)) };
	};
	const segs = segmentos(FA).map((s) => { const G = par.filter((f) => f[s.dim] === s.valor); return { seg: s.seg, dim: s.dim, valor: s.valor, n: G.length, ...prueba(G, `ab|${s.seg}`) }; });
	holm(segs);
	for (const s of segs) s.ruido_C3 = s.ic95[0] > 0 || s.ic95[1] < 0 ? (s.p_holm < 0.05 ? "pasa" : "no pasa (Holm)") : "no pasa (IC incluye 0)";
	const tot = prueba(par, "ab|total");
	const hueco = {}; for (const h of new Set([...FA.map((f) => f.hueco), ...FB.map((f) => f.hueco)])) hueco[h] = { A: r3(wmedia(FA, (f) => (f.hueco === h ? 1 : 0))), B: r3(wmedia(FB, (f) => (f.hueco === h ? 1 : 0))) };
	const cambio_mayor = [...segs].filter((s) => s.ruido_C3 === "pasa").sort((a, b) => Math.abs(b.dif_B_menos_A - tot.dif_B_menos_A) - Math.abs(a.dif_B_menos_A - tot.dif_B_menos_A)).slice(0, 8).map((s) => s.seg);
	const res = { nota: "Tabla para T08 y T17. NO se entrega a T02 (bolsillo-b es la corrida reservada de LC-2).", remuestreos: NB, total: tot, huecos: hueco, segmentos: segs, se_mueven_distinto_del_total: cambio_mayor };
	escribirJSON(`${DAB}/ab.json`, res);
	return res;
}
if (import.meta.main) {
	if (process.argv.includes("--ab")) {
		const [ia, ib] = (arg("--ids", "bolsillo-a,bolsillo-b")).split(","), DAB = arg("--dir", "mins/corridas-contest/ab");
		const r = ab(filas(ia), filas(ib), DAB);
		manifiesto(DAB, ["ab.json"], { corridas: [ia, ib] });
		console.log(JSON.stringify({ total: r.total, pasan: r.segmentos.filter((s) => s.ruido_C3 === "pasa").length, de: r.segmentos.length }));
	} else {
		const id = arg("--corrida", "bolsillo-a"), F = filas(id);
		const s = salud(id), b = bootstrap(id, F), c = criticas(id, F);
		manifiesto(`mins/corridas-contest/${id}`, ["decisiones.jsonl", "resumen.json", "difusion.jsonl", "difusion-resumen.json", "exacto.json", "salud.json", "bootstrap.json", "criticas.json"], { corrida: id, mensaje: PC.corridas[id].mensaje, texto: PC.corridas[id].texto, registro: REG });
		console.log(JSON.stringify({ salud: s, total: b.total, pocos: b.segmentos.filter((x) => x.pocos).length, criticas: c.pruebas.map((x) => [x.prueba, x.dif, x.ic95, x.p_holm, x.pasa]) }));
	}
}