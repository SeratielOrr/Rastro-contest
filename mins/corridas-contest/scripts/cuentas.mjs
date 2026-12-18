// Concurso (T19) · Llamadas, tokens, cuentas y tiempos de una corrida, leídos de la caché por huella. Sin red.
// Uso: MINS_REGLAS=1.1 MINS_PLANTILLA=P1 node mins/corridas-contest/scripts/cuentas.mjs --corrida bolsillo-a|bolsillo-b → <corrida>/llamadas.json
import { existsSync, readFileSync } from "node:fs";
import { CORRIDAS, escribirJSON, leerJSON, leerJSONL, sha256 } from "../../scripts/comun.mjs";
import { rutaRaw } from "../../scripts/estado.mjs";
import { trabajos } from "../../scripts/diez-mil.mjs";
import { mensajeDe } from "./mensaje.mjs";
import { PC } from "./registro.mjs";
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const ID = arg("--corrida", "bolsillo-a"), Mx = mensajeDe(PC.corridas[ID]);
const ids = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`).map((g) => g.id).sort((a, b) => (sha256("242|" + a) < sha256("242|" + b) ? -1 : 1)).slice(0, PC.mins);
const { out } = trabajos(ids, Mx);
const otra = arg("--otra", ID === "bolsillo-a" ? "bolsillo-b" : "bolsillo-a"), hOtra = new Set(trabajos(ids, mensajeDe(PC.corridas[otra])).out.map((t) => t.huella));
const r = { corrida: ID, trabajos: out.length, compartidos_con: otra, compartidos: out.filter((t) => hOtra.has(t.huella)).length, ok: 0, invalidos: 0, sin_respuesta: 0, intentos: 0, por_cuenta: {}, tokens_entrada: 0, tokens_salida: 0, primera: null, ultima: null, segundos_llamada: 0 };
for (const t of out) {
	const p = rutaRaw(t.huella); if (!existsSync(p)) { r.sin_respuesta++; continue; }
	const g = JSON.parse(readFileSync(p, "utf8"));
	if (g.estado_final === "ok") r.ok++; else r.invalidos++;
	r.por_cuenta[g.cuenta_etiqueta] = (r.por_cuenta[g.cuenta_etiqueta] ?? 0) + 1;
	for (const i of g.intentos ?? []) { r.intentos++; r.tokens_entrada += i.usage?.input_tokens ?? 0; r.tokens_salida += i.usage?.output_tokens ?? 0; r.segundos_llamada += i.segundos ?? 0;
		if (i.inicio_iso) { if (!r.primera || i.inicio_iso < r.primera) r.primera = i.inicio_iso; if (!r.ultima || i.inicio_iso > r.ultima) r.ultima = i.inicio_iso; } }
}
r.segundos_llamada = Math.round(r.segundos_llamada);
r.costo_formula_usd = { si_precio_de_savant: Math.round((0.1 * r.tokens_entrada + 0.5 * r.tokens_salida) / 1e4) / 100, nota: "Promoción gratis en SubQ 2 y SubQ 3 hasta 14-dic 01:59 CST: costo real 0. El precio de Snap después de la promoción no está documentado (RUNS.md §1); la cifra usa el de Savant (0.10 USD por millón de entrada, 0.50 de salida) solo como referencia [A]." };
escribirJSON(`mins/corridas-contest/${ID}/llamadas.json`, r);
console.log(JSON.stringify(r));