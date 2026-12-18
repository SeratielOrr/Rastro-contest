// Etapa «rondas» sin red: escribe rondas.jsonl por caso y modo (snap y formula) desde lo guardado. Uso: node mins/scripts/rondas/correr-rondas.mjs
import { CORRIDAS, escribirJSON, escribirJSONL, reglas } from "../comun.mjs";
import { mensaje } from "../estado.mjs";
import { red, CASOS } from "./red.mjs";
import { simular } from "./rondas.mjs";
const out = {};
// «gb» es el plan B (provisional: la puerta de la fase 3 no pasó). «formula» es el control sin red.
const MODOS = process.argv.includes("--formula") ? ["formula"] : process.env.MINS_PLANTILLA === "P1" ? ["gh", "formula"] : ["gb", "formula"];
for (const caso of Object.keys(CASOS)) for (const modo of MODOS) {
	const x = red(caso);
	const r = simular({ ...x, run: caso, modo });
	const dir = `${CORRIDAS}/${caso}/${reglas.rondas.mensaje}`;
	escribirJSONL(`${dir}/rondas-${{ gb: "provisional-gb", gh: "planB-hibrido" }[modo] ?? modo}.jsonl`, r.eventos);
	out[`${caso}|${modo}`] = { eventos: r.eventos.length, pendientes: r.pendientes.length, parada: r.parada, resumen: r.resumen };
	console.log(`rondas ${caso} ${modo}: ${r.eventos.length} eventos, ${r.pendientes.length} pendientes, parada ${r.parada.regla}@${r.parada.ronda}`);
}
const prev = (await import("node:fs")).existsSync(`${CORRIDAS}/fase-5-rondas.json`) ? JSON.parse((await import("node:fs")).readFileSync(`${CORRIDAS}/fase-5-rondas.json`, "utf8")) : {};
escribirJSON(`${CORRIDAS}/fase-5-rondas.json`, { ...prev, ...out });
if (Object.values(out).some((v) => v.pendientes)) process.exit(4);
