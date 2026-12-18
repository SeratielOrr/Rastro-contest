// Etapa «genotipo»: campos actuales sin cambio, más ocupación y personas a cargo (sorteos vida.*), para los tres casos.
// Uso: node mins/scripts/genotipo.mjs
import { campana, config, importar, leerJSON, leerJSONL, reglas, escribirJSON, escribirJSONL, sha256, CORRIDAS } from "./comun.mjs";

import { generarMundo } from "./mundo.mjs";
import { sortearVida } from "./hogares.mjs";
import { sortearLugar } from "./lugar.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");

export function elegir(p, u) {
	const pares = Array.isArray(p) ? p.map((v, i) => [i, v]) : Object.entries(p);
	let x = u * pares.reduce((n, [, v]) => n + v, 0);
	for (const [k, v] of pares) { x -= v; if (x < 0) return k; }
	return pares.at(-1)[0];
}
const tramo = (lista, edad) => lista.find((t) => edad <= t.hasta);

export function genotipo(f) {
	const g = {
		id: f.min_id, person: f.person, segmento: f.segmento, edad: f.edad, rasgos: f.rasgos,
		curiosidad: f.modifiers.curiosidad, apertura: f.modifiers.apertura, escepticismo: f.modifiers.escepticismo, presion_social: f.modifiers.presion_social,
		sensibilidad_precio: f.price_sensitivity, afinidad: f.match, intereses: f.interests, valores: f.values, readiness: f.readiness, mindset: f.mindset,
		mediana_segmento: f.segment_income, margen_pct: f.segment_margin,
		u_ingreso: f.u_ingreso, u_margen: f.u_margen, u_tiempo: f.state_tiempo, u_energia: f.state_energia,
		reglas_01: { incomeMXN: f.incomeMXN, availableMXN: f.availableMXN, wealth: f.wealth },
	};
	// Variables sorteadas: cada una con su clave propia (worldDraw), su tabla por tramo y la variable de la que depende.
	// Agregar una variable nueva (fase 1b) es agregar su entrada y su tabla en reglas-0.2.json; las demás no se mueven.
	for (const v of reglas.variables) {
		if (!v.sorteo) continue;
		const tabla = v.sorteo.tabla.split(".").reduce((o, k) => o[k], reglas);
		const valor = elegir(tramo(tabla, g[v.sorteo.segun]).p, worldDraw(campana.seed, f.person, v.sorteo.clave));
		g[v.campo] = v.tipo === "entero" ? Number(valor) : valor;
	}
	// Reglas 0.3: sexo, rol del hogar, salud y orden de armado (claves vida.* propias; no mueven nada de 0.2).
	if (reglas.hogar) sortearVida(g);
	// Reglas 0.6: lugar (clave vida.lugar propia). El hogar lo unifica después, en roles-pais.mjs.
	if (reglas.lugar) sortearLugar(g);
	return g;
}

export function seleccionar(caso, filas) {
	if (caso.seleccion === "todos") return filas;
	if (caso.seleccion === "cada") return filas.filter((_, i) => i % caso.cada === 0);
	if (caso.seleccion === "muestra") {
		const ids = leerJSON(config.muestra).mins.map((m) => m.min_id);
		const porId = new Map(filas.map((f) => [f.min_id, f]));
		return ids.map((id) => { const f = porId.get(id); if (!f) throw Error(`min_id de la muestra no está en el mundo: ${id}`); return f; });
	}
	throw Error(`selección desconocida: ${caso.seleccion}`);
}

if (import.meta.main) {
	const mundo = leerJSONL(CORRIDAS + "/mundo/mundo.jsonl");
	// Mundo recién generado con makeWorld y minProfile, no el guardado: así el hash compara contra rastro-app.
	const fresco = generarMundo().map(({ persona: p, perfil: m }) => ({ min_id: m.code, edad: m.age, rasgos: p.traits, modifiers: p.modifiers, price_sensitivity: p.context.price_sensitivity }));
	const identidad = {};
	for (const caso of config.casos) {
		const sel = seleccionar(caso, mundo);
		const gs = sel.map(genotipo);
		const ids = new Set(gs.map((g) => g.id)), orden = new Map(gs.map((g, i) => [g.id, i]));
		escribirJSONL(`${CORRIDAS}/${caso.id}/genotipos.jsonl`, gs);
		// Comprobación: edad, rasgos, modificadores y sensibilidad al precio idénticos a los de minProfile y makeWorld.
		const deMundo = sha256(fresco.filter((f) => ids.has(f.min_id)).sort((a, b) => orden.get(a.min_id) - orden.get(b.min_id)).map((f) => JSON.stringify([f.min_id, f.edad, f.rasgos, f.modifiers, f.price_sensitivity])).join("\n"));
		const deGenotipo = sha256(gs.map((g) => JSON.stringify([g.id, g.edad, g.rasgos, { curiosidad: g.curiosidad, apertura: g.apertura, escepticismo: g.escepticismo, presion_social: g.presion_social }, g.sensibilidad_precio])).join("\n"));
		identidad[caso.id] = { mins: gs.length, sha256_makeWorld_minProfile: deMundo, sha256_genotipo: deGenotipo, identicos: deMundo === deGenotipo };
		console.log(`genotipo ${caso.id}: ${gs.length} · identidad ${deMundo === deGenotipo ? "ok" : "DISTINTA"}`);
	}
	escribirJSON(CORRIDAS + "/identidad.json", identidad);
	if (Object.values(identidad).some((v) => !v.identicos)) process.exit(1);
}
