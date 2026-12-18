// T18 · Pruebas sin red del módulo 1.1mx. Uso: node mins/propuestas-mx/roles-1.1mx/prueba-roles-mx.mjs
// (1) construir.mjs es determinista y los archivos del repo son los que genera; (2) el paquete da los mismos números que roles_06 de 0.6mx;
// (3) reglas-1.1mx.json = reglas-1.1.json + roles_mx (nada más cambia); (4) modo neutral no usa el módulo; (5) las funciones dan lo esperado en casos fijos;
// (6) los parches de aplicar.mjs encuentran sus coincidencias en los scripts actuales.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const ok = (n) => console.log("✔ " + n);
const { paquete, reglas } = await import(pathToFileURL(join(AQUI, "construir.mjs")).href);
const M = await import(pathToFileURL(join(AQUI, "roles-mx.mjs")).href);
const { PARCHES, aplicar } = await import(pathToFileURL(join(AQUI, "aplicar.mjs")).href);
const txt = (p) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const P = paquete(), Rg = reglas();
assert.equal(JSON.stringify(P), JSON.stringify(paquete())); assert.equal(JSON.stringify(Rg), JSON.stringify(reglas()));
assert.equal(txt("mins/propuestas-mx/roles-1.1mx/datos-pais/mx-inegi-2024/calibracion-roles.json"), JSON.stringify(P, null, 1) + "\n");
assert.equal(txt("mins/propuestas-mx/roles-1.1mx/reglas-1.1mx.json"), JSON.stringify(Rg, null, 1) + "\n");
ok("construir.mjs determinista; los dos archivos del repo son los que genera");
const { bloqueRoles06: b06 } = await import(pathToFileURL(join(RAIZ, "mins/propuestas-mx/scripts/roles-genero.mjs")).href);
const sinN = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === "n_muestra" ? undefined : v)));
assert.deepEqual(sinN(P.roles_pareja.arreglos), b06.arreglos); assert.deepEqual(P.roles_pareja.decil_con_menores, b06.decil_con_menores);
assert.deepEqual(P.roles_pareja.cubre_por_lugar, b06.cubre.por_lugar); assert.deepEqual(P.roles_pareja.gasto_cuidado_mes_por_decil, b06.cubre.gasto_mes_por_decil);
assert.deepEqual(P.roles_pareja.empleo_mujer_por_menores_6, b06.menores_6.empleo_mujer); assert.equal(Rg.roles_mx.efectos.ingreso_cuida_solo_uno, 0.04);
for (const k of ["horas_ref_total", "tiempo_por_hora", "energia_por_hora_exceso", "nivel_ninguno"]) assert.equal(Rg.roles_mx.efectos[k], b06.efectos[k]);
ok("el paquete de país da los mismos números que roles_06 de 0.6mx (mexico-datos); quien solo cuida gana 0.04");
const R11 = JSON.parse(txt("mins/reglas-1.1.json")), { roles_mx, version, nota, ...resto } = Rg, { version: v0, nota: n0, ...resto11 } = R11;
assert.deepEqual(resto, resto11); assert.equal(version, "1.1mx");
ok("reglas-1.1mx.json = reglas-1.1.json + roles_mx (todo lo demás igual; roles.efectos.cuida.ingreso sigue 0.4 para el modo neutral)");
{ const Rc = reglas("1.1c"), R1c = JSON.parse(txt("mins/reglas-1.1c.json")), { roles_mx: rm, version: vc, nota: nc, ...restoC } = Rc, { version: _v, nota: _n, ...resto1c } = R1c;
	assert.deepEqual(restoC, resto1c); assert.equal(vc, "1.1c-mx"); assert.deepEqual(rm, roles_mx);
	assert.equal(txt("mins/propuestas-mx/roles-1.1mx/reglas-1.1c-mx.json"), JSON.stringify(Rc, null, 1) + "\n"); }
ok("reglas-1.1c-mx.json = reglas-1.1c.json (reglas del concurso) + el mismo roles_mx");
const B = M.bloqueRoles(Rg, P);
assert.equal(M.modoRoles(B, {}), "mx"); assert.equal(M.modoRoles(B, { MINS_ROLES: "neutral" }), "neutral"); assert.equal(M.modoRoles(M.bloqueRoles(R11, P), {}), "neutral");
assert.throws(() => M.modoRoles(B, { MINS_ROLES: "otro" }));
ok("interruptor roles: mx por defecto en 1.1mx; MINS_ROLES=neutral lo apaga; las reglas 1.1 (sin roles_mx) son neutral");
const g = (person, sexo, ocupacion = "empleo") => ({ g: { person, sexo, ocupacion }, rel: "adulto" });
const h = { id: "h-p1", lugar: "ciudad_grande", menores: 1, decil: 5, miembros: [g("p1", "mujer"), g("p2", "hombre")] };
const p = M.probabilidades(B, h); assert.ok(Math.abs(Object.values(p).reduce((a, x) => a + x, 0) - 1) < 1e-12);
const r1 = M.repartirRoles(B, h, 419), r2 = M.repartirRoles(B, h, 419); assert.deepEqual(r1, r2);
let mujer = 0, n = 0; for (let i = 0; i < 2000; i++) { const hh = { ...h, id: "h-x" + i }, r = M.repartirRoles(B, hh, 419); if (r.arreglo !== "solo_uno") { n++; if (r.cuida === "p1") mujer++; } }
assert.equal(mujer, n);
let mm = 0; for (let i = 0; i < 2000; i++) { const hh = { ...h, id: "h-y" + i, miembros: [g("p1", "mujer"), g("p2", "mujer")] }; if (M.repartirRoles(B, hh, 419).cuida === "p1") mm++; }
assert.ok(Math.abs(mm / 2000 - 0.5) < 0.05, `mismo sexo ${mm}`);
const e = M.efectosRol(B, "solo_uno", "cuida", { lugar: "rural", menores: 0 }); assert.equal(e.ingreso, 0.04); assert.equal(e.tiempo, 0.15);
const t = M.efectosRol(B, "los_dos", "trabaja_y_cuida", { lugar: "cdmx", menores: 1 }); assert.ok(t.tiempo < 0 && t.energia < 0);
ok("funciones: determinista; distinto sexo fuera de solo_uno cuida la mujer; mismo sexo ≈ 50 %; solo cuida = 0.04 y +0.15; trabaja y cuida < 0 de tiempo");
for (const f of Object.keys(PARCHES)) aplicar(f, readFileSync(join(RAIZ, f), "utf8"));
ok("aplicar.mjs: los " + Object.values(PARCHES).flat().length + " parches encuentran sus coincidencias en los scripts actuales");
console.log("prueba-roles-mx: todo ok");