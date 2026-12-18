// Etapa «fenotipo» con reglas 0.3: por hogar (salud → transferencias → cuidado → recálculo con campos() → respaldo).
// Se calcula una vez sobre los 10,000 y se reparte a los tres casos. Uso: MINS_REGLAS=0.3 node mins/scripts/fenotipo-hogar.mjs
import { CORRIDAS, campana, config, escribirJSONL, leerJSONL, manifiesto, reglas as R } from "./comun.mjs";
import { filaHogar, leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";

export function fenotipos03(hogaresOut = null) {
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`);
	const out = new Map();
	for (const h of leerHogares(gs)) for (const z of (hogaresOut?.push(h), procesar(h))) out.set(z.g.id, { ...z.f, a_cargo: z.g.a_cargo, hogar: h.id, relacion: z.rel, salud: z.salud, cobertura: z.cobertura,
		gasto_salud: z.gasto, recibido: z.recibido, dado: z.dado, apoyo: z.apoyo, etiqueta_apoyo: z.etiqueta_apoyo, respaldo: z.respaldo, atendido: z.atendido, cuida: z.cuida, sin_cuidador: z.sinCuidador });
	return out;
}
if (import.meta.main) {
	const hs = [], f03 = fenotipos03(hs);
	// Reglas 0.6: quién cubre el cuidado y su costo salen de procesar(); se guardan en hogares.jsonl junto al arreglo.
	if (R.roles_06) escribirJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`, hs.map(filaHogar));
	for (const caso of config.casos) {
		const dir = `${CORRIDAS}/${caso.id}`;
		const gs = leerJSONL(`${dir}/genotipos.jsonl`);
		escribirJSONL(`${dir}/fenotipos.jsonl`, gs.map((g) => ({ id: g.id, ...f03.get(g.id) })));
		manifiesto(dir, ["genotipos.jsonl", "fenotipos.jsonl", ...(caso.id === "bolsillo-10000" ? ["hogares.jsonl"] : [])], { caso: caso.id, semilla: campana.seed, mins: gs.length });
		console.log(`fenotipo 0.3 ${caso.id}: ${gs.length}`);
	}
}
