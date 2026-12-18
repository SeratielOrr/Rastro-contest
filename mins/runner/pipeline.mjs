// T13 · Tubería del runner: mundo → fichas con el texto y el precio de la propuesta → decisiones → crítica con los catálogos de
// la propuesta → difusión → informe exacto → salud → (bundle y lectura por sector en bundle.mjs del runner).
// Importa en solo lectura las funciones de mins/scripts (fichas, huellas, hogares, sorteo, lectura, informe) y el mensaje de
// T19. Copias parametrizadas, porque corrida.mjs (T19) es un script de nivel superior que no se puede importar:
//   decisiones (= corrida.mjs líneas «Decisiones»), difundir (= corrida.mjs difundir con la clave y las decisiones de esta
//   corrida), filas del informe exacto (= corrida.mjs «Informe exacto»), resumir (= informe-sector-10.mjs resumir con el
//   catálogo de la propuesta; con Bolsillo se usa el resumir original).
// Las reglas se fijan con MINS_REGLAS antes de importar (comun.mjs las lee al cargar): llamar a loadMins() después.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isPending, readRaw, runCalls } from "./calls.mjs";
import { changeIds, gapIds, modeLabel, NO_MODEL, NOT_MAIN_CHANGE, NOT_MAIN_GAP } from "./spec.mjs";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const sha = (b) => createHash("sha256").update(b).digest("hex");
export const QUICK = 300, HEALTH_N = 100, PRICE_CUT = 0.9;
// «Nunca baja» al pie de la letra (CRITERIA B1.3, 0 violaciones): cualquier caída cuenta. Sin tolerancia propia.
// Medidas de la corrida bolsillo-b (T19): 31.8 M tokens de entrada en 30,000 llamadas; ~460 llamadas por minuto con dos cuentas.
export const TOKENS_PER_CALL = 1060, CALLS_PER_MIN = 460, CALLS_PER_MIN_ONE = 230;
export const STAGES = ["world", "fichas", "calls", "decisions", "diffusion", "exact", "health", "bundle", "sector-read"];

export const jsonText = (o) => JSON.stringify(o, null, 1) + "\n";
export const jsonlText = (rows) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
export function writeAtomic(p, text) {
	mkdirSync(dirname(p), { recursive: true });
	const tmp = `${p}.${process.pid}.tmp`;
	writeFileSync(tmp, text);
	renameSync(tmp, p);
}

export async function loadMins() {
	if (!process.env.MINS_REGLAS) throw Error("Set MINS_REGLAS before loadMins()");
	const imp = (p) => import(pathToFileURL(join(REPO, p)).href);
	const comun = await imp("mins/scripts/comun.mjs");
	const estado = await imp("mins/scripts/estado.mjs");
	const diezmil = await imp("mins/scripts/diez-mil.mjs");
	return {
		comun, estado, diezmil,
		hogares: await imp("mins/scripts/hogares.mjs"), salud: await imp("mins/scripts/salud-familia.mjs"), grupos: await imp("mins/scripts/grupos.mjs"),
		sorteo: await imp("mins/scripts/sorteo.mjs"), lectura: await imp("mins/scripts/lectura.mjs"), informe: await imp("mins/scripts/informe-sector-10.mjs"),
		trabajo: await imp("mins/scripts/trabajo.mjs"), protocolo: await imp("experimento/scripts/protocolo.mjs"), formula: await imp("mins/scripts/decidir-formula.mjs"),
		mensajeT19: await imp("mins/corridas-contest/scripts/mensaje.mjs"),
		worldDraw: (await imp("rastro-app/src/world/random.ts")).worldDraw,
	};
}

