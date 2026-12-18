// Punto de red del panel (fase 4): una llamada a Savant por mensaje con las 12 fichas completas. Uso: node mins/scripts/voz/llamar-panel.mjs [--seco]
import { P3 } from "../estado.mjs";
import { correr } from "../red.mjs";
import { F4, trabajoPanel } from "./comun-voz.mjs";
const ts = P3.mensajes.map((m) => trabajoPanel(m.id));
console.log(`panel: ${ts.length} llamadas`);
if (!process.argv.includes("--seco")) await correr(ts, { cuentas: { savant: F4.savant.cuentas }, urls: { savant: F4.savant.url }, prohibida: F4.prohibida, limite: Date.parse(F4.limite), tope: 20, etiqueta: "panel" });
