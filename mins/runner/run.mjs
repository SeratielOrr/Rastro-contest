// T13 · Runner: corre los Mins sobre cualquier propuesta, sin texto de Bolsillo escrito adentro.
//   node mins/runner/run.mjs --proposal <proposal.json|bolsillo> --mode <replay|formula|quick|full> [--n N] [--out <dir>] [--id <run-id>]
//     [--message A|B] [--rules 1.1c] [--cap N] [--accounts "SubQ 2,SubQ 3"] [--key-env NAME] [--snap-url URL] [--fixture [--plant price] [--invalid 0.1]]
//     [--replay <bundled-run-id>] [--runs-dir <dir>] [--reader "SubQ 3"] [--no-bundle] [--no-health] [--dry-run] [--project <dir>] [--rate USD=18] [--raw <cache dir>]
// Etapas: world → fichas → calls → decisions → diffusion → exact → health → bundle → sector-read. Progreso en <out>/status.json.
// Reanudar = volver a correr el mismo comando: todo lo que ya está en la caché (mins/raw, por huella) no se vuelve a pedir.
// Salida: 0 hecho · 3 se detuvo en el tope · 4 cancelado · 2 error de uso · 1 error.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { bolsilloSpec, modeLabel, RATES_MXN, SpecError, specFromProposal } from "./spec.mjs";
import { REPO, HEALTH_N, STAGES, sha, jsonText, jsonlText, writeAtomic } from "./pipeline.mjs";

export const CONTEST_RULES = "1.1c";
export const EXIT = { done: 0, usage: 2, cap: 3, cancelled: 4, error: 1 };

export function parse(argv) {
	const { values } = parseArgs({ args: argv, allowPositionals: false, options: {
		proposal: { type: "string" }, mode: { type: "string" }, n: { type: "string" }, out: { type: "string" }, id: { type: "string" }, message: { type: "string" }, rules: { type: "string" },
		cap: { type: "string" }, accounts: { type: "string" }, "key-env": { type: "string" }, "snap-url": { type: "string" }, fixture: { type: "boolean" }, plant: { type: "string" }, invalid: { type: "string" }, "fixture-ms": { type: "string" },
		replay: { type: "string" }, "runs-dir": { type: "string" }, reader: { type: "string" }, "no-bundle": { type: "boolean" }, "no-health": { type: "boolean" }, "dry-run": { type: "boolean" },
		project: { type: "string" }, raw: { type: "string" }, rate: { type: "string", multiple: true }, help: { type: "boolean" } } });
	const mode = values.mode ?? "quick";
	if (!["replay", "formula", "quick", "full"].includes(mode)) throw new SpecError("--mode must be replay, formula, quick or full");
	const n = values.n ? Number(values.n) : mode === "quick" ? 300 : 10000;
	if (!Number.isInteger(n) || n < 1 || n > 10000) throw new SpecError("--n must be a whole number from 1 to 10,000");
	const cap = values.cap === undefined ? null : Number(values.cap);
	if (cap !== null && !(Number.isInteger(cap) && cap >= 0)) throw new SpecError("--cap must be a whole number ≥ 0");
	const rates = { ...RATES_MXN };
	for (const r of values.rate ?? []) { const [c, v] = r.split("="); if (!c || !(Number(v) > 0)) throw new SpecError(`--rate ${r}: use CUR=<MXN per unit>`); rates[c.toUpperCase()] = Number(v); }
	if (values.id && !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(values.id)) throw new SpecError("--id: lowercase letters, digits, dots and dashes");
	return { ...values, mode, n, cap, rates, message: values.message ?? "A", rules: values.rules ?? CONTEST_RULES };
}

export function loadSpec(o) {
	if (!o.proposal) throw new SpecError("--proposal is required (a proposal.json, a runner spec, or «bolsillo»)");
	if (o.proposal === "bolsillo") return bolsilloSpec(o.message);
	const file = resolve(o.proposal);
	if (!existsSync(file)) throw new SpecError(`No proposal at ${o.proposal}`);
	return specFromProposal(JSON.parse(readFileSync(file, "utf8")), { message: o.message, source: relative(REPO, file).replaceAll("\\", "/"), rates: o.rates });
}