// Mundo de la versión de reglas (semilla 419 en el concurso): genotipos, fenotipos, hogares con estrato, capa de trabajo.
export function world(M) {
	const { CORRIDAS, leerJSONL } = M.comun;
	const todos = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`);
	const F10 = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`).map((f) => [f.id, f]));
	const hogares = M.hogares.leerHogares(todos);
	M.grupos.estratos(hogares, F10);
	const hDe = new Map();
	for (const h of hogares) for (const mm of h.miembros) hDe.set(mm.g.id, h);
	const cacheH = new Map();
	const of = (id) => {
		const h = hDe.get(id);
		if (!cacheH.has(h.id)) cacheH.set(h.id, M.salud.procesar(h));
		const Mh = cacheH.get(h.id);
		return { h, Mh, z: Mh.find((x) => x.g.id === id) };
	};
	return { todos, F10, hogares, of, T: M.trabajo.leerTrabajo(), seed: M.comun.campana.seed };
}

// Orden de los 10,000 (el de diez-mil.mjs) y la muestra Quick: estratos lugar × quintil de ingreso, reparto proporcional
// (restos mayores) y, dentro de cada estrato, los primeros por huella. Sin Math.random().
export const order242 = (W) => W.todos.map((g) => g.id).sort((a, b) => (sha("242|" + a) < sha("242|" + b) ? -1 : 1));
export function quickSample(W, n) {
	const ids = W.todos.map((g) => g.id);
	const inc = ids.map((id) => W.F10.get(id).ingresoMXN).sort((a, b) => a - b);
	const cuts = [0.2, 0.4, 0.6, 0.8].map((q) => inc[Math.floor(q * inc.length)]);
	const strat = (id) => `${W.T.get(id).lugar}|Q${1 + cuts.filter((c) => W.F10.get(id).ingresoMXN > c).length}`;
	const groups = new Map();
	for (const id of ids) { const k = strat(id); (groups.get(k) ?? groups.set(k, []).get(k)).push(id); }
	const keys = [...groups.keys()].sort();
	const quota = keys.map((k) => { const x = (n * groups.get(k).length) / ids.length; return { k, base: Math.floor(x), rest: x - Math.floor(x) }; });
	let left = n - quota.reduce((s, q) => s + q.base, 0);
	for (const q of [...quota].sort((a, b) => b.rest - a.rest || (a.k < b.k ? -1 : 1))) { if (left <= 0) break; q.base++; left--; }
	const pick = new Set();
	for (const q of quota) for (const id of groups.get(q.k).sort((a, b) => (sha("t13-quick|" + a) < sha("t13-quick|" + b) ? -1 : 1)).slice(0, q.base)) pick.add(id);
	return { ids: order242(W).filter((id) => pick.has(id)), strata: Object.fromEntries(quota.map((q) => [q.k, { population: groups.get(q.k).length, sample: q.base }])) };
}
export function selectIds(W, mode, n) {
	if (mode === "quick" && n < W.todos.length) return quickSample(W, n);
	return { ids: order242(W).slice(0, n), strata: null };
}

