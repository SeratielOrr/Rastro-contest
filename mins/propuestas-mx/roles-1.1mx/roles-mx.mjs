// T18 · Roles de pareja «como en México» (modo mx) sobre las reglas 1.1. Puerto de mins/propuestas-mx/scripts/roles-genero.mjs (roles_06 de 0.6mx):
// las mismas fórmulas y claves de sorteo, pero los datos salen del paquete de país (reglas.roles_mx.archivo, formato calibracion-1, bloque
// roles_pareja) y los supuestos de reglas.roles_mx. Funciones puras: sin red, sin escribir nada. Pruebas: node mins/propuestas-mx/roles-1.1mx/prueba-roles-mx.mjs
// Modo: «neutral» = las reglas 1.1 tal cual (este módulo no se usa); «mx» = este módulo. MINS_ROLES manda sobre reglas.roles_mx.modo.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const { worldDraw } = await import(pathToFileURL(join(RAIZ, "rastro-app/src/world/random.ts")).href);

// Bloque de trabajo: supuestos de las reglas + datos del paquete de país. paquete: objeto ya leído (pruebas u otro país) o se lee de RM.archivo.
export function bloqueRoles(reglas, paquete = null) {
	const RM = reglas.roles_mx;
	if (!RM) return null;
	const P = (paquete ?? JSON.parse(readFileSync(join(RAIZ, RM.archivo), "utf8"))).roles_pareja;
	if (!P) throw new Error("roles_mx: el paquete de país no trae el bloque «roles_pareja»");
	return { ...RM, arreglos: P.arreglos, decil_con_menores: P.decil_con_menores, menores_6: { ...RM.menores_6, empleo_mujer: P.empleo_mujer_por_menores_6 },
		cubre: { ...RM.cubre, por_lugar: P.cubre_por_lugar, gasto_mes_por_decil: P.gasto_cuidado_mes_por_decil, factor_precios: P.factor_precios } };
}
export function modoRoles(b, env = process.env) {
	if (!b) return "neutral";
	const m = env[b.env] || b.modo;
	if (!b.modos.includes(m)) throw new Error(`roles_mx: modo «${m}» no válido (${b.modos.join(" | ")})`);
	return m;
}

const CATS = ["los_dos", "solo_el", "solo_ella", "ninguno"];
const clip = (v, a, b) => Math.max(a, Math.min(b, v));
const cache = new WeakMap();
const guardar = (b, k, f) => { let m = cache.get(b); if (!m) cache.set(b, (m = new Map())); if (!m.has(k)) m.set(k, f()); return m.get(k); };
const tabla = (b, lg, hijos) => { const t = b.arreglos[lg]; if (!t) throw new Error(`roles_mx: lugar desconocido «${lg}»`); return hijos ? t.con_menores_12 : t.todas; };
const porPersona = (x, y) => (x.g.person < y.g.person ? -1 : x.g.person > y.g.person ? 1 : 0);
const parejaDe = (h) => h.miembros.filter((m) => m.rel === "adulto");
const refDecil = (b) => guardar(b, "refDecil", () => Object.fromEntries(CATS.map((c) => [c, b.decil_con_menores.reduce((n, f) => n + f[c], 0) / b.decil_con_menores.length])));
const fraccionUnoYMedio = (b, t) => { const U = b.uno_y_medio; return clip((U.horas_completo - t.los_dos.horas_pagadas_ella) / (U.horas_completo - U.horas_poco), 0, U.f_max); };

