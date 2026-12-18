// Rondas de crítica e influencia (fase 5, plan §5). Simulación determinista, sin red: las decisiones de Snap se leen de
// mins/raw/ por huella. Si falta alguna, la simulación se detiene en esa ronda y devuelve los trabajos pendientes, que llama
// llamar-rondas.mjs (único punto de red de esta fase). Con modo «formula», decide la forma F y no hace falta red.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, campana, importar, reglas, sha256 } from "../comun.mjs";
import { FICHAS, P3, PLANTILLA, PREG, estadoG, mensaje } from "../estado.mjs";
import { bloqueContexto, bloqueFichas } from "../../../experimento/scripts/protocolo.mjs";
import { fenotipo } from "../fenotipo.mjs";
import { tarjeta } from "../lectura.mjs";
import { decidirFormula } from "../decidir-formula.mjs";
import { ORDEN, REACCIONES, elegir } from "../sorteo.mjs";
import { temaDecidido } from "../voz/comun-voz.mjs";

const { draw, RULES_VERSION, worldDraw } = await importar("rastro-app/src/world/random.ts");
const { selectInbox, influence } = await importar("rastro-app/src/engine/social.ts");
const RR = reglas.rondas;
const x = (g, r) => (g.rasgos[r] - reglas.rasgo.min) / (reglas.rasgo.max - reglas.rasgo.min);
const clip = (v, a, b) => Math.max(a, Math.min(b, v));
// Disposición a revisar: copia de rules.ts:51-55 (derive → R).
export const disposicion = (g) => clip(RR.R.apertura * g.apertura + RR.R.humildad * x(g, "humildad") + RR.R.escepticismo * g.escepticismo, 0, 1);
const ACCION = { share: "share", comment_support: "comment", comment_critique: "criticize", ignore: "ignore", read_silent: "read" };
const rutaRaw = (h) => join(RAIZ, "mins/raw", `${h}.json`);
const leerRaw = (h) => (existsSync(rutaRaw(h)) ? JSON.parse(readFileSync(rutaRaw(h), "utf8")) : null);
const u = (g, q) => worldDraw(campana.seed, g.person, `decide.${q}`);

