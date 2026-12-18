// Pruebas de mins/scripts/roles-genero.mjs sobre hogares sintéticos. Sin harness. Sale con código 1 si algo falla.
// Uso: node mins/scripts/prueba-roles-genero.mjs
import assert from "node:assert/strict";
import { importar } from "./comun.mjs";
import * as RG from "./roles-genero.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
delete process.env.MINS_ROLES;
const B = RG.bloqueRoles06, L = B.lugares, N = 20000, S = 777;
const pct = (v) => (100 * v).toFixed(1);
const f1 = (v) => (typeof v === "number" ? v.toFixed(1) : v);
const dentro = (v, e, tol) => Math.abs(v - e) <= tol;
const salida = [];
let fallos = 0;
const tabla = (titulo, cab, filas) => { salida.push(`\n**${titulo}**\n\n| ${cab.join(" | ")} |\n|${cab.map((_, i) => (i ? "---:" : "---")).join("|")}|\n${filas.map((f) => `| ${f.join(" | ")} |`).join("\n")}`); };
const nota = (t) => salida.push(`\n> ${t}`);
const pruebas = [];
const prueba = (id, nombre, fn) => pruebas.push({ id, nombre, fn });

function elegirLugar(id) { let u = worldDraw(S, id, "prueba.lugar"), s = 0; for (const l of L) { s += B.mezcla_pais[l]; if (u < s) return l; } return L.at(-1); }
const nuevoHogar = (i, o = {}) => {
	const id = `h-p${o.pref ?? ""}${i}`, aMujer = worldDraw(S, id, "prueba.sexo") < 0.5;
	const mm = (sfx, sexo) => ({ rel: "adulto", g: { person: `${id}-${sfx}`, id: `${id}-${sfx}`, sexo, ocupacion: "empleo" } });
	const sx = o.mismoSexo ? [o.mismoSexo, o.mismoSexo] : aMujer ? ["mujer", "hombre"] : ["hombre", "mujer"];
	const h = { id, lugar: o.lugar ?? elegirLugar(id), decil_pais: o.decil ?? (i % 10) + 1, menores: typeof o.menores === "function" ? o.menores(i) : (o.menores ?? 0), miembros: [mm("a", sx[0]), mm("b", sx[1])] };
	if (o.extra) h.miembros.push(o.extra(id));
	return h;
};
const hogares = (n, o = {}) => Array.from({ length: n }, (_, i) => nuevoHogar(i, o));
const esperadoMezcla = (f) => L.reduce((n, l) => n + B.mezcla_pais[l] * f(l), 0);
const tabP = (l, hijos) => (hijos ? B.arreglos[l].con_menores_12 : B.arreglos[l].todas);

