import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { type RouteContext, sendJSON } from "./_loader.ts";
import { storyFor } from "../../runs/story.ts";

// T05 · /api/runs: lee las corridas empaquetadas en runs/<id>/ (contrato run-bundle-1).
// Solo lectura: no simula ni llama a modelos.
const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const NAME = /^[\w-]{1,64}$/;
const MIN = /^MIN-\d{4}-\d{5}$/;
const LIMIT = 100;
const MAX_LIMIT = 1000;

class NotFound extends Error {}
class BadRequest extends Error {}

type Row = Record<string, unknown> & { min_id: string };
type Event = {
	round: number;
	from: string | null;
	to: string;
	layer: string | null;
};
interface Manifest {
	id: string;
	title: string;
	created: string;
	rules: { version: string };
	country_pack: { id: string };
	size: number;
	mode: string;
	roles_mode: string;
	messages: { id: string }[];
	files: { path: string; sha256: string }[];
	reads: { name: string; file: string; receipt: string | null }[];
}
interface Index {
	dims: Record<string, Record<string, number[]>>;
	segments: Record<string, { dim: string; value: string; rows: number[] }>;
}
interface Loaded {
	key: string;
	rows: Row[];
	byId: Map<string, number>;
	events: Event[];
	index: Index;
}

export function runsDir(root: string) {
	return process.env.RASTRO_RUNS_DIR
		? resolve(process.env.RASTRO_RUNS_DIR)
		: join(root, "runs");
}

const readJSON = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const lines = (p: string) =>
	readFileSync(p, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));

function manifest(dir: string, id: string): Manifest {
	if (!ID.test(id)) throw new NotFound(`Unknown run: ${id}`);
	const file = join(dir, id, "bundle.json");
	if (!existsSync(file)) throw new NotFound(`Unknown run: ${id}`);
	return readJSON(file);
}

// Las filas de 10,000 Mins ocupan unos 16 MB: se leen una vez por corrida y
// se vuelven a leer solo si cambia el sha256 de decisions.jsonl.
const loaded = new Map<string, Loaded>();
function load(dir: string, m: Manifest): Loaded {
	const key = m.files.map((f) => f.sha256).join("");
	const at = `${dir}|${m.id}`;
	const hit = loaded.get(at);
	if (hit?.key === key) return hit;
	const rows = lines(join(dir, m.id, "decisions.jsonl")) as Row[];
	const out = {
		key,
		rows,
		byId: new Map(rows.map((r, i) => [r.min_id, i])),
		events: lines(join(dir, m.id, "diffusion.jsonl")) as Event[],
		index: readJSON(join(dir, m.id, "index", "segments.json")) as Index,
	};
	loaded.set(at, out);
	return out;
}

export function listRuns(dir: string) {
	if (!existsSync(dir)) return { runs: [] };
	const runs = readdirSync(dir)
		.filter(
			(n) =>
				ID.test(n) &&
				statSync(join(dir, n)).isDirectory() &&
				existsSync(join(dir, n, "bundle.json")),
		)
		.sort()
		.map((id) => {
			const m = manifest(dir, id);
			return {
				id: m.id,
				title: m.title,
				created: m.created,
				rules: m.rules.version,
				country_pack: m.country_pack.id,
				size: m.size,
				mode: m.mode,
				roles_mode: m.roles_mode,
				messages: m.messages.map((x) => x.id),
			};
		});
	return { runs };
}

function rowsOf(l: Loaded, segment: string | null) {
	if (!segment) return null;
	const fixed = l.index.segments[segment];
	if (fixed) return fixed.rows;
	const cut = segment.indexOf(":");
	if (cut > 0) {
		const list = l.index.dims[segment.slice(0, cut)]?.[segment.slice(cut + 1)];
		if (list) return list;
	}
	throw new BadRequest(
		`Unknown segment: ${segment}. Use a fixed id (S01) or dimension:value (place:rural).`,
	);
}

export function decisions(dir: string, id: string, q: URLSearchParams) {
	const m = manifest(dir, id);
	const l = load(dir, m);
	const segment = q.get("segment") || null;
	const raw = q.get("limit");
	if (raw !== null && !/^\d{1,4}$/.test(raw))
		throw new BadRequest(`limit must be an integer from 1 to ${MAX_LIMIT}`);
	const limit = raw === null ? LIMIT : Number(raw);
	if (limit < 1 || limit > MAX_LIMIT)
		throw new BadRequest(`limit must be an integer from 1 to ${MAX_LIMIT}`);
	const after = q.get("min") || null;
	if (after !== null && !MIN.test(after))
		throw new BadRequest("min must be a Min id such as MIN-0419-00001");
	const all = rowsOf(l, segment) ?? l.rows.map((_, i) => i);
	// Las filas están ordenadas por min_id: «min» es el cursor, la página empieza después de él.
	let from = 0;
	if (after) {
		let lo = 0;
		let hi = all.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if ((l.rows[all[mid] as number] as Row).min_id <= after) lo = mid + 1;
			else hi = mid;
		}
		from = lo;
	}
	const page = all.slice(from, from + limit).map((i) => l.rows[i] as Row);
	const more = from + limit < all.length;
	return {
		run: m.id,
		segment,
		total: all.length,
		limit,
		rows: page,
		next: more ? (page.at(-1)?.min_id ?? null) : null,
	};
}

