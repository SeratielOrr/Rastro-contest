import { existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { READING, room, STATS } from "../../report/room.ts";

// T08 · /api/report/:id → modelo de la sala del informe (tablas exactas, intervalos, lectura verificada).
// /api/report/:id/claims → solo la verificación. Sin red ni modelo; lee runs/<id>/ (contrato run-bundle-1 de T05).
// Módulo { match, handle } para el cargador de rutas de T05; no importa nada de él para no depender del orden de merge.
const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const PATH = /^\/api\/report\/([^/]+)(\/claims)?$/;
const cache = new Map<string, { key: string; value: ReturnType<typeof room> }>();

interface Context {
	res: ServerResponse;
	path: string;
	root: string;
	req?: IncomingMessage;
}

function send(res: ServerResponse, value: unknown, status = 200) {
	res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	res.end(JSON.stringify(value));
}

export function runsDir(root: string) {
	return process.env.RASTRO_RUNS_DIR ? resolve(process.env.RASTRO_RUNS_DIR) : join(root, "runs");
}

const stamp = (dir: string) =>
	["bundle.json", READING, STATS]
		.map((f) => join(dir, f))
		.map((f) => (existsSync(f) ? statSync(f).mtimeMs : 0))
		.join("|");

export function reportFor(root: string, id: string) {
	if (!ID.test(id)) return null;
	const dir = join(runsDir(root), id);
	if (!existsSync(join(dir, "bundle.json"))) return null;
	const key = stamp(dir);
	const hit = cache.get(dir);
	if (hit?.key === key) return hit.value;
	const value = room(dir);
	cache.set(dir, { key, value });
	return value;
}

export function match(path: string, method: string) {
	return PATH.test(path) && (method === "GET" || method === "HEAD");
}

export function handle({ res, path, root }: Context) {
	const [, id = "", claims] = PATH.exec(path) ?? [];
	const value = reportFor(root, id);
	if (!value) return send(res, { error: `Unknown run: ${id}` }, 404);
	if (claims) return send(res, { run: value.run, reading: value.reading, reading_note: value.reading_note });
	return send(res, value);
}