prueba("a", "Arreglos como los datos nacionales y por decil", () => {
	const filas = [];
	for (const hijos of [false, true]) {
		const hs = hogares(N, { menores: hijos ? 1 : 0, pref: hijos ? "c" : "s" }), c = { los_dos: 0, uno_y_medio: 0, solo_uno: 0, ninguno: 0, solo_el: 0 };
		for (const h of hs) {
			const a = RG.sortearArreglo(h, { modo: "mexico" }); c[a]++;
			if (a === "solo_uno") { const r = RG.repartirRoles(h, { modo: "mexico" }); if (h.miembros.find((m) => m.g.person === r.cuida).g.sexo === "mujer") c.solo_el++; }
		}
		const E = { los_dos: esperadoMezcla((l) => tabP(l, hijos).los_dos.p), solo_uno: esperadoMezcla((l) => tabP(l, hijos).solo_el.p + tabP(l, hijos).solo_ella.p), ninguno: esperadoMezcla((l) => tabP(l, hijos).ninguno.p), solo_el: esperadoMezcla((l) => tabP(l, hijos).solo_el.p) };
		const O = { los_dos: (c.los_dos + c.uno_y_medio) / N, solo_uno: c.solo_uno / N, ninguno: c.ninguno / N, solo_el: c.solo_el / N };
		for (const k of Object.keys(E)) { filas.push([hijos ? "con menores" : "sin menores", k === "los_dos" ? "los dos (los_dos + uno_y_medio)" : k === "solo_el" ? "solo él provee (mexico)" : k, pct(E[k]), pct(O[k]), pct(O[k] - E[k])]); assert.ok(dentro(O[k], E[k], 0.03), `${hijos ? "con" : "sin"} menores, ${k}: ${pct(O[k])} vs ${pct(E[k])}`); }
		filas.push([hijos ? "con menores" : "sin menores", "uno_y_medio (parte de los dos)", "—", pct(c.uno_y_medio / N), "—"]);
	}
	tabla("a) Arreglos, 20,000 hogares por fila, mezcla de lugares del país (%)", ["Hogares", "Arreglo", "Datos (tablas × mezcla_pais)", "Prueba", "Dif. (pp)"], filas);
	const hs = hogares(N, { menores: 1, pref: "d" }), por = Array.from({ length: 10 }, () => ({ n: 0, ld: 0 }));
	for (const h of hs) { const a = RG.sortearArreglo(h, { modo: "mexico" }); por[h.decil_pais - 1].n++; if (a === "los_dos" || a === "uno_y_medio") por[h.decil_pais - 1].ld++; }
	const O = por.map((x) => x.ld / x.n), filasD = O.map((v, d) => { const dato = B.decil_con_menores[d].los_dos; assert.ok(dentro(v, dato, 0.04), `decil ${d + 1}: ${pct(v)} vs ${pct(dato)}`); return [d + 1, pct(dato), pct(v), pct(v - dato)]; });
	tabla("a) Los dos trabajan por decil, hogares con menores (%)", ["Decil", "Dato nacional", "Prueba", "Dif. (pp)"], filasD);
	assert.ok(O[0] >= 0.35 && O[0] <= 0.45, `decil 1 fuera de 35–45 %: ${pct(O[0])}`);
	assert.ok(O[9] >= 0.6 && O[9] <= 0.72, `decil 10 fuera de 60–72 %: ${pct(O[9])}`);
	for (let d = 3; d < 10; d++) assert.ok(O[d] > O[d - 1] - 0.01, `no sube del decil ${d} al ${d + 1}`);
});

