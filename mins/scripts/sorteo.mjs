// Sorteo fijo por Min (plan §3.3): u = worldDraw(semilla, persona, "decide.<pregunta>"). Sin anuncio, corrida ni ronda.
import { campana, importar } from "./comun.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
export const REACCIONES = ["share", "comment_support", "comment_critique", "ignore", "read_silent"];
export const ORDEN = ["comment_critique", "ignore", "read_silent", "comment_support", "share"];
export const u = (persona, pregunta) => worldDraw(campana.seed, persona, `decide.${pregunta}`);
export function elegir(probs, orden, x) {
	const tot = orden.reduce((n, k) => n + (probs[k] ?? 0), 0);
	let r = x * tot;
	for (const k of orden) { r -= probs[k] ?? 0; if (r < 0) return k; }
	return orden.at(-1);
}
