// Concurso #BuiltWithSavant (T19) · Corridas bolsillo-a y bolsillo-b con reglas 1.1, sin editar los scripts de mins/.
// Envuelve diez-mil.mjs (mismas fichas, huellas y caché), difusion-10.mjs e informe-sector-10.mjs con carpeta de salida propia.
// Uso: MINS_REGLAS=1.1 MINS_PLANTILLA=P1 node mins/corridas-contest/scripts/corrida.mjs --corrida bolsillo-a|bolsillo-b [--red] [--seco]
//   → mins/corridas-contest/<corrida>/{decisiones.jsonl, resumen.json, difusion.jsonl, difusion-resumen.json, exacto.json, manifiesto.json}
import { existsSync, readFileSync } from "node:fs";
import { CORRIDAS, VERSION, campana, escribirJSON, escribirJSONL, importar, leerJSON, leerJSONL, manifiesto, reglas as R, sha256 } from "../../scripts/comun.mjs";
import { P3, rutaRaw } from "../../scripts/estado.mjs";
import { mensajeDe } from "./mensaje.mjs";
import { ORDEN, REACCIONES, elegir, u } from "../../scripts/sorteo.mjs";
import { correr } from "../../scripts/red.mjs";
import { trabajos } from "../../scripts/diez-mil.mjs";
import { leerHogares } from "../../scripts/hogares.mjs";
import { procesar } from "../../scripts/salud-familia.mjs";
import { tarjeta } from "../../scripts/lectura.mjs";
import { DIMS, quintil, resumir, segmentos } from "../../scripts/informe-sector-10.mjs";
import { leerTrabajo } from "../../scripts/trabajo.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");

import { PC, REG } from "./registro.mjs";
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const ID = arg("--corrida", "bolsillo-a"), C = PC.corridas[ID];
if (!C) throw Error(`corrida desconocida: ${ID}`);
if (VERSION !== PC.reglas.version) throw Error(`usa MINS_REGLAS=${PC.reglas.version}`);
if (sha256(readFileSync(PC.reglas.archivo)) !== PC.reglas.sha256) throw Error("reglas distintas a las registradas");
const DIR = `mins/corridas-contest/${ID}`;