prueba("b", "Quién cuida en solo_uno: mexico contra neutral", () => {
	const filas = [];
	for (const hijos of [true, false]) {
		const hs = hogares(N, { menores: hijos ? 1 : 0, pref: hijos ? "mc" : "ms" }), cuentas = { mexico: [0, 0], neutral: [0, 0], mexico_otros: [0, 0], mismo: [0, 0], inv: 0 }, esp = [];
		for (const h of hs) {
			const r = RG.repartirRoles(h, { modo: "mexico" }), n = RG.repartirRoles(h, { modo: "neutral" });
			const sexo = (rr) => h.miembros.find((m) => m.g.person === rr.cuida).g.sexo;
			if (r.arreglo === "solo_uno") { cuentas.mexico[1]++; if (sexo(r) === "mujer") cuentas.mexico[0]++; const p = RG.probabilidades(h, { modo: "mexico" }); esp.push(p.solo_el / (p.solo_el + p.solo_ella)); } else if (sexo(r) === "mujer") cuentas.mexico_otros[0]++, cuentas.mexico_otros[1]++; else cuentas.mexico_otros[1]++;
			if (n.arreglo === "solo_uno") { cuentas.neutral[1]++; if (sexo(n) === "mujer") cuentas.neutral[0]++; }
			const h2 = structuredClone(h); for (const m of h2.miembros) m.g.sexo = m.g.sexo === "mujer" ? "hombre" : "mujer";
			if (RG.repartirRoles(h2, { modo: "neutral" }).cuida === n.cuida) cuentas.inv++;
		}
		const pm = cuentas.mexico[0] / cuentas.mexico[1], pn = cuentas.neutral[0] / cuentas.neutral[1], pe = esp.reduce((a, b) => a + b, 0) / esp.length, po = cuentas.mexico_otros[0] / cuentas.mexico_otros[1];
		const dato = esperadoMezcla((l) => tabP(l, hijos).solo_el.p) / esperadoMezcla((l) => tabP(l, hijos).solo_el.p + tabP(l, hijos).solo_ella.p);
		filas.push([hijos ? "con menores" : "sin menores", pct(pm), pct(dato), pct(pn), pct(po), pct(cuentas.inv / N)]);
		assert.ok(dentro(pm, dato, 0.03), `mexico: ${pct(pm)} vs dato ${pct(dato)}`);
		assert.ok(dentro(pm, pe, 0.01), "mexico no sigue las probabilidades del hogar");
		assert.ok(dentro(pn, 0.5, 0.03), `neutral: ${pct(pn)}`);
		assert.equal(po, 1, "mexico: en los demás arreglos cuida siempre ella");
		assert.equal(cuentas.inv, N, "neutral lee el sexo (cambia al invertirlo)");
		if (hijos) assert.ok(pm > 0.93, `con menores, cuida ella en ${pct(pm)} (esperado ≈95 %)`);
		const mm = hogares(N, { menores: hijos ? 1 : 0, pref: "mm" + hijos, mismoSexo: "mujer" }); let primero = 0, tot = 0;
		for (const h of mm) { const r = RG.repartirRoles(h, { modo: "mexico" }); if (r.arreglo !== "solo_uno") continue; tot++; if (r.cuida === h.miembros[0].g.person) primero++; }
		assert.ok(dentro(primero / tot, 0.5, 0.03), `mismo sexo: ${pct(primero / tot)}`);
		filas.at(-1).push(pct(primero / tot));
	}
	tabla("b) solo_uno: % en que cuida una mujer (parejas de distinto sexo)", ["Hogares", "mexico", "Dato (solo_el / (solo_el + solo_ella))", "neutral", "mexico, otros arreglos", "neutral igual al invertir sexos", "mismo sexo, mexico (primero por id)"], filas);
	nota("mexico: la proporción de «ella cuida» en solo_uno sale de los datos (cuando solo ella trabaja, cuida él). Con menores ronda el 95 %; sin menores es menor (≈92 %) porque «solo ella trabaja» pesa más.");
	process.env.MINS_ROLES = "neutral"; assert.equal(RG.modoRoles({ modo: "mexico" }), "neutral"); process.env.MINS_ROLES = "mexico"; assert.equal(RG.modoRoles({ modo: "neutral" }), "mexico"); delete process.env.MINS_ROLES;
	assert.equal(RG.modoRoles({}), "mexico"); assert.throws(() => RG.modoRoles({ modo: "otro" }));
});

