// Fase 1b · Hogares (plan-familias §1). Junta a los Mins que ya existen en hogares, con sorteos de clave propia (vida.*).
// No crea ni cambia ningún Min. Los menores no son Mins: son un número. Todos los parámetros vienen de reglas-0.3.json.
import { CORRIDAS, calib, campana, escribirJSONL, importar, leerJSONL, reglas as R } from "./comun.mjs";
// Reglas 0.7: el hogar se arma con Mins del mismo lugar.
const mismoLugar = (a, b) => !calib || a.lugar === b.lugar;
import { prepararHogares } from "./roles-pais.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed;
const tramo = (lista, edad) => lista.find((t) => edad <= t.hasta);
function elegir(p, u) { const pares = Object.entries(p); let s = u * pares.reduce((n, [, v]) => n + v, 0); for (const [k, v] of pares) { s -= v; if (s < 0) return k; } return pares.at(-1)[0]; }
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;

// Sexo, rol y salud: sorteos nuevos. Se guardan en el genotipo de 0.3 (los campos de 0.2 no cambian).
export function sortearVida(g) {
	const H = R.hogar;
	const pm = calib ? [...calib.p_mujer[g.lugar]].reverse().find((x) => g.edad >= x.desde)?.p ?? R.sexo.p_mujer : R.sexo.p_mujer;
	g.sexo = worldDraw(S, g.person, R.sexo.sorteo) < pm ? "mujer" : "hombre";
	const pr0 = tramo(H.rol.tramos, g.edad).p, es = H.rol.escala_solo ?? 1;
	const prR = es === 1 || !("solo" in pr0) ? pr0 : { ...pr0, solo: pr0.solo * es, ...("pareja" in pr0 ? { pareja: pr0.pareja + pr0.solo * (1 - es) } : {}) };
	let rol = elegir(prR, worldDraw(S, g.person, H.rol.sorteo));
	if ((rol === "hijo" || rol === "companeros") && g.a_cargo > 0) rol = "pareja";
	g.rol = rol;
	const pr = tramo(R.salud.prevalencia, g.edad), us = worldDraw(S, g.person, R.salud.sorteo);
	g.salud = us < pr.grave ? "grave" : us < pr.grave + pr.leve ? "leve" : "sano";
	g.orden = worldDraw(S, g.person, H.orden.sorteo);
	return g;
}
const porOrden = (a, b) => a.orden - b.orden || (a.person < b.person ? -1 : 1);
// Mínimo como reduce((x, y) => (f(y) < f(x) ? y : x)), con f calculada una vez por elemento (mismo resultado y mismos empates).
const minPor = (lista, f) => { let mejor = lista[0], fm = f(mejor); for (let i = 1; i < lista.length; i++) { const v = f(lista[i]); if (v < fm) { mejor = lista[i]; fm = v; } } return mejor; };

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
				for (const b of porEdad.get(e) ?? []) { if (cands.length >= PA.candidatos) break; if (libre.has(b) && b.sexo === sexo && mismoLugar(a, b)) cands.push(b); }
		if (!cands.length) { nuevo([{ g: a, rel: "adulto" }], a.a_cargo); continue; }
		const score = (b) => Math.abs(a.edad - b.edad) / PA.dif_edad_max + PA.homogamia * Math.abs(a.u_ingreso - b.u_ingreso) + PA.ruido * worldDraw(S, a.person, PA.sorteo, b.person);
		const b = minPor(cands, score);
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
		for (const b of comp) { if (grupo.length >= H.companeros.tamano) break; if (!usado.has(b) && Math.abs(a.edad - b.edad) <= H.companeros.dif_edad_max && mismoLugar(a, b)) { usado.add(b); grupo.push(b); } }
		nuevo(grupo.map((g) => ({ g, rel: grupo.length > 1 ? "companero" : "adulto" })), 0);
	}
	const capacidad = (h) => H.tamano_max - h.miembros.length - h.menores;
	const conAdultos = () => { const mp = new Map(); for (const h of hogares) for (const mm of h.miembros) if (mm.rel === "adulto") (mp.get(mm.g.edad) ?? mp.set(mm.g.edad, []).get(mm.g.edad)).push(h); return mp; };
	// Índice por (lugar, edad) con el mismo orden que conAdultos(). Un hogar que ya no puede recibir a nadie (sin capacidad, con compañeros
	// o, para los mayores, con un padre_mayor) nunca vuelve a ser candidato: se quita de la lista al pasar (el orden de los demás no cambia).
	const indice = (idx) => { const mp = new Map(); for (const [e, hs] of idx) for (const h of hs) { const k = (calib ? h.miembros[0].g.lugar : "") + "|" + e; (mp.get(k) ?? mp.set(k, []).get(k)).push(h); } return mp; };
	const vivos = (mp, k, muerto) => { const l = mp.get(k); if (!l) return []; let j = 0; for (let i = 0; i < l.length; i++) if (!muerto(l[i])) l[j++] = l[i]; l.length = j; return l; };
	const lugarDe = (g) => (calib ? g.lugar : "");
	// Hijos adultos que viven con sus padres
	const HI = H.hijo;
	let idx = conAdultos(), IX = indice(idx);
	const muertoHijo = (h) => capacidad(h) <= 0 || h.miembros.some((mm) => mm.rel === "companero");
	for (const c of genotipos.filter((g) => g.rol === "hijo").sort(porOrden)) {
		const centro = c.edad + Math.round((HI.dif_edad[0] + HI.dif_edad[1]) / 2), cands = new Set();
		for (let d = 0; d <= (HI.dif_edad[1] - HI.dif_edad[0]) / 2 + 1 && cands.size < HI.candidatos; d++)
			for (const e of d ? [centro - d, centro + d] : [centro]) {
				if (e - c.edad < HI.dif_edad[0] || e - c.edad > HI.dif_edad[1]) continue;
				// Igual que recorrer idx.get(e) con capacidad > 0, sin compañeros y mismo lugar (h.miembros[0] fija el lugar del hogar).
				for (const h of vivos(IX, lugarDe(c) + "|" + e, muertoHijo)) if (mismoLugar(c, h.miembros[0].g)) cands.add(h);
			}
		if (!cands.size) { nuevo([{ g: c, rel: "adulto" }], 0); continue; }
		const adultos = (h) => h.miembros.filter((mm) => mm.rel === "adulto").map((mm) => mm.g);
		const score = (h) => HI.homogamia * Math.abs(c.u_ingreso - media(adultos(h).map((g) => g.u_ingreso))) + HI.ruido * worldDraw(S, c.person, HI.sorteo, adultos(h)[0].person);
		const h = minPor([...cands], score);
		h.miembros.push({ g: c, rel: "hijo" }); hogarDe.set(c.id, h);
	}
	// Mayores que viven con un hijo adulto
	idx = conAdultos(); IX = indice(idx);
	const muertoMayor = (h) => capacidad(h) <= 0 || h.miembros.some((mm) => mm.rel === "companero" || mm.rel === "padre_mayor");
	for (const v of genotipos.filter((g) => g.rol === "con_hijos").sort(porOrden)) {
		const cands = [];
		for (let e = v.edad - HI.dif_edad[1]; e <= v.edad - HI.dif_edad[0]; e++) for (const h of vivos(IX, lugarDe(v) + "|" + e, muertoMayor)) if (!h.miembros.some((mm) => mm.g === v) && mismoLugar(v, h.miembros[0].g)) cands.push(h);
		if (!cands.length) { nuevo([{ g: v, rel: "adulto" }], v.a_cargo); continue; }
		const u = (h) => worldDraw(S, v.person, H.con_hijos.sorteo, h.miembros[0].g.person);
		const h = minPor(cands, u);
		h.miembros.push({ g: v, rel: "padre_mayor" }); hogarDe.set(v.id, h);
	}
	// Id, menores con tope, tipo y a_cargo de 0.3
	for (const h of hogares) {
		h.miembros.sort((a, b) => (a.g.person < b.g.person ? -1 : 1));
		h.id = "h-" + h.miembros[0].g.person;
		h.menores = Math.max(0, Math.min(h.menores, H.tamano_max - h.miembros.length));
		if (calib) h.lugar = h.miembros[0].g.lugar;
		// Reglas 0.7: hogares de 5 o más (menores extra, no son Mins), solo en hogares con al menos «desde_menores» menores.
		if (H.menores_extra && h.menores >= H.menores_extra.desde_menores) { const X = H.menores_extra, u = worldDraw(S, h.id, R.calibracion.sorteos.menores_extra), ex = (X.por_lugar_extra[h.lugar] ?? 0);
			const p = Object.entries(X.p).map(([k, v]) => [Number(k), k === "0" ? Math.max(0, v - ex) : k === "2" ? v + ex : v]); let s = u * p.reduce((n, [, v]) => n + v, 0), k = 0; for (const [kk, v] of p) { s -= v; if (s < 0) { k = kk; break; } }
			h.menores = Math.min(h.menores + k, H.tamano_max - h.miembros.length); }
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
	...(calib ? { lugar: h.lugar, decil_lugar: h.decil_lugar ?? null, decil_nacional: h.decil_nacional ?? null, margen_aditivo: h.margen_aditivo ?? 0, ...(R.ingreso_pais?.dispersion_margen ? { margen_objetivo: h.margen_objetivo ?? null } : {}), ...(R.ingreso_pais?.dispersion_hogar ? { margen_objetivo_hogar: h.margen_objetivo_hogar ?? h.margen_objetivo ?? null, factor_cola: h.factor_cola ?? 1 } : {}), colchon: h.colchon ?? 0, patrimonio: h.patrimonio ?? null, politica: h.politica ?? null } : {}),
	...(R.roles ? { factor_pais: h.factor_pais, decil_pais: h.decil_pais ?? null } : {}), ...(R.datos_pais?.margen ? { factor_margen: h.factor_margen, margen_objetivo: h.margen_objetivo } : {}),
	integrantes: h.miembros.map((mm) => ({ min_id: mm.g.id, person: mm.g.person, relacion: mm.rel, a_cargo: mm.a_cargo03, ...(R.roles ? { rol_pareja: mm.rol_pareja, decide: mm.decide } : {}), ...(R.salario_minimo || R.cola_alta ? { extra_ingreso: mm.extra_ingreso ?? 0, extra_motivo: mm.extra_motivo ?? null } : {}) })) });
// Reconstruye los hogares guardados con los genotipos (para fenotipo y grupos).
export function leerHogares(genotipos) {
	const porId = new Map(genotipos.map((g) => [g.id, g]));
	return leerJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`).map((f) => ({ ...f, miembros: f.integrantes.map((i) => ({ g: porId.get(i.min_id), rel: i.relacion, a_cargo03: i.a_cargo, rol_pareja: i.rol_pareja ?? null, decide: i.decide ?? false, extra_ingreso: i.extra_ingreso ?? 0, extra_motivo: i.extra_motivo ?? null })) }));
}
if (import.meta.main) {
	if (!R.hogar) { console.log("hogares: las reglas no tienen bloque «hogar»; no corre"); process.exit(0); }
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`);
	const { hogares, mismoSexo } = armarHogares(gs);
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`, hogares.map(filaHogar));
	console.log(`hogares: ${hogares.length} hogares, ${mismoSexo} parejas del mismo sexo`);
}