// Mensaje (Mx) de la corrida: Bolsillo = el registrado por T19; otra propuesta = su tarjeta con las preguntas decision_236.
export function messageOf(M, spec) {
	if (spec.kind === "bolsillo") {
		const PC = M.comun.leerJSON("mins/corridas-contest/protocolo-contest.json");
		const C = PC.corridas[`bolsillo-${spec.message.toLowerCase()}`];
		return { Mx: M.mensajeT19.mensajeDe(C), clave: C.clave_difusion };
	}
	return { Mx: { id: spec.mensaje.id, oferta: { ...spec.oferta }, msg: { ...spec.mensaje }, prop: structuredClone(spec.prop), preguntas: M.estado.PREG.decision_236 }, clave: spec.mensaje.id };
}
// El mismo mensaje con el precio rebajado (oferta, propuesta y el texto «<precio> MXN», como estado.mjs → mensaje()).
export function cheaper(Mx, factor = PRICE_CUT) {
	// Precio entero si el original es entero (149 → 134), como se escribe un precio en pesos.
	const antes = Mx.oferta.precioMXN, ahora = Number.isInteger(antes) ? Math.floor(antes * factor) : Math.round(antes * factor * 100) / 100;
	return { ...Mx, oferta: { ...Mx.oferta, precioMXN: ahora }, prop: { ...Mx.prop, pide: { ...Mx.prop.pide, dineroMXN: ahora } }, msg: { ...Mx.msg, texto: Mx.msg.texto.replaceAll(`${antes} MXN`, `${ahora} MXN`) } };
}
// Crítica con los catálogos de la propuesta: mismas instrucciones registradas de diez-mil.mjs → CRITICA; solo cambian las opciones.
export function critiqueFor(M, spec) {
	const C = M.diezmil.CRITICA;
	if (spec.kind === "bolsillo") return C;
	const opts = (list) => Object.fromEntries(list.map((o) => [o.id, o.label]));
	return { hueco: { ...C.hueco, criteria: opts(spec.objections) }, cambio: { ...C.cambio, criteria: opts(spec.changes) }, cree: C.cree, recomienda: C.recomienda };
}
const huellaFicha = (c, PL) => sha(JSON.stringify(["236-F3-v1", "reglas-0.3", PL, c])); // = diez-mil.mjs → huella
const huellaCritica = (spec, cc) => sha(JSON.stringify([spec.kind === "bolsillo" ? "242-critica-v1" : "t13-critica-v1", cc]));

// Trabajos de Snap por Min (P4 reacción, P3 intención, crítica). Con Bolsillo, los de diez-mil.mjs tal cual.
export function modelJobs(M, W, spec, Mx, ids) {
	if (spec.kind === "bolsillo") return M.diezmil.trabajos(ids, Mx);
	const { P3 } = M.estado, { bloqueContexto, bloqueFichas } = M.protocolo, CR = critiqueFor(M, spec);
	const out = [], meta = new Map();
	for (const id of ids) {
		const { h, Mh, z } = W.of(id);
		const f4 = M.diezmil.ficha(z, Mh, h, Mx, "P4"), f3 = M.diezmil.ficha(z, Mh, h, Mx, "P3");
		const c4 = { model: P3.modelos.snap.id, state: `${bloqueContexto(Mx.oferta, Mx.msg)}\n\n${bloqueFichas([{ ficha: f4.texto }])}`, questions: Mx.preguntas };
		const c3 = { ...c4, state: `${bloqueContexto(Mx.oferta, Mx.msg)}\n\n${bloqueFichas([{ ficha: f3.texto }])}` };
		const cc = { ...c4, questions: CR };
		const h4 = huellaFicha(c4, "P4"), h3 = huellaFicha(c3, "P3"), hc = huellaCritica(spec, cc);
		out.push({ tipo: "snap", etapa: "10k-P4", mensaje: Mx.id, ids: [id], cuerpo: c4, huella: h4 }, { tipo: "snap", etapa: "10k-P3", mensaje: Mx.id, ids: [id], cuerpo: c3, huella: h3 }, { tipo: "snap", etapa: "10k-critica", mensaje: Mx.id, ids: [id], cuerpo: cc, huella: hc });
		meta.set(id, { h4, h3, hc, z, h, t: f4.t });
	}
	return { out, meta };
}
// Chequeo de precio: la ficha P3 de los primeros HEALTH_N Mins con el precio −10 %.
export function priceJobs(M, W, Mx, ids) {
	const { P3 } = M.estado, { bloqueContexto, bloqueFichas } = M.protocolo, Mc = cheaper(Mx);
	const out = [], meta = new Map();
	for (const id of ids) {
		const { h, Mh, z } = W.of(id);
		const f3 = M.diezmil.ficha(z, Mh, h, Mc, "P3");
		const c3 = { model: P3.modelos.snap.id, state: `${bloqueContexto(Mc.oferta, Mc.msg)}\n\n${bloqueFichas([{ ficha: f3.texto }])}`, questions: Mx.preguntas };
		const h3 = huellaFicha(c3, "P3");
		out.push({ tipo: "snap", etapa: "salud-precio", mensaje: Mx.id, ids: [id], cuerpo: c3, huella: h3 });
		meta.set(id, { h3, t: f3.t });
	}
	return { out, meta, price: Mc.oferta.precioMXN };
}
export const unique = (jobs) => { const v = new Set(); return jobs.filter((t) => (v.has(t.huella) ? false : (v.add(t.huella), true))); };