prueba("c", "Aporte de quien cuida al ingreso propio de la pareja", () => {
	const filas = [];
	for (const hijos of [false, true]) for (const l of L) {
		const hs = hogares(8000, { lugar: l, menores: hijos ? 1 : 0, pref: `c${l}${hijos}` }), base = {};
		for (const h of hs) for (const m of h.miembros) base[m.g.person] = 3000 * 2 ** (2 * worldDraw(S, m.g.person, "prueba.ingreso") - 1);
		const ctx = { modo: "mexico", ingresoBase: (m) => base[m.g.person] }, ac = { ld: [0, 0], uyh: [0, 0] }, plano = [];
		for (const h of hs) {
			const r = RG.rolesHogar(h, ctx); if (!r || !["los_dos", "uno_y_medio"].includes(r.arreglo)) continue;
			const [mc, mo] = [r.cuida, h.miembros.find((m) => m.g.person !== r.cuida).g.person].map((p) => r.miembros[p]);
			const ic = base[r.cuida] * mc.ingreso, io = base[h.miembros.find((m) => m.g.person !== r.cuida).g.person] * mo.ingreso, k = r.arreglo === "los_dos" ? "ld" : "uyh";
			ac[k][0] += ic / (ic + io); ac[k][1]++;
			const e1 = RG.efectosRol(r.arreglo, r.papeles[r.cuida], { lugar: l, menores: h.menores }), e2 = RG.efectosRol(r.arreglo, r.papeles[h.miembros.find((m) => m.g.person !== r.cuida).g.person], { lugar: l, menores: h.menores });
			plano.push(e1.ingreso / (e1.ingreso + e2.ingreso));
		}
		const tot = (ac.ld[0] + ac.uyh[0]) / (ac.ld[1] + ac.uyh[1]), dato = tabP(l, hijos).los_dos.aporte_ella, sp = plano.reduce((a, b) => a + b, 0) / plano.length;
		filas.push([hijos ? "con menores" : "sin menores", l, pct(dato), pct(tot), pct(ac.ld[0] / ac.ld[1]), pct(ac.uyh[0] / ac.uyh[1]), pct(sp)]);
		assert.ok(dentro(tot, dato, 0.03), `${l}: ${pct(tot)} vs ${pct(dato)}`);
		assert.ok(dentro(sp, dato, 0.03), `${l} (ingresos base iguales): ${pct(sp)} vs ${pct(dato)}`);
	}
	tabla("c) Aporte de quien cuida (ella en «mexico») al ingreso propio de la pareja cuando los dos trabajan (%)", ["Hogares", "Lugar", "Dato aporte_ella", "Prueba (los_dos + uno_y_medio)", "solo los_dos", "solo uno_y_medio", "Prueba con ingresos base iguales"], filas);
	nota("«Los dos trabajan» del dato = los_dos + uno_y_medio. El aporte de ambos juntos es el del dato; por separado, jornada completa aporta más y la de pocas horas menos. Con ingresos base distintos se usa razon_ingreso (ctx.ingresoBase) y el reparto es exacto en cada hogar.");
	const hs = hogares(4000, { menores: 1, pref: "g" }), horas = Object.fromEntries(L.map((l) => [l, [0, 0, 0]]));
	for (const h of hs) { const a = RG.sortearArreglo(h, {}); if (a !== "los_dos" && a !== "uno_y_medio") continue; const e = RG.efectosRol(a, B.papeles[a].cuida, { lugar: h.lugar, menores: 1 }); horas[h.lugar][0] += e.horas.pagadas; horas[h.lugar][1]++; if (a === "uno_y_medio") { horas[h.lugar][2]++; assert.ok(e.horas.pagadas < B.uno_y_medio.umbral_horas, "uno_y_medio con 30 h o más"); } }
	const fh = L.map((l) => { const dato = B.arreglos[l].con_menores_12.los_dos.horas_pagadas_ella, v = horas[l][0] / horas[l][1]; assert.ok(dentro(v, dato, 1.5), `${l}: ${f1(v)} h vs ${dato}`); return [l, f1(dato), f1(v), pct(horas[l][2] / horas[l][1])]; });
	tabla("c) Horas pagadas de ella cuando los dos trabajan, con menores (horas por semana)", ["Lugar", "Dato", "Prueba (media con uno_y_medio)", "% uno_y_medio (de los dos que trabajan)"], fh);
});

