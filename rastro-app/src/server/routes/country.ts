// T07 · /api/country: el paquete de país ya construido (runs/_country, scripts/country-pack.mjs). Solo lectura, sin red.
// Contrato del cargador de T05 (routes/_loader.ts): el módulo exporta { match, handle }. La página /data y
// /views/country.{js,css} las sirve el shell de T06 (routes/pages.ts).
import type { ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ID = /^[a-z0-9][a-z0-9.-]{0,40}$/;
const APP = fileURLToPath(new URL("../../../", import.meta.url));

type Index = { packs: { id: string; versions: string[] }[] };
type Ctx = { res: ServerResponse; path: string; root?: string };

function send(res: ServerResponse, status: number, body: string | Buffer) {
	res.writeHead(status, {
		"Content-Type": "application/json; charset=utf-8",
		"Content-Length": Buffer.byteLength(body),
	});
	res.end(body);
}
const missing = (res: ServerResponse, what: string) =>
	send(res, 404, JSON.stringify({ error: `Unknown ${what}. See GET /api/country for the packs and rules versions.` }));

export function match(path: string, method = "GET") {
	return (method === "GET" || method === "HEAD") && (path === "/api/country" || path.startsWith("/api/country/"));
}

export async function handle({ res, path, root = APP }: Ctx) {
	const dir = join(root, "runs", "_country");
	const index = await readFile(join(dir, "index.json"));
	if (path === "/api/country" || path === "/api/country/") return send(res, 200, index);
	const m = /^\/api\/country\/([^/]+)\/([^/]+)$/.exec(path);
	if (!m) return missing(res, "country route");
	let pack: string, version: string;
	try {
		pack = decodeURIComponent(m[1] ?? "");
		version = decodeURIComponent(m[2] ?? "");
	} catch {
		return missing(res, "country pack");
	}
	// Solo ids que figuran en el índice: nunca una ruta armada con lo que manda el cliente.
	const p = (JSON.parse(index.toString("utf8")) as Index).packs.find((x) => ID.test(pack) && x.id === pack);
	if (!p) return missing(res, `country pack «${pack}»`);
	if (!ID.test(version) || !p.versions.includes(version)) return missing(res, `rules version «${version}» for ${pack}`);
	send(res, 200, await readFile(join(dir, p.id, version, "population.json")));
}