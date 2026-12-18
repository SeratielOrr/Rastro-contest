// LC-2 (T02) · Calificación sin red: por tarea, condición y repetición; bootstrap pareado; líneas base; control barajado; nivel.
// Uso: node mins/lc2/calificar.mjs [--corrida-id piloto|confirmar]  (lee mins/lc2/resultados/<id>/{clave.json,respuestas.jsonl})
// Para reconstruir desde mins/raw/: node mins/lc2/calificar.mjs --desde-raw  (lee el plan y busca cada huella en mins/raw/).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LC2, RAIZ, arg, azar, escribirJSON, flag, leerJSON, leerJSONL, leerProtocolo, media, r3 } from "./comun-lc2.mjs";

const colapsa = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
export function parsear(texto) { if (typeof texto !== "string") return null; try { const o = JSON.parse(texto); return o && typeof o === "object" ? o : null; } catch { return null; } }

// K1: por celda → {cita2 (0/1), err (|adopción − clave|, 0.5 si falta), hueco (0/1)}.
export function calificarK1(ans, celdas, filas) {
	const por = new Map(filas.map((f) => [f.min_id, f])), dada = new Map();
	for (const c of Array.isArray(ans?.cells) ? ans.cells : []) { const id = String(c?.cell ?? "").match(/C\d{2}/)?.[0]; if (id && !dada.has(id)) dada.set(id, c); }
	return celdas.map((k) => {
		const c = dada.get(k.id);
		if (!c) return { id: k.id, cita2: 0, err: 0.5, hueco: 0, validas: 0, invalidas: 0, inventadas: 0 };
		const ids = [...new Set((Array.isArray(c.members) ? c.members : []).map(String))];
		const ok = ids.filter((id) => { const f = por.get(id); return f && f[k.dims[0]] === k.valores[0] && f[k.dims[1]] === k.valores[1]; });
		const ad = Number.isFinite(c.adoption) ? (c.adoption > 1 && c.adoption <= 100 ? c.adoption / 100 : c.adoption) : null;
		return { id: k.id, cita2: ok.length >= 2 ? 1 : 0, err: ad === null ? 0.5 : Math.abs(ad - k.adopcion), hueco: k.hueco_principal.includes(c.main_gap) ? 1 : 0, gap_dado: c.main_gap ?? null, validas: ok, invalidas: ids.length - ok.length, inventadas: ids.filter((id) => !por.has(id)).length };
	});
}
// K2: por objetivo → {exacta, sufijo}. Respaldo: por cada uno de los cinco → acierto.
export function calificarK2(ans, K2, filas) {
	if (K2.modo === "respaldo") { const dados = new Set((Array.isArray(ans?.targets) ? ans.targets : Array.isArray(ans?.paths) ? ans.paths : []).map((t) => String(t?.target ?? "")).slice(0, 5));
		return K2.cinco.map((c) => ({ id: c.id, exacta: dados.has(c.id) ? 1 : 0, sufijo: dados.has(c.id) ? 1 : 0 })); }
	const dada = new Map(); for (const p of Array.isArray(ans?.paths) ? ans.paths : []) { const t = String(p?.target ?? ""); if (!dada.has(t)) dada.set(t, (Array.isArray(p?.path) ? p.path : []).map(String)); }
	return K2.objetivos.map((o) => {
		const p = dada.get(o.id) ?? [];
		const exacta = p.length === o.ruta.length && p.every((x, i) => x === o.ruta[i]) ? 1 : 0;
		const suf = p.length >= 2 && p.length <= o.ruta.length && p.every((x, i) => x === o.ruta[o.ruta.length - p.length + i]) ? 1 : 0;
		return { id: o.id, exacta, sufijo: suf, dada: p };
	});
}
// K3: por costura → encontrada (0/1); y precisión del conjunto de pares.
export function indicePack(lineas) { const m = new Map(); for (const l of lineas) { const t = colapsa(l.text); (m.get(l.file) ?? m.set(l.file, []).get(l.file)).push(t); } return m; }
const verbatim = (idx, file, q) => { const t = colapsa(q); if (t.length < 3) return false; const L = idx.get(file); return !!L && L.some((x) => x.includes(t)); };
const solapa = (q, plantada) => { const a = colapsa(q), b = colapsa(plantada); return a.includes(b) || (a.length >= 20 && b.includes(a)); };
export function calificarK3(ans, costuras, idx) {
	const pares = Array.isArray(ans?.pairs) ? ans.pairs : [];
	const casa = (p, s) => { const fa = String(p?.a?.file ?? "").trim(), fb = String(p?.b?.file ?? "").trim();
		if (!verbatim(idx, fa, p?.a?.quote) || !verbatim(idx, fb, p?.b?.quote)) return false;
		const ab = fa === s.a.file && fb === s.b.file && solapa(p.a.quote, s.a.text) && solapa(p.b.quote, s.b.text);
		const ba = fa === s.b.file && fb === s.a.file && solapa(p.a.quote, s.b.text) && solapa(p.b.quote, s.a.text);
		return ab || ba; };
	const porCostura = costuras.map((s) => ({ id: s.id, hallada: pares.some((p) => casa(p, s)) ? 1 : 0 }));
	const buenos = pares.filter((p) => costuras.some((s) => casa(p, s))).length;
	return { porCostura, pares: pares.length, buenos, precision: pares.length ? buenos / pares.length : null };
}
export function calificarK0(ans) { return Array.isArray(ans?.differences) ? ans.differences.length : null; }

