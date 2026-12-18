// LC-2 (T02) · Comprobación sin red (para «npm run lc2:check»): pruebas de los calificadores, paquete regenerado idéntico,
// y re-calificación de cada corrida guardada desde sus respuestas; dos calificaciones seguidas deben dar el mismo sha256.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LC2, sha } from "./comun-lc2.mjs";
import { generar } from "./pack/generar.mjs";

if (process.argv.includes("--base")) process.env.LC2_BASE = process.argv[process.argv.indexOf("--base") + 1];
let fallas = 0;
const paso = (nombre, fn) => { try { const r = fn(); console.log(`ok   ${nombre}${r ? " · " + r : ""}`); } catch (e) { fallas++; console.log(`FALLA ${nombre}: ${e.message}${e.code === "ENOENT" ? " (falta un archivo de datos: restaura data-v1 con node scripts/fetch-archive.mjs; ver release/ARCHIVE.md)" : ""}`); } };
const node = (...a) => execFileSync(process.execPath, a, { cwd: join(LC2, "..", ".."), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
paso("pruebas de calificadores", () => { const o = node("--test", "--test-reporter=tap", "mins/lc2/test/calificar.test.mjs"); return o.match(/# pass \d+/)?.[0]; });
for (const cual of ["piloto", "confirmar", "confirmar-v2"]) paso(`paquete ${cual} regenerado idéntico`, () => {
	const { textos } = generar(cual);
	for (const [a, t] of Object.entries(textos)) if (readFileSync(join(LC2, "pack", cual, a), "utf8") !== t) throw Error(a + " difiere");
	return Object.keys(textos).length + " archivos";
});
const dirR = join(LC2, "resultados");
for (const id of existsSync(dirR) ? readdirSync(dirR).filter((d) => existsSync(join(dirR, d, "plan.json"))) : []) paso(`re-calificar ${id} sin red`, () => {
	const antes = existsSync(join(dirR, id, "resultados.json")) ? readFileSync(join(dirR, id, "resultados.json")) : null;
	const pv = id.endsWith("-v2") ? ["--protocolo", "v2"] : [];
	node("mins/lc2/calificar.mjs", "--corrida-id", id, ...pv); const a = readFileSync(join(dirR, id, "resultados.json"));
	node("mins/lc2/calificar.mjs", "--corrida-id", id, ...pv); const b = readFileSync(join(dirR, id, "resultados.json"));
	if (sha(a) !== sha(b)) throw Error("dos calificaciones distintas");
	if (antes && sha(antes) !== sha(a)) throw Error("resultados.json guardado no coincide con la re-calificación");
	return sha(a).slice(0, 12);
});
console.log(fallas ? `lc2:check: ${fallas} fallas` : "lc2:check: todo bien");
process.exit(fallas ? 1 : 0);
