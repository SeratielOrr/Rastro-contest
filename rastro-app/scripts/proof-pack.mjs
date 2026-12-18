// T12 · Sala de la prueba Savant: arma rastro-app/evidence/lc2/proof.json desde los archivos guardados de LC-2 (T02),
// la escala (T03) y los totales de report:check (T08). Copia números; solo calcula sumas (tokens, segundos) y el costo
// por la fórmula M8 de experimento/protocolo/protocolo.md. Cada número va como {v, at} (puntero a su archivo) para que la
// prueba y --check lo comparen con la fuente. Sin red.
//   node scripts/proof-pack.mjs            → escribe evidence/lc2/proof.json
//   node scripts/proof-pack.mjs --check    → re-califica cada corrida desde sus respuestas guardadas, rearma proof.json
//                                            en memoria y falla ante cualquier diferencia (para «npm run proof:check»).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

export const APP = fileURLToPath(new URL("../", import.meta.url));
export const REPO = join(APP, "..");
export const OUT = join(APP, "evidence", "lc2", "proof.json");
const LC2 = join(REPO, "mins", "lc2");
const rel = (p) => relative(REPO, p).replaceAll("\\", "/");
const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
const readJSONL = (p) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
// Un archivo que falta suele vivir en el archivo de datos data-v1 (no viaja en git): decirlo, no solo el ENOENT.
const explicarFalta = (e) => {
	if (e?.code !== "ENOENT") { console.error(e); process.exit(1); }
	console.error(`\nFalta ${e.path ?? "un archivo"}.\nEs un archivo del archivo de datos data-v1, que no viaja en git: descarga rastro-mins-archive.tar.gz del release, ponlo en release/ y corre node scripts/fetch-archive.mjs (ver release/ARCHIVE.md).`);
	process.exit(2);
};
process.on("uncaughtException", explicarFalta);
process.on("unhandledRejection", explicarFalta);
export const CONDITIONS = ["L", "S", "R", "M", "R+"];
export const TASKS = ["K1", "K2", "K3"];
// Precio de Savant después de la promoción, USD por millón de tokens (experimento/protocolo/protocolo.md M8).
export const M8 = { uncached: 0.1, cached: 0.01, output: 0.5, source: "experimento/protocolo/protocolo.md M8" };

// ---- Punteros -------------------------------------------------------------------------------
// at = "<fuente>:<ruta>"; la ruta usa puntos y corchetes. «rsp» resuelve por huella en respuestas.jsonl y «ans» además
// interpreta el texto de la respuesta como JSON.
export function dig(obj, path) {
	if (!path) return obj;
	let cur = obj;
	for (const part of path.match(/[^.[\]]+/g) ?? []) {
		if (cur === null || cur === undefined) return undefined;
		cur = cur[part];
	}
	return cur;
}
export function makeResolver(sources) {
	const cache = new Map();
	const file = (key) => {
		if (cache.has(key)) return cache.get(key);
		const p = sources[key];
		if (!p) throw Error(`unknown source ${key}`);
		const abs = join(REPO, p);
		let v;
		if (p.endsWith(".jsonl")) v = new Map(readJSONL(abs).map((l) => [l.huella, l]));
		else v = readJSON(abs);
		cache.set(key, v);
		return v;
	};
	const resolve = (at) => {
		const i = at.indexOf(":");
		const src = at.slice(0, i);
		const path = at.slice(i + 1);
		const m = /^(?:(.+)\/)?(rsp|ans)$/.exec(src);
		if (m) {
			const [h, ...rest] = path.split(".");
			const line = file(`${m[1] ? `${m[1]}/` : ""}rsp`).get(h);
			if (!line) return undefined;
			if (m[2] === "rsp") return dig(line, rest.join("."));
			let ans = null;
			try {
				ans = JSON.parse(line.texto);
			} catch {}
			return dig(ans, rest.join("."));
		}
		return dig(file(src), path);
	};
	// Suma sobre las líneas de respuestas.jsonl de una etapa: {of, etapa, field} (field con «[*]» suma sobre una lista).
	resolve.sum = ({ of, etapa, field }) => {
		let total = 0;
		for (const line of file(of).values()) {
			if (line.etapa !== etapa) continue;
			const [head, tail] = field.split("[*].");
			const v = dig(line, head);
			if (tail) for (const x of Array.isArray(v) ? v : []) total += typeof dig(x, tail) === "number" ? dig(x, tail) : 0;
			else if (typeof v === "number") total += v;
		}
		return Math.round(total * 1000) / 1000;
	};
	resolve.count = ({ of, etapa, field }) => {
		let total = 0;
		for (const line of file(of).values()) if (line.etapa === etapa && (!field || dig(line, field) !== null && dig(line, field) !== undefined)) total++;
		return total;
	};
	return resolve;
}

// ---- Armado ---------------------------------------------------------------------------------
function protocolFile(version) {
	for (const f of readdirSync(LC2).filter((n) => /^protocolo-lc2.*\.json$/.test(n)).sort()) {
		const p = readJSON(join(LC2, f));
		if (p.protocolo === version) return join(LC2, f);
	}
	throw Error(`no protocol file for ${version}`);
}