const now = () => new Date().toISOString();
export function decider(o) {
	if (o.fixture) return { kind: "fixture", plant: o.plant ?? null, invalid: o.invalid ? Number(o.invalid) : 0, ms: o["fixture-ms"] ? Number(o["fixture-ms"]) : 0 };
	if (o["key-env"]) return { kind: "key", key: process.env[o["key-env"]] ?? null, label: `env:${o["key-env"]}` };
	return { kind: "accounts", labels: (o.accounts ?? "SubQ 2,SubQ 3").split(",").map((s) => s.trim()).filter(Boolean) };
}

export async function main(argv, hooks = {}) {
	const o = parse(argv);
	process.chdir(REPO); // diez-mil.mjs lee rutas relativas a la raíz del repositorio
	const spec = o.mode === "replay" ? null : loadSpec(o);
	const runId = o.id ?? (o.mode === "replay" ? `replay-${o.replay}` : `${spec.id}-${o.mode}${o.mode === "quick" && o.n !== 300 ? `-${o.n}` : ""}`);
	const out = resolve(o.out ?? join(REPO, "mins/runner/work", runId));
	const runsDir = resolve(o["runs-dir"] ?? process.env.RASTRO_RUNS_DIR ?? join(REPO, "rastro-app/runs"));
	process.env.RASTRO_RUNS_DIR = runsDir;
	if (!o["dry-run"]) mkdirSync(out, { recursive: true });
	const runFile = join(out, "run.json");
	const prev = existsSync(runFile) ? JSON.parse(readFileSync(runFile, "utf8")) : null;
	const meta = prev ?? { format: "runner-run-1", id: runId, started: now(), args: argv.filter((a) => a !== "--dry-run"), spec, mode: o.mode, n: o.n, rules: o.rules, cap: o.cap };
	if (!prev && !o["dry-run"]) writeAtomic(runFile, jsonText(meta));
	const status = { format: "runner-status-1", id: runId, mode: o.mode, mode_label: modeLabel(o.mode, o.n), stage: null, stages: STAGES, calls: { done: 0, total: 0, cap: o.cap }, started: meta.started, updated: null, state: "running", bundle: null, error: null };
	const times = {}; let last = null, lastT = Date.now();
	const setStage = (stage, extra = {}) => { if (stage !== last) { if (last) times[last] = (times[last] ?? 0) + Math.round((Date.now() - lastT) / 100) / 10; last = stage; lastT = Date.now(); } Object.assign(status, { stage, updated: now(), seconds_by_stage: times }, extra); if (!o["dry-run"]) writeAtomic(join(out, "status.json"), jsonText(status)); hooks.stage?.(stage, status); };
	const say = (s) => (hooks.log ?? console.log)(s);

	if (o.mode === "replay") {
		if (!o.replay) throw new SpecError("--replay <bundled run id> is required in replay mode");
		const src = join(runsDir, o.replay);
		if (!existsSync(join(src, "bundle.json"))) throw new SpecError(`Unknown bundled run: ${o.replay}`);
		setStage("bundle");
		const dst = join(runsDir, runId);
		if (resolve(dst) !== resolve(src)) {
			rmSync(dst, { recursive: true, force: true });
			cpSync(src, dst, { recursive: true });
			const m = JSON.parse(readFileSync(join(dst, "bundle.json"), "utf8"));
			writeFileSync(join(dst, "bundle.json"), jsonText({ ...m, id: runId, title: `${m.title} (replay)`, mode: "replay" }));
		}
		setStage("done", { state: "done", bundle: runId });
		say(`replay: ${o.replay} → runs/${runId}`);
		return { code: EXIT.done, status };
	}

	process.env.MINS_REGLAS = o.rules;
	process.env.MINS_PLANTILLA ??= "P1";
	const P = await import("./pipeline.mjs");
	setStage("world");
	const M = await P.loadMins();
	// Si faltan los datos de personas, decirlo con nombre y ruta en vez de un ENOENT a media corrida.
	for (const f of ["bolsillo-10000/genotipos.jsonl", "bolsillo-10000/fenotipos.jsonl", "bolsillo-10000/grupos.jsonl", "bolsillo-10000/conexiones.jsonl", "bolsillo-10000/zona.jsonl", "bolsillo-10000/trabajo.jsonl", "peso-edad.json"]) {
		const falta = join(REPO, M.comun.CORRIDAS, f);
		if (!existsSync(falta)) throw new SpecError(`Missing ${M.comun.CORRIDAS}/${f}. The simulation needs the data-v1 archive (see the README, Reproduce and test) or the files the repo ships.`);
	}
	const W = P.world(M);
	if (o.n > W.todos.length) throw new SpecError(`The world has ${W.todos.length} Mins`);
	const { ids, strata } = P.selectIds(W, o.mode, o.n);
	setStage("fichas");
	const { Mx, clave } = P.messageOf(M, spec);
	const formula = o.mode === "formula";
	// El decisor de prueba nunca escribe en mins/raw: sus respuestas falsas tendrían las huellas de las llamadas reales.
	const raw = resolve(o.raw ?? (o.fixture ? join(REPO, "mins/runner/work/_raw-fixture") : join(REPO, "mins/raw")));
	if (o.fixture && raw === resolve(join(REPO, "mins/raw"))) throw new SpecError("--fixture cannot write into mins/raw");
	const main = formula ? { out: [], meta: null } : P.modelJobs(M, W, spec, Mx, ids);
	const health = formula || o["no-health"] ? null : P.priceJobs(M, W, Mx, ids.slice(0, HEALTH_N));
	const mainU = P.unique(main.out), healthU = health ? P.unique(health.out).filter((t) => !new Set(mainU.map((x) => x.huella)).has(t.huella)) : [];
	const est = P.estimate({ mode: o.mode, n: ids.length, main: mainU, health: healthU, raw, accounts: decider(o).labels?.length ?? 1 });
	if (o["dry-run"]) { say(JSON.stringify(est, null, 1)); return { code: EXIT.done, estimate: est }; }
	writeAtomic(join(out, "estimate.json"), jsonText(est));
	if (strata) writeAtomic(join(out, "muestra.json"), jsonText({ n: ids.length, method: "place × income quintile, proportional (largest remainder), first by sha256 inside each stratum", strata, ids }));

	// Llamadas: el tope cuenta las llamadas de esta corrida (todas las reanudaciones) y se fija antes de empezar.
	const ledgerFile = join(out, "calls.json");
	const ledger = existsSync(ledgerFile) ? JSON.parse(readFileSync(ledgerFile, "utf8")) : { format: "runner-calls-1", cap: o.cap ?? est.calls.to_make, made: 0, invalid: 0, batches: [] };
	delete ledger.in_progress;
	if (o.cap !== null) ledger.cap = o.cap;
	const jobs = [...mainU, ...healthU];
	status.calls = { done: ledger.made, total: ledger.made + est.calls.to_make, cap: ledger.cap };
	setStage("calls");
	let stopped = null;
	if (!formula && est.calls.to_make) {
		const dec = decider(o);
		const left = Math.max(0, ledger.cap - ledger.made);
		const t0 = Date.now();
		const P3 = M.estado.P3;
		const url = o["snap-url"] ?? P3.modelos.snap.url;
		const res = await P.runCalls(jobs, { raw, decider: dec, url, cap: left, stop: () => hooks.stop?.() ?? false,
			// El registro se escribe en cada llamada: si el proceso muere, las llamadas hechas siguen contando para el tope.
			progress: (r) => { status.calls.done = ledger.made + r.llamadas; writeAtomic(ledgerFile, jsonText({ ...ledger, made: ledger.made + r.llamadas, invalid: ledger.invalid + r.malos, in_progress: true })); if (r.llamadas % 25 === 0) setStage("calls"); } });
		ledger.made += res.llamadas; ledger.invalid += res.malos;
		ledger.batches.push({ at: now(), decider: dec.kind === "accounts" ? dec.labels : dec.kind === "key" ? dec.label : "fixture", url: dec.kind === "fixture" ? null : url, calls: res.llamadas, answers: res.hechos, bad: res.malos, left_undone: res.sin_hacer, seconds: Math.round((Date.now() - t0) / 1000), reason: res.motivo });
		writeAtomic(ledgerFile, jsonText(ledger));
		status.calls.done = ledger.made;
		if (res.motivo === "cancelled") stopped = "cancelled";
		else if (P.unique(jobs).some((t) => P.isPending(raw, t.huella))) stopped = "cap";
	}
	if (stopped) {
		setStage("calls", { state: stopped === "cap" ? "stopped_cap" : "cancelled" });
		say(`${runId}: ${stopped === "cap" ? `stopped at the cap (${ledger.made} of ${ledger.cap} calls)` : "cancelled"}; run the same command to resume from the cache`);
		return { code: stopped === "cap" ? EXIT.cap : EXIT.cancelled, status };
	}

	setStage("decisions");
	const decide = () => (formula ? { dec: P.formulaDecisions(M, W, Mx, ids), invalid: [] } : P.decisions(M, ids, main.meta, raw));
	const { dec, invalid } = decide();
	if (!dec.length) throw Error("No Min has three valid answers; nothing to report.");
	writeAtomic(join(out, "decisiones.jsonl"), jsonlText(dec));
	writeAtomic(join(out, "invalidas.json"), jsonText({ mins: ids.length, con_dato: dec.length, invalidos: invalid.length, filas: invalid }));
	writeAtomic(join(out, "resumen.json"), jsonText({ mensaje: Mx.id, mins: ids.length, con_dato: dec.length, faltan: ids.length - dec.length }));
	setStage("diffusion");
	const { filas, resumen } = P.diffusion(M, W, Mx, clave, dec);
	writeAtomic(join(out, "difusion.jsonl"), jsonlText(filas));
	writeAtomic(join(out, "difusion-resumen.json"), jsonText(resumen));
	setStage("exact");
	const { ex } = P.exact(M, spec, Mx.id, dec, filas, formula);
	writeAtomic(join(out, "exacto.json"), jsonText(ex));
	M.comun.manifiesto(relative(REPO, out).replaceAll("\\", "/"), ["decisiones.jsonl", "resumen.json", "difusion.jsonl", "difusion-resumen.json", "exacto.json"], { corrida: runId, mensaje: Mx.id, texto: Mx.msg.texto, modo: o.mode });

	setStage("health");
	const salud = healthChecks({ P, M, W, spec, Mx, clave, ids, dec, invalid, ex, raw, health, formula, decide, skipPrice: !!o["no-health"], runId });
	writeAtomic(join(out, "salud.json"), jsonText(salud));

	const summary = () => JSON.stringify({ run: runId, mode: o.mode, mins: ids.length, decisions: dec.length, invalid: invalid.length, adoption: ex.total.adopcion, calls_made: ledger.made, health: Object.fromEntries(Object.entries(salud.checks).map(([k, v]) => [k, v.status])), ...(salud.notes.length ? { note: salud.notes[0] } : {}) });
	if (o["no-bundle"]) { setStage("done", { state: "done" }); say(summary()); return { code: EXIT.done, status, out }; }
	setStage("bundle");
	const created = meta.started;
	await buildBundle({ M, spec, Mx, out, runId, rules: o.rules, mode: o.mode, n: ids.length, salud, created, project: o.project, ledger, est });
	status.bundle = runId;
	if (o.reader) {
		setStage("sector-read");
		await sectorRead({ runsDir, runId, account: o.reader, say });
	}
	setStage("done", { state: "done", bundle: runId });
	say(summary());
	return { code: EXIT.done, status, out };
}