// Probabilidad de cada arreglo: tabla lugar × hijos, × razón decil / media de los 10 deciles por arreglo, renormalizada; menores de 6 si el hogar lo trae.
// h.decil: decil del hogar dentro de su lugar, con el ingreso antes de los roles.
export function probabilidades(b, h) {
	const hijos = (h.menores ?? 0) > 0, t = tabla(b, h.lugar, hijos);
	let p = Object.fromEntries(CATS.map((c) => [c, t[c].p]));
	const norm = () => { const s = CATS.reduce((n, c) => n + p[c], 0); for (const c of CATS) p[c] /= s; };
	if (h.decil != null) {
		const fila = b.decil_con_menores[h.decil - 1], ref = refDecil(b);
		if (!fila) throw new Error(`roles_mx: decil fuera de 1–10 («${h.decil}»)`);
		for (const c of CATS) p[c] *= fila[c] / ref[c];
		norm();
	}
	if (hijos && h.menores_6 != null) {
		const M = b.menores_6, q = M.empleo_mujer[h.lugar], k = h.menores_6 >= 2 ? "2+" : String(h.menores_6);
		const qref = Object.entries(M.mezcla).reduce((n, [kk, w]) => n + w * q[kk], 0), A = p.los_dos + p.solo_ella, A2 = clip((A * q[k]) / qref, M.piso, 1 - M.piso);
		p.los_dos *= A2 / A; p.solo_ella *= A2 / A; p.solo_el *= (1 - A2) / (1 - A); p.ninguno *= (1 - A2) / (1 - A);
		norm();
	}
	const f = fraccionUnoYMedio(b, t);
	return { los_dos: p.los_dos * (1 - f), uno_y_medio: p.los_dos * f, solo_el: p.solo_el, solo_ella: p.solo_ella, ninguno: p.ninguno };
}
export function sortearArreglo(b, h, seed) {
	const p = probabilidades(b, h), ld = p.los_dos + p.uno_y_medio, su = p.solo_el + p.solo_ella, u = worldDraw(seed, h.id, b.claves.arreglo);
	if (u < ld) return worldDraw(seed, h.id, b.claves.arreglo, "profile", 1) < p.uno_y_medio / ld ? "uno_y_medio" : "los_dos";
	return u < ld + su ? "solo_uno" : "ninguno";
}
// Quién cuida: en pareja de distinto sexo, la mujer (en solo_uno, él con p = solo_ella / (solo_el + solo_ella)); en mismo sexo, sorteo sin leer el sexo.
export function repartirRoles(b, h, seed) {
	const ad = parejaDe(h);
	if (ad.length !== 2) return null;
	const arreglo = sortearArreglo(b, h, seed), u = worldDraw(seed, h.id, b.claves.quien);
	const ella = ad.find((m) => m.g.sexo === "mujer"), el = ad.find((m) => m.g.sexo === "hombre");
	let cuida;
	if (ella && el) {
		if (arreglo === "solo_uno") { const p = probabilidades(b, h); cuida = u < p.solo_ella / (p.solo_el + p.solo_ella) ? el : ella; }
		else cuida = ella;
	} else cuida = [...ad].sort(porPersona)[u < 0.5 ? 0 : 1];
	const P = b.papeles[arreglo], otro = ad.find((m) => m !== cuida);
	return { arreglo, modo: "mx", cuida: cuida.g.person, papeles: { [cuida.g.person]: P.cuida, [otro.g.person]: P.otro } };
}
const calibrarAporte = (b, lg, hijos) => guardar(b, `aporte/${lg}/${hijos}`, () => {
	const t = tabla(b, lg, hijos), a = t.los_dos.aporte_ella, f = fraccionUnoYMedio(b, t), r = b.uno_y_medio.horas_poco / b.uno_y_medio.horas_completo;
	const media = (o) => (1 - f) * (o / (1 + o)) + f * ((o * r) / (1 + o * r));
	let lo = 1e-9, hi = 1e9;
	for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (media(m) < a) lo = m; else hi = m; }
	const o = Math.sqrt(lo * hi);
	return { f, odds_ld: o, odds_uyh: o * r, odds_ninguno: t.ninguno.aporte_ella / (1 - t.ninguno.aporte_ella) };
});
// Multiplicador de ingreso y suma de tiempo y energía de un papel. ctx: { lugar, menores, razon_ingreso? (ingreso base del otro / de quien cuida) }.
export function efectosRol(b, arreglo, papel, ctx) {
	const E = b.efectos, U = b.uno_y_medio, P = b.papeles[arreglo];
	if (!P || (P.cuida !== papel && P.otro !== papel)) throw new Error(`roles_mx: papel «${papel}» no existe en «${arreglo}»`);
	const hijos = (ctx.menores ?? 0) > 0, t = tabla(b, ctx.lugar, hijos), c = calibrarAporte(b, ctx.lugar, hijos), z = ctx.razon_ingreso ?? 1, L = t.los_dos;
	const F = {
		"los_dos/trabaja_y_cuida": [c.odds_ld * z, U.horas_completo, L.horas_no_pagadas_ella],
		"los_dos/trabaja": [1, L.horas_pagadas_el, L.horas_no_pagadas_el],
		"uno_y_medio/cuida_y_trabaja_poco": [c.odds_uyh * z, U.horas_poco, L.horas_no_pagadas_ella],
		"uno_y_medio/provee": [1, L.horas_pagadas_el, L.horas_no_pagadas_el],
		"solo_uno/provee": [1, t.solo_el.horas_pagadas_el, t.solo_el.horas_no_pagadas_el],
		"solo_uno/cuida": [E.ingreso_cuida_solo_uno, t.solo_el.horas_pagadas_ella, t.solo_el.horas_no_pagadas_ella],
		"ninguno/cuida": [E.nivel_ninguno * c.odds_ninguno * z, t.ninguno.horas_pagadas_ella, t.ninguno.horas_no_pagadas_ella],
		"ninguno/sin_empleo": [E.nivel_ninguno, t.ninguno.horas_pagadas_el, t.ninguno.horas_no_pagadas_el],
	};
	const [ingreso, pag, nopag] = F[`${arreglo}/${papel}`], total = pag + nopag, fijo = E.fijos[`${arreglo}/${papel}`];
	return { ingreso, tiempo: fijo ? fijo.tiempo : E.tiempo_por_hora * (E.horas_ref_total - total), energia: fijo ? fijo.energia : -E.energia_por_hora_exceso * Math.max(0, total - E.horas_ref_total), horas: { pagadas: pag, no_pagadas: nopag, total } };
}
// Papeles y efectos de la pareja del hogar. ingresoBase(mm): ingreso sin rol (para la razón de ingresos de la pareja).
export function rolesHogar(b, h, seed, ingresoBase) {
	const r = repartirRoles(b, h, seed);
	if (!r) return null;
	const ad = parejaDe(h), miembros = {};
	for (const m of ad) {
		const otro = ad.find((x) => x !== m), razon = ingresoBase ? ingresoBase(otro) / ingresoBase(m) : undefined;
		miembros[m.g.person] = { papel: r.papeles[m.g.person], ...efectosRol(b, r.arreglo, r.papeles[m.g.person], { lugar: h.lugar, menores: h.menores ?? 0, razon_ingreso: razon }) };
	}
	return { ...r, miembros };
}
// Quién cubre el cuidado cuando los dos trabajan con menores (solo arreglo los_dos). h.decil_nacional 1–10, h.disponible MXN al mes del hogar.
export function quienCubre(b, h, seed, arreglo) {
	const C = b.cubre, disp = Number.isFinite(h.disponible) ? h.disponible : null;
	if (arreglo !== "los_dos" || !((h.menores ?? 0) > 0)) return { cubre: "no_aplica", costo: 0, sin_alcance: false, tiempo: 0, energia: 0 };
	const d = h.decil_nacional;
	if (!Number.isInteger(d) || d < 1 || d > 10) throw new Error("roles_mx: quienCubre necesita h.decil_nacional (1–10)");
	const grupo = Object.keys(C.grupos_decil).find((g) => d >= C.grupos_decil[g][0] && d <= C.grupos_decil[g][1]), tb = C.por_lugar[h.lugar]?.[grupo];
	if (!tb) throw new Error(`roles_mx: sin tabla de cuidado para «${h.lugar}» / «${grupo}»`);
	const libre = h.miembros.some((m) => C.rel_otro_adulto.includes(m.rel) && C.ocupaciones_sin_empleo.includes(m.g.ocupacion));
	let cubre = "otro_adulto";
	if (!libre) { const s = tb.otro_adulto + tb.pagado + tb.nadie, u = worldDraw(seed, h.id, b.claves.cubre) * s; cubre = u < tb.otro_adulto ? "otro_adulto" : u < tb.otro_adulto + tb.pagado ? "pagado" : "nadie"; }
	let costo = 0, sin_alcance = false;
	if (cubre === "pagado") {
		if (disp === null) throw new Error("roles_mx: quienCubre necesita h.disponible");
		costo = Math.round(C.gasto_mes_por_decil[d - 1] * C.factor_precios);
		if (disp < costo * C.colchon) { cubre = "nadie"; costo = 0; sin_alcance = true; }
	}
	const e = C.efectos_adultos[cubre];
	return { cubre, costo, sin_alcance, tiempo: e.tiempo, energia: e.energia };
}
// Decil de cada hogar dentro de su lugar con el ingreso antes de los roles (orden y desempate como calibrar07 de roles-pais.mjs).
export function decilesAntesDeRoles(hogares, ingresoBase) {
	const lugares = [...new Set(hogares.map((h) => h.lugar))].sort();
	for (const lg of lugares) {
		const o = hogares.filter((h) => h.lugar === lg).map((h) => [h, h.miembros.reduce((n, mm) => n + ingresoBase(mm), 0)]).sort((p, q) => p[1] - q[1] || (p[0].id < q[0].id ? -1 : 1));
		for (let d = 0; d < 10; d++) for (const [h] of o.slice(Math.floor((d * o.length) / 10), Math.floor(((d + 1) * o.length) / 10))) h.decil_previo = d + 1;
	}
	return hogares;
}