// Hora del commit congelado. En una copia limpia sin historia (un solo commit de exportación) los
// commits internos no existen; se conserva entonces la hora que ya está escrita en proof.json para
// ese mismo commit, para no perder un dato que el repo original sí tenía.
const horasPrevias = (() => {
	const m = new Map();
	if (!existsSync(OUT)) return m;
	try {
		for (const r of readJSON(OUT).lc2 ?? []) {
			const ct = r?.prereg?.commit_time;
			if (ct?.git && ct.v) m.set(ct.git, ct.v);
		}
	} catch {}
	return m;
})();
function gitTime(commit) {
	try {
		return execFileSync("git", ["log", "-1", "--format=%cI", commit], { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || horasPrevias.get(commit) || null;
	} catch {
		return horasPrevias.get(commit) ?? null;
	}
}

// Lista de corridas de LC-2 con resultados (el piloto nunca es un resultado) y las registradas sin resultados.
export function lc2Runs(dir = join(LC2, "resultados")) {
	if (!existsSync(dir)) return { done: [], pending: [] };
	const done = [];
	const pending = [];
	for (const id of readdirSync(dir).sort()) {
		if (id === "piloto" || !existsSync(join(dir, id, "manifiesto-previo.json"))) continue;
		if (existsSync(join(dir, id, "resultados.json")) && existsSync(join(dir, id, "plan.json")) && existsSync(join(dir, id, "respuestas.jsonl"))) done.push(id);
		else pending.push(id);
	}
	return { done, pending };
}

async function harness() {
	const comun = await import("../../mins/lc2/comun-lc2.mjs");
	const tareas = await import("../../mins/lc2/tareas.mjs");
	const ledger = await import("../../mins/lc2/ledger.mjs");
	const calificar = await import("../../mins/lc2/calificar.mjs");
	return { comun, tareas, ledger, calificar };
}

async function harnessFor(protFile, H) {
	const prev = process.env.LC2_PROTOCOLO;
	process.env.LC2_PROTOCOLO = protFile.split(/[\\/]/).pop();
	try {
		const tareas = await import(`../../mins/lc2/tareas.mjs?protocolo=${process.env.LC2_PROTOCOLO}`);
		return { ...H, tareas, comun: { ...H.comun, leerProtocolo: () => readJSON(protFile) } };
	} finally {
		if (prev === undefined) delete process.env.LC2_PROTOCOLO;
		else process.env.LC2_PROTOCOLO = prev;
	}
}

async function runPack(id, H, sources) {
	const dir = join(LC2, "resultados", id);
	const k = (name) => `${id}/${name}`;
	const add = (name, file) => {
		sources[k(name)] = rel(join(dir, file));
	};
	add("res", "resultados.json");
	add("man", "manifiesto.json");
	add("pre", "manifiesto-previo.json");
	add("key", "clave.json");
	add("plan", "plan.json");
	add("rsp", "respuestas.jsonl");
	sources[k("ans")] = sources[k("rsp")];
	const res = readJSON(join(dir, "resultados.json"));
	const man = readJSON(join(dir, "manifiesto.json"));
	const pre = readJSON(join(dir, "manifiesto-previo.json"));
	const key = readJSON(join(dir, "clave.json"));
	const plan = readJSON(join(dir, "plan.json"));
	const rsp = readJSONL(join(dir, "respuestas.jsonl"));
	const byH = new Map(rsp.map((l) => [l.huella, l]));
	const protFile = protocolFile(res.protocolo);
	sources[k("prot")] = rel(protFile);
	const P = readJSON(protFile);
	const n = (src, path) => {
		const v = dig({ res, man, pre, key, plan, prot: P }[src], path);
		return { v: v ?? null, at: `${k(src)}:${path}` };
	};
	const T = res.tareas;
	const U = res.umbrales;

	// Filas o líneas que recibió cada condición: se reconstruye la petición con el arnés congelado y se exige la misma huella.
	const corrida = H.comun.cargarCorrida(plan.datos);
	for (const [kk, v] of Object.entries(plan.datos.sha256)) if (corrida.sha256[kk] !== v) throw Error(`${id}: input changed: ${kk}`);
	// tareas.mjs fija su protocolo al importarse (LC2_PROTOCOLO): para otra versión se importa una copia con ese protocolo.
	if (H.comun.leerProtocolo().protocolo !== res.protocolo) H = await harnessFor(protFile, H);
	const ctx = H.tareas.contexto({ corrida, clave: key, dirPack: plan.datos.pack });
	const sameHarness = H.comun.leerProtocolo().protocolo === res.protocolo;
	const given = {};
	for (const f of plan.finales) {
		if (!sameHarness || f.cond === "M" || f.rep !== 1 || !TASKS.includes(f.tarea)) continue;
		const job = H.tareas.peticion(ctx, { tarea: f.tarea, cond: f.cond, rep: f.rep, cod: f.cod ?? undefined, etapa: `${f.tarea}-${f.cond}` });
		if (job.huella !== f.huella) throw Error(`${id}: rebuilt request differs for ${f.tarea}-${f.cond} rep 1`);
		const user = job.cuerpo.messages[1].content;
		const m = /\nDATA \((?:all |a random sample of |the )?(\d+)(?: of (\d+))?/.exec(user) ?? /\nDATA \(([\d]+) of (\d+)/.exec(user);
		const count = f.tarea === "K3" ? user.split("\n").filter((l) => /^\d+: /.test(l)).length : user.split("\n").filter((l) => /^MIN-\d{4}-\d{5}\|/.test(l)).length;
		(given[f.tarea] ??= {})[f.cond] = { v: count, rebuilt: { tarea: f.tarea, cond: f.cond, rep: 1, huella: f.huella }, described: m ? Number(m[1]) : null };
	}
	const totalRows = n("man", "datos.filas");
	const packLines = ctx.lineas.length;

	// Tokens, segundos y costo por tarea × condición: sumas sobre respuestas.jsonl (etapa = tarea-condición).
	const resolve = makeResolver(sources);
	const cost = {};
	for (const etapa of [...new Set(rsp.map((l) => l.etapa))]) {
		const t = etapa.split("-")[0];
		const c = etapa.slice(t.length + 1);
		const spec = (field) => ({ of: k("rsp"), etapa, field });
		const total = (field) => ({ v: resolve.sum(spec(field)), sum: spec(field) });
		const prompt = total("usage.prompt_tokens");
		const cached = total("usage.prompt_tokens_details.cached_tokens");
		const output = total("usage.completion_tokens");
		(cost[t] ??= {})[c] = {
			calls: { v: resolve.count(spec(null)), count: spec(null) },
			answered: { v: resolve.count(spec("usage")), count: spec("usage") },
			prompt,
			cached,
			output,
			seconds: total("intentos[*].segundos"),
			usd: { v: usd(prompt.v, cached.v, output.v), formula: "M8" },
		};
	}
	// M: cuántos trozos de lectura (mapas) cubren todas las filas o líneas; se reconstruyen y deben estar en el plan.
	const todas = new Set(plan.todas);
	const mParts = {};
	for (const t of sameHarness ? TASKS : []) {
		const maps = H.tareas.mapasM(ctx, { tarea: t, rep: 1, etapa: `${t}-M` });
		if (!maps.every((m) => todas.has(m.huella))) throw Error(`${id}: rebuilt M maps for ${t} are not in the plan`);
		mParts[t] = { v: maps.length, rebuilt: { tarea: t, cond: "M", rep: 1, maps: maps.length } };
	}

	// Tareas × condiciones.
	const metric = {
		K1: [
			{ id: "a", field: "a_cita2", label: "Cells answered with ≥ 2 valid members", kind: "share", better: "higher", rep: "a" },
			{ id: "b", field: "b_mae", label: "Adoption error (MAE) on rare cells", kind: "error", better: "lower", rep: "b" },
			{ id: "gap", field: "hueco", label: "Main gap correct (secondary)", kind: "share", better: "higher", rep: "hueco" },
		],
		K2: [
			{ id: "exact", field: "exacta", label: "Targets with the exact path", kind: "share", better: "higher", rep: "" },
			{ id: "suffix", field: "sufijo", label: "Real suffix of ≥ 2 (secondary)", kind: "share", better: "higher" },
		],
		K3: [
			{ id: "recall", field: "recall", label: "Seams found (recall)", kind: "share", better: "higher", rep: "recall" },
			{ id: "precision", field: "precision", label: "Precision of reported pairs", kind: "share", better: "higher" },
		],
	};
	const tasks = {};
	for (const t of TASKS) {
		if (!T[t]) continue;
		const conds = {};
		for (const c of CONDITIONS) {
			const o = T[t][c];
			if (!o) continue;
			const base = `tareas.${t}.${c}`;
			conds[c] = {
				repeats: n("res", `${base}.repeticiones`),
				valid: n("res", `${base}.validas`),
				states: o.estados.map((_, i) => n("res", `${base}.estados[${i}]`)),
				tokens: o.tokens_entrada.map((_, i) => n("res", `${base}.tokens_entrada[${i}]`)),
				measures: Object.fromEntries(metric[t].map((m) => [m.id, n("res", `${base}.${m.field}`)])),
				per_repeat: Object.fromEntries(
					metric[t]
						.filter((m) => m.rep !== undefined)
						.map((m) => [m.id, o.por_rep.map((_, i) => n("res", `${base}.por_rep[${i}]${m.rep ? `.${m.rep}` : ""}`))]),
				),
				given: given[t]?.[c] ?? null,
				parts: c === "M" ? (mParts[t] ?? null) : null,
				m_calls: c === "M" ? n("plan", `finales[${plan.finales.findIndex((f) => f.tarea === t && f.cond === "M")}].llamadas`) : null,
				cost: cost[t]?.[c] ?? null,
			};
		}
		const u = U[t];
		const ic = (name) => (u?.[name] ? { diff: n("res", `umbrales.${t}.${name}.dif`), lo: n("res", `umbrales.${t}.${name}.ic95[0]`), hi: n("res", `umbrales.${t}.${name}.ic95[1]`) } : null);
		tasks[t] = {
			name: n("prot", `tareas.${t}.nombre`),
			threshold: t === "K1" ? { a: n("prot", "tareas.K1.umbral.a"), b: n("prot", "tareas.K1.umbral.b"), rule: n("prot", "tareas.K1.umbral.pasa") } : { rule: n("prot", `tareas.${t}.umbral`) },
			measures: metric[t].map(({ id, label, kind, better }) => ({ id, label, kind, better })),
			conditions: conds,
			pass: n("res", `umbrales.${t}.pasa`),
			compare: t === "K1" ? { a: n("res", "umbrales.K1.comparacion_a"), b: n("res", "umbrales.K1.comparacion_b") } : { main: n("res", `umbrales.${t}.comparacion`) },
			claim: t === "K1" ? n("res", "umbrales.K1.reclamo") : null,
			parts: t === "K1" ? { a: n("res", "umbrales.K1.a"), b: n("res", "umbrales.K1.b") } : null,
			ci: t === "K1" ? { a: ic("ic_a"), b: ic("ic_b") } : { main: ic("ic") },
		};
	}
	const baselines = T.K1?._linea_base
		? {
				mean: { value: n("res", "tareas.K1._linea_base.media_general.valor"), mae: n("res", "tareas.K1._linea_base.media_general.mae"), what: n("prot", "tareas.K1.lineas_base.media_general") },
				gap: { value: n("res", "tareas.K1._linea_base.hueco_mas_comun.valor"), accuracy: n("res", "tareas.K1._linea_base.hueco_mas_comun.acierto"), what: n("prot", "tareas.K1.lineas_base.hueco_mas_comun") },
			}
		: null;
	const controls = {
		aa: U.K0
			? {
					name: n("prot", "tareas.K0.nombre"),
					rule: n("prot", "tareas.K0.umbral"),
					total: n("res", "umbrales.K0.total"),
					valid: n("res", "umbrales.K0.validas"),
					repeats: n("res", "tareas.K0.L.repeticiones"),
					differences: T.K0.L.diferencias.map((_, i) => n("res", `tareas.K0.L.diferencias[${i}]`)),
					states: T.K0.L.estados.map((_, i) => n("res", `tareas.K0.L.estados[${i}]`)),
					tokens: T.K0.L.tokens_entrada.map((_, i) => n("res", `tareas.K0.L.tokens_entrada[${i}]`)),
					pass: n("res", "umbrales.K0.pasa"),
					validity: n("prot", "control_barajado.validez"),
				}
			: null,
		shuffled: U.barajado
			? {
					name: n("prot", "control_barajado.nombre"),
					rule: n("prot", "control_barajado.umbral"),
					gap: n("res", "umbrales.barajado.hueco_vs_original"),
					linked: n("res", "umbrales.barajado.citas_ligadas"),
					chance_gap: [n("res", "umbrales.barajado.azar.hueco.p025"), n("res", "umbrales.barajado.azar.hueco.p975")],
					chance_linked: [n("res", "umbrales.barajado.azar.citas_ligadas.p025"), n("res", "umbrales.barajado.azar.citas_ligadas.p975")],
					permutations: n("res", "umbrales.barajado.azar.permutaciones"),
					valid: n("res", "umbrales.barajado.validas"),
					states: T.BAR.L.estados.map((_, i) => n("res", `tareas.BAR.L.estados[${i}]`)),
					measured: n("res", "umbrales.barajado.medido"),
					pass: n("res", "umbrales.barajado.pasa"),
				}
			: null,
	};
	const tierId = res.nivel?.nivel ?? null;
	const tier = {
		tier: n("res", "nivel.nivel"),
		passing: n("res", "nivel.pasan"),
		valid: n("res", "nivel.valido"),
		reason: n("res", "nivel.motivo"),
		rule: n("prot", "nivel.regla"),
		condition: n("prot", "nivel.condicion"),
		sentence: tierId ? n("prot", `nivel.titulares.${tierId}`) : null,
	};
	const prereg = {
		protocol: n("res", "protocolo"),
		commit: n("man", "congelado.commit"),
		commit_time: { v: gitTime(man.congelado.commit), git: man.congelado.commit },
		protocol_sha256: n("man", "congelado.sha256_protocolo"),
		key_sha256: n("pre", "sha256_clave"),
		first_call: n("man", "primera_llamada"),
		last_call: n("man", "ultima_corrida"),
		long_calls: n("man", "llamadas_nuevas.largas"),
		short_calls: n("man", "llamadas_nuevas.cortas"),
		controls_written: existsSync(join(dir, "controles.json")) ? { v: readJSON(join(dir, "controles.json")).escrito, at: `${k("ctl")}:escrito` } : null,
		inputs: Object.keys(plan.datos.sha256).map((f) => ({ file: f, sha256: n("plan", `datos.sha256.${f}`) })),
		changes_after_freeze: (P.cambios ?? []).map((c, i) => (c.antes_del_congelado === false ? { what: n("prot", `cambios[${i}].que`) } : null)).filter(Boolean),
	};
	if (prereg.controls_written) sources[k("ctl")] = rel(join(dir, "controles.json"));

	// Abrir cada ítem: clave, respuesta de cada condición en cada repetición (calificada por el calificador registrado) y filas.
	const finals = (t, c) => plan.finales.filter((f) => f.tarea === t && f.cond === c).sort((a, b) => a.rep - b.rep);
	const parsed = (h) => {
		const l = byH.get(h);
		if (!l || l.estado_final !== "ok") return null;
		return H.calificar.parsear(l.texto);
	};
	const stateOf = (h) => {
		const l = byH.get(h);
		if (!l) return "no answer";
		if (l.estado_final !== "ok") return l.estado_final;
		return parsed(h) ? "ok" : "no_json";
	};
	const rowsById = new Map(corrida.filas.map((f) => [f.min_id, f]));
	const rowsNeeded = new Set();
	const items = { K1: [], K2: [], K3: [] };
	if (T.K1) {
		key.K1.celdas.forEach((cell, ci) => {
			const answers = {};
			for (const c of CONDITIONS) {
				answers[c] = finals("K1", c).map((f) => {
					const ans = parsed(f.huella);
					const [g] = H.calificar.calificarK1(ans, [cell], corrida.filas);
					const idx = Array.isArray(ans?.cells) ? ans.cells.findIndex((x) => String(x?.cell ?? "").match(/C\d{2}/)?.[0] === cell.id) : -1;
					const given = idx >= 0 && Array.isArray(ans.cells[idx].members) ? ans.cells[idx].members.map(String) : [];
					for (const m of given) if (rowsById.has(m)) rowsNeeded.add(m);
					return {
						rep: f.rep,
						state: stateOf(f.huella),
						members: given,
						valid: g.validas.length ? g.validas : [],
						invented: given.filter((m) => !rowsById.has(m)),
						adoption: idx >= 0 && typeof ans.cells[idx].adoption === "number" ? { v: ans.cells[idx].adoption, at: `${k("ans")}:${f.huella}.cells[${idx}].adoption` } : null,
						gap: idx >= 0 ? (ans.cells[idx].main_gap ?? null) : null,
						scores: { cite2: g.cita2, error: Math.round(g.err * 1000) / 1000, gap: g.hueco },
					};
				});
			}
			for (const m of cell.miembros.slice(0, 12)) rowsNeeded.add(m);
			items.K1.push({
				id: cell.id,
				text: n("key", `K1.celdas[${ci}].texto`),
				family: n("key", `K1.celdas[${ci}].familia`),
				dims: cell.dims,
				values: cell.valores,
				n: n("key", `K1.celdas[${ci}].n`),
				adoption: n("key", `K1.celdas[${ci}].adopcion`),
				gap: cell.hueco_principal,
				gaps: Object.fromEntries(Object.keys(cell.huecos).map((g) => [g, n("key", `K1.celdas[${ci}].huecos.${g}`)])),
				members: cell.miembros,
				answers,
			});
		});
	}
	if (T.K2 && key.K2.modo === "cadenas") {
		key.K2.objetivos.forEach((o, oi) => {
			const answers = {};
			for (const c of CONDITIONS)
				answers[c] = finals("K2", c).map((f) => {
					const ans = parsed(f.huella);
					const [g] = H.calificar.calificarK2(ans, { ...key.K2, objetivos: [o] }, corrida.filas);
					for (const m of g.dada ?? []) if (rowsById.has(m)) rowsNeeded.add(m);
					return { rep: f.rep, state: stateOf(f.huella), path: g.dada ?? [], exact: g.exacta, suffix: g.sufijo };
				});
			for (const m of o.ruta) rowsNeeded.add(m);
			items.K2.push({ id: o.id, path: n("key", `K2.objetivos[${oi}].ruta`), answers });
		});
	}
	if (T.K3) {
		const idx = H.calificar.indicePack(ctx.lineas);
		plan.costuras.forEach((s, si) => {
			const answers = {};
			for (const c of CONDITIONS)
				answers[c] = finals("K3", c).map((f) => {
					const ans = parsed(f.huella);
					const g = H.calificar.calificarK3(ans, [s], idx);
					const pairs = Array.isArray(ans?.pairs) ? ans.pairs : [];
					// El par que casó con esta costura, si alguno (el calificador decide; aquí solo se muestra).
					const hit = g.porCostura[0].hallada ? pairs.find((p) => H.calificar.calificarK3({ pairs: [p] }, [s], idx).buenos === 1) : null;
					return { rep: f.rep, state: stateOf(f.huella), found: g.porCostura[0].hallada, pair: hit ? { a: hit.a, b: hit.b, why: hit.why ?? "" } : null, reported: pairs.length };
				});
			items.K3.push({
				id: s.id,
				topic: n("plan", `costuras[${si}].tema`),
				a: { file: s.a.file, line: n("plan", `costuras[${si}].a.line`), text: s.a.text },
				b: { file: s.b.file, line: n("plan", `costuras[${si}].b.line`), text: s.b.text },
				answers,
			});
		});
	}
	const rows = {};
	for (const id2 of [...rowsNeeded].sort()) rows[id2] = H.ledger.filaPlana(rowsById.get(id2));

	return {
		id,
		protocol: res.protocolo,
		held_out: id === "confirmar" || id.startsWith("confirmar"),
		data: { run: n("res", "datos.corrida"), world: n("res", "datos.mundo"), pack: n("res", "datos.pack"), rows: totalRows, pack_lines: { v: packLines, rebuilt: { pack: plan.datos.pack, lines: "non-empty" } } },
		bundle: existsSync(join(APP, "runs", plan.datos.corrida.split("/").pop(), "bundle.json")) ? plan.datos.corrida.split("/").pop() : null,
		header: H.ledger.COLUMNAS,
		question: n("prot", "pregunta"),
		conditions_text: Object.fromEntries(CONDITIONS.map((c) => [c, n("prot", `condiciones.${c}`)])),
		budget: n("prot", "presupuesto.contexto_corto_tokens"),
		repeats: n("prot", "repeticiones"),
		tasks,
		baselines,
		controls,
		tier,
		prereg,
		items,
		rows,
		must_say: Object.keys(P.debe_decirse ?? {}).map((s) => ({ id: s, text: n("prot", `debe_decirse.${s}`) })),
		not_tested: (P.no_prueba ?? []).map((_, i) => n("prot", `no_prueba[${i}]`)),
		gaps_order: P.huecos,
	};
}

// Versiones pendientes: corridas registradas sin resultados, protocolos congelados sin corrida y, si un control de una
// versión falló, la versión siguiente que ese protocolo anuncia (despues_de_fallar). Nunca sustituyen a la versión anterior.
export function pendingVersions(runs, pendingIds, sources, lc2 = LC2) {
	const out = [];
	const seen = new Set(runs.map((r) => r.protocol));
	for (const id of pendingIds) {
		const pre = readJSON(join(lc2, "resultados", id, "manifiesto-previo.json"));
		const key = `pend-${id}`;
		sources[key] = rel(join(lc2, "resultados", id, "manifiesto-previo.json"));
		const hasCalls = existsSync(join(lc2, "resultados", id, "respuestas.jsonl"));
		out.push({ id, protocol: { v: pre.protocolo ?? null, at: `${key}:protocolo` }, state: hasCalls ? "running: answers saved, not graded yet" : "registered and frozen before any call; no results yet" });
		seen.add(pre.protocolo);
	}
	for (const f of readdirSync(lc2).filter((n) => /^protocolo-lc2.*\.json$/.test(n)).sort()) {
		const p = readJSON(join(lc2, f));
		if (seen.has(p.protocolo)) continue;
		const key = `pend-${f}`;
		sources[key] = rel(join(lc2, f));
		out.push({ id: null, protocol: { v: p.protocolo, at: `${key}:protocolo` }, state: "protocol written; no run registered in this copy" });
		seen.add(p.protocolo);
	}
	for (const r of runs) {
		if (r.tier.valid.v !== false) continue;
		const next = r.protocol.replace(/^lc2-v(\d+)(?:\.\d+)?$/, (_, n) => `lc2-v${Number(n) + 1}`);
		if (next === r.protocol || seen.has(next)) continue;
		out.push({ id: null, protocol: { v: next, announced: `${r.id}/prot:despues_de_fallar.K0` }, rule: { v: dig(readJSON(join(REPO, sources[`${r.id}/prot`])), "despues_de_fallar.K0") ?? null, at: `${r.id}/prot:despues_de_fallar.K0` }, state: "announced by the earlier protocol after a failed control; no results in this copy yet" });
		seen.add(next);
	}
	return out;
}

export const usd = (prompt, cached, output) => Math.round(((prompt - cached) * M8.uncached + cached * M8.cached + output * M8.output) / 1e4) / 100;

function scalePack(sources) {
	const p = join(REPO, "mins", "escala", "escala.json");
	if (!existsSync(p)) return null;
	sources.esc = rel(p);
	const E = readJSON(p);
	const n = (path) => ({ v: dig(E, path) ?? null, at: `esc:${path}` });
	const builds = Object.entries(E.construccion_F)
		.filter(([, b]) => b)
		.map(([id, b]) => ({
			id,
			n: n(`construccion_F.${id}.n`),
			complete: n(`construccion_F.${id}.construccion_completa`),
			prototype: n(`construccion_F.${id}.prototipo_sin_tope`),
			seconds: n(`construccion_F.${id}.segundos_construccion`),
			memory: n(`construccion_F.${id}.memoria_pico_MB`),
			bytes: n(`construccion_F.${id}.bytes_jsonl`),
			failure: b.fallo ? n(`construccion_F.${id}.fallo.error`) : null,
			failure_stage: b.fallo ? n(`construccion_F.${id}.fallo.etapa`) : null,
			command: n(`construccion_F.${id}.comando`),
		}));
	const sizes = (E.por_tamano_I ?? []).map((_, i) => ({
		n: n(`por_tamano_I[${i}].n`),
		tokens: n(`por_tamano_I[${i}].tokens_ledger_actual`),
		fits: n(`por_tamano_I[${i}].cabe_actual`),
	}));
	return {
		builds,
		tokens_per_row: n("ledger.tokens_por_fila.actual_savant_F"),
		rows_per_request: n("ledger.mins_por_peticion_4M_con_10pct.actual"),
		sizes,
		deterministic: n("determinismo_F.iguales_entre_dos_corridas"),
		docs: "mins/escala/ESCALA.md",
	};
}

// Lecturas de sector (T08/T19): cada corrida empaquetada con receipts/sector-read.json. Los totales de report:check salen
// de readings/sector-check.json de la corrida o, si no está, del sector-check.json registrado por la corrida (R5) en
// mins/corridas-contest/<r>/ cuyo campo run coincide (T19: el bundle no trae el proyecto de T09, ver su reporte).
function reportCheck(sources) {
	const runs = join(APP, "runs");
	const out = [];
	if (!existsSync(runs)) return out;
	const registered = join(REPO, "mins", "corridas-contest");
	const external = existsSync(registered)
		? readdirSync(registered)
				.map((d) => join(registered, d, "sector-check.json"))
				.filter((p) => existsSync(p))
		: [];
	for (const id of readdirSync(runs).sort()) {
		const rcpt = join(runs, id, "receipts", "sector-read.json");
		if (!existsSync(rcpt)) continue;
		const inRun = join(runs, id, "readings", "sector-check.json");
		const check = existsSync(inRun) ? inRun : external.find((p) => readJSON(p).run === id);
		const rk = `rcp-${id}`;
		sources[rk] = rel(rcpt);
		const R = readJSON(rcpt);
		const item = {
			run: id,
			input_tokens: { v: R.usage?.prompt_tokens ?? null, at: `${rk}:usage.prompt_tokens` },
			rows: { v: R.rows ?? null, at: `${rk}:rows` },
			finish: { v: R.finish_reason ?? null, at: `${rk}:finish_reason` },
			output_tokens: { v: R.usage?.completion_tokens ?? null, at: `${rk}:usage.completion_tokens` },
			seconds: { v: R.attempts?.at(-1)?.seconds ?? null, at: `${rk}:attempts[${Math.max(0, (R.attempts?.length ?? 1) - 1)}].seconds` },
			check_file: null,
		};
		if (check) {
			const key = `chk-${id}`;
			sources[key] = rel(check);
			const C = readJSON(check);
			Object.assign(item, {
				check_file: rel(check),
				claims: { v: C.totals?.claims ?? null, at: `${key}:totals.claims` },
				verified: { v: C.totals?.verified ?? null, at: `${key}:totals.verified` },
				withheld: { v: C.totals?.withheld ?? null, at: `${key}:totals.withheld` },
			});
		}
		out.push(item);
	}
	return out;
}

// La frase de arriba: el recibo con más tokens de entrada en una sola petición, con lo que esa petición contenía.
function headline(runs, checks) {
	// Una lectura de sector lleva en la misma petición los archivos del proyecto, todas las filas y la difusión (scripts/sector-read.mjs).
	const withProject = checks.filter((c) => c.input_tokens?.v && c.finish?.v === "stop").sort((a, b) => b.input_tokens.v - a.input_tokens.v)[0];
	if (withProject)
		return { tokens: withProject.input_tokens, rows: withProject.rows, contains: "project", source: `receipt of the sector read of ${withProject.run}, rastro-app/runs/${withProject.run}/receipts/sector-read.json`, run: withProject.run };
	const r = runs.find((x) => x.held_out) ?? runs[0];
	if (!r) return null;
	const k1 = r.tasks.K1?.conditions.L;
	const i = k1?.tokens.findIndex((x, j) => x.v && k1.states[j].v === "ok");
	if (!k1 || i < 0) return null;
	return { tokens: k1.tokens[i], contains: "ledger", source: `LC-2 ${r.protocol}, task K1, condition L, repeat ${i + 1}`, run: r.id, rows: r.data.rows };
}

export async function buildProof() {
	const H = await harness();
	const sources = {};
	const { done, pending } = lc2Runs();
	const runs = [];
	for (const id of done) runs.push(await runPack(id, H, sources));
	const checks = reportCheck(sources);
	const pendingInfo = pendingVersions(runs, pending, sources);
	return {
		format: "rastro-proof-1",
		generated_by: "node rastro-app/scripts/proof-pack.mjs",
		note: "Every number is {v, at}: 'at' points to the file and field it was copied from (sources). Sums carry the list of fields they add up; costs use the M8 formula.",
		m8: M8,
		sources,
		headline: headline(runs, checks),
		lc2: runs,
		lc2_pending: pendingInfo,
		report_check: checks,
		scale: scalePack(sources),
		nimbo: { href: "/story?savant", evidence: "rastro-app/web/evidence.json", label: "Nimbo case" },
		labels: labels(),
	};
}

// Etiquetas en inglés junto a la oficial (las mismas de la sala /report, src/report/labels.json).
function labels() {
	const L = readJSON(join(APP, "src", "report", "labels.json"));
	return { gap: L.gap, sector: L.sector, division: L.division, position: L.position, place: L.place, household: L.household, quintile: L.income_quintile };
}

export const stringify = (o) => `${JSON.stringify(o)}\n`;

// Re-califica cada corrida con el calificador registrado desde respuestas.jsonl y compara con resultados.json.
export async function regrade() {
	const H = await harness();
	const diffs = [];
	for (const id of lc2Runs().done) {
		const dir = join(LC2, "resultados", id);
		const plan = readJSON(join(dir, "plan.json"));
		const res = readJSON(join(dir, "resultados.json"));
		const P = readJSON(protocolFile(res.protocolo));
		const corrida = H.comun.cargarCorrida(plan.datos);
		const again = H.calificar.calificar({ plan, clave: readJSON(join(dir, "clave.json")), corrida, lineas: plan.datos.pack ? H.tareas.leerPack(plan.datos.pack) : null, respuestas: readJSONL(join(dir, "respuestas.jsonl")), P });
		if (!isDeepStrictEqual(JSON.parse(JSON.stringify(again)), res)) diffs.push(`${id}: re-grading from respuestas.jsonl differs from resultados.json`);
	}
	return diffs;
}

async function main(argv) {
	const proof = await buildProof();
	const text = stringify(proof);
	if (argv.includes("--check")) {
		const problems = await regrade();
		if (!existsSync(OUT)) problems.push(`${rel(OUT)} is missing: run node scripts/proof-pack.mjs`);
		else if (readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") !== text) problems.push(`${rel(OUT)} differs from the files it is built from: run node scripts/proof-pack.mjs`);
		const { verify } = await import("./proof-pack.mjs");
		problems.push(...verify(proof));
		if (problems.length) {
			for (const p of problems) console.error(`proof:check: ${p}`);
			process.exitCode = 1;
			return;
		}
		console.log(`proof:check: ok · ${proof.lc2.length} LC-2 run(s) re-graded, ${countNumbers(proof)} numbers equal their files`);
		return;
	}
	mkdirSync(dirname(OUT), { recursive: true });
	writeFileSync(OUT, text);
	console.log(`wrote ${rel(OUT)} · ${proof.lc2.length} LC-2 run(s), ${countNumbers(proof)} numbers, ${Buffer.byteLength(text)} bytes`);
}

// ---- Verificación de cada número --------------------------------------------------------------
export function* numberNodes(o, path = "") {
	if (Array.isArray(o)) {
		for (let i = 0; i < o.length; i++) yield* numberNodes(o[i], `${path}[${i}]`);
		return;
	}
	if (!o || typeof o !== "object") return;
	if ("v" in o && ("at" in o || "sum" in o || "formula" in o || "count" in o || "rebuilt" in o || "git" in o)) {
		yield [path, o];
		return;
	}
	for (const [k, v] of Object.entries(o)) yield* numberNodes(v, path ? `${path}.${k}` : k);
}
export const countNumbers = (proof) => [...numberNodes(proof)].length;

// Comprueba cada nodo {v, at}/{v, sum}/{v, formula} contra su fuente. Devuelve la lista de diferencias.
export function verify(proof) {
	const resolve = makeResolver(proof.sources);
	const out = [];
	const nodes = [...numberNodes(proof)];
	const byPath = new Map(nodes);
	for (const [path, node] of nodes) {
		if ("at" in node) {
			const v = resolve(node.at);
			if (!isDeepStrictEqual(v ?? null, node.v)) out.push(`${path}: ${JSON.stringify(node.v)} ≠ ${node.at} = ${JSON.stringify(v)}`);
		} else if ("sum" in node) {
			const v = resolve.sum(node.sum);
			if (v !== node.v) out.push(`${path}: sum ${node.v} ≠ ${v}`);
		} else if ("count" in node && typeof node.count === "object" && node.count) {
			const v = resolve.count(node.count);
			if (v !== node.v) out.push(`${path}: count ${node.v} ≠ ${v}`);
		} else if (node.formula === "M8") {
			const base = path.replace(/\.usd$/, "");
			const get = (k) => byPath.get(`${base}.${k}`)?.v;
			const v = usd(get("prompt"), get("cached"), get("output"));
			if (v !== node.v) out.push(`${path}: usd ${node.v} ≠ ${v}`);
		}
	}
	return out;
}

if (import.meta.main) {
	main(process.argv.slice(2)).catch((e) => {
		console.error(`proof-pack: ${e?.stack ?? e}`);
		process.exitCode = 1;
	});
}