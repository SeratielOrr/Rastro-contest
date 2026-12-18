// Mins 1.0 (item 242) · Hasta dónde llega una propuesta por las conexiones. Sin red; sorteos fijos.
// Ronda 0: cada Min ve el anuncio con su probabilidad de atención de la fórmula (exposición ENDUTIH). Quien lo vio y reacciona
// compartiendo o apoyando se lo menciona a sus contactos con probabilidad recomienda (Snap) × cercanía de la capa; quien critica
// pasa la crítica con probabilidad cercanía × inclinación a criticar. Un Min que lo oye de un contacto decide igual que con el
// anuncio (supuesto declarado: no hay dato de cuánto pesa la recomendación). Hasta 5 rondas.
// Capas: hogar y grupo (0.9) y trabajo, jefe, escuela, comercio y salud (1.0).
// Uso: MINS_REGLAS=1.0 node mins/scripts/difusion-10.mjs [--mensaje m2_anuncioA] → <corridas>/diez-mil/<mensaje>/difusion.jsonl
import { CORRIDAS, campana, escribirJSON, escribirJSONL, importar, leerJSONL, reglas as R } from "./comun.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { tarjeta } from "./lectura.mjs";
import { mensaje } from "./estado.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const MID = arg("--mensaje", "m2_anuncioA"), S = campana.seed, RONDAS = 5;
export function difundir(MID, { capas = null } = {}) {
	const Mx = mensaje(MID);
	const dec = new Map(leerJSONL(`${CORRIDAS}/diez-mil/${MID}/decisiones.jsonl`).map((d) => [d.min_id, d]));
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), porPerson = new Map(gs.map((g) => [g.person, g.id]));
	const aten = new Map(), crit = new Map();
	for (const h of leerHogares(gs)) for (const z of procesar(h)) { aten.set(z.g.id, tarjeta(z.g, z.f, Mx.prop).p_atencion); crit.set(z.g.id, z.f.propension.criticar); }
	const C = { ...R.red.cercania, ...R.trabajo.conexiones.cercania };
	const vec = new Map(), add = (a, b, capa) => { if (!a || !b || a === b) return; if (capas && !capas.includes(capa)) return; (vec.get(a) ?? vec.set(a, []).get(a)).push([b, capa]); };
	for (const e of leerJSONL(`${CORRIDAS}/bolsillo-10000/grupos.jsonl`)) add(porPerson.get(e.src), porPerson.get(e.dst), e.capa);
	for (const e of leerJSONL(`${CORRIDAS}/bolsillo-10000/conexiones.jsonl`)) { add(e.src, e.dst, e.capa); add(e.dst, e.src, e.capa); }
	const st = new Map();
	// 1.1: el anuncio es digital; solo lo puede ver quien usa alguno de sus canales (reglas.zona.campana.canales_anuncio). Con 1.0, todos.
	const ZN = R.zona ? new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])) : null, CAN = R.zona?.campana?.canales_anuncio ?? [];
	const puedeVer = (id) => !ZN || CAN.some((c) => ZN.get(id)?.canales?.[c]);
	for (const id of dec.keys()) st.set(id, { vio_anuncio: puedeVer(id) && worldDraw(S, id, "difusion.anuncio." + MID) < aten.get(id), oyo_de: null, ronda: null, criticas_recibidas: 0, capa: null });
	let frontera = [...st].filter(([, s]) => s.vio_anuncio).map(([id]) => id);
	for (const id of frontera) st.get(id).ronda = 0;
	for (let r = 1; r <= RONDAS && frontera.length; r++) {
		const nueva = [];
		for (const a of frontera) {
			const d = dec.get(a); if (!d) continue;
			const apoya = d.reaction === "share" || d.reaction === "comment_support", critica = d.reaction === "comment_critique";
			if (!apoya && !critica) continue;
			for (const [b, capa] of vec.get(a) ?? []) {
				if (!dec.has(b)) continue;
				const x = worldDraw(S, a + ">" + b, "difusion." + MID + "." + r);
				if (critica) { if (x < C[capa] * crit.get(a)) st.get(b).criticas_recibidas++; continue; }
				const sb = st.get(b);
				if (sb.ronda === null && x < C[capa] * d.recomienda) { sb.ronda = r; sb.oyo_de = a; sb.capa = capa; nueva.push(b); }
			}
		}
		frontera = nueva;
	}
	return { st, dec, vec, aten, ZN };
}
// 1.1: cómo llegaría el mismo anuncio por cada canal (valor esperado, sin sorteo): usuarios del canal × atención, y adopción esperada.
export function porCanal(dec, aten, ZN) {
	const out = {};
	for (const c of ["tv", "radio", "whatsapp", "facebook", "youtube", "tiktok", "instagram"]) {
		const us = [...dec.keys()].filter((id) => ZN.get(id)?.canales?.[c]);
		const ven = us.reduce((n, id) => n + aten.get(id), 0), adoptan = us.reduce((n, id) => n + aten.get(id) * dec.get(id).intent, 0);
		out[c] = { usuarios: us.length, lo_verian: Math.round(ven), adoptarian: Math.round(adoptan), adopcion_entre_quienes_lo_ven: ven ? Math.round((1000 * adoptan) / ven) / 1000 : null };
	}
	return out;
}
if (import.meta.main) {
	const { st, dec, vec, aten, ZN } = difundir(MID);
	const filas = [...st].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, s]) => ({ min_id: id, ...s, contactos: (vec.get(id) ?? []).length }));
	escribirJSONL(`${CORRIDAS}/diez-mil/${MID}/difusion.jsonl`, filas);
	const vio = filas.filter((f) => f.ronda === 0).length, red = filas.filter((f) => f.ronda > 0).length;
	const porCapa = {}; for (const f of filas) if (f.capa) porCapa[f.capa] = (porCapa[f.capa] ?? 0) + 1;
	// Comparación: solo con las capas de 0.9 (hogar y grupo)
	const solo09 = difundir(MID, { capas: ["hogar", "grupo"] }), red09 = [...solo09.st.values()].filter((s) => s.ronda > 0).length;
	const res = { mensaje: MID, mins: filas.length, vio_anuncio: vio, llego_por_red: red, por_capa: porCapa, llego_por_red_solo_capas_09: red09, adoptan_por_red: filas.filter((f) => f.ronda > 0).reduce((n, f) => n + dec.get(f.min_id).intent, 0), ...(ZN ? { canales_anuncio: R.zona.campana.canales_anuncio, por_canal: porCanal(dec, aten, ZN) } : {}) };
	if (R.zona) { const ZN = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])), porZ = {};
		for (const f of filas) { const z = ZN.get(f.min_id).zona; const o = (porZ[z] ??= { mins: 0, sin_canal_del_anuncio: 0, vio: 0, por_red: 0 }); o.mins++; if (!(R.zona.campana.canales_anuncio.some((c) => ZN.get(f.min_id).canales[c]))) o.sin_canal_del_anuncio++; if (f.ronda === 0) o.vio++; if (f.ronda > 0) o.por_red++; }
		res.por_zona = porZ; res.canales_anuncio = R.zona.campana.canales_anuncio; }
	escribirJSON(`${CORRIDAS}/diez-mil/${MID}/difusion-resumen.json`, res);
	console.log(JSON.stringify(res));
}