const Mx = mensajeDe(C);
const todos = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`);
const ids = todos.map((g) => g.id).sort((a, b) => (sha256("242|" + a) < sha256("242|" + b) ? -1 : 1)).slice(0, PC.mins);
const { out, meta } = trabajos(ids, Mx);
const leer = (hu) => (existsSync(rutaRaw(hu)) ? JSON.parse(readFileSync(rutaRaw(hu), "utf8")) : null);
const vistos = new Set(), unicos = out.filter((t) => (vistos.has(t.huella) ? false : (vistos.add(t.huella), true)));
const pend = unicos.filter((t) => leer(t.huella)?.estado_final !== "ok");
const sinCache = () => pend.filter((t) => !existsSync(rutaRaw(t.huella))).length;
console.log(`${ID} (${Mx.id}): ${ids.length} Mins, ${unicos.length} trabajos, ${pend.length} pendientes (${sinCache()} sin archivo en mins/raw)`);
if (pend.length && !process.argv.includes("--red")) console.log(`faltan ${pend.length} respuestas y no se pasó --red: copia mins/raw completo o corre con --red`);
if (process.argv.includes("--seco")) process.exit(0);
if (process.argv.includes("--red") && pend.length) {
	if (P3.cuentas.snap.some((c) => !PC.cuentas.includes(c.etiqueta))) throw Error("cuenta fuera del registro");
	await correr(pend, { cuentas: { snap: P3.cuentas.snap }, urls: { snap: P3.modelos.snap.url }, prohibida: P3.cuentas.prohibida, limite: Date.parse(PC.limite_red), tope: PC.tope_snap_por_corrida, etiqueta: ID });
}
// Decisiones: igual que diez-mil.mjs
const dec = [];
for (const id of ids) {
	const m = meta.get(id), a4 = leer(m.h4), a3 = leer(m.h3), ac = leer(m.hc);
	if (a4?.estado_final !== "ok" || a3?.estado_final !== "ok" || ac?.estado_final !== "ok") continue;
	const p = Object.fromEntries(REACCIONES.map((k) => [k, a4.answers.reaction.probabilities[k]]));
	const s3 = a3.answers.intent.noul, A = ac.answers;
	const lg = (x) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, x)); return Math.log(q / (1 - q)); }, sg = (z) => 1 / (1 + Math.exp(-z));
	dec.push({ min_id: id, reaction: elegir(p, ORDEN, u(m.z.g.person, "reaction")), p_reaction: p, intent: m.t.le_alcanza ? sg(lg(m.t.p_intencion) + 2 * lg(s3)) : 0, intent_snap: s3, intent_formula: m.t.p_intencion, le_alcanza: m.t.le_alcanza,
		hueco: A.hueco.choice, p_hueco: A.hueco.probabilities, cambio: A.cambio.choice, p_cambio: A.cambio.probabilities, cree: A.cree.choice, recomienda: A.recomienda.noul,
		estrato: m.h.estrato, tipo_hogar: m.h.tipo, menores: m.h.menores, edad: m.z.g.edad, disponibleMXN: Math.round(m.z.f.disponibleMXN), ingresoMXN: Math.round(m.z.f.ingresoMXN) });
}
escribirJSONL(`${DIR}/decisiones.jsonl`, dec);
escribirJSON(`${DIR}/resumen.json`, { mensaje: Mx.id, mins: ids.length, con_dato: dec.length, faltan: ids.length - dec.length });
console.log(`decisiones: ${dec.length} de ${ids.length}`);
if (dec.length < ids.length) { console.log(`faltan ${ids.length - dec.length} de ${ids.length} decisiones; no se arma difusión ni informe (${sinCache()} respuestas no están en mins/raw)`); process.exit(4); }

// Difusión: la de difusion-10.mjs; los sorteos de exposición usan la clave registrada (la del anuncio A en las dos corridas).
const DEC = new Map(dec.map((d) => [d.min_id, d]));
function difundir({ capas = null } = {}) {
	const S = campana.seed, K = C.clave_difusion, RONDAS = 5;
	const gs = todos, porPerson = new Map(gs.map((g) => [g.person, g.id]));
	const aten = new Map(), crit = new Map();
	for (const h of leerHogares(gs)) for (const z of procesar(h)) { aten.set(z.g.id, tarjeta(z.g, z.f, Mx.prop).p_atencion); crit.set(z.g.id, z.f.propension.criticar); }
	const CC = { ...R.red.cercania, ...R.trabajo.conexiones.cercania };
	const vec = new Map(), add = (a, b, capa) => { if (!a || !b || a === b) return; if (capas && !capas.includes(capa)) return; (vec.get(a) ?? vec.set(a, []).get(a)).push([b, capa]); };
	for (const e of leerJSONL(`${CORRIDAS}/bolsillo-10000/grupos.jsonl`)) add(porPerson.get(e.src), porPerson.get(e.dst), e.capa);
	for (const e of leerJSONL(`${CORRIDAS}/bolsillo-10000/conexiones.jsonl`)) { add(e.src, e.dst, e.capa); add(e.dst, e.src, e.capa); }
	const st = new Map();
	const ZN = R.zona ? new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])) : null, CAN = R.zona?.campana?.canales_anuncio ?? [];
	const puedeVer = (id) => !ZN || CAN.some((c) => ZN.get(id)?.canales?.[c]);
	for (const id of DEC.keys()) st.set(id, { vio_anuncio: puedeVer(id) && worldDraw(S, id, "difusion.anuncio." + K) < aten.get(id), oyo_de: null, ronda: null, criticas_recibidas: 0, capa: null });
	let frontera = [...st].filter(([, s]) => s.vio_anuncio).map(([id]) => id);
	for (const id of frontera) st.get(id).ronda = 0;
	for (let r = 1; r <= RONDAS && frontera.length; r++) {
		const nueva = [];
		for (const a of frontera) {
			const d = DEC.get(a); if (!d) continue;
			const apoya = d.reaction === "share" || d.reaction === "comment_support", critica = d.reaction === "comment_critique";
			if (!apoya && !critica) continue;
			for (const [b, capa] of vec.get(a) ?? []) {
				if (!DEC.has(b)) continue;
				const x = worldDraw(S, a + ">" + b, "difusion." + K + "." + r);
				if (critica) { if (x < CC[capa] * crit.get(a)) st.get(b).criticas_recibidas++; continue; }
				const sb = st.get(b);
				if (sb.ronda === null && x < CC[capa] * d.recomienda) { sb.ronda = r; sb.oyo_de = a; sb.capa = capa; nueva.push(b); }
			}
		}
		frontera = nueva;
	}
	return { st, vec, aten, ZN };
}
function porCanal(aten, ZN) {
	const o = {};
	for (const c of ["tv", "radio", "whatsapp", "facebook", "youtube", "tiktok", "instagram"]) {
		const us = [...DEC.keys()].filter((id) => ZN.get(id)?.canales?.[c]);
		const ven = us.reduce((n, id) => n + aten.get(id), 0), adoptan = us.reduce((n, id) => n + aten.get(id) * DEC.get(id).intent, 0);
		o[c] = { usuarios: us.length, lo_verian: Math.round(ven), adoptarian: Math.round(adoptan), adopcion_entre_quienes_lo_ven: ven ? Math.round((1000 * adoptan) / ven) / 1000 : null };
	}
	return o;
}
const { st, vec, aten, ZN } = difundir();
const filas = [...st].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, s]) => ({ min_id: id, ...s, contactos: (vec.get(id) ?? []).length }));
escribirJSONL(`${DIR}/difusion.jsonl`, filas);
const vio = filas.filter((f) => f.ronda === 0).length, red = filas.filter((f) => f.ronda > 0).length;
const porCapa = {}; for (const f of filas) if (f.capa) porCapa[f.capa] = (porCapa[f.capa] ?? 0) + 1;
const red09 = [...difundir({ capas: ["hogar", "grupo"] }).st.values()].filter((s) => s.ronda > 0).length;
const res = { mensaje: Mx.id, mins: filas.length, vio_anuncio: vio, llego_por_red: red, por_capa: porCapa, llego_por_red_solo_capas_09: red09, adoptan_por_red: filas.filter((f) => f.ronda > 0).reduce((n, f) => n + DEC.get(f.min_id).intent, 0), ...(ZN ? { canales_anuncio: R.zona.campana.canales_anuncio, por_canal: porCanal(aten, ZN) } : {}) };
if (R.zona) { const porZ = {};
	for (const f of filas) { const z = ZN.get(f.min_id).zona; const o = (porZ[z] ??= { mins: 0, sin_canal_del_anuncio: 0, vio: 0, por_red: 0 }); o.mins++; if (!R.zona.campana.canales_anuncio.some((c) => ZN.get(f.min_id).canales[c])) o.sin_canal_del_anuncio++; if (f.ronda === 0) o.vio++; if (f.ronda > 0) o.por_red++; }
	res.por_zona = porZ; res.canales_anuncio = R.zona.campana.canales_anuncio; }
escribirJSON(`${DIR}/difusion-resumen.json`, res);

// Informe exacto: el de informe-sector-10.mjs (filasMins con la carpeta de esta corrida).
const T = leerTrabajo();
const ZNOM = { "1_bajo": "1 baja (marginada)", "2_medio_bajo": "2 media baja", "3_medio_alto": "3 media alta", "4_alto": "4 alta" };
const medio = (z) => (!z.internet ? (z.canales.tv ? "sin internet, ve TV" : "sin internet ni TV") : z.canales.tiktok ? "usa TikTok" : z.canales.instagram ? "usa Instagram (sin TikTok)" : z.canales.facebook ? "usa Facebook (sin TikTok ni Instagram)" : "internet sin esas redes");
const POS = { asalariado: "asalariado", empleador: "empleador (dueño)", por_su_cuenta: "por su cuenta", sin_pago: "sin pago", desocupado: "desocupado", no_activo: "no trabaja por pago" };
const DIF = new Map(filas.map((d) => [d.min_id, d]));
const peso = leerJSON(`${CORRIDAS}/peso-edad.json`).grupos, pesoDe = (e) => peso.find((p) => e >= p.desde && e <= p.hasta).peso;
const ings = dec.map((d) => d.ingresoMXN).sort((a, b) => a - b), cortes = [0.2, 0.4, 0.6, 0.8].map((q) => ings[Math.floor(q * ings.length)]);
const extra = (id) => { if (!ZN) return {}; const z = ZN.get(id); return { zona: ZNOM[z.zona], medio: medio(z), caso_raro: z.raro ?? "ninguno", confia_mp: z.confia_mp ? "confía en el MP" : "no confía en el MP" }; };
const F = dec.map((d) => { const t = T.get(d.min_id), f = DIF.get(d.min_id) ?? {};
	return { ...d, w: pesoDe(d.edad), lugar: t.lugar, posicion: POS[t.posicion], sector: t.sector_nombre ?? "(no trabaja por pago)", division: t.division_nombre ?? "(sin oficio)", oficio: t.oficio_nombre ?? "(sin oficio)",
		quintil: "Q" + quintil(d.ingresoMXN, cortes), colonia: t.colonia, compra_linea: t.habitos.dejo_comprar_en_linea ? "dejó de comprar en línea" : "compra en línea sin miedo", estado: t.estado_nombre,
		hogar: d.tipo_hogar + (d.menores ? " con menores" : ""), llego_red: f.ronda > 0, vio: f.ronda === 0, alcanzado: f.ronda !== null && f.ronda !== undefined, criticas_recibidas: f.criticas_recibidas ?? 0, ...extra(d.min_id) }; });
const ex = { mensaje: Mx.id, n: F.length, total: resumir(F), por: {}, segmentos: [] };
for (const d of DIMS) { const g = {}; for (const f of F) (g[f[d]] ??= []).push(f); ex.por[d] = Object.fromEntries(Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([k, G]) => [k, resumir(G)])); }
for (const s of segmentos(F)) ex.segmentos.push({ ...s, ...resumir(F.filter((f) => f[s.dim] === s.valor)) });
const go = {}; for (const f of F) (go[f.oficio] ??= []).push(f);
ex.por.oficio = Object.fromEntries(Object.entries(go).filter(([k, G]) => G.length >= 40 && !k.startsWith("(")).sort((a, b) => b[1].length - a[1].length).map(([k, G]) => [k, resumir(G)]));
escribirJSON(`${DIR}/exacto.json`, ex);
manifiesto(DIR, ["decisiones.jsonl", "resumen.json", "difusion.jsonl", "difusion-resumen.json", "exacto.json"], { corrida: ID, mensaje: Mx.id, texto: Mx.msg.texto, registro: REG });
console.log(JSON.stringify({ corrida: ID, n: ex.n, adopcion: ex.total.adopcion, hueco: ex.total.hueco_principal, vio, red }));