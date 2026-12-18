// T20 · /api/report/:id/full: el informe completo de una corrida (estructura fija R·A·S·T·R·O).
// Lee runs/_informe/<id>.json si está al día; si no, lo arma sin red desde las tablas de la corrida.
import { existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import {
	buildFullReport,
	informePath,
	readingStatus,
	read as readSaved,
} from "../../report/full.ts";

const PATH = /^\/api\/report\/([^/]+)\/full$/;
const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

export function runsDir(root: string) {
	return process.env.RASTRO_RUNS_DIR
		? resolve(process.env.RASTRO_RUNS_DIR)
		: join(root, "runs");
}

function send(res: ServerResponse, value: unknown, status = 200) {
	res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	res.end(JSON.stringify(value));
}

export function match(path: string, method: string) {
	return PATH.test(path) && (method === "GET" || method === "HEAD");
}

export function handle({
	res,
	path,
	root,
}: {
	req?: IncomingMessage;
	res: ServerResponse;
	path: string;
	root: string;
}) {
	const [, id = ""] = PATH.exec(path) ?? [];
	if (!ID.test(id)) return send(res, { error: `Unknown run: ${id}` }, 404);
	const dir = runsDir(root);
	const runDir = join(dir, id);
	if (!existsSync(join(runDir, "bundle.json")))
		return send(res, { error: `Unknown run: ${id}` }, 404);
	const saved = informePath(dir, id);
	// Al día = más nuevo que el paquete y que la lectura: una lectura generada después invalida el guardado.
	const sources = [
		join(runDir, "bundle.json"),
		join(dir, "_informe", id, "sector-read.json"),
		join(dir, "_informe", id, "sector-read.receipt.json"),
	].filter((f) => existsSync(f));
	const fresh =
		existsSync(saved) &&
		sources.every((f) => statSync(saved).mtimeMs >= statSync(f).mtimeMs);
	const model = fresh ? readSaved(dir, id) : null;
	// Estado de la lectura pedida desde la app (generating / done / failed), para que el informe lo muestre.
	const job = readingStatus(dir, id);
	const extra = job ? { read_job: { status: job } } : {};
	if (model) return send(res, { ...model, source: "saved", ...extra });
	return send(res, { ...buildFullReport(runDir), source: "live", ...extra });
}