// Chequeos de salud de cada corrida (bundle.json → health_checks y health.json).
// Nota de una línea para el resumen cuando el chequeo por Min sale rojo solo por la parte que se vuelve a preguntar a Snap.
export const REASK_NOTE = "A few Mins answer a little lower when the model is asked again at a 10% lower price; this is re-ask noise in the model's answers, not the price rule, which never lowers intention.";
// Chequeo agregado (registro mins/runner/registro-salud.json): IC 95 % bootstrap pareado del cambio medio; falla si queda todo bajo 0.
export function meanChangeCheck(diffs, label, B = 2000) {
	const n = diffs.length, mean = diffs.reduce((a, b) => a + b, 0) / n;
	let a = Number.parseInt(sha(`t13-price-mean|${label}`).slice(0, 8), 16) >>> 0;
	const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
	const v = new Float64Array(B);
	for (let b = 0; b < B; b++) { let s = 0; for (let i = 0; i < n; i++) s += diffs[(rnd() * n) | 0]; v[b] = s / n; }
	v.sort();
	return { mean, ci: [v[Math.floor(0.025 * B)], v[Math.ceil(0.975 * B) - 1]] };
}
export function healthChecks({ P, M, W, spec, Mx, ids, dec, invalid, ex, raw, health, formula, decide, skipPrice, runId = "run" }) {
	const r3 = (x) => Math.round(x * 1000) / 1000;
	// 1 · Repetible: se vuelve a leer todo de la caché y se arma otra vez; los sha256 deben ser los mismos.
	const again = decide();
	const h1 = sha(jsonlText(dec)), h2 = sha(jsonlText(again.dec));
	const e2 = P.exact(M, spec, Mx.id, again.dec, P.diffusion(M, W, Mx, P.messageOf(M, spec).clave, again.dec).filas, formula).ex;
	const x1 = sha(jsonText(ex)), x2 = sha(jsonText(e2));
	const repeatable = { status: h1 === h2 && x1 === x2 ? "pass" : "fail", scope: `decisions and exact report rebuilt from the cache (${dec.length} Mins)`, detail: `decisions ${h1.slice(0, 16)} / ${h2.slice(0, 16)}; exact ${x1.slice(0, 16)} / ${x2.slice(0, 16)}`, source: "decisions.jsonl, exact.json", counts: { same_decisions: h1 === h2 ? 1 : 0, same_exact: x1 === x2 ? 1 : 0 } };
	// 2 · Precio −10 % nunca baja la intención: fórmula (todas las filas) y la intención combinada con Snap (primeros 100 Mins).
	const asks = spec.kind === "bolsillo" || spec.price.asks_money;
	let price, priceMean = { status: "not_run", new: true, scope: "mean combined intention at -10 %", detail: asks ? "The model part was not re-asked (formula mode or --no-health)." : "The proposal asks for no money, so there is no price to lower.", source: "salud.json", registry: "mins/runner/registro-salud.json" };
	if (!asks) price = { status: "not_run", scope: "price", detail: "The proposal asks for no money, so there is no price to lower.", source: "proposal" };
	else {
		const Mc = P.cheaper(Mx);
		let formulaDrops = 0, lockLost = 0;
		for (const d of dec) {
			const { z } = W.of(d.min_id), t = M.lectura.tarjeta(z.g, z.f, Mx.prop), tc = M.lectura.tarjeta(z.g, z.f, Mc.prop);
			if (tc.p_intencion < t.p_intencion - 1e-12) formulaDrops++;
			if (t.le_alcanza && !tc.le_alcanza) lockLost++;
		}
		const counts = { mins_formula: dec.length, formula_drops: formulaDrops, lock_lost_when_cheaper: lockLost };
		let snapPart = "the Snap part was not re-asked (formula mode or --no-health)";
		let combinedBad = 0;
		const diffs = [];
		if (health && !formula && !skipPrice) {
			const D = new Map(dec.map((d) => [d.min_id, d]));
			const lg = (p) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, p)); return Math.log(q / (1 - q)); }, sg = (z) => 1 / (1 + Math.exp(-z));
			let n = 0, snapDrop = 0, bad = 0, invalidH = 0, worst = 0, sumDiff = 0;
			for (const [id, m] of health.meta) {
				const d = D.get(id); if (!d) continue;
				const a = P.readRaw(raw, m.h3);
				if (a?.estado_final !== "ok") { invalidH++; continue; }
				n++;
				const s3 = a.answers.intent.noul, ic = m.t.le_alcanza ? sg(lg(m.t.p_intencion) + 2 * lg(s3)) : 0;
				sumDiff += ic - d.intent;
				diffs.push(ic - d.intent);
				if (s3 < d.intent_snap) snapDrop++;
				if (ic < d.intent - 1e-12) { bad++; worst = Math.max(worst, d.intent - ic); }
			}
			combinedBad = bad;
			const mean = n ? sumDiff / n : 0;
			Object.assign(counts, { mins_snap: n, combined_drops: bad, snap_answer_drops: snapDrop, invalid_answers: invalidH, worst_drop_milli: Math.round(worst * 1000), mean_change_milli: Math.round(mean * 1000) });
			snapPart = `${n} Mins re-asked by the model at ${Mc.oferta.precioMXN} MXN: intention drops for ${bad} (worst ${r3(worst)}); mean change ${mean >= 0 ? "+" : ""}${r3(mean)}`;
		}
		if (diffs.length) {
			const { mean, ci } = meanChangeCheck(diffs, runId);
			priceMean = { status: ci[1] < 0 ? "fail" : "pass", new: true, scope: `mean combined intention, same ${diffs.length} Mins, price ${Mx.oferta.precioMXN} → ${Mc.oferta.precioMXN} MXN`,
				detail: `mean change ${mean >= 0 ? "+" : ""}${r3(mean)}, 95% interval [${r3(ci[0])}, ${r3(ci[1])}]; fails only if the whole interval is below 0`, source: "salud.json", registry: "mins/runner/registro-salud.json",
				counts: { mins: diffs.length, mean_change_milli: Math.round(mean * 1000), ci_low_milli: Math.round(ci[0] * 1000), ci_high_milli: Math.round(ci[1] * 1000) } };
		}
		price = { status: formulaDrops === 0 && lockLost === 0 && combinedBad === 0 ? "pass" : "fail", scope: `price ${Mx.oferta.precioMXN} → ${Mc.oferta.precioMXN} MXN (−10 %)`, detail: `formula: ${formulaDrops} drops in ${dec.length} Mins; ${snapPart}`, source: "salud.json", counts };
	}
	// 3 · Candado: solo si la propuesta pide dinero. Si no pide, nadie puede quedar bloqueado.
	const locked = dec.filter((d) => !d.le_alcanza), broken = locked.filter((d) => d.intent !== 0).length;
	const lock = asks
		? { status: broken === 0 ? "pass" : "fail", scope: `all ${dec.length} rows`, detail: "A Min who cannot afford the price has intent 0.", source: "decisions.jsonl", counts: { cannot_afford: locked.length, broken } }
		: { status: locked.length === 0 ? "pass" : "fail", scope: `all ${dec.length} rows`, detail: "The proposal asks for no money: the lock must never apply.", source: "decisions.jsonl", counts: { cannot_afford: locked.length, broken: locked.length } };
	// 4 · Respuestas inválidas del modelo (no se reparan; el Min queda fuera).
	const inv = { status: formula ? "not_run" : invalid.length === 0 ? "pass" : "warn", scope: `${ids.length} Mins × 3 answers`, detail: formula ? "No model in formula mode." : `${invalid.length} Mins left out because an answer was invalid (${r3(invalid.length / ids.length)} of the sample). Invalid answers are never repaired.`, counts: { mins: ids.length, left_out: invalid.length } };
	// Nota solo cuando la fórmula y el candado están bien y lo rojo viene de la parte que se vuelve a preguntar.
	const reaskOnly = price.status === "fail" && price.counts?.formula_drops === 0 && price.counts?.lock_lost_when_cheaper === 0 && (price.counts?.combined_drops ?? 0) > 0;
	if (reaskOnly) price.note = REASK_NOTE;
	return { format: "runner-health-1", checks: { repeatable, price_never_lowers: price, price_mean_not_lower: priceMean, money_lock: lock, invalid_answers: inv }, asks_money: asks, notes: reaskOnly ? [REASK_NOTE] : [] };
}

