// Concurso (T19) · Arma bolsillo-a y bolsillo-b con rastro-app/scripts/bundle.mjs (T05) sin editarlo.
// bundle.mjs lee <MINS>/corridas-<v>/diez-mil/<mensaje>/ y busca el mensaje en <MINS>/protocolo.json; aquí <MINS> es una carpeta
// fuente (git-ignorada) que se copia byte a byte desde archivos rastreados: corridas-contest/<corrida>, corridas-1.1 y reglas-1.1.
// Uso: node mins/corridas-contest/scripts/bundle-fuente.mjs bolsillo-a|bolsillo-b   (luego bundle.mjs build/verify; ver T19.md)
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const PC = JSON.parse((await import("node:fs")).readFileSync(join(RAIZ, process.env.MINS_CONTEST_REG ?? "mins/corridas-contest/protocolo-contest.json"), "utf8"));
const id = process.argv[2], C = PC.corridas[id];
if (!C) throw Error("uso: bundle-fuente.mjs <corrida registrada>");
const F = join(RAIZ, `mins/corridas-contest/fuente-${id}`), V = PC.reglas.version, S = join(F, `corridas-${V}`);
rmSync(F, { recursive: true, force: true });
const cp = (de, a) => { mkdirSync(dirname(a), { recursive: true }); copyFileSync(join(RAIZ, de), a); };
cp(PC.reglas.archivo, join(F, `reglas-${V}.json`));
for (const f of ["decisiones.jsonl", "difusion.jsonl"]) cp(`mins/corridas-contest/${id}/${f}`, join(S, "diez-mil", C.mensaje, f));
for (const f of ["trabajo.jsonl", "zona.jsonl", "manifiesto.json", "sensibilidad.json"]) cp(`mins/corridas-${V}/bolsillo-10000/${f}`, join(S, "bolsillo-10000", f));
cp(`mins/corridas-${V}/peso-edad.json`, join(S, "peso-edad.json"));
// bundle.mjs busca medir-<v sin punto>.json; para 1.1b/1.1c la prueba de determinismo de la capa está en medir-11.json (copia byte a byte).
const MED = V === "1.1" || V.startsWith("1.1") ? "medir-11.json" : `medir-${V.replace(".", "")}.json`;
cp(`mins/corridas-${V}/${MED}`, join(S, `medir-${V.replace(".", "")}.json`));
const texto = C.texto;
writeFileSync(join(F, "protocolo.json"), JSON.stringify({ nota: "solo para bundle.mjs: mensaje de la corrida registrada en mins/corridas-contest/protocolo-contest.json", mensajes: [{ id: C.mensaje, tipo: "anuncio", autor: "Anuncio patrocinado de Bolsillo", texto }] }, null, 1) + "\n");
console.log(`fuente ${id}: mins/corridas-contest/fuente-${id}/corridas-${V} (mensaje ${C.mensaje})`);