import { mkdtempSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { methodIs, RouteError, readJSON, send } from "../../intake/http-common.ts";
import { createJobManager, JobError, type JobManager, type JobRequest, type ManagerOptions } from "../../jobs/manager.ts";

// T13 · /api/jobs: simulación desde la app (docs/SIMULATE.md). Un trabajo a la vez.
//   GET  /api/jobs                 → { current, history }
//   POST /api/jobs/estimate        JobRequest → estimación (sin llamadas)
//   POST /api/jobs                 JobRequest → 202 Job (409 si hay uno corriendo)
//   GET  /api/jobs/:id             → Job
//   POST /api/jobs/:id/cancel      → Job
//   POST /api/jobs/:id/resume      {cap?, key?} → Job
// Módulo { match, handle } del cargador de T05. Los POST llegan cuando http.ts deja pasar POST a las rutas (propuesta T13-1).
const JOB = /^\/api\/jobs\/(job-[a-z0-9]{1,16})(?:\/(cancel|resume))?$/;

export function jobRoutes(manager: JobManager) {
	return async (req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> => {
		if (path !== "/api/jobs" && !path.startsWith("/api/jobs/")) return false;
		try {
			if (path === "/api/jobs") {
				if (!methodIs(req, res, ["GET", "POST"])) return true;
				if (req.method === "GET") {
					send(res, manager.list());
					return true;
				}
				const body = (await readJSON(req, 16384)) as unknown as JobRequest;
				send(res, manager.start(body), 202);
				return true;
			}
			if (path === "/api/jobs/estimate") {
				if (!methodIs(req, res, ["POST"])) return true;
				send(res, await manager.estimate((await readJSON(req, 16384)) as unknown as JobRequest));
				return true;
			}
			const m = JOB.exec(path);
			if (!m) throw new RouteError("Not found.", 404);
			const [, id = "", action] = m;
			if (!action) {
				if (!methodIs(req, res, ["GET"])) return true;
				send(res, manager.get(id));
				return true;
			}
			if (!methodIs(req, res, ["POST"])) return true;
			if (action === "cancel") send(res, manager.cancel(id));
			else {
				const body = req.headers["content-length"] && req.headers["content-length"] !== "0" ? await readJSON(req, 4096) : {};
				send(res, manager.resume(id, body as { cap?: number; key?: string }));
			}
			return true;
		} catch (e) {
			if (e instanceof JobError || e instanceof RouteError) {
				send(res, { error: e.message }, e.status);
				return true;
			}
			throw e;
		}
	};
}

// Instancia única del servidor (se crea la primera vez que llega una petición: reanuda un trabajo interrumpido).
let shared: { manager: JobManager; handle: ReturnType<typeof jobRoutes> } | undefined;
export function jobsRoom(opts: ManagerOptions = {}) {
	const manager = createJobManager(opts);
	return { manager, handle: jobRoutes(manager) };
}

export function match(path: string) {
	return path === "/api/jobs" || path.startsWith("/api/jobs/");
}

// Bajo node --test (o RASTRO_JOBS_DECIDER=fixture) el servidor usa el decisor de prueba y guarda el estado de los trabajos en
// una carpeta temporal: una prueba nunca llama a la red ni reanuda trabajos de otra sesión.
export function testProvider(env: NodeJS.ProcessEnv = process.env) {
	return env.RASTRO_JOBS_DECIDER === "fixture" || (env.RASTRO_JOBS_DECIDER !== "live" && !!env.NODE_TEST_CONTEXT);
}
export async function handle({ req, res, path }: { req: IncomingMessage; res: ServerResponse; path: string }) {
	shared ??= testProvider() ? jobsRoom({ fixtureDefault: true, allowFixture: true, removeBundlesOnExit: true, stateDir: mkdtempSync(join(tmpdir(), "rastro-jobs-")) }) : jobsRoom();
	await shared.handle(req, res, path);
}