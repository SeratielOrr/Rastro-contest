// Fase 1b · Hogares (plan-familias §1). Junta a los Mins que ya existen en hogares, con sorteos de clave propia (vida.*).
// No crea ni cambia ningún Min. Los menores no son Mins: son un número. Todos los parámetros vienen de reglas-0.3.json.
import { CORRIDAS, campana, escribirJSONL, importar, leerJSONL, reglas as R } from "./comun.mjs";
import { prepararHogares } from "./roles-pais.mjs";
import { sincronizarGenotipos } from "./lugar.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed;
const tramo = (lista, edad) => lista.find((t) => edad <= t.hasta);
function elegir(p, u) { const pares = Object.entries(p); let s = u * pares.reduce((n, [, v]) => n + v, 0); for (const [k, v] of pares) { s -= v; if (s < 0) return k; } return pares.at(-1)[0]; }
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;

// Sexo, rol y salud: sorteos nuevos. Se guardan en el genotipo de 0.3 (los campos de 0.2 no cambian).
export function sortearVida(g) {
	const H = R.hogar;
	g.sexo = worldDraw(S, g.person, R.sexo.sorteo) < R.sexo.p_mujer ? "mujer" : "hombre";
	let rol = elegir(tramo(H.rol.tramos, g.edad).p, worldDraw(S, g.person, H.rol.sorteo));
	if ((rol === "hijo" || rol === "companeros") && g.a_cargo > 0) rol = "pareja";
	g.rol = rol;
	const pr = tramo(R.salud.prevalencia, g.edad), us = worldDraw(S, g.person, R.salud.sorteo);
	g.salud = us < pr.grave ? "grave" : us < pr.grave + pr.leve ? "leve" : "sano";
	g.orden = worldDraw(S, g.person, H.orden.sorteo);
	return g;
}
const porOrden = (a, b) => a.orden - b.orden || (a.person < b.person ? -1 : 1);

// Armado en orden fijo: parejas → solos → compañeros → hijos adultos → mayores con hijos → menores y tipo.
export function armarHogares(genotipos) {
	const H = R.hogar, hogares = [], hogarDe = new Map();
	const nuevo = (miembros, menores) => { const h = { miembros, menores }; hogares.push(h); for (const mm of miembros) hogarDe.set(mm.g.id, h); return h; };
	// Parejas
	const PA = H.pareja, parejas = genotipos.filter((g) => g.rol === "pareja").sort(porOrden), libre = new Set(parejas), porEdad = new Map();
	for (const g of parejas) (porEdad.get(g.edad) ?? porEdad.set(g.edad, []).get(g.edad)).push(g);
	let mismoSexo = 0;
	for (const a of parejas) {
		if (!libre.has(a)) continue;
		libre.delete(a);
		const mismo = worldDraw(S, a.person, PA.sorteo_mismo_sexo) < PA.p_mismo_sexo;
		const sexo = mismo ? a.sexo : a.sexo === "mujer" ? "hombre" : "mujer", cands = [];
		for (let d = 0; d <= PA.dif_edad_max && cands.length < PA.candidatos; d++)
			for (const e of d ? [a.edad - d, a.edad + d] : [a.edad])
				for (const b of porEdad.get(e) ?? []) { if (cands.length >= PA.candidatos) break; if (libre.has(b) && b.sexo === sexo) cands.push(b); }
		if (!cands.length) { nuevo([{ g: a, rel: "adulto" }], a.a_cargo); continue; }
		const score = (b) => Math.abs(a.edad - b.edad) / PA.dif_edad_max + PA.homogamia * Math.abs(a.u_ingreso - b.u_ingreso) + PA.ruido * worldDraw(S, a.person, PA.sorteo, b.person);
		const b = cands.reduce((x1, x2) => (score(x2) < score(x1) ? x2 : x1));
		libre.delete(b); if (mismo) mismoSexo++;
		nuevo([{ g: a, rel: "adulto" }, { g: b, rel: "adulto" }], Math.max(a.a_cargo, b.a_cargo));
	}
	// Solos
	for (const g of genotipos.filter((g) => g.rol === "solo").sort(porOrden)) nuevo([{ g, rel: "adulto" }], g.a_cargo);
	// Compañeros
	const comp = genotipos.filter((g) => g.rol === "companeros").sort(porOrden), usado = new Set();
	for (const a of comp) {
		if (usado.has(a)) continue; usado.add(a);
		const grupo = [a];
		for (const b of comp) { if (grupo.length >= H.companeros.tamano) break; if (!usado.has(b) && Math.abs(a.edad - b.edad) <= H.companeros.dif_edad_max) { usado.add(b); grupo.push(b); } }
		nuevo(grupo.map((g) => ({ g, rel: grupo.length > 1 ? "companero" : "adulto" })), 0);
	}
	const capacidad = (h) => H.tamano_max - h.miembros.length - h.menores;
	const conAdultos = () => { const mp = new Map(); for (const h of hogares) for (const mm of h.miembros) if (mm.rel === "adulto") (mp.get(mm.g.edad) ?? mp.set(mm.g.edad, []).get(mm.g.edad)).push(h); return mp; };
	// Hijos adultos que viven con sus padres
	const HI = H.hijo;
	let idx = conAdultos();
	for (const c of genotipos.filter((g) => g.rol === "hijo").sort(porOrden)) {
		const centro = c.edad + Math.round((HI.dif_edad[0] + HI.dif_edad[1]) / 2), cands = new Set();
		for (let d = 0; d <= (HI.dif_edad[1] - HI.dif_edad[0]) / 2 + 1 && cands.size < HI.candidatos; d++)
			for (const e of d ? [centro - d, centro + d] : [centro]) {
				if (e - c.edad < HI.dif_edad[0] || e - c.edad > HI.dif_edad[1]) continue;
				for (const h of idx.get(e) ?? []) if (capacidad(h) > 0 && !h.miembros.some((mm) => mm.rel === "companero")) cands.add(h);
			}
		if (!cands.size) { nuevo([{ g: c, rel: "adulto" }], 0); continue; }
		const adultos = (h) => h.miembros.filter((mm) => mm.rel === "adulto").map((mm) => mm.g);
		const score = (h) => HI.homogamia * Math.abs(c.u_ingreso - media(adultos(h).map((g) => g.u_ingreso))) + HI.ruido * worldDraw(S, c.person, HI.sorteo, adultos(h)[0].person);
		const h = [...cands].reduce((h1, h2) => (score(h2) < score(h1) ? h2 : h1));
		h.miembros.push({ g: c, rel: "hijo" }); hogarDe.set(c.id, h);
	}
	// Mayores que viven con un hijo adulto
	idx = conAdultos();
	for (const v of genotipos.filter((g) => g.rol === "con_hijos").sort(porOrden)) {
		const cands = [];
		for (let e = v.edad - HI.dif_edad[1]; e <= v.edad - HI.dif_edad[0]; e++) for (const h of idx.get(e) ?? []) if (capacidad(h) > 0 && !h.miembros.some((mm) => mm.rel === "companero" || mm.rel === "padre_mayor" || mm.g === v)) cands.push(h);
		if (!cands.length) { nuevo([{ g: v, rel: "adulto" }], v.a_cargo); continue; }
		const u = (h) => worldDraw(S, v.person, H.con_hijos.sorteo, h.miembros[0].g.person);
		const h = cands.reduce((h1, h2) => (u(h2) < u(h1) ? h2 : h1));
		h.miembros.push({ g: v, rel: "padre_mayor" }); hogarDe.set(v.id, h);
	}
	// Id, menores con tope, tipo y a_cargo de 0.3
	for (const h of hogares) {
		h.miembros.sort((a, b) => (a.g.person < b.g.person ? -1 : 1));
		h.id = "h-" + h.miembros[0].g.person;
		h.menores = Math.max(0, Math.min(h.menores, H.tamano_max - h.miembros.length));
		const n = h.miembros.length, ad = h.miembros.filter((mm) => mm.rel === "adulto").length, hijos = h.miembros.filter((mm) => mm.rel === "hijo").length;
		h.tipo = h.miembros.some((mm) => mm.rel === "companero") ? "companeros" : h.miembros.some((mm) => mm.rel === "padre_mayor") ? "extendido"
			: n === 1 ? (h.menores ? "monoparental" : "unipersonal") : ad === 2 ? (hijos || h.menores ? "nuclear" : "pareja") : "monoparental";
		const dep = h.miembros.filter((mm) => mm.rel === "hijo" && H.a_cargo.dependientes.includes(mm.g.ocupacion)).length;
		for (const mm of h.miembros) mm.a_cargo03 = mm.rel === "adulto" ? Math.min(H.a_cargo.tope, h.menores + dep) : 0;
	}
	if (R.roles) prepararHogares(hogares);
	return { hogares, hogarDe, mismoSexo };
}

