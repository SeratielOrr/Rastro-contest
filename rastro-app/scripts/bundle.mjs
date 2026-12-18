// T05 · Run bundle: convierte una corrida de Mins en runs/<id>/ (contrato spec/v1/contratos/run-bundle.schema.json).
// Uso:
//   node scripts/bundle.mjs build <mins-run-dir> --id <id> [--message m2_anuncioA] [--exact <exacto.json>] [--readings <dir>] [--title <t>] [--mode full]
//     [--project <dir>] [--proposal <p.json>] [--check <sector-check.json>]: copia el proyecto de la ingesta a project/, usa esa
//     propuesta (con sus citas) y guarda la verificación de la lectura en readings/sector-check.json.
//   node scripts/bundle.mjs verify <id>        recalcula cada sha256 y valida bundle.json contra el esquema
//   node scripts/bundle.mjs diff <a> <b>       lista qué cambió entre dos corridas (reglas, paquete de país, propuesta, archivos)
// Sin red y determinista: la misma entrada da los mismos bytes. Solo lee mins/ y experimento/.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(APP, "..");
// RASTRO_RUNS_DIR cambia la carpeta de corridas (pruebas); se lee en cada llamada.
export const runsDir = () => (process.env.RASTRO_RUNS_DIR ? resolve(process.env.RASTRO_RUNS_DIR) : join(APP, "runs"));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const rel = (p) => relative(REPO, p).replaceAll("\\", "/");
const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
const readJSONL = (p) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const jsonText = (o) => `${JSON.stringify(o, null, 1)}\n`;
const jsonlText = (rows) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

