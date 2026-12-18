// Reglas 0.4: roles de pareja por hogar (sin leer el sexo) y calibración del ingreso por hogar con datos de país.
// prepararHogares(hogares) pone en cada hogar: factor_pais y, en cada integrante, rol_pareja y decide. Sin red.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, calib, campana, importar, reglas as R } from "./comun.mjs";
import { fenotipo } from "./fenotipo.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed;
export const datosPais = R.datos_pais ? JSON.parse(readFileSync(join(RAIZ, R.datos_pais.archivo), "utf8")) : null;
export function asignarRoles(h) {
	const RO = R.roles, ad = h.miembros.filter((mm) => mm.rel === "adulto");
	for (const mm of h.miembros) { mm.rol_pareja = mm.rel === "adulto" ? "ambos" : null; mm.decide = mm.rel === "companero"; }
	if (ad.length === 1) { ad[0].decide = true; return; }
	if (ad.length < 2) return;
	const [a, b] = [...ad].sort((x, y) => worldDraw(S, x.g.person, RO.sorteo_quien) - worldDraw(S, y.g.person, RO.sorteo_quien) || (x.g.person < y.g.person ? -1 : 1));
	const uR = worldDraw(S, h.id, RO.sorteo_reparto), uD = worldDraw(S, h.id, RO.sorteo_decide);
	if (uR < RO.reparto.provee_y_cuida) { a.rol_pareja = "cuida"; b.rol_pareja = "provee"; (uD < RO.p_decide_cuida ? a : b).decide = true; }
	else (uD < 0.5 ? a : b).decide = true;
}
// Ingreso del integrante con el rol (antes de calibrar).
export const ingresoConRol = (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN * (mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1);
// Reglas 0.7: deciles dentro de cada lugar (ingreso corriente × INPC), margen con ingreso monetario y sin piso (aditivo),
// decil del país (para patrimonio y exposición) y patrimonio por hogar. Todo desde calib (archivo de calibración).
function calibrar07(hogares) {
	const C = calib, IP = R.ingreso_pais, infl = IP.inflacion ? C.precios.factor : 1;
	const tot = new Map();
	for (const lugar of C.lugares) {
		const hs = hogares.filter((h) => h.lugar === lugar), D = C.deciles[lugar];
		const orden = hs.map((h) => [h, h.miembros.reduce((n, mm) => n + ingresoConRol(mm), 0)]).sort((p, q) => p[1] - q[1] || (p[0].id < q[0].id ? -1 : 1));
		for (let d = 0; d < 10; d++) {
			const s = orden.slice(Math.floor((d * orden.length) / 10), Math.floor(((d + 1) * orden.length) / 10));
			if (!s.length) continue;
			const m = s.reduce((n, [, v]) => n + v, 0) / s.length, obj = (D[d].ingreso_monetario - D[d].gasto_monetario) / D[d].ingreso_corriente;
			let ing = 0, disp = 0; for (const [h] of s) for (const mm of h.miembros) { const f = fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }), e = mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1; ing += f.ingresoMXN * e; disp += f.disponibleMXN * e; }
			for (const [h, v] of s) { h.factor_pais = (infl * D[d].ingreso_corriente) / m; h.decil_lugar = d + 1; h.decil_pais = d + 1; h.factor_margen = 1; h.margen_objetivo = Math.round(obj * 1e4) / 1e4; h.margen_aditivo = obj - disp / ing; tot.set(h, v * h.factor_pais); }
		}
	}
	const todos = [...tot].sort((p, q) => p[1] - q[1] || (p[0].id < q[0].id ? -1 : 1));
	todos.forEach(([h], i) => { h.decil_nacional = 1 + Math.floor((i * 10) / todos.length); });
	// 0.8: piso del salario mínimo (empleados formales) y cola alta de Pareto (1 % de arriba), por persona y después de calibrar.
	if (R.salario_minimo || R.cola_alta) {
		const SMc = C.salario_minimo, so2 = R.calibracion.sorteos, P8 = [];
		for (const h of hogares) for (const mm of h.miembros) { mm.extra_ingreso = 0; mm.extra_motivo = null; P8.push([h, mm, ingresoConRol(mm) * h.factor_pais]); }
		if (R.salario_minimo) for (const x of P8) { const [h, mm, ing] = x; if (!SMc.piso_para.includes(mm.g.ocupacion) || worldDraw(S, mm.g.person, so2.formal) >= C.formalidad[h.lugar]) continue;
			const sm = (worldDraw(S, mm.g.person, so2.frontera) < SMc.parte_frontera[h.lugar] ? SMc.diario.frontera : SMc.diario.general) * SMc.dias_mes * (R.salario_minimo.factor_prueba ?? 1);
			if (ing < sm) { mm.extra_ingreso = sm - ing; mm.extra_motivo = "piso_sm"; x[2] = sm; } }
		if (R.cola_alta) { const CA = C.cola_alta, ord = P8.filter((x) => x[2] > 0).sort((a, b) => a[2] - b[2] || (a[1].g.person < b[1].g.person ? -1 : 1)), n = Math.round(CA.parte * ord.length), p99 = ord[ord.length - n - 1][2];
			const arriba = ord.slice(ord.length - n), U = arriba.map(([, mm]) => Math.pow(Math.max(1e-12, 1 - worldDraw(S, mm.g.person, so2.cola)), -1 / CA.alfa_ingreso));
			const nuevoDe = (f) => arriba.map(([, , ing], i) => Math.max(ing, Math.min(R.cola_alta.tope_veces_p99 * p99 * f, p99 * f * U[i])));
			let f = 1;
			if (R.cola_alta.calibrar_top1 && CA.objetivo_top1) { const base = ord.slice(0, ord.length - n).reduce((s, x) => s + x[2], 0), parte = (f2) => { const t = nuevoDe(f2).reduce((a, b) => a + b, 0); return t / (t + base); };
				if (parte(1) < CA.objetivo_top1) { let lo = 1, hi = 2; while (parte(hi) < CA.objetivo_top1 && hi < 1e4) hi *= 2; for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (parte(mid) < CA.objetivo_top1) lo = mid; else hi = mid; } f = hi; } }
			for (const h of hogares) h.factor_cola = f;
			nuevoDe(f).forEach((nuevo, i) => { const x = arriba[i], [, mm, ing] = x; if (nuevo > ing) { mm.extra_ingreso += nuevo - ing; mm.extra_motivo = mm.extra_motivo ? mm.extra_motivo + "+cola" : "cola"; x[2] = nuevo; } }); }
	}
	// 0.9: dispersión del margen entre hogares del mismo lugar y decil (conserva la media del decil).
	if (R.ingreso_pais.dispersion_hogar?.s) { const DH = R.ingreso_pais.dispersion_hogar, grupos = new Map();
		for (const h of hogares) { const k = h.lugar + "|" + h.decil_lugar; (grupos.get(k) ?? grupos.set(k, []).get(k)).push(h); }
		for (const hs of grupos.values()) { const us = hs.map((h) => worldDraw(S, h.id, DH.sorteo)), mu = us.reduce((a, b) => a + b, 0) / us.length;
			hs.forEach((h, i) => { h.margen_aditivo += DH.s * (us[i] - mu); h.margen_objetivo_hogar = h.margen_objetivo + DH.s * (us[i] - mu); }); } }
	const P = C.patrimonio, PR = R.patrimonio, so = R.calibracion.sorteos;
	if (PR) for (const h of hogares) {
		const d = h.decil_nacional - 1, u = (k) => worldDraw(S, h.id, k);
		const pViv = Math.min(1, (P.vivienda_propia_por_lugar[h.lugar] * P.vivienda_propia_por_decil[d]) / P.vivienda_propia_por_lugar.nacional);
		const viv = u(so.vivienda) < pViv, auto = u(so.auto) < P.auto_por_decil[d], tarjeta = u(so.tarjeta) < P.tarjeta_por_decil[d];
		const riq = h.decil_nacional === 10 ? Math.pow(Math.max(1e-9, 1 - u(so.riqueza)), -1 / P.pareto_alfa_riqueza) : 0;
		const fr = riq ? Math.min(1, Math.log10(riq) / PR.riqueza_tope_log10) : 0;
		h.patrimonio = { vivienda: viv, auto, tarjeta, riqueza_pareto: riq ? Math.round(riq * 1000) / 1000 : 0 };
		h.colchon = Math.round(1e4 * Math.min(1, PR.colchon.vivienda * viv + PR.colchon.auto * auto + PR.colchon.tarjeta * tarjeta + PR.colchon.riqueza * fr)) / 1e4;
	}
}
export function calibrar(hogares) {
	for (const h of hogares) { h.factor_pais = 1; h.factor_margen = 1; }
	if (calib && R.ingreso_pais) return calibrar07(hogares);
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
			let ing = 0, disp = 0; for (const [h] of s) for (const mm of h.miembros) { const f = fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }), e = mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1; ing += f.ingresoMXN * e; disp += f.disponibleMXN * e; }
			for (const [h] of s) { h.factor_margen = obj / (disp / ing); h.margen_objetivo = obj; }
		}
	}
}
export function prepararHogares(hogares) {
	if (!R.roles) return hogares;
	for (const h of hogares) asignarRoles(h);
	calibrar(hogares);
	return hogares;
}
