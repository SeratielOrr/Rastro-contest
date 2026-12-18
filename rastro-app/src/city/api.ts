import type { ServerResponse } from "node:http";
import {
	placeOf,
	roleOf,
	block,
	CASES,
	exportCase,
	find,
	isCase,
	loadCase,
	profile,
	routeEvidence,
	routes,
	scopeOf,
	summary,
	tally,
	thread,
	type Level,
} from "./store.ts";
import { BundleCaseError, bundleRequest } from "./bundle-case.ts";

// C07 · Operaciones locales de la ciudad. Todas leen el registro ya simulado:
// navegar, buscar, filtrar y cambiar de cámara no simulan ni consultan modelos.
export const LOCAL_OPERATIONS = [
	"cases",
	"summary",
	"tally",
	"block",
	"min",
	"search",
	"thread",
	"routes",
	"route",
	"export",
] as const;
// Operaciones que generarían perspectivas interpretativas. La ciudad no las
// expone: siguen siendo manuales, fuera de la aplicación, y las decide Alan.
export const PERSPECTIVE_OPERATIONS = [] as const;

export class CityRequestError extends Error {}

const LEVELS = new Set(["barrio", "manzana", "edificio"]);

function int(
	q: URLSearchParams,
	key: string,
	min: number,
	max: number,
	def?: number,
) {
	const raw = q.get(key);
	if (raw === null) {
		if (def === undefined) throw new CityRequestError(`Falta ${key}`);
		return def;
	}
	const n = Number(raw);
	if (!/^\d+$/.test(raw) || n < min || n > max)
		throw new CityRequestError(`Revisa ${key}`);
	return n;
}

export function cityRequest(path: string, q: URLSearchParams) {
	const m = /^\/api\/city(?:\/([\w-]+)(?:\/([\w-]+))?)?\/?$/.exec(path);
	if (!m) throw new CityRequestError("Ruta desconocida");
	const [, key, op] = m;
	if (!key) return { cases: CASES };
	// T11 · «run»: la ciudad leída de un run bundle (/api/city/run/<op>?run=<id>).
	if (key === "run")
		try {
			return bundleRequest(op, q);
		} catch (error) {
			if (error instanceof BundleCaseError) throw new CityRequestError(error.message);
			throw error;
		}
	if (!isCase(key)) throw new CityRequestError("Caso desconocido");
	// Lo que no depende del caso se revisa antes de construirlo: el de 10,000
	// tarda segundos y ocupa cerca de 200 MB.
	const arm = q.get("arm") ?? "B";
	if (arm !== "A" && arm !== "B")
		throw new CityRequestError("Variante desconocida");
	const level = (q.get("level") ?? "barrio") as Level;
	if (!LEVELS.has(level)) throw new CityRequestError("Nivel desconocido");
	const page = int(q, "page", 0, 100000, 0);
	const size = int(q, "size", 1, 200, 50);
	int(q, "day", 1, 1_000_000, 1);
	const seq = q.has("seq") ? int(q, "seq", 1, 1_000_000) : undefined;
	const c = loadCase(key);
	const day = int(q, "day", 1, c.days, c.days);
	const cut = { day, seq };
	const segment = q.get("segment") || undefined;
	if (segment && !c.groups.some((g) => g.id === segment))
		throw new CityRequestError("Segmento desconocido");
	const place = q.get("place") || undefined;
	if (place && !c.people.some((p) => placeOf(p) === place))
		throw new CityRequestError("Lugar desconocido en este caso");
	const role = q.get("role") || undefined;
	if (role && !c.people.some((p) => roleOf(p) === role))
		throw new CityRequestError("Papel desconocido en este caso");
	// Un ámbito o una manzana sin gente responde con error, no con ceros.
	const inside = <T extends { from: number }>(scope: T) => {
		if (scope.from >= c.order.length)
			throw new CityRequestError("Fuera del caso");
		return scope;
	};
	const head = { version: c.version, case: key, arm, day };
	switch (op ?? "summary") {
		case "summary":
			return { ...head, ...summary(c, arm, cut, { segment, place, role }) };
		case "tally": {
			const scope = q.get("scope") ?? "ciudad";
			if (scope !== "ciudad" && !LEVELS.has(scope))
				throw new CityRequestError("Ámbito desconocido");
			const index = int(q, "index", 0, 9999, 0);
			return {
				...head,
				...tally(
					c,
					arm,
					cut,
					level,
					inside(scopeOf(scope as "ciudad" | Level, index)),
					{ segment, place, role },
				),
			};
		}
		case "block":
			return {
				...head,
				...block(
					c,
					arm,
					cut,
					inside(scopeOf("manzana", int(q, "index", 0, 99))).from / 100,
				),
			};
		case "min": {
			const id = q.get("id") ?? "";
			const result = profile(c, arm, cut, id);
			if (!result) throw new CityRequestError("Min desconocido");
			return { ...head, ...result };
		}
		case "search":
			return { ...head, results: find(c, q.get("q") ?? "") };
		case "thread": {
			const result = thread(c, arm, cut, q.get("id") ?? "", page, size);
			if (!result) throw new CityRequestError("Hilo desconocido");
			return { ...head, ...result };
		}
		case "routes": {
			const scope = q.get("scope") ?? "ciudad";
			if (scope !== "ciudad" && !LEVELS.has(scope))
				throw new CityRequestError("Ámbito desconocido");
			const index = int(q, "index", 0, 9999, 0);
			return {
				...head,
				level,
				routes: routes(
					c,
					arm,
					cut,
					level,
					inside(scopeOf(scope as "ciudad" | Level, index)),
					{
						thread: q.get("thread") || undefined,
						segment,
						place,
						role,
					},
				),
			};
		}
		case "route":
			return {
				...head,
				...routeEvidence(
					c,
					arm,
					cut,
					level,
					int(q, "from", 0, 9999),
					int(q, "to", 0, 9999),
					page,
					size,
				),
			};
		case "export":
			return exportCase(c);
		default:
			throw new CityRequestError("Operación desconocida");
	}
}

export function cityJSON(res: ServerResponse, path: string, query: string) {
	let body: string,
		status = 200;
	try {
		body = JSON.stringify(cityRequest(path, new URLSearchParams(query)));
	} catch (error) {
		if (!(error instanceof CityRequestError)) throw error;
		status = 400;
		body = JSON.stringify({ error: error.message });
	}
	res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	res.end(body);
}