export const filaHogar = (h) => ({ id: h.id, tipo: h.tipo, menores: h.menores, estrato: h.estrato ?? null, grupo: h.grupo ?? null, vivienda: h.id,
	...(R.roles ? { factor_pais: h.factor_pais, decil_pais: h.decil_pais ?? null } : {}), ...(R.lugar ? { lugar: h.lugar, decil_lugar: h.decil_lugar ?? null } : {}), ...(R.roles_06 && h.roles06 ? { roles06: h.roles06 } : {}), ...(R.datos_pais?.margen ? { factor_margen: h.factor_margen, margen_objetivo: h.margen_objetivo } : {}),
	integrantes: h.miembros.map((mm) => ({ min_id: mm.g.id, person: mm.g.person, relacion: mm.rel, a_cargo: mm.a_cargo03, ...(R.roles ? { rol_pareja: mm.rol_pareja, decide: mm.decide } : {}), ...(mm.efectos06 ? { efectos06: mm.efectos06 } : {}) })) });
// Reconstruye los hogares guardados con los genotipos (para fenotipo y grupos).
export function leerHogares(genotipos) {
	const porId = new Map(genotipos.map((g) => [g.id, g]));
	return leerJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`).map((f) => ({ ...f, miembros: f.integrantes.map((i) => ({ g: porId.get(i.min_id), rel: i.relacion, a_cargo03: i.a_cargo, rol_pareja: i.rol_pareja ?? null, decide: i.decide ?? false, ...(i.efectos06 ? { efectos06: i.efectos06 } : {}) })) }));
}
if (import.meta.main) {
	if (!R.hogar) { console.log("hogares: las reglas no tienen bloque «hogar»; no corre"); process.exit(0); }
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`);
	const { hogares, mismoSexo } = armarHogares(gs);
	if (R.lugar) sincronizarGenotipos(hogares);
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`, hogares.map(filaHogar));
	console.log(`hogares: ${hogares.length} hogares, ${mismoSexo} parejas del mismo sexo`);
}
