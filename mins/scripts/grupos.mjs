// Fase 1b · Estratos y grupos de familias (plan-familias §4). Escribe hogares.jsonl con estrato y grupo, y grupos.jsonl
// con las aristas de hogar y de grupo (origen, destino, capa, cercanía). Uso: MINS_REGLAS=0.3 node mins/scripts/grupos.mjs [--homofilia h]
import { CORRIDAS, calib, campana, escribirJSONL, importar, leerJSONL, reglas as R } from "./comun.mjs";
// Reglas 0.7 (propuesta 13): inclinación política del barrio (grupo × lugar), normal con media y desviación por sección del PREP; nunca por ingreso.
export function politica(hogares) {
	if (!calib || !R.politica) return;
	for (const h of hogares) { const P = calib.politica.por_lugar[h.lugar], k = `${h.grupo}|${h.lugar}`, so = R.calibracion.sorteos.politica;
		const u1 = Math.max(1e-9, worldDraw(S, k, so + ".1")), u2 = worldDraw(S, k, so + ".2"), z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
		h.politica = Math.round(1000 * Math.max(0, Math.min(1, P.media + P.desv * z))) / 1000; }
}
import { filaHogar, leerHogares } from "./hogares.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed, G = R.grupos;

export function estratos(hogares, fen) {
	for (const h of hogares) h.pc = h.miembros.reduce((n, mm) => n + fen.get(mm.g.id).ingresoMXN, 0) / (h.miembros.length + G.per_capita_menor * h.menores);
	[...hogares].sort((a, b) => a.pc - b.pc || (a.id < b.id ? -1 : 1)).forEach((h, i, arr) => { h.estrato = 1 + Math.floor((i * G.estratos) / arr.length); });
}
export function armarGrupos(hogares, hom = G.homofilia) {
	const nG = {}; for (let e = 1; e <= G.estratos; e++) nG[e] = Math.ceil(hogares.filter((h) => h.estrato === e).length / G.hogares_por_grupo);
	const grupos = new Map();
	for (const h of hogares) {
		const otros = Array.from({ length: G.estratos }, (_, k) => k + 1).filter((e) => e !== h.estrato);
		const destino = worldDraw(S, h.id, G.sorteo + ".mezcla") < hom ? h.estrato : otros[Math.floor(worldDraw(S, h.id, G.sorteo + ".otro") * otros.length)];
		const gid = `g${destino}-${Math.floor(worldDraw(S, h.id, G.sorteo + ".indice") * nG[destino])}`;
		h.grupo = gid; (grupos.get(gid) ?? grupos.set(gid, []).get(gid)).push(h);
	}
	const aristas = [];
	for (const [gid, hs] of grupos) {
		const mins = hs.flatMap((h) => h.miembros.map((mm) => ({ g: mm.g, h })));
		for (const a of mins) mins.filter((b) => b.h !== a.h).map((b) => [b, worldDraw(S, a.g.person, G.sorteo + ".contacto", b.g.person)]).sort((p, q) => p[1] - q[1]).slice(0, G.contactos_por_min)
			.forEach(([b]) => aristas.push({ src: a.g.person, dst: b.g.person, capa: "grupo", cercania: R.red.cercania.grupo, grupo: gid }));
	}
	return { grupos, aristas };
}
export function aristasHogar(hogares) {
	return hogares.flatMap((h) => h.miembros.flatMap((a) => h.miembros.filter((b) => b !== a).map((b) => ({ src: a.g.person, dst: b.g.person, capa: "hogar", cercania: R.red.cercania.hogar, hogar: h.id }))));
}
if (import.meta.main) {
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), fs = leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`);
	const fen = new Map(fs.map((f) => [f.id, f]));
	const hogares = leerHogares(gs);
	estratos(hogares, fen);
	const { grupos, aristas } = armarGrupos(hogares);
	politica(hogares);
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`, hogares.map(filaHogar));
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/grupos.jsonl`, [...aristasHogar(hogares), ...aristas]);
	console.log(`grupos: ${grupos.size} grupos, ${aristas.length} aristas de grupo`);
}