// Bootstrap pareado sobre ítems: vectores x (L) e y (comparación) ya promediados por ítem sobre repeticiones.
export function bootstrap(x, y, etiqueta, B = 2000) {
	const n = x.length, r = azar("lc2-boot|" + etiqueta), d = [];
	for (let b = 0; b < B; b++) { let s = 0; for (let i = 0; i < n; i++) { const j = Math.floor(r() * n); s += x[j] - y[j]; } d.push(s / n); }
	d.sort((a, b) => a - b);
	return { dif: r3(media(x) - media(y)), ic95: [r3(d[Math.floor(0.025 * B)]), r3(d[Math.floor(0.975 * B) - 1])] };
}
const porItem = (reps, campo) => { if (!reps.length) return null; const n = reps[0].length; return Array.from({ length: n }, (_, i) => media(reps.map((r) => r[i][campo]))); };

export function calificar({ plan, clave, corrida, lineas, respuestas, P = leerProtocolo() }) {
	const res = { protocolo: P.protocolo, datos: plan.datos, condiciones: {}, tareas: {} };
	const resp = new Map(respuestas.map((r) => [r.huella, r]));
	const ansDe = (h) => { const r = resp.get(h); if (!r || r.estado_final !== "ok") return { ans: null, estado: r?.estado_final ?? "sin_respuesta", usage: r?.usage ?? null }; const a = parsear(r.texto); return { ans: a, estado: a ? "ok" : "no_json", usage: r.usage ?? null }; };
	const idx = lineas ? indicePack(lineas) : null;
	const reg = {};
	for (const f of plan.finales) {
		const { ans, estado, usage } = ansDe(f.huella), key = f.tarea + "|" + f.cond;
		const s = { rep: f.rep, estado, tokens_entrada: usage?.prompt_tokens ?? usage?.input_tokens ?? null, est_tokens: f.est_tokens, llamadas: f.llamadas ?? 1 };
		if (f.tarea === "K1" || f.tarea === "BAR") s.items = calificarK1(ans, clave.K1.celdas, corrida.filas);
		else if (f.tarea === "K2") s.items = calificarK2(ans, clave.K2, corrida.filas);
		else if (f.tarea === "K3") { const k = calificarK3(ans, plan.costuras, idx); s.items = k.porCostura; s.pares = k.pares; s.buenos = k.buenos; s.precision = k.precision; }
		else if (f.tarea === "K0") s.diferencias = estado === "ok" ? calificarK0(ans) : null;
		(reg[key] ??= []).push(s);
	}
	// Resumen por tarea × condición.
	for (const [key, reps] of Object.entries(reg)) {
		const [t, c] = key.split("|"); reps.sort((a, b) => a.rep - b.rep);
		const o = { repeticiones: reps.length, validas: reps.filter((r) => r.estado === "ok").length, estados: reps.map((r) => r.estado), tokens_entrada: reps.map((r) => r.tokens_entrada), est_tokens: reps.map((r) => r.est_tokens) };
		if (t === "K1" || t === "BAR") { o.a_cita2 = r3(media(porItem(reps.map((r) => r.items), "cita2"))); o.b_mae = r3(media(porItem(reps.map((r) => r.items), "err"))); o.hueco = r3(media(porItem(reps.map((r) => r.items), "hueco")));
			o.por_rep = reps.map((r) => ({ a: r3(media(r.items.map((i) => i.cita2))), b: r3(media(r.items.map((i) => i.err))), hueco: r3(media(r.items.map((i) => i.hueco))), invalidas: r.items.reduce((n, i) => n + i.invalidas, 0), inventadas: r.items.reduce((n, i) => n + i.inventadas, 0) })); }
		if (t === "K2") { o.exacta = r3(media(porItem(reps.map((r) => r.items), "exacta"))); o.sufijo = r3(media(porItem(reps.map((r) => r.items), "sufijo"))); o.por_rep = reps.map((r) => r3(media(r.items.map((i) => i.exacta)))); }
		if (t === "K3") { o.recall = r3(media(porItem(reps.map((r) => r.items), "hallada"))); const pr = reps.map((r) => r.precision ?? 0); o.precision = r3(reps.reduce((n, r) => n + r.buenos, 0) / Math.max(1, reps.reduce((n, r) => n + r.pares, 0))); o.precision_media_rep = r3(media(pr)); o.por_rep = reps.map((r) => ({ recall: r3(media(r.items.map((i) => i.hallada))), pares: r.pares, buenos: r.buenos })); }
		if (t === "K0") { o.diferencias = reps.map((r) => r.diferencias); o.total = reps.every((r) => r.diferencias !== null) ? reps.reduce((n, r) => n + r.diferencias, 0) : null; }
		(res.tareas[t] ??= {})[c] = o; o._reps = reps;
	}
	// Líneas base K1.
	if (res.tareas.K1) { const lb = clave.K1.linea_base, cs = clave.K1.celdas;
		res.tareas.K1._linea_base = { media_general: { valor: lb.media_general, mae: r3(media(cs.map((c) => Math.abs(lb.media_general - c.adopcion)))) }, hueco_mas_comun: { valor: lb.hueco_mas_comun[0], acierto: r3(media(cs.map((c) => (c.hueco_principal.includes(lb.hueco_mas_comun[0]) ? 1 : 0)))) } }; }
	// Comparaciones y umbrales.
	const U = {}, T = res.tareas, mejorSR = (t, campo, menor = false) => { const s = T[t]?.S?.[campo], r = T[t]?.R?.[campo]; if (s === undefined || r === undefined || s === null || r === null) return null; return menor ? (s <= r ? "S" : "R") : s >= r ? "S" : "R"; };
	const boot = (t, campo, c, lab) => { const x = porItem(T[t].L._reps.map((r) => r.items), campo), y = porItem(T[t][c]._reps.map((r) => r.items), campo); return bootstrap(x, y, `${lab}|${t}|${campo}|L-${c}`); };
	if (T.K1?.L && T.K1.S && T.K1.R) { const m = mejorSR("K1", "a_cita2"), mb = mejorSR("K1", "b_mae", true), L = T.K1.L;
		const a = L.a_cita2 >= 0.8 && L.a_cita2 >= 2 * T.K1[m].a_cita2;
		const b = L.b_mae < T.K1[mb].b_mae && L.b_mae < T.K1._linea_base.media_general.mae;
		U.K1 = { comparacion_a: m, a, comparacion_b: mb, b, pasa: a, reclamo: a && b ? "a y b" : a ? "solo a" : "ninguno", ic_a: boot("K1", "cita2", m, plan.id), ic_b: boot("K1", "err", mb, plan.id) }; }
	if (T.K2?.L && T.K2.S && T.K2.R) { const m = mejorSR("K2", "exacta"), ic = boot("K2", "exacta", m, plan.id), L = T.K2.L;
		U.K2 = { comparacion: m, pasa: L.exacta >= 0.7 && L.exacta - T.K2[m].exacta >= 0.35 && ic.ic95[0] > 0, ic }; }
	if (T.K3?.L && T.K3.R) { const ic = boot("K3", "hallada", "R", plan.id), L = T.K3.L;
		U.K3 = { comparacion: "R", pasa: L.recall >= 0.75 && L.precision >= 0.9 && L.recall - T.K3.R.recall >= 0.25 && ic.ic95[0] > 0, ic }; }
	if (T.K0?.L) U.K0 = { total: T.K0.L.total, validas: T.K0.L.validas, pasa: T.K0.L.total !== null && T.K0.L.total <= 1 && T.K0.L.repeticiones === P.repeticiones && T.K0.L.validas === P.repeticiones };
	// Control barajado: el hueco que da L con el libro barajado, contra la clave ORIGINAL; y citas ligadas al hueco.
	if (T.BAR?.L) { const por = new Map(corrida.filas.map((f) => [f.min_id, f])), reps = T.BAR.L._reps;
		const h = media(reps.map((r) => media(r.items.map((i) => i.hueco))));
		const lig = media(reps.map((r) => media(r.items.map((i) => (i.gap_dado && i.validas.length >= 2 && i.validas.slice(0, 2).every((id) => por.get(id).hueco === i.gap_dado) ? 1 : 0)))));
		const az = clave.barajado_azar;
		const validas = reps.filter((r) => r.estado === "ok").length;
		U.barajado = { hueco_vs_original: r3(h), citas_ligadas: r3(lig), azar: az, validas, medido: validas >= 3, pasa: reps.length === P.repeticiones && validas >= 3 && h <= az.hueco.p975 && lig <= az.citas_ligadas.p975 }; }
	const pasan = ["K1", "K2", "K3"].filter((k) => U[k]?.pasa).length, medidas = ["K1", "K2", "K3"].filter((k) => U[k]).length;
	res.umbrales = U;
	res.nivel = medidas < 3 ? { nivel: null, motivo: "K1-K3 not all measured", pasan } : { nivel: pasan >= 2 ? "A" : pasan === 1 ? "B" : "C", pasan, valido: !!(U.K0?.pasa && U.barajado?.pasa), motivo: U.K0 && U.barajado ? (U.K0.pasa && U.barajado.pasa ? "controls pass" : "a control failed: tier not valid") : "controls not run" };
	for (const t of Object.values(T)) for (const c of Object.values(t)) delete c._reps;
	return res;
}

