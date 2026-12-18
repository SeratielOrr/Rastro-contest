// Etapa «genotipo»: campos actuales sin cambio, más ocupación y personas a cargo (sorteos vida.*), para los tres casos.
// Uso: node mins/scripts/genotipo.mjs
import { calib, porHasta, triUnif, campana, config, importar, leerJSON, leerJSONL, reglas, escribirJSON, escribirJSONL, sha256, CORRIDAS } from "./comun.mjs";

import { generarMundo } from "./mundo.mjs";
import { sortearVida } from "./hogares.mjs";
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
	// Reglas 0.7: lugar (antes de la ocupación, que depende de él), con su clave propia.
	if (calib) g.lugar = elegir(porHasta(calib.lugar_por_edad, g.edad).p, worldDraw(campana.seed, f.person, reglas.calibracion.sorteos.lugar));
	for (const v of reglas.variables) {
		if (!v.sorteo) continue;
		const tabla = calib && v.campo === "ocupacion" ? calib.ocupacion[g.lugar] : v.sorteo.tabla.split(".").reduce((o, k) => o[k], reglas);
		const valor = elegir(tramo(tabla, g[v.sorteo.segun]).p, worldDraw(campana.seed, f.person, v.sorteo.clave));
		g[v.campo] = v.tipo === "entero" ? Number(valor) : valor;
	}
	// Reglas 0.3: sexo, rol del hogar, salud y orden de armado (claves vida.* propias; no mueven nada de 0.2).
	if (reglas.hogar) sortearVida(g);
	// Reglas 0.7: escolaridad por lugar, ordenada en parte con la suerte de ingreso (mezcla declarada en reglas.escolaridad).
	if (calib && reglas.escolaridad) { const E = reglas.escolaridad, m = E.mezcla_suerte, u = triUnif(m * g.u_ingreso + (1 - m) * worldDraw(campana.seed, f.person, reglas.calibracion.sorteos.escolaridad));
		const PE = E.por_edad ? (globalThis.__escEdad ??= leerJSON(E.por_edad.archivo).escolaridad_por_edad)[g.lugar].find((t) => g.edad <= t.hasta).p : calib.escolaridad[g.lugar]; // 1.1b (P1-2)
		g.escolaridad = elegir(Object.fromEntries(E.orden.map((k) => [k, PE[k] ?? 0])), u); }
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
	// Reglas 0.7: peso por edad (pirámide del Censo / pirámide de los 10,000 Mins), escrito aparte para no tocar los genotipos.
	if (calib) { const P = calib.piramide, tot = P.reduce((n, p) => n + p.adultos, 0), cuenta = P.map((p) => mundo.filter((f) => f.edad >= p.desde && f.edad <= p.hasta).length);
		escribirJSON(CORRIDAS + "/peso-edad.json", { fuente: "calibracion.piramide", grupos: P.map((p, i) => ({ desde: p.desde, hasta: p.hasta, censo: Math.round((1e4 * p.adultos) / tot) / 1e4, mins: cuenta[i] / mundo.length, peso: Math.round((1e4 * (p.adultos / tot)) / (cuenta[i] / mundo.length)) / 1e4 })) }); }
	if (Object.values(identidad).some((v) => !v.identicos)) process.exit(1);
}