prueba("d", "Tiempo y energía por papel", () => {
	const filas = [];
	for (const l of L) for (const hijos of [0, 1]) {
		const ctx = { lugar: l, menores: hijos }, ef = (a, p) => RG.efectosRol(a, p, ctx);
		const tc = ef("los_dos", "trabaja_y_cuida"), to = ef("los_dos", "trabaja"), pv = ef("solo_uno", "provee"), cu = ef("solo_uno", "cuida"), uy = ef("uno_y_medio", "cuida_y_trabaja_poco");
		filas.push([l, hijos ? "con menores" : "sin menores", f1(tc.horas.total), f1(to.horas.total), tc.tiempo.toFixed(3), to.tiempo.toFixed(3), pv.tiempo.toFixed(3), cu.tiempo.toFixed(3), tc.energia.toFixed(3), cu.energia.toFixed(3)]);
		assert.ok(tc.tiempo < pv.tiempo && tc.tiempo < cu.tiempo && tc.tiempo < to.tiempo, `${l}: trabaja y cuida no tiene menos tiempo`);
		assert.ok(tc.energia < pv.energia && tc.energia < cu.energia, `${l}: energía`);
		assert.ok(tc.horas.total > to.horas.total, `${l}: horas`);
		assert.equal(cu.tiempo, 0.15); assert.equal(cu.energia, 0.05); assert.equal(cu.ingreso, 0.04);
		assert.ok(uy.tiempo > tc.tiempo, "uno_y_medio debe tener más tiempo que jornada completa + casa");
	}
	const hs = hogares(N, { menores: 1, pref: "t" }); let n = 0, tc = 0, tp = 0, hc = 0, ho = 0, tcM = 0;
	for (const h of hs) { const a = RG.sortearArreglo(h, {}); if (a !== "los_dos" && a !== "uno_y_medio") continue; const c = { lugar: h.lugar, menores: 1 }, x = RG.efectosRol(a, B.papeles[a].cuida, c), y = RG.efectosRol(a, B.papeles[a].otro, c); n++; tc += x.horas.total; ho += y.horas.total; tcM += x.tiempo; tp += y.tiempo; }

	const hs0 = hogares(N, { menores: 0, pref: "t0" }); let n0 = 0, c0 = 0, o0 = 0, t0 = 0, p0 = 0;
	for (const h of hs0) { const a = RG.sortearArreglo(h, {}); if (a !== "los_dos" && a !== "uno_y_medio") continue; const c = { lugar: h.lugar, menores: 0 }, x = RG.efectosRol(a, B.papeles[a].cuida, c), y = RG.efectosRol(a, B.papeles[a].otro, c); n0++; c0 += x.horas.total; o0 += y.horas.total; t0 += x.tiempo; p0 += y.tiempo; }
	assert.ok(dentro(c0 / n0, 63, 3), `horas de quien trabaja y cuida ${f1(c0 / n0)}`); assert.ok(dentro(o0 / n0, 55.5, 3), `horas del otro ${f1(o0 / n0)}`);
	assert.ok(c0 / n0 - o0 / n0 > 4, "brecha de horas totales");
	assert.ok(t0 / n0 < p0 / n0, "tiempo medio de quien cuida y trabaja < el del otro");
	tabla("d) Efectos por papel y lugar (horas por semana; tiempo y energía son sumas)", ["Lugar", "Hogares", "Horas trabaja_y_cuida (los_dos)", "Horas trabaja (los_dos)", "Tiempo trabaja_y_cuida", "Tiempo trabaja", "Tiempo solo provee", "Tiempo solo cuida", "Energía trabaja_y_cuida", "Energía solo cuida"], filas);
	tabla("d) Promedio nacional cuando los dos trabajan (los_dos + uno_y_medio)", ["Hogares", "Horas totales de quien cuida", "Horas totales del otro", "Tiempo de quien cuida", "Tiempo del otro"], [["sin menores", f1(c0 / n0), f1(o0 / n0), (t0 / n0).toFixed(3), (p0 / n0).toFixed(3)], ["con menores", f1(tc / n), f1(ho / n), (tcM / n).toFixed(3), (tp / n).toFixed(3)]]);
});

