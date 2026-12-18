import type { IncomingMessage, ServerResponse } from "node:http";
import { type Transport, testConnection } from "../../intake/client.ts";
import {
	type ModelStore,
	SettingsError,
	sessionStore,
} from "../../intake/models.ts";
import type { RouteContext } from "./_loader.ts";
import {
	methodIs,
	RouteError,
	readJSON,
	send,
} from "../../intake/http-common.ts";

// /api/model        GET  → ajustes de ambos roles (sin llaves; solo hasKey)
// /api/model        POST {role, baseUrl?, model?, contextTokens?, key?, envName?, clearKey?}
// /api/model/test   POST {role} → una llamada mínima
// /api/model/reset  POST {role}
export function modelRoutes(
	store: ModelStore,
	opts: { transport?: Transport } = {},
) {
	return async (
		req: IncomingMessage,
		res: ServerResponse,
		path: string,
	): Promise<boolean> => {
		if (path !== "/api/model" && !path.startsWith("/api/model/")) return false;
		try {
			if (path === "/api/model") {
				if (!methodIs(req, res, ["GET", "POST"])) return true;
				if (req.method === "GET") {
					send(res, store.view());
					return true;
				}
				const body = await readJSON(req, 8192);
				const role = store.role(body.role);
				send(res, { role, settings: store.update(role, body) });
				return true;
			}
			if (path === "/api/model/test" || path === "/api/model/reset") {
				if (!methodIs(req, res, ["POST"])) return true;
				const body = await readJSON(req, 1024);
				const role = store.role(body.role);
				if (path === "/api/model/reset") {
					store.reset(role);
					send(res, store.view());
					return true;
				}
				const s = store.settings(role);
				const key = store.key(role);
				if (!key) {
					send(res, {
						ok: false,
						message:
							s.keySource === "env"
								? `The environment variable ${s.envName} is empty or not set.`
								: "No key: type one or name an environment variable.",
					});
					return true;
				}
				send(
					res,
					await testConnection({
						baseUrl: s.baseUrl,
						key,
						model: s.model,
						transport: opts.transport,
					}),
				);
				return true;
			}
			throw new RouteError("Not found.", 404);
		} catch (e) {
			if (e instanceof SettingsError) {
				send(res, { error: e.message }, 400);
				return true;
			}
			if (e instanceof RouteError) {
				send(res, { error: e.message }, e.status);
				return true;
			}
			throw e;
		}
	};
}

// Contrato del cargador de rutas (_loader.ts): { match, handle }.
export function match(path: string) {
	return path === "/api/model" || path.startsWith("/api/model/");
}
let mounted: ReturnType<typeof modelRoutes> | undefined;
export async function handle(ctx: RouteContext) {
	mounted ??= modelRoutes(sessionStore());
	await mounted(ctx.req, ctx.res, ctx.path);
}
