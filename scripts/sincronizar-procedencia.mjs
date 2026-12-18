#!/usr/bin/env node
// sincronizar-procedencia.mjs: pone al día los datos de procedencia de los bundle.json con la
// historia de ESTA copia. Se corre en C:\Github\Rastro-contest DESPUÉS de comitear la exportación:
// los commits que un rebuild vería son los de esta historia (sin historia interna), no los del
// repo original, y por eso se sincronizan aquí y se comitea el resultado aparte.
//
// Uso (desde la raíz de la copia, con el commit de la exportación ya hecho):
//   node scripts/sincronizar-procedencia.mjs
//   git add -A && git commit -m "..."
//
// Qué toca, solo si el valor cambia:
//   - protocol[].commit de cada bundle.json = último commit que tocó ese archivo.
//   - created = fecha del último commit de mins/corridas-contest/<id>/decisiones.jsonl, si existe
//     (es la fecha que la prueba de city-bundle-channel pasa al rebuild).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = join(import.meta.dirname, "..");
const SALTAR = new Set([".git", ".work", "node_modules"]);
const git = (args) => {
	try {
		return execFileSync("git", args, { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
	} catch {
		return null;
	}
};
const bundles = [];
const walk = (dir) => {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		if (SALTAR.has(e.name)) continue;
		const p = join(dir, e.name);
		if (e.isDirectory()) walk(p);
		else if (e.name === "bundle.json") bundles.push(p);
	}
};
walk(RAIZ);

const cambios = [];
for (const p of bundles) {
	const antes = readFileSync(p, "utf8");
	const b = JSON.parse(antes);
	const rel = relative(RAIZ, p).replaceAll("\\", "/");
	if (b.id && existsSync(join(RAIZ, "mins", "corridas-contest", b.id, "decisiones.jsonl"))) {
		const fecha = git(["log", "-1", "--format=%cI", "--", `mins/corridas-contest/${b.id}/decisiones.jsonl`]);
		if (fecha) b.created = fecha;
	}
	for (const pr of b.protocol ?? []) {
		const commit = git(["log", "-1", "--format=%H", "--", pr.file]);
		if (commit) pr.commit = commit;
	}
	const despues = `${JSON.stringify(b, null, 1)}\n`;
	if (despues !== antes) {
		writeFileSync(p, despues);
		cambios.push(rel);
	}
}
console.log(`sincronizar-procedencia: ${cambios.length} de ${bundles.length} bundle.json actualizados`);
for (const c of cambios.slice(0, 40)) console.log("  " + c);
