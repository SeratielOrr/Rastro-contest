// P4 · lc-explora: comprobación sin red. Pruebas de los calificadores, y cada candidata se re-califica SOLO desde su respuestas.jsonl
// (sin mins/raw/) y el resultado debe tener el mismo sha256 que el resultados.json guardado. Uso: node mins/lc-explora/check-x.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RAIZ, X, sha } from "./comun-x.mjs";
const C = ["c1-calibracion", "c2-reglas", "c3-ab", "c4-hogar", "c5-repo", "c7-posicion"];
execFileSync(process.execPath, ["--test", join(X, "test", "calificadores.test.mjs")], { cwd: RAIZ, stdio: "inherit" });
let mal = 0;
for (const c of C) {
	const g = join(X, c, "resultados.json"); if (!existsSync(g)) { console.log(c + ": sin resultados.json"); mal++; continue; }
	const t = join(tmpdir(), `p4-check-${c}.json`);
	execFileSync(process.execPath, [join(X, "correr-x.mjs"), "--c", c, "--sin-red", "--solo-guardadas", "--salida", t], { cwd: RAIZ, stdio: "ignore", maxBuffer: 1 << 28 });
	const a = sha(readFileSync(g)), b = sha(readFileSync(t)), ok = a === b; if (!ok) mal++;
	console.log(`${c}: ${ok ? "igual" : "DISTINTO"} ${a.slice(0, 12)}`);
}
console.log(mal ? `lc-explora check: ${mal} con problemas` : "lc-explora check: todo bien"); process.exit(mal ? 1 : 0);