// Lectura con el dolor ajustado por los temas criticados que vio: duele[k] ×= 1 + 0.3·presión·(parte de críticas con tema k).
export function lecturaRonda(g, M, vistas) {
	const f = g.f03 ? structuredClone(g.f03) : fenotipo(g);
	const crit = vistas.filter((v) => v.reaction === "comment_critique");
	if (crit.length) for (const [tema, rec] of Object.entries(RR.tema_a_recurso)) {
		const parte = crit.filter((v) => v.tema === tema).length / vistas.length;
		if (rec === "riesgo") f.teme_riesgo *= 1 + RR.tema_duele * g.presion_social * parte;
		else f.duele[rec] *= 1 + RR.tema_duele * g.presion_social * parte;
	}
	return { f, t: tarjeta(g, f, M.prop) };
}
export function interesNuevo(g, t, previo, S, primera) {
	const z = reglas.lectura.postura.utilidad * t.U + reglas.lectura.postura.afinidad * (g.afinidad - reglas.lectura.postura.centro_afinidad) + RR.presion_S * g.presion_social * S;
	const a = primera ? 1 : RR.alfa.base + RR.alfa.R * disposicion(g);
	return (1 - a) * previo + a * Math.tanh(z);
}
const cerca = (w) => (w >= 0.7 ? "cercano" : w >= 0.45 ? "conocido" : "lejano");
const CAPA = { hogar: "de su familia", grupo: "de su grupo", mundo: "contacto" };
const NOMBRE = { share: "lo compartió", comment_support: "comentó a favor", comment_critique: "lo criticó" };
export function textoRed(inbox) {
	return inbox.map((d) => `- ${d.capa ? `Alguien ${CAPA[d.capa]}` : `Un contacto ${cerca(d.weight)}`} ${NOMBRE[d.post.reaction]}${d.post.reaction === "comment_critique" ? `; tema: ${d.post.tema}` : ""}.`).join("\n");
}
export function trabajoDecision(g, M, t, red, PL = null) {
	const TIPO = { unipersonal: "unipersonal", pareja: "pareja sin hijos", nuclear: "nuclear", monoparental: "monoparental", extendido: "extendido", companeros: "compañeros de casa" };
	const H = g.hogar03, z = H?.z;
	const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par" };
	const roles = z?.rol_pareja ? ` Rol en la casa: ${ROL[z.rol_pareja]}. Decide las compras de la casa: ${z.decide ? "sí" : "no"}.` : "";
	const lh = H ? `HOGAR: ${TIPO[H.tipo]} de ${H.n}, estrato ${H.estrato}. ${z.recibido >= 1 ? `Recibe ${Math.round(z.recibido)} MXN de su familia (${z.etiqueta_apoyo}).` : z.dado >= 1 ? `Aporta ${Math.round(z.dado)} MXN a su casa.` : `No recibe ni da dinero (${z.etiqueta_apoyo}).`} Salud: ${z.salud === "sano" ? "sano" : z.salud === "leve" ? "enfermedad leve" : z.atendido ? "enfermedad grave, atendido en casa" : "enfermedad grave, sin dinero para atenderse"}. Cuida a: ${z.cuida ? `${z.cuida} enfermo(s)` : "nadie"}.${roles}` : null;
	if (PL) { // GH-P34: P4 (reacción, con la línea de red) o P3 (intención de base, sin red); ver fase3-reglas03.mjs
		const p1 = FICHAS.P1(g, g.f03 ?? fenotipo(g), t, g.info).split("\n").filter((l) => !l.startsWith("PARA ESTA PROPUESTA:"));
		if (PL === "P4") p1.push(`Inclinación a criticar (0-1): ${(Math.round((g.f03 ?? fenotipo(g)).propension.criticar * 100) / 100).toFixed(2)}.`);
		p1.push(`PARA ESTA PROPUESTA: le alcanza el dinero: ${t.le_alcanza ? "sí" : "no"}.`);
		const ficha = p1.join("\n") + (lh ? `\n${lh}` : "") + (PL === "P4" && red ? `\nLO QUE VIO EN SU RED:\n${red}` : "");
		const cuerpo = { model: P3.modelos.snap.id, state: `${bloqueContexto(M.oferta, M.msg)}\n\n${bloqueFichas([{ ficha }])}`, questions: M.preguntas };
		return { tipo: "snap", etapa: "ronda", mensaje: M.id, ids: [g.id], cuerpo, huella: sha256(JSON.stringify(["236-F5-v1", "ronda", PL, cuerpo])) };
	}
	const { estado } = estadoG(g, M, { info: g.info, t, red: lh ? (red ? `${red}` : null) : red, lineaHogar: lh });
	const cuerpo = { model: P3.modelos.snap.id, state: estado, questions: M.preguntas };
	return { tipo: "snap", etapa: "ronda", mensaje: M.id, ids: [g.id], cuerpo, huella: sha256(JSON.stringify(["236-F5-v1", "ronda", PLANTILLA === "G" ? null : PLANTILLA, cuerpo].filter((x) => x !== null))) };
}