prueba("e", "quienCubre", () => {
	const base = (i, d) => B.cubre.gasto_mes_por_decil[d - 1];
	const dispGenerosa = (d) => 20000 * 2 ** (d / 3);
	const hs = hogares(N, { menores: 1, pref: "e" }), cnt = Array.from({ length: 10 }, () => ({ n: 0, otro_adulto: 0, pagado: 0, nadie: 0, sin_alcance: 0 }));
	for (const h of hs) { h.disponible = dispGenerosa(h.decil_pais); const r = RG.quienCubre(h, { arreglo: "los_dos" }), c = cnt[h.decil_pais - 1]; c.n++; c[r.cubre]++; if (r.sin_alcance) c.sin_alcance++; }
	const p = (d, k) => cnt[d - 1][k] / cnt[d - 1].n, grupo = (a, b, k) => { let s = 0, n = 0; for (let d = a; d <= b; d++) { s += cnt[d - 1][k]; n += cnt[d - 1].n; } return s / n; };
	const filas = [];
	for (const [g, a, b] of [["I-III", 1, 3], ["IV-VII", 4, 7], ["VIII-X", 8, 10]]) {
		const E = (k) => esperadoMezcla((l) => B.cubre.por_lugar[l][g][k]), O = (k) => grupo(a, b, k);
		for (const k of ["otro_adulto", "pagado", "nadie"]) { filas.push([g, k, pct(E(k)), pct(O(k)), pct(O(k) - E(k))]); assert.ok(dentro(O(k), E(k), 0.05), `${g} ${k}: ${pct(O(k))} vs ${pct(E(k))}`); }
	}
	tabla("e) Quién cubre el cuidado cuando los dos trabajan, con menores y sin adulto libre (%, disponible holgado)", ["Deciles", "Cubre", "Datos (tabla × mezcla_pais)", "Prueba", "Dif. (pp)"], filas);
	tabla("e) Pagado y nadie por decil (%)", ["Decil", "Pagado", "Nadie", "Costo mensual (MXN 2026)"], cnt.map((c, i) => [i + 1, pct(p(i + 1, "pagado")), pct(p(i + 1, "nadie")), Math.round(B.cubre.gasto_mes_por_decil[i] * B.cubre.factor_precios)]));
	assert.ok(p(10, "pagado") > 5 * p(1, "pagado") && p(10, "pagado") > 0.08, `pagado decil 10 ${pct(p(10, "pagado"))} vs decil 1 ${pct(p(1, "pagado"))}`);
	assert.ok(dentro(grupo(1, 3, "nadie"), 0.858, 0.05), "nadie en I-III ≈ 86 %");
	const inv = Array.from({ length: 3000 }, (_, i) => { const h = nuevoHogar(i, { menores: 1, pref: "ei" }); h.disponible = worldDraw(S, h.id, "prueba.disp") * 6000; return h; });
	let pag = 0, rech = 0;
	for (const h of inv) {
		const r = RG.quienCubre(h, { arreglo: "los_dos" }), costo = Math.round(B.cubre.gasto_mes_por_decil[h.decil_pais - 1] * B.cubre.factor_precios);
		if (r.cubre === "pagado") { pag++; assert.ok(h.disponible >= costo * B.cubre.colchon, "usó pagado sin alcanzar"); assert.equal(r.costo, costo); assert.equal(r.disponible_despues, h.disponible - costo); assert.ok(r.disponible_despues >= 0); }
		else { assert.equal(r.costo, 0); assert.equal(r.disponible_despues, h.disponible); if (r.sin_alcance) { rech++; assert.ok(h.disponible < costo * B.cubre.colchon); assert.equal(r.cubre, "nadie"); } }
	}
	assert.ok(pag > 0 && rech > 0, "la prueba debe ver pagados y rechazados");
	const sin = hogares(5000, { menores: 1, pref: "es" }); for (const h of sin) { h.disponible = 0; assert.notEqual(RG.quienCubre(h, { arreglo: "los_dos" }).cubre, "pagado"); }
	const libres = hogares(3000, { menores: 1, pref: "el", extra: (id) => ({ rel: "padre_mayor", g: { person: `${id}-m`, id: `${id}-m`, sexo: "mujer", ocupacion: "retiro" } }) });
	for (const h of libres) { h.disponible = 1e6; const r = RG.quienCubre(h, { arreglo: "los_dos" }); assert.equal(r.cubre, "otro_adulto"); assert.equal(r.costo, 0); }
	const ocup = hogares(3000, { menores: 1, pref: "eo", extra: (id) => ({ rel: "hijo", g: { person: `${id}-m`, id: `${id}-m`, sexo: "hombre", ocupacion: "empleo" } }) }); let hayNadie = 0;
	for (const h of ocup) { h.disponible = 1e6; if (RG.quienCubre(h, { arreglo: "los_dos" }).cubre !== "otro_adulto") hayNadie++; }
	assert.ok(hayNadie > 1000, "un hijo con empleo no debe contar como adulto libre");
	const na = nuevoHogar(3, { menores: 1, decil: 2 }); na.disponible = 0; for (const a of ["solo_uno", "ninguno", "uno_y_medio"]) assert.equal(RG.quienCubre(na, { arreglo: a }).cubre, "no_aplica");
	const sm = nuevoHogar(3, { menores: 0, decil: 2 }); sm.disponible = 0; assert.equal(RG.quienCubre(sm, { arreglo: "los_dos" }).cubre, "no_aplica");
	const nd = hogares(2000, { menores: 1, pref: "en", decil: 1 }); for (const h of nd) { h.disponible = 0; const r = RG.quienCubre(h, { arreglo: "los_dos" }); if (r.cubre === "nadie") { assert.ok(r.tiempo < 0 && r.energia < 0); } else assert.ok(r.tiempo === 0 && r.energia === 0); }
	nota(`Rechazados por no alcanzar: ${rech} de ${inv.length} hogares con disponible entre 0 y 6,000 (pagados: ${pag}). Con disponible 0 nunca hay pagado. Costos de referencia: decil 1 = ${Math.round(base(0, 1) * B.cubre.factor_precios)} MXN, decil 10 = ${Math.round(base(0, 10) * B.cubre.factor_precios)} MXN. «nadie» resta ${B.cubre.efectos_adultos.nadie.tiempo} de tiempo y ${B.cubre.efectos_adultos.nadie.energia} de energía a cada adulto. Un hijo o mayor sin empleo en el hogar da «otro_adulto» sin sorteo.`);
});

