// Reglas 0.4: roles de pareja por hogar (sin leer el sexo) y calibración del ingreso por hogar con datos de país.
// prepararHogares(hogares) pone en cada hogar: factor_pais y, en cada integrante, rol_pareja y decide. Sin red.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, campana, importar, reglas as R } from "./comun.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { calibrarPorLugar, unificarLugar } from "./lugar.mjs";
import { decilesPrevios, rolesHogar } from "./roles-genero.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed;
export const datosPais = R.datos_pais ? JSON.parse(readFileSync(join(RAIZ, R.datos_pais.archivo), "utf8")) : null;
export function asignarRoles(h) {
	const RO = R.roles, ad = h.miembros.filter((mm) => mm.rel === "adulto");
	for (const mm of h.miembros) { mm.rol_pareja = mm.rel === "adulto" ? "ambos" : null; mm.decide = mm.rel === "companero"; }
	if (ad.length === 1) { ad[0].decide = true; return; }
	if (ad.length < 2) return;
	if (R.roles_06) return asignarRoles06(h, ad);
	const [a, b] = [...ad].sort((x, y) => worldDraw(S, x.g.person, RO.sorteo_quien) - worldDraw(S, y.g.person, RO.sorteo_quien) || (x.g.person < y.g.person ? -1 : 1));
	const uR = worldDraw(S, h.id, RO.sorteo_reparto), uD = worldDraw(S, h.id, RO.sorteo_decide);
	if (uR < RO.reparto.provee_y_cuida) { a.rol_pareja = "cuida"; b.rol_pareja = "provee"; (uD < RO.p_decide_cuida ? a : b).decide = true; }
	else (uD < 0.5 ? a : b).decide = true;
}
// Reglas 0.6 (bloque roles_06): arreglo y papeles de la pareja por hogar (roles-genero.mjs). mm.rol_pareja guarda el papel, mm.efectos06 sus efectos
// (ingreso, tiempo, energía) y h.roles06 el arreglo. Quién decide las compras se sortea como en 0.5.
// El arreglo se sortea con el decil DENTRO del lugar (uniforme en cada lugar): roles-genero.mjs normaliza el gradiente por decil con el promedio simple de
// los 10 deciles, y con el decil nacional equivalente el nivel del lugar se contaría dos veces (cdmx cae en deciles altos, el campo en bajos). Sin lugar, el decil previo.
function asignarRoles06(h, ad) {
	const r = rolesHogar(R.lugar ? { ...h, decil_pais: h.decil_lugar } : h, { bloque: R.roles_06, ingresoBase: (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN });
	if (r) {
		h.roles06 = { arreglo: r.arreglo, modo: r.modo, cuida: r.cuida };
		for (const mm of ad) { const m = r.miembros[mm.g.person]; mm.rol_pareja = m.papel; mm.efectos06 = { ingreso: m.ingreso, tiempo: m.tiempo, energia: m.energia }; }
	}
	(worldDraw(S, h.id, R.roles.sorteo_decide) < 0.5 ? ad[0] : ad[1]).decide = true;
}
// Multiplicador de ingreso del rol: el de roles_06 si el integrante lo trae; si no, el de 0.4/0.5.
const efIngreso = (mm) => mm.efectos06?.ingreso ?? (mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1);
// Ingreso del integrante con el rol (antes de calibrar).
export const ingresoConRol = (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN * efIngreso(mm);
// Decil nacional previo a los roles (los roles cambian el ingreso y el arreglo se sortea con el decil). Con lugar es el nacional equivalente
// (calibración por lugar sin roles); sin lugar, el rango por ingreso sin rol. calibrar() lo sobrescribe después.
function decilesAntesDeRoles(hogares) {
	const base = (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 });
	if (R.lugar) calibrarPorLugar(hogares, (mm) => { const f = base(mm); return [f.ingresoMXN, f.disponibleMXN]; });
	else decilesPrevios(hogares, (h) => h.miembros.reduce((n, mm) => n + base(mm).ingresoMXN, 0));
}
export function calibrar(hogares) {
	for (const h of hogares) { h.factor_pais = 1; h.factor_margen = 1; }
	if (R.lugar) return calibrarPorLugar(hogares, (mm) => { const f = fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }), e = efIngreso(mm); return [f.ingresoMXN * e, f.disponibleMXN * e]; });
	if (!datosPais) return;
	const infl = R.datos_pais.inflacion && datosPais.precios ? datosPais.precios.factor : 1;
	const D = datosPais.tabla.deciles.map((v) => (infl * v) / datosPais.meses_por_periodo);
	const G = R.datos_pais.margen && datosPais.gasto ? datosPais.gasto.deciles : null;
	const orden = hogares.map((h) => [h, h.miembros.reduce((n, mm) => n + ingresoConRol(mm), 0)]).sort((p, q) => p[1] - q[1] || (p[0].id < q[0].id ? -1 : 1));
	for (let d = 0; d < 10; d++) {
		const s = orden.slice(Math.floor((d * orden.length) / 10), Math.floor(((d + 1) * orden.length) / 10));
		const m = s.reduce((n, [, v]) => n + v, 0) / s.length;
		for (const [h] of s) { h.factor_pais = D[d] / m; h.decil_pais = d + 1; }
		if (G) { // margen del decil: disponible medio / ingreso medio = objetivo (ya con el rol; antes de salud y transferencias)
			const obj = Math.max(R.datos_pais.margen.piso, (datosPais.tabla.deciles[d] - G[d]) / datosPais.tabla.deciles[d]);
			let ing = 0, disp = 0; for (const [h] of s) for (const mm of h.miembros) { const f = fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }), e = efIngreso(mm); ing += f.ingresoMXN * e; disp += f.disponibleMXN * e; }
			for (const [h] of s) { h.factor_margen = obj / (disp / ing); h.margen_objetivo = obj; }
		}
	}
}
export function prepararHogares(hogares) {
	if (!R.roles && !R.roles_06) return hogares;
	if (R.lugar) unificarLugar(hogares);
	if (R.roles_06) decilesAntesDeRoles(hogares);
	for (const h of hogares) asignarRoles(h);
	calibrar(hogares);
	return hogares;
}