// Reglas 0.5: eje de exposición (supuesto de Alan) en la entrega social; 1 si las reglas no lo tienen.
const EXPO = reglas.exposicion;
const expo = (g) => { if (!EXPO) return 1; const f = g.f03 ?? fenotipo(g), e = g.edad <= 24 ? EXPO.edad["18-24"] : g.edad <= 34 ? EXPO.edad["25-34"] : EXPO.edad.otros; const hr = EXPO.datos && f.horas_internet !== undefined ? f.horas_internet / JSON.parse(readFileSync(reglas.calibracion.archivo, "utf8")).exposicion.horas_ref : 1; return (1 + (EXPO.parametro.sin_dinero * (1 - f.dinero)) / 2) * e * hr; };
export function simular({ gs, edges, direct, run, modo }) {
	const M = mensaje(RR.mensaje);
	const porP = Object.fromEntries(gs.map((g) => [g.person, g]));
	const salida = new Map();
	for (const e of edges) (salida.get(e.src) ?? salida.set(e.src, []).get(e.src)).push(e);
	const est = Object.fromEntries(gs.map((g) => [g.person, { interes: null, decisiones: 0, vistos: new Set(), reaccion: null }]));
	const eventos = [], pendientes = [], resumen = [];
	let seq = 0, publicaciones = [], parada = null;
	const emitir = (o) => { seq++; eventos.push({ seq, ...o, evento: { id: `e${String(seq).padStart(6, "0")}`, run, arm: "A", seq, round: o.ronda + 1, person: o.person, community: porP[o.person].segmento,
		action: o.action, stage: o.ronda === 0 && o.action === "expose" ? "ad" : null, thread: o.thread, parent: o.parent, text: "", origin: "engine", stance: clip(o.stance ?? 0, -1, 1), reason: o.causa } }); return `e${String(seq).padStart(6, "0")}`; };
	function decidir(g, ronda, inbox, causa, parent, thread) {
		const s = est[g.person];
		const vistas = inbox.map((d) => d.post);
		const S = inbox.length ? influence(inbox.map((d) => ({ post: { event: { person: d.post.person, stance: d.post.stance } }, weight: d.weight }))) : 0;
		const { f, t } = lecturaRonda(g, M, vistas);
		const primera = s.interes === null;
		const antes = s.interes;
		const interes = interesNuevo(g, t, antes ?? 0, S, primera);
		let p, intent, sentimiento;
		if (modo === "formula") { const d = decidirFormula(f, { ...t, interes }); p = d.p_reaction; intent = d.intent; sentimiento = d.sentiment_esperado; }
		else {
			const tr = trabajoDecision(g, M, t, inbox.length ? textoRed(inbox) : null, modo === "gh34" ? "P4" : null);
			const r = leerRaw(tr.huella);
			if (!r || r.estado_final !== "ok") { pendientes.push(tr); return null; }
			if (modo === "gh34") { // GH-P34 (puerta de 0.3): reacción de Snap con P4 y la red; intención = fórmula + 2 × Snap con P3 en el estado base del Min (sin red)
				const tb = trabajoDecision(g, M, lecturaRonda(g, M, []).t, null, "P3"), rb = leerRaw(tb.huella);
				if (!rb || rb.estado_final !== "ok") { pendientes.push(tb); return null; }
			}
			p = Object.fromEntries(REACCIONES.map((k) => [k, r.answers.reaction.probabilities[k]]));
			intent = t.le_alcanza ? r.answers.intent.noul : 0; sentimiento = r.answers.sentiment.score - 2;
			if (modo === "gh34") {
				s.snapBase ??= leerRaw(trabajoDecision(g, M, lecturaRonda(g, M, []).t, null, "P3").huella).answers.intent.noul;
				const q = (x) => Math.log(Math.min(1 - 1e-4, Math.max(1e-4, x)) / (1 - Math.min(1 - 1e-4, Math.max(1e-4, x))));
				intent = t.le_alcanza ? 1 / (1 + Math.exp(-(q(t.p_intencion) + 2 * q(s.snapBase)))) : 0;
			}
			if (modo === "gh") { // plan B híbrido: intención = fórmula + 3 × Snap en el estado base del Min (su primera decisión); reacción de Snap
				s.snapBase ??= r.answers.intent.noul;
				const q = (x) => Math.log(Math.min(1 - 1e-4, Math.max(1e-4, x)) / (1 - Math.min(1 - 1e-4, Math.max(1e-4, x))));
				intent = t.le_alcanza ? 1 / (1 + Math.exp(-(q(t.p_intencion) + 3 * q(s.snapBase)))) : 0;
			}
			if (modo === "gb") { // plan B: atención e intención de la fórmula; Snap reparte el tipo de reacción entre quienes atienden
				const pa = t.p_atencion, s = p.share + p.comment_support + p.comment_critique + p.read_silent;
				p = Object.fromEntries(REACCIONES.map((k) => [k, k === "ignore" ? 1 - pa : (pa * p[k]) / s])); intent = t.p_intencion;
			}
		}
		const uu = u(g, "reaction"), reaction = elegir(p, ORDEN, uu);
		s.interes = interes; s.decisiones++;
		const previa = s.reaccion; s.reaccion = reaction;
		const id = emitir({ ronda, person: g.person, min_id: g.id, action: ACCION[reaction], causa, parent, thread, stance: sentimiento / 2, interes_antes: antes, interes_despues: interes, S, p_reaction: p, intent, u: uu,
			vio: inbox.map((d) => ({ evento: d.post.id, reaction: d.post.reaction, tema: d.post.tema, ...(d.capa ? { capa: d.capa, peso: d.weight } : {}) })) });
		const publica = RR.publican.includes(reaction) && reaction !== previa;
		return { reaction, interes, antes, publica, id, tema: temaDecidido(reaction, t), stance: sentimiento / 2 };
	}
	// Ronda 0: entrega directa (misma lista de makeWorld que usa la campaña).
	for (const pid of [...direct].sort()) {
		const g = porP[pid];
		const ex = emitir({ ronda: 0, person: pid, min_id: g.id, action: "expose", causa: "direct", parent: null, thread: null });
		const d = decidir(g, 0, [], "direct", ex, null);
		if (d?.publica) publicaciones.push({ id: d.id, person: pid, reaction: d.reaction, tema: d.tema, stance: d.stance, thread: `t${d.id}`, origin: g.segmento, anchor: d.id });
	}
	if (pendientes.length) return { eventos, pendientes, parada: { regla: "faltan_decisiones", ronda: 0 }, resumen };
	resumen.push({ ronda: 0, alcanzados: direct.length, decisiones: direct.length, publicaciones: publicaciones.length, cambio_medio: null });
	for (let r = 1; r <= RR.paradas.rondas_max; r++) {
		if (!publicaciones.length) { parada = { regla: "sin_publicaciones_nuevas", ronda: r - 1 }; break; }
		const pend = new Map();
		for (const post of publicaciones) for (const e of salida.get(post.person) ?? []) {
			const g = porP[e.dst], s = est[e.dst];
			const nuevo = !s.vistos.has(post.thread);
			const prob = clip(e.weight * (RR.entrega.base + RR.entrega.afinidad * g.afinidad + (nuevo ? RR.entrega.nuevo : 0)) * expo(g), 0, 1);
			const k = (n) => draw([campana.seed, RULES_VERSION, r, e.dst, "social", n, post.anchor, 0]);
			const ue = k("entrega"); if (ue >= prob) continue;
			(pend.get(e.dst) ?? pend.set(e.dst, []).get(e.dst)).push({ post, weight: e.weight, capa: e.capa ?? null, score: 0.5 * g.afinidad + 0.3 * e.weight + 0.2 * k("prioridad"), probability: prob, u: ue });
		}
		const nuevas = [], cambios = [];
		let decisiones = 0;
		for (const dst of [...pend.keys()].sort()) {
			const inbox = selectInbox(pend.get(dst)), g = porP[dst], s = est[dst];
			const hayNuevo = inbox.some((d) => !s.vistos.has(d.post.thread));
			for (const d of inbox) emitir({ ronda: r, person: dst, min_id: g.id, action: "expose", causa: "social", parent: d.post.id, thread: d.post.thread, stance: 0, entrega: { p: d.probability, u: d.u, peso: d.weight, ...(d.capa ? { capa: d.capa } : {}) } });
			for (const d of inbox) s.vistos.add(d.post.thread);
			if (!hayNuevo || s.decisiones >= RR.paradas.decisiones_max_por_min) continue;
			const top = inbox[0];
			const dd = decidir(g, r, inbox, "social", top.post.id, top.post.thread);
			if (!dd) continue;
			decisiones++;
			if (dd.antes !== null) cambios.push(Math.abs(dd.interes - dd.antes));
			if (dd.publica) nuevas.push({ id: dd.id, person: dst, reaction: dd.reaction, tema: dd.tema, stance: dd.stance, thread: top.post.thread, origin: top.post.origin, anchor: dd.id });
		}
		if (pendientes.length) return { eventos, pendientes, parada: { regla: "faltan_decisiones", ronda: r }, resumen };
		const cm = cambios.length ? cambios.reduce((a, b) => a + b, 0) / cambios.length : null;
		resumen.push({ ronda: r, alcanzados: pend.size, decisiones, publicaciones: nuevas.length, cambio_medio: cm });
		publicaciones = nuevas;
		if (cm !== null && cm < RR.paradas.cambio_medio_min) { parada = { regla: "cambio_medio_menor_que_0.01", ronda: r }; break; }
		if (r === RR.paradas.rondas_max) parada = { regla: "rondas_max_5", ronda: r };
	}
	parada ??= { regla: "sin_publicaciones_nuevas", ronda: resumen.length };
	return { eventos, pendientes, parada, resumen };
}
