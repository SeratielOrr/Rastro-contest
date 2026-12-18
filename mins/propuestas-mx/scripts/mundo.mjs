// Etapa «mundo»: genera los 10,000 Mins de Bolsillo con makeWorld y minProfile (solo lectura de rastro-app) y guarda sus campos.
// Uso: node mins/scripts/mundo.mjs
import { campana, config, escribirJSONL, importar, manifiesto, CORRIDAS } from "./comun.mjs";

const { makeWorld } = await importar("rastro-app/src/world/generator.ts");
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const { minProfile } = await importar("rastro-app/src/campaign/min.ts");

// Por defecto, el mundo de la campaña (10,000). La fase 5 pasa «escala» (p. ej. 0.1 para 1,000) o comunidades propias (mesa).
export function generarMundo({ escala = 1, comunidades = null, puentes = campana.bridges, conRed = false } = {}) {
	const activos = campana.segments.filter((s) => s.count > 0);
	const com = comunidades ?? activos.map(({ id, name, count, direct }) => ({ id, name, count: Math.round(count * escala), direct: Math.round(direct * escala) }));
	const mundo = makeWorld({ population: com.reduce((n, c) => n + c.count, 0), exposed: com.reduce((n, s) => n + s.direct, 0), budget: config.mundo.budget,
		communities: com.map(({ id, name, count }) => ({ id, name, count, topics: config.mundo.temas })) }, campana.seed, { bridges: puentes });
	const gente = mundo.people.map((p) => {
		const seg = activos.find((s) => s.id === p.home);
		const perfil = minProfile(p, campana.seed, seg, campana);
		return { persona: p, perfil, seg, u_ingreso: worldDraw(campana.seed, p.id, "min.income"), u_margen: worldDraw(campana.seed, p.id, "min.room") };
	});
	return conRed ? { gente, edges: mundo.edges, direct: mundo.direct, groups: mundo.groups } : gente;
}
export const fila = ({ persona: p, perfil: m, seg, u_ingreso, u_margen }) => ({
	person: p.id, min_id: m.code, segmento: p.home, edad: m.age, rasgos: p.traits, modifiers: p.modifiers,
	price_sensitivity: p.context.price_sensitivity, interests: m.interests, values: p.context.values,
	match: m.match, readiness: m.readiness, mindset: m.mindset, incomeMXN: m.incomeMXN, availableMXN: m.availableMXN, wealth: m.wealth,
	state_tiempo: p.state.tiempo, state_energia: p.state.energia, u_ingreso, u_margen, segment_income: seg.income, segment_margin: seg.margin,
});

if (import.meta.main) {
	const filas = generarMundo().map(fila);
	escribirJSONL(CORRIDAS + "/mundo/mundo.jsonl", filas);
	manifiesto(CORRIDAS + "/mundo", ["mundo.jsonl"], { semilla: campana.seed, campana: campana.version, poblacion: filas.length });
	console.log(`mundo: ${filas.length} Mins`);
}