const lg = (p) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, p)); return Math.log(q / (1 - q)); }, sg = (z) => 1 / (1 + Math.exp(-z));
// Decisiones (copia de corrida.mjs): un Min sin las tres respuestas válidas queda fuera; nada se repara.
export function decisions(M, ids, meta, raw) {
	const { ORDEN, REACCIONES, elegir, u } = M.sorteo;
	const dec = [], invalid = [];
	for (const id of ids) {
		const m = meta.get(id), a4 = readRaw(raw, m.h4), a3 = readRaw(raw, m.h3), ac = readRaw(raw, m.hc);
		if (a4?.estado_final !== "ok" || a3?.estado_final !== "ok" || ac?.estado_final !== "ok") { invalid.push({ min_id: id, p4: a4?.estado_final ?? "missing", p3: a3?.estado_final ?? "missing", critique: ac?.estado_final ?? "missing" }); continue; }
		const p = Object.fromEntries(REACCIONES.map((k) => [k, a4.answers.reaction.probabilities[k]]));
		const s3 = a3.answers.intent.noul, A = ac.answers;
		dec.push({ min_id: id, reaction: elegir(p, ORDEN, u(m.z.g.person, "reaction")), p_reaction: p, intent: m.t.le_alcanza ? sg(lg(m.t.p_intencion) + 2 * lg(s3)) : 0, intent_snap: s3, intent_formula: m.t.p_intencion, le_alcanza: m.t.le_alcanza,
			hueco: A.hueco.choice, p_hueco: A.hueco.probabilities, cambio: A.cambio.choice, p_cambio: A.cambio.probabilities, cree: A.cree.choice, recomienda: A.recomienda.noul,
			estrato: m.h.estrato, tipo_hogar: m.h.tipo, menores: m.h.menores, edad: m.z.g.edad, disponibleMXN: Math.round(m.z.f.disponibleMXN), ingresoMXN: Math.round(m.z.f.ingresoMXN) });
	}
	return { dec, invalid };
}
// Modo fórmula: sin modelo. Reacción de decidir-formula.mjs (forma F), intención = fórmula con candado; sin crítica.
export function formulaDecisions(M, W, Mx, ids) {
	const { ORDEN, elegir, u } = M.sorteo;
	return ids.map((id) => {
		const { h, z } = W.of(id), t = M.lectura.tarjeta(z.g, z.f, Mx.prop), d = M.formula.decidirFormula(z.f, t);
		return { min_id: id, reaction: elegir(d.p_reaction, ORDEN, u(z.g.person, "reaction")), p_reaction: d.p_reaction, intent: t.le_alcanza ? t.p_intencion : 0, intent_snap: null, intent_formula: t.p_intencion, le_alcanza: t.le_alcanza,
			hueco: NO_MODEL, p_hueco: {}, cambio: NO_MODEL, p_cambio: {}, cree: NO_MODEL, recomienda: Math.min(1, Math.max(0, d.p_would_share)),
			estrato: h.estrato, tipo_hogar: h.tipo, menores: h.menores, edad: z.g.edad, disponibleMXN: Math.round(z.f.disponibleMXN), ingresoMXN: Math.round(z.f.ingresoMXN) };
	});
}

