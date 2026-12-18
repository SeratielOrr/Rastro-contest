// T18 · Parches de 1.1mx sobre scripts de mins/ (se aplican SOLO en la copia de laboratorio; los originales del repo no se tocan).
// Cada parche es un reemplazo exacto con el número de coincidencias esperado. Sin bloque roles_mx, o con MINS_ROLES=neutral, el código parcheado
// sigue el camino de 1.1 sin cambios: el laboratorio lo comprueba (mismos sha256 que corridas-1.1).
const IMPORT = 'import { bloqueRoles as __bR, modoRoles as __mR, rolesHogar as __rH, decilesAntesDeRoles as __dAR, quienCubre as __qC } from "../propuestas-mx/roles-1.1mx/roles-mx.mjs";\nconst __BM = __bR(R), __MX = __mR(__BM) === "mx";\n';
export const PARCHES = {
	"mins/scripts/roles-pais.mjs": [
		['import { fenotipo } from "./fenotipo.mjs";\n', 'import { fenotipo } from "./fenotipo.mjs";\n' + IMPORT, 1],
		["\tif (ad.length < 2) return;\n", "\tif (ad.length < 2) return;\n\tif (__MX) return asignarRolesMx(h, ad);\n", 1],
		["// Ingreso del integrante con el rol (antes de calibrar).\n",
			"// 1.1mx (T18): papeles y efectos de roles_mx; quién decide, 50/50 como en 0.6mx.\nfunction asignarRolesMx(h, ad) {\n\tconst r = __rH(__BM, { ...h, decil: h.decil_previo }, S, (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN);\n\tif (r) { h.roles06 = { arreglo: r.arreglo, modo: r.modo, cuida: r.cuida }; for (const mm of ad) { const m = r.miembros[mm.g.person]; mm.rol_pareja = m.papel; mm.efectos06 = { ingreso: m.ingreso, tiempo: m.tiempo, energia: m.energia }; } }\n\t(worldDraw(S, h.id, R.roles.sorteo_decide) < 0.5 ? ad[0] : ad[1]).decide = true;\n}\nconst efIngreso = (mm) => mm.efectos06?.ingreso ?? (mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1);\n// Ingreso del integrante con el rol (antes de calibrar).\n", 1],
		["}).ingresoMXN * (mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1);", "}).ingresoMXN * efIngreso(mm);", 1],
		["e = mm.rol_pareja ? R.roles.efectos[mm.rol_pareja].ingreso : 1;", "e = efIngreso(mm);", 2],
		["\tfor (const h of hogares) asignarRoles(h);\n\tcalibrar(hogares);", "\tif (__MX) __dAR(hogares, (mm) => fenotipo({ ...mm.g, a_cargo: mm.a_cargo03 }).ingresoMXN);\n\tfor (const h of hogares) asignarRoles(h);\n\tcalibrar(hogares);", 1],
	],
	"mins/scripts/salud-familia.mjs": [
		['import { campos, fenotipo, x } from "./fenotipo.mjs";\n', 'import { campos, fenotipo, x } from "./fenotipo.mjs";\n' + IMPORT.replace("../propuestas-mx", "../propuestas-mx"), 1],
		["\t\tif (R.roles && rol) { const e = R.roles.efectos[rol]", "\t\tconst e6 = o.rol ? null : mm.efectos06; if (e6) { f.ingresoMXN *= e6.ingreso; f.disponibleMXN *= e6.ingreso; f.tiempo += e6.tiempo; f.energia += e6.energia; }\n\t\telse if (R.roles && rol) { const e = R.roles.efectos[rol]", 1],
		["\tconst CF = calib ? SA.cobertura_por_formalidad : null,",
			"\t// 1.1mx (T18): quién cubre el cuidado si los dos trabajan con menores; el pagado lo paga el hogar en proporción al disponible positivo (como 0.6mx).\n\tif (__MX && h.roles06) { const c = __qC(__BM, { ...h, disponible: M.reduce((n, z) => n + z.f.disponibleMXN, 0) }, campanaSeed(), h.roles06.arreglo);\n\t\th.roles06.cubre = c.cubre; h.roles06.costo_cuidado = c.costo;\n\t\tfor (const z of M) if (z.rel === \"adulto\") { z.f.tiempo += c.tiempo; z.f.energia += c.energia; }\n\t\tconst pos = M.filter((z) => z.f.disponibleMXN > 0), suma = pos.reduce((n, z) => n + z.f.disponibleMXN, 0);\n\t\tif (c.costo && suma > 0) for (const z of pos) z.f.disponibleMXN -= (c.costo * z.f.disponibleMXN) / suma; }\n\tconst CF = calib ? SA.cobertura_por_formalidad : null,", 1],
		['import { calib, porHasta, reglas as R } from "./comun.mjs";', 'import { calib, campana as __camp, porHasta, reglas as R } from "./comun.mjs";\nconst campanaSeed = () => __camp.seed;', 1],
	],
	"mins/scripts/hogares.mjs": [
		["...(R.roles ? { rol_pareja: mm.rol_pareja, decide: mm.decide } : {}),", "...(R.roles ? { rol_pareja: mm.rol_pareja, decide: mm.decide } : {}), ...(mm.efectos06 ? { efectos06: mm.efectos06 } : {}),", 1],
		["...(R.roles ? { factor_pais: h.factor_pais, decil_pais: h.decil_pais ?? null } : {}),", "...(R.roles ? { factor_pais: h.factor_pais, decil_pais: h.decil_pais ?? null } : {}), ...(h.roles06 ? { roles06: { arreglo: h.roles06.arreglo, modo: h.roles06.modo, cuida: h.roles06.cuida }, decil_previo: h.decil_previo } : {}),", 1],
		["rol_pareja: i.rol_pareja ?? null, decide: i.decide ?? false,", "rol_pareja: i.rol_pareja ?? null, decide: i.decide ?? false, ...(i.efectos06 ? { efectos06: i.efectos06 } : {}),", 1],
	],
	// Texto de la ficha (línea HOGAR): con roles_mx en modo mx, los papeles nuevos se nombran con reglas.roles_mx.ficha. provee y cuida no cambian.
	"mins/scripts/fase3-reglas03.mjs": [['const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par" };', 'const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par", ...(R.roles_mx && (process.env.MINS_ROLES || R.roles_mx.modo) === "mx" ? R.roles_mx.ficha : {}) };', 1]],
	"mins/scripts/diez-mil.mjs": [['const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par" };', 'const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par", ...(R.roles_mx && (process.env.MINS_ROLES || R.roles_mx.modo) === "mx" ? R.roles_mx.ficha : {}) };', 1]],
};
export function aplicar(ruta, texto) {
	let t = texto.replace(/\r\n/g, "\n");
	for (const [a, b, k] of PARCHES[ruta]) { const n = t.split(a).length - 1; if (n !== k) throw Error(`parche de ${ruta}: ${n} coincidencias (se esperan ${k}): ${a.slice(0, 60)}`); t = t.split(a).join(b); }
	return t;
}