prueba("f", "Determinismo", () => {
	const corrida = async (tag) => {
		const M = await import(`./roles-genero.mjs?corrida=${tag}`), out = [];
		for (const h of hogares(3000, { menores: (i) => i % 3, pref: "z" })) {
			h.disponible = 3000 + (h.decil_pais * 977) % 9000; h.menores_6 = h.menores ? h.menores - 1 : undefined;
			for (const modo of ["neutral", "mexico"]) { const r = M.rolesHogar(h, { modo }); out.push([modo, r?.arreglo, r?.cuida, r?.miembros]); out.push(M.quienCubre(h, { modo, arreglo: "los_dos" })); }
		}
		return JSON.stringify(out);
	};
	return Promise.all([corrida("uno"), corrida("dos")]).then(([a, b]) => { assert.equal(a, b); assert.ok(a.length > 100000); tabla("f) Determinismo", ["Corridas", "Bytes comparados", "Iguales"], [[2, a.length, "sí"]]); });
});

for (const p of pruebas) {
	try { await p.fn(); salida.push(`\n✔ ${p.id}) ${p.nombre}`); } catch (e) { fallos++; salida.push(`\n✘ ${p.id}) ${p.nombre}: ${e.message}`); }
}
console.log(salida.join("\n"));
console.log(fallos ? `\n${fallos} prueba(s) con falla` : "\nTodas las pruebas pasan");
process.exit(fallos ? 1 : 0);