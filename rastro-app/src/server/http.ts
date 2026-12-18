import {
	createServer,
	type IncomingMessage,
	type ServerResponse,
} from "node:http";
import { readFile, realpath } from "node:fs/promises";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CampaignError, campaignPlan } from "../campaign/standard.ts";
import { runCampaign } from "../campaign/run.ts";
import { cityJSON } from "../city/api.ts";
import { isRequest, manual, simulate } from "./data.ts";
import { findRoute } from "./routes/_loader.ts";

const types: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".png": "image/png",
	".webp": "image/webp",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
};

function json(res: ServerResponse, value: unknown, status = 200) {
	const body = JSON.stringify(value);
	res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	res.end(body);
}

function asset(root: string, path: string) {
	const web = join(root, "web");
	if (path === "/campaign-example.json")
		return join(root, "spec", "campaign", "example.json");
	if (path === "/campaign-demo.json") return join(web, "campaign-demo.json");
	if (path === "/mx-indicadores-lugar.json")
		return join(web, "mx-indicadores-lugar.json");
	const resources = resolve(root, "../Rastro-Parque-Central/recursos");
	if (path === "/") return join(web, "index.html");
	if (path === "/ciudad") return join(web, "city.html");
	if (
		/^\/(?:index\.html|evidence\.json|[\w-]+\.(?:js|css|png|svg)|art\/[\w-]+\.(?:png|webp|svg))$/.test(
			path,
		)
	)
		return join(web, path.slice(1));
	if (/^\/sprites\/[\w-]+\/[\w-]+\.svg$/.test(path))
		return join(resources, path.slice(1));
	if (/^\/fonts\/[\w-]+\.woff2$/.test(path))
		return join(resources, "fuentes", path.slice(7));
	return undefined;
}

async function serveFile(root: string, path: string, res: ServerResponse) {
	const file = asset(root, path);
	if (file) {
		try {
			// Excluir enlaces a archivos o directorios fuera del paquete.
			if (relative(file, await realpath(file)) === "") {
				const data = await readFile(file);
				res.writeHead(200, {
					"Content-Type": types[extname(file)] ?? "application/octet-stream",
					"Content-Length": data.length,
				});
				res.end(data);
				return;
			}
		} catch {
			// El cliente no necesita conocer la estructura local de carpetas.
		}
	}
	json(res, { error: "Recurso no encontrado." }, 404);
}

async function run(req: IncomingMessage, res: ServerResponse, path: string) {
	const maxBytes = path === "/api/run" ? 8192 : 65536;
	if (
		!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
			req.headers["content-type"] ?? "",
		)
	) {
		return json(res, { error: "Se requiere JSON en UTF-8." }, 415);
	}
	const tooLarge = () => {
		res.setHeader("Connection", "close");
		json(res, { error: "Solicitud demasiado grande." }, 413);
	};
	if (Number(req.headers["content-length"]) > maxBytes) return tooLarge();
	let size = 0;
	const chunks: Buffer[] = [];
	for await (const chunk of req.iterator({ destroyOnReturn: false })) {
		size += chunk.length;
		if (size > maxBytes) return tooLarge();
		chunks.push(chunk);
	}
	let input: unknown;
	try {
		input = JSON.parse(
			new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
		);
	} catch {
		return json(res, { error: "JSON inválido." }, 400);
	}
	if (path !== "/api/run") {
		try {
			const plan = campaignPlan(input);
			return json(
				res,
				path === "/api/campaign/plan" ? plan : runCampaign(plan.campaign),
			);
		} catch (error) {
			if (error instanceof CampaignError)
				return json(res, { error: error.message }, 400);
			throw error;
		}
	}
	if (!isRequest(input)) {
		return json(
			res,
			{
				error:
					"Revisa la semilla, los dos titulares (1 a 180 caracteres), la población y los puentes.",
			},
			400,
		);
	}
	json(res, simulate(input));
}

function local(req: IncomingMessage) {
	const host = req.headers.host;
	const port = req.socket.localPort;
	const suffix = port === 80 ? "" : `:${port}`;
	return (
		(host === `127.0.0.1${suffix}` || host === `localhost${suffix}`) &&
		(!req.headers.origin || req.headers.origin === `http://${host}`) &&
		(!req.headers["sec-fetch-site"] ||
			["same-origin", "none"].includes(req.headers["sec-fetch-site"]))
	);
}

async function handle(root: string, req: IncomingMessage, res: ServerResponse) {
	res.setHeader("Cache-Control", "no-store");
	res.setHeader("X-Content-Type-Options", "nosniff");
	res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
	res.setHeader(
		"Content-Security-Policy",
		"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
	);
	if (!local(req))
		return json(res, { error: "Solo se acepta el origen local." }, 403);
	const path = req.url?.split("?", 1)[0] ?? "";
	// La raíz abre la sala de inicio; la Historia de Nimbo sigue en /story.
	if (path === "/") {
		const query = req.url?.split("?", 2)[1];
		res.writeHead(302, { Location: "/start" + (query ? `?${query}` : "") });
		return res.end();
	}
	// Las rutas de src/server/routes/ deciden sus propios métodos (T09: POST en /api/intake/* y /api/model*).
	const route = await findRoute(path, req.method ?? "");
	if (route)
		return route.handle({
			req,
			res,
			path,
			query: new URLSearchParams(req.url?.split("?", 2)[1] ?? ""),
			root,
		});
	const post = ["/api/run", "/api/campaign", "/api/campaign/plan"].includes(
		path,
	);
	const methods = post ? ["POST"] : ["GET", "HEAD"];
	if (!methods.includes(req.method ?? "")) {
		res.setHeader("Allow", methods.join(", "));
		return json(res, { error: "Método no permitido." }, 405);
	}
	if (post) return run(req, res, path);
	// Rutas de src/server/routes/: cada módulo exporta { match, handle } (docs/RUN-BUNDLE.md); se buscan arriba.
	if (path === "/api/mesa") return json(res, manual());
	if (path === "/api/demo") return json(res, simulate());
	if (path === "/api/city" || path.startsWith("/api/city/"))
		return cityJSON(res, path, req.url?.split("?", 2)[1] ?? "");
	return serveFile(root, path, res);
}

export function createApp(
	root = fileURLToPath(new URL("../../", import.meta.url)),
) {
	return createServer(
		{ requestTimeout: 15000, headersTimeout: 10000 },
		(req, res) => {
			handle(root, req, res).catch((error: unknown) => {
				if (req.destroyed && !req.complete) return;
				console.error("Rastro · error local", error);
				if (!res.headersSent)
					json(res, { error: "No se pudo completar la solicitud." }, 500);
				else res.destroy();
			});
		},
	);
}