function git(args) {
	try {
		return execFileSync("git", args, { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
	} catch {
		return null;
	}
}

export function schemaValidator(def) {
	const ajv = new Ajv2020({ strict: true, allErrors: true });
	const schema = readJSON(join(APP, "spec/v1/contratos/run-bundle.schema.json"));
	ajv.addSchema(schema);
	return ajv.getSchema(def ? `${schema.$id}#/$defs/${def}` : schema.$id);
}

// Las mismas etiquetas que informe-sector-10.mjs usa en exacto.json, para que los segmentos S01–S40 coincidan.
const POS_EXACT = { asalariado: "asalariado", empleador: "empleador (dueño)", por_su_cuenta: "por su cuenta", sin_pago: "sin pago", desocupado: "desocupado", no_activo: "no trabaja por pago" };
const NO_SECTOR = "(no trabaja por pago)";
const NO_OCC = "(sin oficio)";
const ONLINE = (stopped) => (stopped ? "dejó de comprar en línea" : "compra en línea sin miedo");
const household = (r) => r.household_type + (r.minors ? " con menores" : "");
// Dimensión de exacto.json → función que da el valor de la fila del bundle en la misma etiqueta.
export const SEGMENT_DIMS = {
	sector: (r) => r.sector ?? NO_SECTOR,
	division: (r) => r.division ?? NO_OCC,
	position: (r) => POS_EXACT[r.position] ?? r.position,
	income_quintile: (r) => r.income_quintile,
	place: (r) => r.place,
	household: household,
	colony: (r) => r.colony,
	online: (r) => ONLINE(r.stopped_buying_online),
	state: (r) => r.state,
	zone: (r) => r.zone,
	gap: (r) => r.gap,
	change: (r) => r.change,
	reaction: (r) => r.reaction,
};
const EXACT_DIM = { sector: "sector", division: "division", posicion: "position", quintil: "income_quintile", lugar: "place", hogar: "household", colonia: "colony", compra_linea: "online", estado: "state", zona: "zone" };
const ZONE = { "1_bajo": "1 baja (marginada)", "2_medio_bajo": "2 media baja", "3_medio_alto": "3 media alta", "4_alto": "4 alta" };

function quintileCuts(rows) {
	const inc = rows.map((d) => d.ingresoMXN).sort((a, b) => a - b);
	return [0.2, 0.4, 0.6, 0.8].map((q) => inc[Math.floor(q * inc.length)]);
}

export function build(minsDir, opts) {
	const id = opts.id;
	if (!ID.test(id ?? "")) throw new Error(`Invalid run id: ${id}. Use lowercase letters, digits, dots and dashes.`);
	const src = resolve(minsDir);
	const version = /corridas-(.+)$/.exec(basename(src))?.[1];
	if (!version) throw new Error(`Not a Mins run folder (expected mins/corridas-<rules>): ${src}`);
	const MINS = dirname(src);
	const msg = opts.message ?? "m2_anuncioA";
	const decPath = join(src, "diez-mil", msg, "decisiones.jsonl");
	const difPath = join(src, "diez-mil", msg, "difusion.jsonl");
	const trabajoPath = join(src, "bolsillo-10000", "trabajo.jsonl");
	const zonaPath = join(src, "bolsillo-10000", "zona.jsonl");
	const pesoPath = join(src, "peso-edad.json");
	const rulesPath = join(MINS, `reglas-${version}.json`);
	const exactPath = resolve(opts.exact ?? join(MINS, "1.0", version === "1.0" ? "informe-sector" : `informe-sector-${version}`, msg, "exacto.json"));
	const readDir = opts.readings === "none" ? null : resolve(opts.readings ?? dirname(exactPath));
	for (const p of [decPath, difPath, trabajoPath, pesoPath, rulesPath, exactPath])
		if (!existsSync(p)) throw new Error(`Missing input: ${rel(p)}`);
	const rules = readJSON(rulesPath);
	const packFile = rules.calibracion?.archivo ? join(REPO, rules.calibracion.archivo) : null;
	const pack = packFile ? readJSON(packFile) : null;

	// Filas: decisiones + capa de trabajo + difusión (+ zona en 1.1), unidas por min_id. Valores sin tocar.
	const dec = readJSONL(decPath);
	const T = new Map(readJSONL(trabajoPath).map((t) => [t.id, t]));
	const D = new Map(readJSONL(difPath).map((d) => [d.min_id, d]));
	const Z = rules.zona && existsSync(zonaPath) ? new Map(readJSONL(zonaPath).map((z) => [z.id, z])) : null;
	const peso = readJSON(pesoPath).grupos;
	// Canal principal: la misma regla que informe-sector-10.mjs usa para «medio» en exacto.json.
	const channel = (z) => (!z.internet ? (z.canales?.tv ? "sin internet, ve TV" : "sin internet ni TV") : z.canales?.tiktok ? "usa TikTok" : z.canales?.instagram ? "usa Instagram (sin TikTok)" : z.canales?.facebook ? "usa Facebook (sin TikTok ni Instagram)" : "internet sin esas redes");
	const weight = (age) => peso.find((g) => age >= g.desde && age <= g.hasta)?.peso;
	const cuts = quintileCuts(dec);
	const rows = dec
		.map((d) => {
			const t = T.get(d.min_id), f = D.get(d.min_id);
			if (!t || !f) throw new Error(`Min ${d.min_id} is missing from the work layer or the diffusion file`);
			const w = weight(d.edad);
			if (w === undefined) throw new Error(`No age weight for ${d.min_id} (age ${d.edad})`);
			const row = {
				min_id: d.min_id, reaction: d.reaction, p_reaction: d.p_reaction, intent: d.intent, intent_snap: d.intent_snap ?? null, intent_formula: d.intent_formula ?? null,
				can_afford: d.le_alcanza, gap: d.hueco, p_gap: d.p_hueco, change: d.cambio, p_change: d.p_cambio, trusts: d.cree, recommend: d.recomienda,
				stratum: d.estrato, household_type: d.tipo_hogar, minors: d.menores, age: d.edad, available_mxn: d.disponibleMXN, income_mxn: d.ingresoMXN,
				age_weight: w, income_quintile: `Q${1 + cuts.filter((c) => d.ingresoMXN > c).length}`,
				place: t.lugar, state: t.estado_nombre, position: t.posicion, sector: t.sector_nombre ?? null, division: t.division_nombre ?? null,
				occupation: t.oficio_nombre ?? null, occupation_code: t.oficio ?? null, colony: t.colonia, stopped_buying_online: !!t.habitos?.dejo_comprar_en_linea,
				saw_ad: f.vio_anuncio, heard_from: f.oyo_de ?? null, round: f.ronda ?? null, layer: f.capa ?? null, critiques_received: f.criticas_recibidas ?? 0, contacts: f.contactos ?? 0,
			};
			if (Z) {
				const z = Z.get(d.min_id);
				Object.assign(row, { zone: ZONE[z.zona] ?? z.zona, rare_case: z.raro ?? null, trusts_prosecutor: !!z.confia_mp, internet: !!z.internet, channel: channel(z) });
			}
			return row;
		})
		.sort((a, b) => (a.min_id < b.min_id ? -1 : 1));
	const diffusion = rows
		.filter((r) => r.round !== null)
		.map((r) => ({ round: r.round, from: r.heard_from, to: r.min_id, layer: r.layer }))
		.sort((a, b) => a.round - b.round || (a.to < b.to ? -1 : 1));

	// Índice por segmento (posiciones de fila en decisions.jsonl) y los 40 segmentos fijos de exacto.json.
	const exact = readJSON(exactPath);
	const byDim = {};
	for (const [dim, fn] of Object.entries(SEGMENT_DIMS)) {
		const g = {};
		rows.forEach((r, i) => {
			const v = fn(r);
			if (v === undefined || v === null) return;
			(g[v] ??= []).push(i);
		});
		if (Object.keys(g).length) byDim[dim] = Object.fromEntries(Object.keys(g).sort().map((k) => [k, g[k]]));
	}
	const fixed = {};
	for (const s of exact.segmentos ?? []) {
		const dim = EXACT_DIM[s.dim];
		const list = dim ? byDim[dim]?.[s.valor] : undefined;
		if (!list) throw new Error(`Segment ${s.seg} (${s.dim} = ${s.valor}) has no rows`);
		if (list.length !== s.n) throw new Error(`Segment ${s.seg}: ${list.length} rows, exact.json says ${s.n}`);
		fixed[s.seg] = { dim, value: s.valor, rows: list };
	}
	const index = { format: "run-bundle-index-1", rows: rows.length, dims: byDim, segments: fixed };

	// Chequeos de salud.
	const locked = rows.filter((r) => !r.can_afford);
	const lockBroken = locked.filter((r) => r.intent !== 0).length;
	const medir = existsSync(join(src, `medir-${version.replace(".", "")}.json`)) ? join(src, `medir-${version.replace(".", "")}.json`) : join(src, "medir-10.json");
	const det = existsSync(medir) ? readJSON(medir).pruebas.find((p) => /determinista/.test(p.nombre)) : null;
	const sensPath = join(src, "bolsillo-10000", "sensibilidad.json");
	const sens = existsSync(sensPath) ? readJSON(sensPath).sensibilidad.find((s) => s.variable === "sensibilidad_precio") : null;
	const health = {
		repeatable: det
			? { status: det.pasa ? "pass" : "fail", scope: "Mins work layer rebuilt twice", detail: det.detalle ?? det.nombre, source: rel(medir) }
			: { status: "not_run", scope: "Mins work layer rebuilt twice", detail: "No determinism check in the Mins run.", source: rel(src) },
		price_never_lowers: sens
			? { status: sens.al_reves === 0 ? "pass" : "fail", scope: `formula layer, ${sens.n} Mins: more price sensitivity never raises intention (the Snap answers are not re-asked)`, detail: sens.prueba, source: rel(sensPath), counts: { expected_direction: sens.en_el_sentido_esperado, no_change: sens.sin_cambio, reversed: sens.al_reves } }
			: { status: "not_run", scope: "price sensitivity", detail: "No sensitivity file in the Mins run.", source: rel(src) },
		money_lock: { status: lockBroken === 0 ? "pass" : "fail", scope: `all ${rows.length} rows`, detail: "A Min who cannot afford the price has intent 0.", source: "decisions.jsonl", counts: { cannot_afford: locked.length, broken: lockBroken } },
	};

	// Propuesta y población.
	const camp = readJSON(join(REPO, "experimento/mensajes.json"));
	const m = camp.mensajes.find((x) => x.id === msg) ?? (readJSON(join(MINS, "protocolo.json")).mensajes ?? []).find((x) => x.id === msg);
	if (!m) throw new Error(`Unknown message ${msg}`);
	const message = { id: msg, kind: m.tipo ?? "anuncio", author: m.autor ?? "", text: m.texto ?? m.mensaje ?? "" };
	const proposal = opts.proposal
		? readJSON(resolve(opts.proposal))
		: {
				format: "run-bundle-proposal-1",
				source: "experimento/mensajes.json",
				card: { name: camp.campana.nombre, brief: camp.campana.brief, price_mxn: camp.campana.precioMXN, cta: camp.campana.cta, promise: camp.campana.promesa ?? null },
				messages: [message],
				quotes: [
					{ field: "brief", text: camp.campana.brief },
					{ field: "promise", text: camp.campana.promesa ?? "" },
					{ field: "message", text: message.text },
				].filter((q) => q.text),
				objections: Object.keys(exact.total?.huecos ?? {}).filter((k) => k !== "ninguno").map((k) => ({ id: k, field: "gap" })),
			};
	const count = (fn) => {
		const o = {};
		for (const r of rows) {
			const k = fn(r);
			o[k] = (o[k] ?? 0) + 1;
		}
		return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
	};
	const population = {
		format: "run-bundle-population-1",
		country_pack: pack?.id ?? null,
		mins: rows.length,
		age_weights: { source: rel(pesoPath), groups: peso },
		income_quintile_cuts_mxn: cuts,
		counts: {
			place: count((r) => r.place), position: count((r) => r.position), sector: count((r) => r.sector ?? NO_SECTOR), household_type: count((r) => r.household_type),
			colony: count((r) => r.colony), stratum: count((r) => r.stratum), income_quintile: count((r) => r.income_quintile), ...(Z ? { zone: count((r) => r.zone) } : {}),
		},
		checks_source: existsSync(medir) ? rel(medir) : null,
		checks: existsSync(medir) ? readJSON(medir).pruebas.map((p) => ({ name: p.nombre, pass: p.pasa })) : [],
	};

	// Lecturas y recibos (salida-*.json del informe; recibos desde mins/raw por huella, sin el texto de la petición).
	const files = new Map();
	const reads = [];
	const copies = new Map();
	if (readDir && existsSync(readDir)) {
		for (const f of readdirSync(readDir).filter((f) => /^(salida-[\w-]+|comparacion-[\w-]+|sector-read[\w-]*)\.json$/.test(f)).sort()) {
			const buf = readFileSync(join(readDir, f));
			const name = f.replace(/\.json$/, "");
			files.set(`readings/${f}`, buf);
			copies.set(`readings/${f}`, sha(buf));
			if (name.startsWith("salida-") || name.startsWith("sector-read")) reads.push({ name, file: `readings/${f}`, receipt: null });
		}
		// T08 sector read (sector-read.mjs): its receipt sits next to it as receipt-<name>.json (no request text).
		for (const r of reads.filter((x) => x.name.startsWith("sector-read"))) {
			const rp = join(readDir, `receipt-${r.name}.json`);
			if (!existsSync(rp)) continue;
			files.set(`receipts/${r.name}.json`, readFileSync(rp));
			r.receipt = `receipts/${r.name}.json`;
		}
	}
	for (const fp of opts.receipts ?? []) {
		const raw = readJSON(join(REPO, "mins/raw", `${fp}.json`));
		const cond = raw.etapa?.replace(/^informe-/, "") ?? fp.slice(0, 12);
		const receipt = {
			read: `salida-${cond}`, model: raw.modelo_devuelto ?? raw.cuerpo?.model ?? null, account_label: raw.cuenta_etiqueta ?? null, status: raw.estado_final ?? "unknown",
			fingerprint: raw.huella ?? fp, request_sha256: raw.cuerpo ? sha(JSON.stringify(raw.cuerpo)) : null, response_sha256: typeof raw.texto === "string" ? sha(raw.texto) : null,
			usage: raw.usage ?? null, source: `mins/raw/${fp}.json`,
		};
		files.set(`receipts/salida-${cond}.json`, Buffer.from(jsonText(receipt)));
		const r = reads.find((x) => x.name === `salida-${cond}`);
		if (r) r.receipt = `receipts/salida-${cond}.json`;
	}
	// Sin la respuesta cruda en mins/raw, el recibo sale de comparacion-largo-corto.json: estado y tokens, sin huellas.
	const cmpPath = readDir ? join(readDir, "comparacion-largo-corto.json") : null;
	if (!opts.receipts?.length && cmpPath && existsSync(cmpPath)) {
		for (const [cond, c] of Object.entries(readJSON(cmpPath).condiciones ?? {}).sort()) {
			const r = reads.find((x) => x.name === `salida-${cond}`);
			if (!r) continue;
			const receipt = {
				read: r.name, model: null, account_label: null, status: c.estado ?? "unknown", fingerprint: null, request_sha256: null, response_sha256: null,
				usage: { input_tokens: c.tokens_entrada ?? null, output_tokens: c.tokens_salida ?? null, input_chars: c.caracteres_entrada ?? null, rows: c.filas ?? null },
				source: `${rel(cmpPath)} condiciones.${cond} (raw response not in mins/raw)`,
			};
			files.set(`receipts/${r.name}.json`, Buffer.from(jsonText(receipt)));
			r.receipt = `receipts/${r.name}.json`;
		}
	}
	const exactBuf = readFileSync(exactPath);
	files.set("exact.json", exactBuf);
	copies.set("exact.json", sha(exactBuf));
	files.set("decisions.jsonl", Buffer.from(jsonlText(rows)));
	files.set("diffusion.jsonl", Buffer.from(jsonlText(diffusion)));
	files.set("index/segments.json", Buffer.from(`${JSON.stringify(index)}\n`));
	files.set("population.json", Buffer.from(jsonText(population)));
	files.set("proposal.json", Buffer.from(jsonText(proposal)));
	// Proyecto y propuesta de la ingesta (T09) y la verificación de la lectura: los mismos insumos que vio el lector.
	if (opts.project) {
		const pdir = resolve(opts.project);
		if (!existsSync(pdir)) throw new Error(`Missing project directory: ${pdir}`);
		const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [relative(d, join(d, n)).replaceAll("\\", "/")]));
		for (const f of walk(pdir).sort()) files.set(`project/${f}`, readFileSync(join(pdir, f)));
	}
	if (opts.check) {
		const checkFile = resolve(opts.check);
		if (!existsSync(checkFile)) throw new Error(`Missing check file: ${checkFile}`);
		files.set("readings/sector-check.json", readFileSync(checkFile));
	}

	const protoFiles = ["mins/protocolo.json", rel(rulesPath), "mins/scripts/estado.mjs", "experimento/scripts/protocolo.mjs", "mins/scripts/diez-mil.mjs", "mins/scripts/difusion-10.mjs", "mins/scripts/informe-sector-10.mjs"];
	const protocol = protoFiles
		.filter((f) => existsSync(join(REPO, f)))
		.map((f) => ({ file: f, sha256: sha(readFileSync(join(REPO, f))), commit: git(["log", "-1", "--format=%H", "--", f]) }));
	const roles = rules.roles?.modo === "como_en_mexico" || rules.roles?.lee_sexo ? "como_en_mexico" : "neutral";
	const manifest = {
		format: "run-bundle-1",
		id,
		title: opts.title ?? `${camp.campana.nombre} · ${msg} · ${rows.length.toLocaleString("en-US")} Mins · rules ${version}`,
		created: opts.created ?? git(["log", "-1", "--format=%cI", "--", rel(decPath)]) ?? "unknown",
		rules: { version, file: rel(rulesPath), sha256: sha(readFileSync(rulesPath)) },
		country_pack: { id: pack?.id ?? "none", format: pack?.formato ?? "none", file: packFile ? rel(packFile) : "none", sha256: packFile ? sha(readFileSync(packFile)) : "0".repeat(64) },
		seed: readJSON(join(src, "bolsillo-10000", "manifiesto.json")).semilla ?? 419,
		roles_mode: roles,
		size: rows.length,
		messages: [message],
		mode: opts.mode ?? "full",
		source: { mins_run: rel(join(src, "diez-mil", msg)), exact: rel(exactPath), readings: readDir && existsSync(readDir) ? rel(readDir) : null },
		files: [...files.keys()].sort().map((p) => ({ path: p, bytes: files.get(p).length, sha256: sha(files.get(p)), ...(copies.has(p) ? { source_sha256: copies.get(p) } : {}) })),
		health_checks: health,
		reads,
		protocol,
		segments: Object.keys(byDim),
	};
	const check = schemaValidator();
	if (!check(manifest)) throw new Error(`bundle.json does not match the schema: ${JSON.stringify(check.errors)}`);

	const out = join(runsDir(), id);
	rmSync(out, { recursive: true, force: true });
	for (const [p, buf] of files) {
		mkdirSync(dirname(join(out, p)), { recursive: true });
		writeFileSync(join(out, p), buf);
	}
	writeFileSync(join(out, "bundle.json"), jsonText(manifest));
	return { id, dir: out, manifest };
}

