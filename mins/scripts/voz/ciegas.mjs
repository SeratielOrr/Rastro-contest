// Entrada para el juez a ciegas (juez a ciegas; lo lanza the coordinator, aquí no se llama). Voces de G y razones guardadas de A, C y D del 235
// para los mismos Mins y mensajes de Bolsillo, con letras asignadas por semilla. La clave va aparte. Uso: node mins/scripts/voz/ciegas.mjs
import { VERSION, escribir, escribirJSON, leerJSONL, sha256 } from "../comun.mjs";
// Con reglas 0.3 o posteriores, la entrada va a mins/ciegas-<versión>/ para no pisar la de 0.2.
const DIRC = (VERSION === "0.2" ? "mins/ciegas" : `mins/ciegas-${VERSION}`) + (process.env.MINS_VOZ === "v3" ? "-v3" : "");
import { F4, rutaSalida } from "./comun-voz.mjs";

const C = F4.ciegas;
const letras = ["P", "Q", "R", "S"];
const orden = [...letras].sort((a, b) => (sha256(`${C.semilla}:${a}`) < sha256(`${C.semilla}:${b}`) ? -1 : 1));
const clave = Object.fromEntries(C.formas.map((f, i) => [f, orden[i]]));
const reg = leerJSONL("experimento/registros.jsonl").filter((r) => r.corrida === C.corrida_235 && ["A", "C", "D"].includes(r.condicion));
// Selección (revisión del modelo, punto 6): con MINS_VOZ=v3, los mismos Mins para las cuatro formas. Por mensaje, todos los Mins de la muestra
// ordenados por sha256(semilla|ciegas|mensaje|id); se toman los primeros 40. Cada forma muestra su reacción; si no publica (ignora o lee), se
// escribe «(no publica)» en todas por igual. Así ninguna forma «habla siempre» por cómo se eligieron las filas.
const MISMA = (await import("./comun-voz.mjs")).VOZ === "v3";
const L = [MISMA ? "Lectura a ciegas · 236-F4" : "Lectura a ciegas · 236-F4 (provisional: puerta de la fase 3 no pasada)", "", MISMA ? "Cuatro formas (P, Q, R, S) reaccionaron ante los mismos mensajes de Bolsillo, con los mismos Mins elegidos al azar (no por si publican). Cada línea: reacción y texto; «(no publica)» quiere decir que ignoró o leyó sin escribir." : "Cuatro formas (P, Q, R, S) dieron voz a los mismos Mins ante los mismos mensajes de Bolsillo. Cada línea: reacción y texto.",
	"Juzga, sin saber qué forma es cuál: (1) si el texto es coherente con la reacción, (2) si suena a una persona distinta o a plantilla, (3) si contradice lo que se sabe del Min. Responde con una tabla por letra y una preferencia final.", ""];
for (const mid of C.mensajes) {
	L.push(`## Mensaje ${mid}`, "");
	const todas = leerJSONL(rutaSalida(mid, "voces.jsonl"));
	const G = Object.fromEntries((MISMA ? todas : todas.filter((v) => v.publica && !v.voz_invalida)).map((v) => [v.min_id, v]));
	const elegidos = MISMA ? Object.keys(G).sort((a, b) => (sha256(`${C.semilla}|ciegas|${mid}|${a}`) < sha256(`${C.semilla}|ciegas|${mid}|${b}`) ? -1 : 1)).slice(0, 40).sort() : Object.keys(G).sort();
	const PUB = ["share", "comment_support", "comment_critique"];
	for (const id of elegidos) {
		const cols = { G: MISMA && (!G[id].publica || G[id].voz_invalida) ? `${G[id].reaction}: (no publica)` : `${G[id].reaction}: ${G[id].texto}` };
		for (const f of ["A", "C", "D"]) { const r = reg.find((x) => x.condicion === f && x.mensaje === mid && x.min_id === id);
			cols[f] = MISMA ? (r ? (PUB.includes(r.reaction) && r.reason ? `${r.reaction}: ${r.reason}` : `${r.reaction}: (no publica)`) : "(sin dato)") : r?.reason ? `${r.reaction}: ${r.reason}` : "(sin texto)"; }
		L.push(id, ...[...letras].sort().map((l) => `  ${l}: ${cols[C.formas.find((f) => clave[f] === l)]}`), "");
	}
}
escribir(`${DIRC}/entrada.txt`, L.join("\n"));
escribirJSON(`${DIRC}/clave.json`, { semilla: C.semilla, clave, nota: "No se muestra al juez. G = 236 (Snap decide, Savant redacta en lotes de 10); A, C y D = experimento 235, corrida 1.", ...(MISMA ? { seleccion: "40 Mins por mensaje, orden sha256(semilla|ciegas|mensaje|id), los mismos para las 4 formas; voz v3 de G (forma GH, reglas 0.2)" } : {}) });
console.log("ciegas: entrada.txt y clave.json");
