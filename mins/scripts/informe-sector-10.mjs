// Mins 1.0 (item 242) · Informe por sector «exacto» (la verdad del experimento de contexto largo) y lista fija de 40 segmentos.
// Lee decisiones de los 10,000, la capa 1.0 y la difusión. Sin red. Peso por edad de 0.7 (pirámide del Censo).
// Uso: MINS_REGLAS=1.0 node mins/scripts/informe-sector-10.mjs [--mensaje m2_anuncioA] → mins/1.0/informe-sector/<mensaje>/exacto.json
import { readFileSync } from "node:fs";
import { CORRIDAS, VERSION, escribirJSON, leerJSONL, reglas as R } from "./comun.mjs";
import { leerTrabajo } from "./trabajo.mjs";
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const MID = arg("--mensaje", "m2_anuncioA");
const r3 = (x) => Math.round(x * 1000) / 1000;
export const HUECOS = ["precio", "ingreso_irregular", "desconfianza_fraude", "promesa_exagerada", "sin_tarjeta_efectivo", "no_lo_necesita", "sin_tiempo", "complicado", "ninguno"];
export const CAMBIOS = ["mas_barato", "prueba_sin_tarjeta", "pago_efectivo", "recomendacion", "promesa_honesta", "version_negocio", "mas_simple", "ninguno_no", "ya_probaria"];
export const quintil = (ing, cortes) => 1 + cortes.filter((c) => ing > c).length;
const POS = { asalariado: "asalariado", empleador: "empleador (dueño)", por_su_cuenta: "por su cuenta", sin_pago: "sin pago", desocupado: "desocupado", no_activo: "no trabaja por pago" };
// Dimensiones del informe y de los 40 segmentos
export function filasMins(MID) {
	const dec = leerJSONL(`${CORRIDAS}/diez-mil/${MID}/decisiones.jsonl`), T = leerTrabajo();
	// 1.1: zona, medio principal, caso raro y confianza en el Ministerio Público (bloque «zona»); con 1.0 no se agregan.
	const ZN = R.zona ? new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])) : null;
	const ZNOM = { "1_bajo": "1 baja (marginada)", "2_medio_bajo": "2 media baja", "3_medio_alto": "3 media alta", "4_alto": "4 alta" };
	const medio = (z) => (!z.internet ? (z.canales.tv ? "sin internet, ve TV" : "sin internet ni TV") : z.canales.tiktok ? "usa TikTok" : z.canales.instagram ? "usa Instagram (sin TikTok)" : z.canales.facebook ? "usa Facebook (sin TikTok ni Instagram)" : "internet sin esas redes");
	const extra = (id) => { if (!ZN) return {}; const z = ZN.get(id); return { zona: ZNOM[z.zona], medio: medio(z), caso_raro: z.raro ?? "ninguno", confia_mp: z.confia_mp ? "confía en el MP" : "no confía en el MP" }; };
	const dif = new Map(leerJSONL(`${CORRIDAS}/diez-mil/${MID}/difusion.jsonl`).map((d) => [d.min_id, d]));
	const peso = JSON.parse(readFileSync(`${CORRIDAS}/peso-edad.json`, "utf8")).grupos, pesoDe = (e) => peso.find((p) => e >= p.desde && e <= p.hasta).peso;
	const ings = dec.map((d) => d.ingresoMXN).sort((a, b) => a - b), cortes = [0.2, 0.4, 0.6, 0.8].map((q) => ings[Math.floor(q * ings.length)]);
	return dec.map((d) => { const t = T.get(d.min_id), f = dif.get(d.min_id) ?? {};
		return { ...d, w: pesoDe(d.edad), lugar: t.lugar, posicion: POS[t.posicion], sector: t.sector_nombre ?? "(no trabaja por pago)", division: t.division_nombre ?? "(sin oficio)", oficio: t.oficio_nombre ?? "(sin oficio)",
			quintil: "Q" + quintil(d.ingresoMXN, cortes), colonia: t.colonia, compra_linea: t.habitos.dejo_comprar_en_linea ? "dejó de comprar en línea" : "compra en línea sin miedo", estado: t.estado_nombre,
			hogar: d.tipo_hogar + (d.menores ? " con menores" : ""), ...(ZN ? { zona: ZNOM[ZN.get(d.min_id).zona], medio: medio(ZN.get(d.min_id)), caso_raro: ZN.get(d.min_id).raro ?? "ninguno", confia_mp: ZN.get(d.min_id).confia_mp ? "confía en el MP" : "no confía en el MP" } : {}), llego_red: f.ronda > 0, vio: f.ronda === 0, alcanzado: f.ronda !== null && f.ronda !== undefined, criticas_recibidas: f.criticas_recibidas ?? 0, ...extra(d.min_id) }; });
}
// 1.0 → mins/1.0/informe-sector/<msg>; 1.1 → mins/1.0/informe-sector-1.1/<msg> (no pisa el de 1.0).
export const dirInforme = (MID) => (VERSION === "1.0" ? `mins/1.0/informe-sector/${MID}` : `mins/1.0/informe-sector-${VERSION}/${MID}`);
export const DIMS = ["sector", "division", "posicion", "quintil", "lugar", "hogar", "colonia", "compra_linea", ...(R.zona ? ["zona", "medio", "caso_raro", "confia_mp"] : [])];
// Lista fija de 40 segmentos (definida por regla, sin mirar resultados): los 10 sectores más grandes, 9 divisiones, 6 posiciones,
// 5 quintiles, 4 lugares, 2 colonias, 2 compra en línea, 2 hogares (unipersonal y nuclear con menores) = 40.
export function segmentos(F) {
	const cuenta = (k) => { const o = {}; for (const f of F) o[f[k]] = (o[f[k]] ?? 0) + 1; return o; };
	const sec = Object.entries(cuenta("sector")).filter(([k]) => !k.startsWith("(")).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 10).map(([k]) => ["sector", k]);
	const div = Object.keys(cuenta("division")).filter((k) => !k.startsWith("(")).sort().map((k) => ["division", k]);
	const pos = Object.keys(cuenta("posicion")).sort().map((k) => ["posicion", k]);
	const q = ["Q1", "Q2", "Q3", "Q4", "Q5"].map((k) => ["quintil", k]);
	const lu = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"].map((k) => ["lugar", k]);
	const co = ["segura", "insegura"].map((k) => ["colonia", k]);
	const cl = ["dejó de comprar en línea", "compra en línea sin miedo"].map((k) => ["compra_linea", k]);
	const ho = ["unipersonal", "nuclear con menores"].map((k) => ["hogar", k]);
	return [...sec, ...div, ...pos, ...q, ...lu, ...co, ...cl, ...ho].map(([dim, valor], i) => ({ seg: "S" + String(i + 1).padStart(2, "0"), dim, valor }));
}
export function resumir(G) {
	const W = G.reduce((n, f) => n + f.w, 0), wm = (fn) => G.reduce((n, f) => n + f.w * fn(f), 0) / W;
	const hueco = Object.fromEntries(HUECOS.map((h) => [h, r3(wm((f) => (f.hueco === h ? 1 : 0)))]));
	const cambio = Object.fromEntries(CAMBIOS.map((c) => [c, r3(wm((f) => (f.cambio === c ? 1 : 0)))]));
	const top = (o, sin) => Object.entries(o).filter(([k]) => !sin.includes(k)).sort((a, b) => b[1] - a[1])[0][0];
	return { n: G.length, adopcion: r3(wm((f) => f.intent)), critica: r3(wm((f) => (f.reaction === "comment_critique" ? 1 : 0))), comparte_o_apoya: r3(wm((f) => (["share", "comment_support"].includes(f.reaction) ? 1 : 0))),
		le_alcanza: r3(wm((f) => (f.le_alcanza ? 1 : 0))), hueco_principal: top(hueco, ["ninguno"]), huecos: hueco, cambio_principal: top(cambio, ["ninguno_no", "ya_probaria"]), cambios: cambio,
		alcanzado: r3(wm((f) => (f.alcanzado ? 1 : 0))), llego_por_red: r3(wm((f) => (f.llego_red ? 1 : 0))), recomienda: r3(wm((f) => f.recomienda)) };
}
if (import.meta.main) {
	const F = filasMins(MID), out = { mensaje: MID, n: F.length, total: resumir(F), por: {}, segmentos: [] };
	for (const d of DIMS) { const g = {}; for (const f of F) (g[f[d]] ??= []).push(f); out.por[d] = Object.fromEntries(Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([k, G]) => [k, resumir(G)])); }
	for (const s of segmentos(F)) out.segmentos.push({ ...s, ...resumir(F.filter((f) => f[s.dim] === s.valor)) });
	// Oficios con al menos 40 Mins (para el informe)
	const go = {}; for (const f of F) (go[f.oficio] ??= []).push(f);
	out.por.oficio = Object.fromEntries(Object.entries(go).filter(([k, G]) => G.length >= 40 && !k.startsWith("(")).sort((a, b) => b[1].length - a[1].length).map(([k, G]) => [k, resumir(G)]));
	escribirJSON(`${dirInforme(MID)}/exacto.json`, out);
	console.log(JSON.stringify({ n: out.n, total: out.total, segmentos: out.segmentos.length, minN: Math.min(...out.segmentos.map((s) => s.n)) }));
}