export function minCard(dir: string, id: string, minId: string) {
	const m = manifest(dir, id);
	const l = load(dir, m);
	const i = l.byId.get(minId);
	if (i === undefined) throw new NotFound(`Unknown Min in run ${id}: ${minId}`);
	const segments = Object.entries(l.index.segments)
		.filter(([, s]) => s.rows.includes(i))
		.map(([k]) => k);
	return {
		run: m.id,
		min: l.rows[i] as Row,
		segments,
		received: l.events.find((e) => e.to === minId) ?? null,
		sent: l.events.filter((e) => e.from === minId),
	};
}

export function receipts(dir: string, id: string) {
	const m = manifest(dir, id);
	return {
		run: m.id,
		receipts: m.reads
			.filter((r) => r.receipt)
			.map((r) => readJSON(join(dir, id, r.receipt as string))),
	};
}

function file(ctx: RouteContext, dir: string, id: string, path: string) {
	const m = manifest(dir, id);
	const entry = m.files.find((f) => f.path === path);
	if (!entry) throw new NotFound(`Run ${id} has no ${path}`);
	const data = readFileSync(join(dir, id, path));
	// El ETag es el sha256 del manifiesto: el cliente puede comprobar lo que recibe.
	if (createHash("sha256").update(data).digest("hex") !== entry.sha256)
		throw new Error(`${id}/${path} does not match bundle.json`);
	ctx.res.writeHead(200, {
		"Content-Type": "application/json; charset=utf-8",
		"Content-Length": data.length,
		ETag: `"${entry.sha256}"`,
	});
	ctx.res.end(data);
}

const PATTERN =
	/^\/api\/runs(?:\/([^/]+)(?:\/(exact|decisions|receipts|min|readings|story|project)(?:\/([^/]+))?)?)?\/?$/;

export function match(path: string, method: string) {
	return (
		(method === "GET" || method === "HEAD") &&
		(path === "/api/runs" || path.startsWith("/api/runs/"))
	);
}

export function handle(ctx: RouteContext) {
	const dir = runsDir(ctx.root);
	try {
		const m = PATTERN.exec(ctx.path);
		if (!m) throw new NotFound(`Unknown route: ${ctx.path}`);
		const [, id, op, arg] = m;
		if (!id) return sendJSON(ctx.res, listRuns(dir));
		if (!op) return sendJSON(ctx.res, manifest(dir, id));
		if (arg !== undefined && op !== "min" && op !== "readings")
			throw new NotFound(`Unknown route: ${ctx.path}`);
		switch (op) {
			case "story": {
				const story = storyFor(dir, id);
				if (!story) throw new NotFound(`Unknown run: ${id}`);
				return sendJSON(ctx.res, story);
			}
			case "exact":
				return file(ctx, dir, id, "exact.json");
			case "project": {
				// El proyecto que viaja dentro del bundle, para abrir una cita del informe en su línea.
				if (!ID.test(id)) throw new NotFound(`Unknown run: ${id}`);
				const base = resolve(dir, id, "project");
				const rel = ctx.query.get("file") ?? "";
				const target = resolve(base, rel);
				if (!rel || (target !== base && !target.startsWith(base + sep)))
					throw new BadRequest("file must name a project file inside the run");
				if (!existsSync(target) || !statSync(target).isFile())
					throw new NotFound(`No project file ${rel} in ${id}`);
				const n = Number(ctx.query.get("line"));
				return sendJSON(ctx.res, {
					id,
					file: rel.replaceAll("\\", "/"),
					line: Number.isInteger(n) && n > 0 ? n : 1,
					text: readFileSync(target, "utf8"),
				});
			}
			case "decisions":
				return sendJSON(ctx.res, decisions(dir, id, ctx.query));
			case "receipts":
				return sendJSON(ctx.res, receipts(dir, id));
			case "min":
				if (!arg)
					throw new NotFound("Missing Min id: /api/runs/<id>/min/<minId>");
				return sendJSON(ctx.res, minCard(dir, id, decodeURIComponent(arg)));
			default: {
				if (!arg || !NAME.test(arg))
					throw new NotFound(
						"Missing reading name: /api/runs/<id>/readings/<name>",
					);
				const r = manifest(dir, id).reads.find((x) => x.name === arg);
				const path = r?.file ?? `readings/${arg}.json`;
				return file(ctx, dir, id, path);
			}
		}
	} catch (error) {
		if (error instanceof NotFound)
			return sendJSON(ctx.res, { error: error.message }, 404);
		if (error instanceof BadRequest)
			return sendJSON(ctx.res, { error: error.message }, 400);
		throw error;
	}
}