// Difusión (copia de corrida.mjs → difundir, con la clave de sorteo y las decisiones de esta corrida).
export function diffusion(M, W, Mx, clave, dec) {
	const R = M.comun.reglas, { CORRIDAS, leerJSONL } = M.comun, DEC = new Map(dec.map((d) => [d.min_id, d]));
	function difundir({ capas = null } = {}) {
		const S = W.seed, K = clave, RONDAS = 5, porPerson = new Map(W.todos.map((g) => [g.person, g.id]));
		const aten = new Map(), crit = new Map();
		for (const h of W.hogares) for (const z of M.salud.procesar(h)) { aten.set(z.g.id, M.lectura.tarjeta(z.g, z.f, Mx.prop).p_atencion); crit.set(z.g.id, z.f.propension.criticar); }
		const CC = { ...R.red.cercania, ...R.trabajo.conexiones.cercania };
		const vec = new Map(), add = (a, b, capa) => { if (!a || !b || a === b) return; if (capas && !capas.includes(capa)) return; (vec.get(a) ?? vec.set(a, []).get(a)).push([b, capa]); };
		for (const e of leerJSONL(`${CORRIDAS}/bolsillo-10000/grupos.jsonl`)) add(porPerson.get(e.src), porPerson.get(e.dst), e.capa);
		for (const e of leerJSONL(`${CORRIDAS}/bolsillo-10000/conexiones.jsonl`)) { add(e.src, e.dst, e.capa); add(e.dst, e.src, e.capa); }
		const st = new Map();
		const ZN = R.zona ? new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])) : null, CAN = R.zona?.campana?.canales_anuncio ?? [];
		const puedeVer = (id) => !ZN || CAN.some((c) => ZN.get(id)?.canales?.[c]);
		for (const id of DEC.keys()) st.set(id, { vio_anuncio: puedeVer(id) && M.worldDraw(S, id, "difusion.anuncio." + K) < aten.get(id), oyo_de: null, ronda: null, criticas_recibidas: 0, capa: null });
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
					const x = M.worldDraw(S, a + ">" + b, "difusion." + K + "." + r);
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
	const vio = filas.filter((f) => f.ronda === 0).length, red = filas.filter((f) => f.ronda > 0).length;
	const porCapa = {}; for (const f of filas) if (f.capa) porCapa[f.capa] = (porCapa[f.capa] ?? 0) + 1;
	const red09 = [...difundir({ capas: ["hogar", "grupo"] }).st.values()].filter((s) => s.ronda > 0).length;
	const res = { mensaje: Mx.id, mins: filas.length, vio_anuncio: vio, llego_por_red: red, por_capa: porCapa, llego_por_red_solo_capas_09: red09, adoptan_por_red: filas.filter((f) => f.ronda > 0).reduce((n, f) => n + DEC.get(f.min_id).intent, 0), ...(ZN ? { canales_anuncio: R.zona.campana.canales_anuncio, por_canal: porCanal(aten, ZN) } : {}) };
	if (R.zona) { const porZ = {};
		for (const f of filas) { const z = ZN.get(f.min_id).zona; const o = (porZ[z] ??= { mins: 0, sin_canal_del_anuncio: 0, vio: 0, por_red: 0 }); o.mins++; if (!R.zona.campana.canales_anuncio.some((c) => ZN.get(f.min_id).canales[c])) o.sin_canal_del_anuncio++; if (f.ronda === 0) o.vio++; if (f.ronda > 0) o.por_red++; }
		res.por_zona = porZ; res.canales_anuncio = R.zona.campana.canales_anuncio; }
	return { filas, resumen: res };
}

