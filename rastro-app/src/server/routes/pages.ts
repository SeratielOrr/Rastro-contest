// Páginas del shell (T06): salas nuevas, alias de las lentes y archivos de idioma y vistas.
// Contrato del cargador de rutas (T05, routes/_loader.ts): el módulo exporta { match, handle } y
// handle recibe el RouteContext { req, res, path, query, root }.
// No cambia lo que sirve "/" (lo cambia I1 después de G2).
import type { ServerResponse } from "node:http";
import { readFile, realpath } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../../../web/", import.meta.url));

const types: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
};

// Salas nuevas: una sola página que carga la barra y luego web/views/<name>.js.
export const ROOMS = ["/start", "/project", "/data", "/report", "/report/full", "/proof"];
// Alias de las dos lentes de la ciudad. "/" y "/ciudad" siguen igual en http.ts.
export const ALIASES: Record<string, string> = {
	"/story": "index.html",
	"/city": "city.html",
};

// Idioma fijado por el entorno para las pruebas: RASTRO_LANG=es o en.
export function pinnedLanguage(env = process.env) {
	const lang = env.RASTRO_LANG;
	return lang === "es" || lang === "en" ? lang : null;
}

function file(path: string) {
	if (ROOMS.includes(path)) return join(web, "shell.html");
	const alias = ALIASES[path];
	if (alias) return join(web, alias);
	if (/^\/i18n\/[\w-]+\.json$/.test(path)) return join(web, path.slice(1));
	if (/^\/views\/[\w-]+\.(?:js|css)$/.test(path)) return join(web, path.slice(1));
	return undefined;
}

export function match(path: string, method = "GET") {
	return (method === "GET" || method === "HEAD") && (path === "/i18n/config.json" || file(path) !== undefined);
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer) {
	res.writeHead(status, {
		"Content-Type": type,
		"Content-Length": Buffer.byteLength(body),
	});
	res.end(body);
}

export async function handle({ res, path }: { res: ServerResponse; path: string }) {
	if (path === "/i18n/config.json") {
		const lang = pinnedLanguage();
		return send(
			res,
			200,
			types[".json"] as string,
			JSON.stringify({ default: "en", pinned: lang !== null, lang: lang ?? "en" }),
		);
	}
	const target = file(path);
	if (target) {
		try {
			// Igual que http.ts: nada de enlaces que salgan de web/.
			if (relative(target, await realpath(target)) === "") {
				const data = await readFile(target);
				return send(res, 200, types[extname(target)] ?? "application/octet-stream", data);
			}
		} catch {
			// Una vista que aún no existe responde 404; el shell muestra el aviso provisional.
		}
	}
	send(res, 404, types[".json"] as string, JSON.stringify({ error: "Not found." }));
}