export function verify(id) {
	if (!ID.test(id ?? "")) throw new Error(`Invalid run id: ${id}`);
	const dir = join(runsDir(), id);
	if (!existsSync(join(dir, "bundle.json"))) throw new Error(`Unknown run: ${id} (no ${rel(join(dir, "bundle.json"))})`);
	const manifest = readJSON(join(dir, "bundle.json"));
	const problems = [];
	const check = schemaValidator();
	if (!check(manifest)) problems.push(`schema: ${JSON.stringify(check.errors)}`);
	if (manifest.id !== id) problems.push(`id in bundle.json is ${manifest.id}`);
	const listed = new Set();
	for (const f of manifest.files ?? []) {
		listed.add(f.path);
		const p = join(dir, f.path);
		if (!existsSync(p)) { problems.push(`missing ${f.path}`); continue; }
		const buf = readFileSync(p);
		if (buf.length !== f.bytes) problems.push(`${f.path}: ${buf.length} bytes, manifest says ${f.bytes}`);
		if (sha(buf) !== f.sha256) problems.push(`${f.path}: sha256 differs`);
	}
	const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [relative(dir, join(d, n)).replaceAll("\\", "/")]));
	for (const f of walk(dir)) if (f !== "bundle.json" && !listed.has(f)) problems.push(`unlisted file ${f}`);
	for (const r of manifest.reads ?? []) for (const p of [r.file, r.receipt].filter(Boolean)) if (!listed.has(p)) problems.push(`read ${r.name} points to unlisted ${p}`);
	return { id, files: manifest.files?.length ?? 0, problems };
}

