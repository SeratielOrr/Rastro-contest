import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { userRunsDir } from "../../intake/files.ts";
import { methodIs, readJSON, RouteError, send } from "../../intake/http-common.ts";
import type { RouteContext } from "./_loader.ts";

// Estado del recorrido de seis pasos de /start (T10) en runs/user/<id>/start.json.
// GET /api/start dice que la sala puede guardar; GET/POST /api/start/<id> lee y guarda.
const MAX_STATE = 64 * 1024;
const idOf = (path: string) => /^\/api\/start\/([\w-]{1,64})$/.exec(path)?.[1];

export function match(path: string, method: string) {
	if (path === "/api/start") return method === "GET" || method === "HEAD";
	return Boolean(idOf(path)) && ["GET", "HEAD", "POST"].includes(method);
}

export async function handle({ req, res, path, root }: RouteContext) {
	try {
		if (path === "/api/start") return send(res, { ok: true });
		const id = idOf(path);
		if (!id) throw new RouteError("Invalid session id.", 400);
		if (!methodIs(req, res, ["GET", "HEAD", "POST"])) return;
		const dir = join(userRunsDir(root), id);
		const file = join(dir, "start.json");
		if (req.method === "POST") {
			const state = await readJSON(req, MAX_STATE);
			await mkdir(dir, { recursive: true });
			await writeFile(file, JSON.stringify(state, null, 1));
			return send(res, { saved: true, id });
		}
		let text: string;
		try {
			text = await readFile(file, "utf8");
		} catch {
			throw new RouteError("No saved state for this session.", 404);
		}
		send(res, JSON.parse(text));
	} catch (e) {
		if (e instanceof RouteError) return send(res, { error: e.message }, e.status);
		throw e;
	}
}
