#!/usr/bin/env node
// rights-check.mjs (T04): falla si un archivo de las carpetas de recursos o de datos no tiene fila en docs/contest/rights.json,
// o si una fila tiene campos vacíos o un estado desconocido.
// Uso, desde la raíz del repo:  node scripts/contest/rights-check.mjs [--ref <rama|commit>] [--self-test]
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const ref = args.includes("--ref") ? args[args.indexOf("--ref") + 1] : null;
const CAMPOS = ["id", "kind", "paths", "origin", "licence", "proof", "redistribute", "status", "appears", "default"];

export const globARegex = (g) =>
	new RegExp(
		"^" +
			g
				.replace(/[.+^${}()|[\]\\]/g, "\\$&")
				.replace(/\*\*\//g, "\u0000")
				.replace(/\*\*/g, "\u0001")
				.replace(/\*/g, "[^/]*")
				.replace(/\u0000/g, "(?:.*/)?")
				.replace(/\u0001/g, ".*") +
			"$",
	);
const raizARegex = (r) => (r.endsWith("/") ? globARegex(r + "**") : globARegex(r));

export function revisar(manifiesto, archivos) {
	const errores = [];
	const estados = new Set(Object.keys(manifiesto.statuses ?? {}));
	const ids = new Set();
	for (const f of manifiesto.rows ?? []) {
		for (const c of CAMPOS) {
			const v = f[c];
			if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) errores.push(`fila ${f.id ?? "?"}: campo vacío «${c}»`);
		}
		if (ids.has(f.id)) errores.push(`fila ${f.id}: id repetido`);
		ids.add(f.id);
		if (!estados.has(f.status)) errores.push(`fila ${f.id}: estado desconocido «${f.status}»`);
		if (!["yes", "no", "unknown"].includes(f.redistribute)) errores.push(`fila ${f.id}: redistribute debe ser yes, no o unknown`);
	}
	const raices = (manifiesto.checked_roots ?? []).map(raizARegex);
	const patrones = (manifiesto.rows ?? []).flatMap((f) => (f.paths ?? []).map((p) => globARegex(p)));
	const vigilados = archivos.filter((a) => raices.some((r) => r.test(a)));
	const sinFila = vigilados.filter((a) => !patrones.some((p) => p.test(a)));
	for (const a of sinFila) errores.push(`sin fila: ${a}`);
	return { vigilados: vigilados.length, errores };
}

function listar() {
	const a = ref ? ["ls-tree", "-r", "--name-only", ref] : ["ls-files"];
	const r = spawnSync("git", a, { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 28 });
	if (r.status !== 0) throw new Error(`git ${a.join(" ")} falló: ${r.stderr}`);
	return r.stdout.split(/\r?\n/).filter(Boolean);
}

const manifiesto = JSON.parse(readFileSync(join(RAIZ, "docs/contest/rights.json"), "utf8"));

if (args.includes("--self-test")) {
	const base = revisar(manifiesto, ["datos/mexico/fuentes.md"]);
	const nuevo = revisar(manifiesto, ["datos/mexico/tablas/nueva_fuente.csv", "demo/nuevo.mp4"]);
	const roto = revisar({ ...manifiesto, rows: [{ ...manifiesto.rows[0], licence: "" }] }, []);
	const ok = base.errores.length === 0 && nuevo.errores.length === 2 && roto.errores.some((e) => e.includes("licence"));
	console.log(ok ? "self-test: ok" : `self-test: FALLA ${JSON.stringify({ base, nuevo, roto })}`);
	process.exit(ok ? 0 : 1);
}

const { vigilados, errores } = revisar(manifiesto, listar());
for (const e of errores) console.log(e);
console.log(`rights-check: ${vigilados} archivos vigilados, ${manifiesto.rows.length} filas, ${errores.length} errores${ref ? ` (ref ${ref})` : ""}`);
process.exit(errores.length ? 1 : 0);