// resumir de informe-sector-10.mjs con el catálogo de la propuesta (huecos y cambios), para una propuesta que no es Bolsillo.
export function resumirCon(gaps, changes) {
	const r3 = (x) => Math.round(x * 1000) / 1000;
	return (G) => {
		const W = G.reduce((n, f) => n + f.w, 0), wm = (fn) => G.reduce((n, f) => n + f.w * fn(f), 0) / W;
		const hueco = Object.fromEntries(gaps.map((h) => [h, r3(wm((f) => (f.hueco === h ? 1 : 0)))]));
		const cambio = Object.fromEntries(changes.map((c) => [c, r3(wm((f) => (f.cambio === c ? 1 : 0)))]));
		const top = (o, sin) => Object.entries(o).filter(([k]) => !sin.includes(k)).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
		return { n: G.length, adopcion: r3(wm((f) => f.intent)), critica: r3(wm((f) => (f.reaction === "comment_critique" ? 1 : 0))), comparte_o_apoya: r3(wm((f) => (["share", "comment_support"].includes(f.reaction) ? 1 : 0))),
			le_alcanza: r3(wm((f) => (f.le_alcanza ? 1 : 0))), hueco_principal: top(hueco, NOT_MAIN_GAP), huecos: hueco, cambio_principal: top(cambio, NOT_MAIN_CHANGE), cambios: cambio,
			alcanzado: r3(wm((f) => (f.alcanzado ? 1 : 0))), llego_por_red: r3(wm((f) => (f.llego_red ? 1 : 0))), recomienda: r3(wm((f) => f.recomienda)) };
	};
}
// Informe exacto (copia de corrida.mjs → «Informe exacto»). Con Bolsillo usa resumir y segmentos de informe-sector-10.mjs.
export function exact(M, spec, mid, dec, filas, formula) {
	const R = M.comun.reglas, { CORRIDAS, leerJSON, leerJSONL } = M.comun, { DIMS, quintil, segmentos } = M.informe, T = M.trabajo.leerTrabajo();
	const resumir = spec.kind === "bolsillo" && !formula ? M.informe.resumir : resumirCon(formula ? [] : gapIds(spec), formula ? [] : changeIds(spec));
	const ZN = R.zona ? new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])) : null;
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
	const ex = { mensaje: mid, n: F.length, total: resumir(F), por: {}, segmentos: [] };
	for (const d of DIMS) { const g = {}; for (const f of F) (g[f[d]] ??= []).push(f); ex.por[d] = Object.fromEntries(Object.entries(g).sort((a, b) => b[1].length - a[1].length).map(([k, G]) => [k, resumir(G)])); }
	// Con una muestra, un segmento fijo puede quedar vacío: se omite (con 10,000 no pasa).
	for (const s of segmentos(F)) { const G = F.filter((f) => f[s.dim] === s.valor); if (G.length) ex.segmentos.push({ ...s, ...resumir(G) }); }
	const go = {}; for (const f of F) (go[f.oficio] ??= []).push(f);
	ex.por.oficio = Object.fromEntries(Object.entries(go).filter(([k, G]) => G.length >= 40 && !k.startsWith("(")).sort((a, b) => b[1].length - a[1].length).map(([k, G]) => [k, resumir(G)]));
	return { ex, F };
}

// Estimación antes de gastar: llamadas por hacer (lo que no está en caché por huella), tasa de acierto, tokens, minutos, costo.
export function estimate({ mode, n, main, health, raw, accounts = 2 }) {
	const pend = (list) => list.filter((t) => isPending(raw, t.huella)).length;
	const toMain = pend(main), toHealth = pend(health), total = main.length + health.length, cached = total - toMain - toHealth;
	const to_make = toMain + toHealth, tokens = to_make * TOKENS_PER_CALL;
	return {
		mode, mode_label: modeLabel(mode, n), mins: n,
		calls: { to_make, cached, main: main.length, main_to_make: toMain, health: health.length, health_to_make: toHealth, total },
		hit_rate: total ? Math.round((1000 * cached) / total) / 1000 : 1,
		tokens_estimate: tokens,
		minutes_estimate: Math.ceil(to_make / (accounts > 1 ? CALLS_PER_MIN : CALLS_PER_MIN_ONE)),
		cost: { usd: null, usd_if_savant_input_price: Math.round((tokens / 1e6) * 0.1 * 100) / 100,
			note: "Snap has no published price. The second number assumes Savant's input price (USD 0.10 per million tokens) and is only a guide. Calls already in the cache cost nothing." },
	};
}
export { runCalls, readRaw, isPending };