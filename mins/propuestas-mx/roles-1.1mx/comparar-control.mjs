// T18 · Compara dos carpetas de corridas archivo por archivo (sha256). Los manifiestos se comparan sin los campos reglas y sha256_reglas.
// Uso: node comparar-control.mjs <ref> <nueva> <nombre> (desde la raíz del laboratorio) → imprime y sale con 1 si un archivo de datos difiere.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const [REF, NUEVA, NOMBRE] = process.argv.slice(2);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const lista = (d, p = "") => readdirSync(join(d, p)).flatMap((n) => (statSync(join(d, p, n)).isDirectory() ? lista(d, p + n + "/") : [p + n]));
const sinVersion = (b) => { const o = JSON.parse(b); delete o.reglas; delete o.sha256_reglas; return JSON.stringify(o); };
let iguales = 0, manifiestos = 0; const distintos = [], faltan = [];
for (const f of lista(REF)) {
	if (!existsSync(join(NUEVA, f))) { faltan.push(f); continue; }
	const a = readFileSync(join(REF, f)), b = readFileSync(join(NUEVA, f));
	if (sha(a) === sha(b)) { iguales++; continue; }
	if (f.endsWith("manifiesto.json") && sinVersion(a) === sinVersion(b)) { manifiestos++; continue; }
	distintos.push(f);
}
console.log(`${NOMBRE}: ${iguales} archivos iguales, ${manifiestos} manifiestos iguales salvo la versión de reglas, ${distintos.length} distintos${distintos.length ? " (" + distintos.join(", ") + ")" : ""}, ${faltan.length} solo en la referencia${faltan.length ? " (" + faltan.slice(0, 8).join(", ") + ")" : ""}`);
process.exitCode = distintos.length ? 1 : 0;