// Bundle con scripts/bundle.mjs (T05): carpeta fuente con la forma mins/corridas-<v> (como bundle-fuente.mjs de T19).
export async function buildBundle({ M, spec, Mx, out, runId, rules, mode, n, salud, created, project, ledger, est }) {
	const F = join(out, "fuente"), S = join(F, `corridas-${rules}`), C = M.comun.CORRIDAS;
	rmSync(F, { recursive: true, force: true });
	const cp = (from, to) => { mkdirSync(dirname(to), { recursive: true }); cpSync(from, to); };
	cp(join(REPO, M.comun.RUTA_REGLAS), join(F, `reglas-${rules}.json`));
	for (const f of ["decisiones.jsonl", "difusion.jsonl"]) cp(join(out, f), join(S, "diez-mil", Mx.id, f));
	for (const f of ["trabajo.jsonl", "zona.jsonl", "manifiesto.json", "sensibilidad.json"]) if (existsSync(join(REPO, C, "bolsillo-10000", f))) cp(join(REPO, C, "bolsillo-10000", f), join(S, "bolsillo-10000", f));
	for (const f of readdirSync(join(REPO, C)).filter((f) => /^(peso-edad|medir-\d+)\.json$/.test(f))) cp(join(REPO, C, f), join(S, f));
	writeFileSync(join(F, "protocolo.json"), jsonText({ nota: "solo para bundle.mjs: mensaje de la corrida del runner (T13)", mensajes: [{ id: Mx.id, tipo: Mx.msg.tipo ?? "anuncio", autor: Mx.msg.autor ?? "", texto: Mx.msg.texto }] }));
	const B = await import(pathToFileURL(join(REPO, "rastro-app/scripts/bundle.mjs")).href);
	const title = `${spec.name} · ad ${spec.message} · ${n.toLocaleString("en-US")} Mins · ${modeLabel(mode, n).split(":")[0]} · rules ${rules}`;
	const { dir, manifest } = B.build(S, { id: runId, message: Mx.id, exact: join(out, "exacto.json"), readings: "none", title, mode, created });
	// Propuesta: la de esta corrida (la de T05 sale de la campaña de Bolsillo). Proyecto: los archivos citados, si los hay.
	const files = new Map();
	if (spec.kind !== "bolsillo") {
		const proposal = { format: "run-bundle-proposal-1", source: spec.source ?? "runner", card: { name: spec.name, brief: spec.oferta.brief, price_mxn: spec.price.mxn, cta: spec.oferta.cta, promise: spec.card.promise || null }, price: spec.price,
			messages: [{ id: Mx.id, kind: Mx.msg.tipo, author: Mx.msg.autor, text: Mx.msg.texto }], quotes: [], objections: spec.objections, changes: spec.changes, warnings: spec.warnings };
		files.set("proposal.json", Buffer.from(jsonText(proposal)));
		const pdir = project ? resolve(project) : spec.source ? join(REPO, dirname(spec.source), "project") : null;
		if (pdir && existsSync(pdir)) {
			const walk = (d) => readdirSync(d).flatMap((x) => (statSync(join(d, x)).isDirectory() ? walk(join(d, x)) : [join(d, x)]));
			for (const f of walk(pdir).sort()) { const rel = relative(pdir, f).replaceAll("\\", "/"); if (/^[\w./-]+$/.test(rel)) files.set(`project/${rel}`, readFileSync(f)); }
		}
	}
	files.set("health.json", Buffer.from(jsonText({ ...salud, calls: { made: ledger.made, cap: ledger.cap, invalid: ledger.invalid, estimate: est.calls } })));
	for (const [p, buf] of files) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), buf); }
	const list = new Map(manifest.files.map((f) => [f.path, f]));
	for (const [p, buf] of files) list.set(p, { path: p, bytes: buf.length, sha256: sha(buf) });
	// bundle.json lleva solo los tres chequeos del contrato de T05 (sin campos extra); la nota y el chequeo nuevo van en health.json.
	const strip = ({ note: _n, new: _w, registry: _r, ...c }) => c;
	const hc = { repeatable: strip(salud.checks.repeatable), price_never_lowers: strip(salud.checks.price_never_lowers), money_lock: strip(salud.checks.money_lock) };
	const m2 = { ...manifest, files: [...list.values()].sort((a, b) => (a.path < b.path ? -1 : 1)), health_checks: hc, source: { ...manifest.source, mins_run: relative(REPO, out).replaceAll("\\", "/") } };
	const check = B.schemaValidator();
	if (!check(m2)) throw Error(`bundle.json does not match the schema: ${JSON.stringify(check.errors)}`);
	writeFileSync(join(dir, "bundle.json"), jsonText(m2));
	const v = B.verify(runId);
	if (v.problems.length) throw Error(`bundle verify: ${v.problems.join("; ")}`);
	return { dir, manifest: m2 };
}

