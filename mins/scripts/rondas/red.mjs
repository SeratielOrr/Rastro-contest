// Red de la fase 5: las aristas de makeWorld (origen, destino, peso) y los Mins de cada caso. No se inventa otra red.
// Casos: «mesa» (6 Mins, una comunidad, sin puentes) y «bolsillo-1000» (Bolsillo a escala 0.1: 400/400/200, 60 % de entrega directa).
import { campana, escribirJSONL, CORRIDAS, reglas as RG } from "../comun.mjs";
import { armarHogares } from "../hogares.mjs";
import { procesar } from "../salud-familia.mjs";
import { armarGrupos, aristasHogar, estratos } from "../grupos.mjs";
import { generarMundo, fila } from "../mundo.mjs";
import { genotipo } from "../genotipo.mjs";

export const CASOS = {
	mesa: { comunidades: [{ id: "fest", name: "Mesa", count: 6, direct: 2 }], puentes: false },
	"bolsillo-1000": { escala: 0.1 },
};
// mesa-familia (solo 0.3): dos hogares del mismo grupo con ≥ 2 Mins cada uno, elegidos por regla fija (los de id menor) en bolsillo-1000.
export function mesaFamilia() {
	const x = red("bolsillo-1000");
	const porGrupo = new Map(); for (const h of x.hogares) if (h.miembros.length >= 2) (porGrupo.get(h.grupo) ?? porGrupo.set(h.grupo, []).get(h.grupo)).push(h);
	const [gid, hs] = [...porGrupo.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0];
	const elegidos = hs.sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, 2), personas = new Set(elegidos.flatMap((h) => h.miembros.map((mm) => mm.g.person)));
	// Más 2 contactos del mundo del primer integrante (los de mayor peso), para que el hilo cruce familia, grupo y contacto.
	const primero = elegidos[0].miembros[0].g.person;
	for (const e of x.edges.filter((e) => e.capa === "mundo" && e.src === primero && !personas.has(e.dst)).sort((a, b) => b.weight - a.weight || (a.dst < b.dst ? -1 : 1)).slice(0, 2)) personas.add(e.dst);
	// Entrega directa: todo el primer hogar (regla fija).
	return { gs: x.gs.filter((g) => personas.has(g.person)), edges: x.edges.filter((e) => personas.has(e.src) && personas.has(e.dst)), direct: elegidos[0].miembros.map((mm) => mm.g.person), grupo: gid, hogares: elegidos.map((h) => h.id) };
}
export function red(caso, opciones = {}) {
	const c = CASOS[caso];
	const m = generarMundo({ escala: c.escala ?? 1, comunidades: c.comunidades ?? null, puentes: c.puentes ?? campana.bridges, conRed: true });
	const seg = Object.fromEntries(campana.segments.map((s) => [s.id, s]));
	const gs = m.gente.map((x) => {
		const g = genotipo(fila(x));
		g.info = { alias: x.persona.id, segment: g.segmento, segment_name: seg[g.segmento].name, segment_description: seg[g.segmento].description };
		return g;
	});
	if (!RG.red) return { gs, edges: m.edges, direct: m.direct };
	// Reglas 0.3: hogares, fenotipo por hogar, estratos y grupos dentro de este mundo; red de tres capas (plan-familias §4.3).
	const { hogares } = armarHogares(gs);
	const fen = new Map();
	for (const h of hogares) for (const z of procesar(h)) { fen.set(z.g.id, z.f); const g = gs.find((x) => x.id === z.g.id); g.f03 = z.f; g.a_cargo = z.g.a_cargo; g.hogar03 = { id: h.id, rel: z.rel, z: { recibido: z.recibido, dado: z.dado, etiqueta_apoyo: z.etiqueta_apoyo, salud: z.salud, atendido: z.atendido, cuida: z.cuida, ...(z.rol_pareja ? { rol_pareja: z.rol_pareja, decide: z.decide } : {}) } }; }
	estratos(hogares, fen);
	const { aristas } = armarGrupos(hogares, opciones.homofilia ?? RG.grupos.homofilia);
	for (const h of hogares) for (const mm of h.miembros) { mm.g.hogar03.estrato = h.estrato; mm.g.hogar03.tipo = h.tipo; mm.g.hogar03.n = h.miembros.length + h.menores; }
	const capas = opciones.capas ?? RG.red.capas;
	const edges = [...(capas.includes("mundo") ? m.edges.map((e) => ({ ...e, capa: "mundo" })) : []), ...(capas.includes("hogar") ? aristasHogar(hogares).map((e) => ({ src: e.src, dst: e.dst, weight: e.cercania, capa: "hogar" })) : []),
		...(capas.includes("grupo") ? aristas.map((e) => ({ src: e.src, dst: e.dst, weight: e.cercania, capa: "grupo" })) : [])];
	return { gs, edges, direct: m.direct, hogares };
}
if (import.meta.main) for (const caso of [...Object.keys(CASOS), ...(RG.red ? ["mesa-familia"] : [])]) {
	const { gs, edges, direct } = caso === "mesa-familia" ? mesaFamilia() : red(caso);
	escribirJSONL(`${CORRIDAS}/${caso}/red.jsonl`, edges.map((e) => ({ src: e.src, dst: e.dst, ...(e.capa ? { capa: e.capa, cercania: e.weight } : { weight: e.weight }), directo_src: direct.includes(e.src) })));
	escribirJSONL(`${CORRIDAS}/${caso}/genotipos.jsonl`, gs.map(({ f03, ...g }) => g));
	console.log(`red ${caso}: ${gs.length} Mins, ${edges.length} aristas, ${direct.length} con entrega directa`);
}