export function diff(a, b) {
	const A = readJSON(join(runsDir(), a, "bundle.json")), B = readJSON(join(runsDir(), b, "bundle.json"));
	const changes = [];
	const cmp = (what, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) changes.push({ what, a: x, b: y }); };
	cmp("rules", A.rules, B.rules);
	cmp("country_pack", A.country_pack, B.country_pack);
	cmp("seed", A.seed, B.seed);
	cmp("roles_mode", A.roles_mode, B.roles_mode);
	cmp("size", A.size, B.size);
	cmp("mode", A.mode, B.mode);
	cmp("messages", A.messages, B.messages);
	const prop = (x) => readJSON(join(runsDir(), x, "proposal.json")).card;
	cmp("proposal", prop(a), prop(b));
	cmp("health_checks", Object.fromEntries(Object.entries(A.health_checks).map(([k, v]) => [k, v.status])), Object.fromEntries(Object.entries(B.health_checks).map(([k, v]) => [k, v.status])));
	const fa = new Map(A.files.map((f) => [f.path, f.sha256])), fb = new Map(B.files.map((f) => [f.path, f.sha256]));
	const files = [...new Set([...fa.keys(), ...fb.keys()])].sort().filter((p) => fa.get(p) !== fb.get(p)).map((p) => ({ path: p, a: fa.get(p) ?? null, b: fb.get(p) ?? null }));
	const pa = new Map(A.protocol.map((p) => [p.file, p.sha256])), pb = new Map(B.protocol.map((p) => [p.file, p.sha256]));
	const protocol = [...new Set([...pa.keys(), ...pb.keys()])].sort().filter((f) => pa.get(f) !== pb.get(f));
	return { a, b, same: !changes.length && !files.length && !protocol.length, changes, protocol, files };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [cmd, ...rest] = process.argv.slice(2);
	const opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
	try {
		if (cmd === "build") {
			const dir = rest[0];
			if (!dir || dir.startsWith("--")) throw new Error("Usage: bundle.mjs build <mins-run-dir> --id <id>");
			const receipts = opt("--receipts")?.split(",").filter(Boolean);
			const { manifest } = build(dir, { id: opt("--id"), message: opt("--message"), exact: opt("--exact"), readings: opt("--readings"), title: opt("--title"), mode: opt("--mode"), created: opt("--created"), receipts, project: opt("--project"), proposal: opt("--proposal"), check: opt("--check") });
			console.log(JSON.stringify({ id: manifest.id, size: manifest.size, files: manifest.files.map((f) => `${f.path} ${f.bytes} ${f.sha256.slice(0, 12)}`), health: Object.fromEntries(Object.entries(manifest.health_checks).map(([k, v]) => [k, v.status])) }, null, 1));
		} else if (cmd === "verify") {
			const r = verify(rest[0]);
			if (r.problems.length) {
				console.error(`${r.id}: ${r.problems.length} problem(s)\n${r.problems.join("\n")}`);
				process.exit(1);
			}
			console.log(`${r.id}: ${r.files} files, every sha256 matches, bundle.json matches the schema`);
		} else if (cmd === "diff") {
			const r = diff(rest[0], rest[1]);
			console.log(JSON.stringify(r, null, 1));
		} else {
			console.error("Usage: bundle.mjs build <mins-run-dir> --id <id> | verify <id> | diff <a> <b>");
			process.exit(2);
		}
	} catch (e) {
		console.error(e.message);
		process.exit(1);
	}
}