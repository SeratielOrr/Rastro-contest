// Concurso (T19) · Submuestra de respaldo de 3,000 Mins para la corrida reservada (si bolsillo-b no termina). Sin modelo, sin mirar resultados.
// Estratos: zona (4) × lugar (4). Cuota proporcional (restos mayores); dentro de cada estrato, los Mins con menor sha256("T19-sub|" + id).
// Uso: MINS_REGLAS=1.1 node mins/corridas-contest/scripts/submuestra.mjs → mins/corridas-contest/submuestra-3000.json
import { CORRIDAS, escribirJSON, leerJSONL, sha256 } from "../../scripts/comun.mjs";
import { leerTrabajo } from "../../scripts/trabajo.mjs";
const N = 3000, T = leerTrabajo(), ZN = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z]));
const ids = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`).map((g) => g.id);
const est = {}; for (const id of ids) (est[`${ZN.get(id).zona}|${T.get(id).lugar}`] ??= []).push(id);
const claves = Object.keys(est).sort(), tot = ids.length;
const cuota = Object.fromEntries(claves.map((k) => [k, Math.floor((N * est[k].length) / tot)]));
let falta = N - Object.values(cuota).reduce((a, b) => a + b, 0);
for (const k of [...claves].sort((a, b) => ((N * est[b].length) / tot) % 1 - ((N * est[a].length) / tot) % 1 || (a < b ? -1 : 1))) { if (falta-- <= 0) break; cuota[k]++; }
const elegidos = claves.flatMap((k) => est[k].sort((a, b) => (sha256("T19-sub|" + a) < sha256("T19-sub|" + b) ? -1 : 1)).slice(0, cuota[k])).sort();
escribirJSON("mins/corridas-contest/submuestra-3000.json", { regla: "zona × lugar, cuota proporcional (restos mayores), orden sha256(\"T19-sub|\" + min_id)", n: elegidos.length, sha256_lista: sha256(elegidos.join("\n")), estratos: Object.fromEntries(claves.map((k) => [k, { mins: est[k].length, cuota: cuota[k] }])), mins: elegidos });
console.log(elegidos.length, sha256(elegidos.join("\n")).slice(0, 16));