// Lectura por sector (T08) como última etapa, con una cuenta («SubQ 2» o «SubQ 3»); luego se listan sus archivos en el bundle.
export async function sectorRead({ runsDir, runId, account, say }) {
	const { execFileSync } = await import("node:child_process");
	const dir = join(runsDir, runId);
	const outp = execFileSync(process.execPath, [join(REPO, "rastro-app/scripts/sector-read.mjs"), dir, "--send", "--account", account], { cwd: join(REPO, "rastro-app"), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 });
	say(outp.trim().split("\n").at(-1));
	const B = await import(pathToFileURL(join(REPO, "rastro-app/scripts/bundle.mjs")).href);
	const m = JSON.parse(readFileSync(join(dir, "bundle.json"), "utf8"));
	const list = new Map(m.files.map((f) => [f.path, f]));
	for (const sub of ["readings", "receipts"]) if (existsSync(join(dir, sub))) for (const f of readdirSync(join(dir, sub)).sort()) {
		const p = `${sub}/${f}`, buf = readFileSync(join(dir, p)); list.set(p, { path: p, bytes: buf.length, sha256: sha(buf) });
	}
	const reads = existsSync(join(dir, "readings", "sector-read.json")) ? [{ name: "sector-read", file: "readings/sector-read.json", receipt: existsSync(join(dir, "receipts", "sector-read.json")) ? "receipts/sector-read.json" : null }] : m.reads;
	writeFileSync(join(dir, "bundle.json"), jsonText({ ...m, files: [...list.values()].sort((a, b) => (a.path < b.path ? -1 : 1)), reads }));
	const v = B.verify(runId);
	if (v.problems.length) throw Error(`bundle verify after the sector read: ${v.problems.join("; ")}`);
}

if (import.meta.main) {
	let stop = false;
	process.on("SIGTERM", () => { stop = true; });
	process.on("SIGINT", () => { stop = true; });
	try {
		const r = await main(process.argv.slice(2), { stop: () => stop || existsSync(process.env.RUNNER_STOP_FILE ?? "\0") });
		process.exitCode = r.code;
	} catch (e) {
		console.error(`run: ${e?.message ?? e}`);
		process.exitCode = e instanceof SpecError ? EXIT.usage : EXIT.error;
		try { const o = parse(process.argv.slice(2)); const out = resolve(o.out ?? join(REPO, "mins/runner/work", o.id ?? "")); if (o.out && existsSync(join(out, "status.json"))) { const s = JSON.parse(readFileSync(join(out, "status.json"), "utf8")); writeAtomic(join(out, "status.json"), jsonText({ ...s, state: "failed", error: String(e?.message ?? e), updated: now() })); } } catch {}
	}
}