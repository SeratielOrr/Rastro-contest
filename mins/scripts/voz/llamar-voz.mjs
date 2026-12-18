// Punto de red de la voz (fase 4): Savant redacta en lotes de 10 y Snap comprueba el tema. Un reintento de voz para
// quien falla (texto inválido o tema distinto), en lotes nuevos con intento = 1. Uso: node mins/scripts/voz/llamar-voz.mjs [--seco]
import { P3 } from "../estado.mjs";
import { correr } from "../red.mjs";
import { F4, contexto, decisiones, lotes, temaDecidido, temaDe, trabajoTema, trabajoVoz, vocesDe } from "./comun-voz.mjs";

const seco = process.argv.includes("--seco");
const opts = (tope, etiqueta) => ({ cuentas: { savant: F4.savant.cuentas, snap: F4.snap.cuentas }, urls: { savant: F4.savant.url, snap: F4.snap.url }, prohibida: F4.prohibida, limite: Date.parse(F4.limite), tope, etiqueta });
const MENS = P3.mensajes.map((m) => m.id);
export function estadoVoces(intento) {
	const voz = [], tema = [], fallan = {};
	for (const mid of MENS) {
		const dec = Object.fromEntries(decisiones(mid).map((d) => [d.min_id, d]));
		let grupos = lotes(mid);
		if (intento === 1) {
			const f0 = estadoVoces(0).fallan[mid] ?? [];
			grupos = Array.from({ length: Math.ceil(f0.length / F4.lote) }, (_, i) => f0.slice(i * F4.lote, (i + 1) * F4.lote).map((id) => dec[id]));
		}
		for (const g of grupos) {
			const tv = trabajoVoz(mid, g, intento); voz.push(tv);
			const vs = vocesDe(tv);
			for (const d of g) {
				const v = vs[d.min_id];
				if (v.estado !== "ok") { (fallan[mid] ??= []).push(d.min_id); continue; }
				const tt = trabajoTema(mid, d.min_id, v.texto); tema.push(tt);
				const clas = temaDe(tt);
				if (clas !== null && clas !== temaDecidido(d.reaction, contexto(mid, d.min_id).t)) (fallan[mid] ??= []).push(d.min_id);
			}
		}
	}
	return { voz, tema, fallan };
}
if (import.meta.main) {
	for (const intento of [0, 1]) {
		const a = estadoVoces(intento);
		console.log(`intento ${intento}: ${a.voz.length} lotes de voz`);
		if (!seco) await correr(a.voz, opts(F4.tope_savant, `voz${intento}`));
		const b = estadoVoces(intento);
		console.log(`intento ${intento}: ${b.tema.length} clasificaciones de tema`);
		if (!seco) await correr(b.tema, opts(F4.tope_snap, `tema${intento}`));
		if (seco) break;
	}
}
