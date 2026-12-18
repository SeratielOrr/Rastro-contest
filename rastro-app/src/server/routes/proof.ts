import { existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, resolve } from "node:path";

// T12 · /api/proof → evidence/lc2/proof.json (lo arma scripts/proof-pack.mjs desde los archivos guardados de LC-2,
// la escala y report:check). Sin red ni modelo. Si el archivo no existe responde un paquete vacío: la sala dice
// «LC-2 has not run yet». RASTRO_PROOF_FILE cambia el archivo (pruebas con fixtures de nivel A, B y C).
const PATH = /^\/api\/proof$/;
let cache: { file: string; mtime: number; body: string } | undefined;

interface Context {
	res: ServerResponse;
	path: string;
	root: string;
	req?: IncomingMessage;
}

export function proofFile(root: string) {
	return process.env.RASTRO_PROOF_FILE ? resolve(process.env.RASTRO_PROOF_FILE) : join(root, "evidence", "lc2", "proof.json");
}

export const EMPTY = { format: "rastro-proof-1", missing: true, sources: {}, headline: null, lc2: [], lc2_pending: [], report_check: [], scale: null, nimbo: { href: "/story?savant", label: "Nimbo case" } };

export function proofBody(root: string) {
	const file = proofFile(root);
	if (!existsSync(file)) return JSON.stringify(EMPTY);
	const mtime = statSync(file).mtimeMs;
	if (cache?.file === file && cache.mtime === mtime) return cache.body;
	const body = readFileSync(file, "utf8");
	JSON.parse(body);
	cache = { file, mtime, body };
	return body;
}

export function match(path: string, method: string) {
	return PATH.test(path) && (method === "GET" || method === "HEAD");
}

export function handle({ res, root }: Context) {
	let body: string;
	try {
		body = proofBody(root);
	} catch {
		res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
		return res.end(JSON.stringify({ error: "proof.json is not valid JSON: run npm run proof:pack" }));
	}
	res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
	res.end(body);
}