// Único punto de red de la fase 5: corre la simulación y pide a Snap solo las decisiones que faltan, ronda por ronda,
// hasta que no falte ninguna. Uso: node mins/scripts/rondas/llamar-rondas.mjs [--seco]
import { config } from "../comun.mjs";
import { correr } from "../red.mjs";
import { red, CASOS } from "./red.mjs";
import { simular } from "./rondas.mjs";
const F4 = config.fase4;
// gh (plan B híbrido, con MINS_PLANTILLA=P1) o gb (provisional anterior).
const MODO = process.env.MINS_PLANTILLA === "P1" ? "gh" : "gb";
const TOPE = 6000;
let usadas = 0;
for (const caso of Object.keys(CASOS)) {
	const x = red(caso);
	for (let vuelta = 0; vuelta < 20; vuelta++) {
		const r = simular({ ...x, run: caso, modo: MODO });
		if (!r.pendientes.length) { console.log(`${caso}: completo (${r.eventos.length} eventos, parada ${r.parada.regla} en la ronda ${r.parada.ronda})`); break; }
		console.log(`${caso}: ronda ${r.parada.ronda}, ${r.pendientes.length} decisiones pendientes`);
		if (process.argv.includes("--seco")) break;
		if (usadas + r.pendientes.length > TOPE) { console.log("tope de 6,000 llamadas a Snap alcanzado"); process.exit(5); }
		const res = await correr(r.pendientes, { cuentas: { snap: [{ etiqueta: "SubQ 2", simultaneas: 10 }, { etiqueta: "SubQ 3", simultaneas: 10 }] }, urls: { snap: F4.snap.url }, prohibida: F4.prohibida, limite: Date.parse(F4.limite), tope: TOPE, etiqueta: caso });
		usadas += res.llamadas;
		if (res.malos || res.sin_hacer) { console.log("hubo fallos; se detiene"); process.exit(4); }
	}
}
console.log(`llamadas a Snap en rondas: ${usadas}`);