if (import.meta.main) {
	if (arg("--base", null)) process.env.LC2_BASE = arg("--base", null);
	const id = arg("--corrida-id", "confirmar"), dir = join(LC2, "resultados", id);
	if (!existsSync(join(dir, "plan.json"))) { console.log(`sin plan en ${dir}`); process.exit(0); }
	const plan = leerJSON(join(dir, "plan.json")), clave = leerJSON(join(dir, "clave.json"));
	const { cargarCorrida } = await import("./comun-lc2.mjs"), { leerPack } = await import("./tareas.mjs");
	const corrida = cargarCorrida(plan.datos);
	for (const [k, v] of Object.entries(plan.datos.sha256)) if (corrida.sha256[k] !== v) throw Error(`entrada cambiada: ${k}`);
	let respuestas;
	if (flag("--desde-raw")) {
		// V1: con la caché incompleta esto calificaba las respuestas que faltaban como «sin_respuesta» y
		// reescribía resultados.json a nivel C con salida 0. Ahora se detiene antes de escribir nada.
		const faltan = plan.todas.filter((h) => !existsSync(join(RAIZ, "mins/raw", h + ".json")));
		if (faltan.length) {
			console.error(`calificar --desde-raw: faltan ${faltan.length} de ${plan.todas.length} respuestas en mins/raw/ (caché incompleta); no se califica ni se escribe resultados.json.`);
			console.error(`  primeras: ${faltan.slice(0, 5).join(", ")}${faltan.length > 5 ? ", ..." : ""}`);
			console.error("  copia la caché completa (mins/raw) o vuelve a correr las llamadas que faltan.");
			process.exit(2);
		}
		respuestas = plan.todas.map((h) => JSON.parse(readFileSync(join(RAIZ, "mins/raw", h + ".json"), "utf8")));
	} else respuestas = existsSync(join(dir, "respuestas.jsonl")) ? leerJSONL(join(dir, "respuestas.jsonl")) : [];
	const res = calificar({ plan, clave, corrida, lineas: plan.datos.pack ? leerPack(plan.datos.pack) : null, respuestas });
	escribirJSON(join(dir, "resultados.json"), res);
	console.log(JSON.stringify({ id, nivel: res.nivel, umbrales: res.umbrales }, null, 1));
}
