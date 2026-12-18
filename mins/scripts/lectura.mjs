// Etapa «lectura»: tarjeta de porqué de cada Min frente a cada propuesta (plan, sección 2). Sin red.
// Propuestas: las 5 escritas a mano y las leídas por Savant (con la corrección del usuario si existe).
// Uso: node mins/scripts/lectura.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, CORRIDAS, config, leerJSON, leerJSONL, escribirJSON, escribirJSONL, r3, media, tramoEdad, reglas } from "./comun.mjs";
import { lectura } from "./fenotipo.mjs";
import { aplanar, conEdicion, desdeRaw } from "./propuesta.mjs";

const F2 = config.fase2;
export function propuestas() {
	const out = {};
	for (const id of F2.propuestas_mano) out[id] = conEdicion(leerJSON(`mins/propuestas/${id}.json`));
	for (const l of F2.anuncios) { const p = desdeRaw(l); if (p) out[p.id] = p.invalida ? p : conEdicion(p); }
	return out;
}
export function tarjeta(g, f, prop) {
	const l = lectura(g, f, prop);
	return { id: g.id, interes: l.postura, U: l.U, p_atencion: l.p_atencion, p_intencion: l.p_intencion, le_alcanza: !l.bloqueado,
		motivo_candado: l.bloqueado ? `pide ${prop.pide.dineroMXN} MXN y tiene ${f.disponibleMXN} disponibles` : null,
		gancho: l.gancho, freno: l.freno, gana: l.gana, cuesta: l.cuesta, carga: l.carga, credibilidad: l.credibilidad };
}

if (import.meta.main) {
	const P = propuestas();
	for (const [id, p] of Object.entries(P)) escribirJSON(`mins/propuestas/usadas/${id}.json`, p);
	const resumen = { propuestas: Object.keys(P), invalidas: Object.entries(P).filter(([, p]) => p.invalida).map(([id, p]) => ({ id, motivo: p.invalida })), casos: {} };
	for (const caso of config.casos) {
		const dir = `${CORRIDAS}/${caso.id}`;
		const gs = leerJSONL(`${dir}/genotipos.jsonl`), fs = leerJSONL(`${dir}/fenotipos.jsonl`);
		resumen.casos[caso.id] = {};
		for (const [id, p] of Object.entries(P)) {
			if (p.invalida) continue;
			const prop = aplanar(p);
			const L = gs.map((g, i) => tarjeta(g, fs[i], prop));
			escribirJSONL(`${dir}/${id}/lecturas.jsonl`, L);
			const bandas = {};
			for (const c of reglas.cortes_edad) {
				const s = L.filter((_, i) => tramoEdad(gs[i].edad) === c.id);
				bandas[c.id] = { n: s.length, interes_medio: r3(media(s.map((x) => x.interes))), p_intencion: r3(media(s.map((x) => x.p_intencion))), p_atencion: r3(media(s.map((x) => x.p_atencion))), no_le_alcanza: r3(media(s.map((x) => Number(!x.le_alcanza)))) };
			}
			resumen.casos[caso.id][id] = bandas;
		}
		console.log(`lectura ${caso.id}: ${Object.keys(P).length} propuestas`);
	}
	escribirJSON(`${CORRIDAS}/lecturas-resumen.json`, resumen);
}
