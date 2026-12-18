// Mins 1.0 (item 242) · Capa de trabajo, seguridad y conexiones. No cambia genotipo, hogar ni fenotipo de 0.9: los lee y agrega.
// Por Min: posición (ENOE), oficio SINCO 2019 (subgrupo) coherente con su ingreso, sector SCIAN, rango y tope del oficio,
// estado (Censo 2020), colonia segura o insegura y hábitos por miedo (ENVIPE 2026), y conexiones: centro de trabajo (dueño y
// trabajadores), escuela (maestros, familias y estudiantes), tienda y farmacia (comerciante y clientes) y consultorio (DENUE).
// Todo con sorteos de clave propia (worldDraw, semilla de la campaña). Sin red.
// Uso: MINS_REGLAS=1.0 node mins/scripts/trabajo.mjs → <corridas>/bolsillo-10000/trabajo.jsonl y conexiones.jsonl
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CORRIDAS, RAIZ, campana, escribirJSON, escribirJSONL, importar, leerJSONL, reglas as R, triUnif } from "./comun.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { ZR, zonasDeHogares, razonZona } from "./zona.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed;
export const TR = R.trabajo;
export const CT = TR ? JSON.parse(readFileSync(join(RAIZ, TR.calibracion), "utf8")) : null;
const u = (k, etiqueta) => worldDraw(S, k, etiqueta);
const SO = TR?.sorteos ?? {};
const POS_DE = { empleo: "asalariado", patron: "empleador", independiente: "por_su_cuenta", sin_empleo: "desocupado" };
const ACT_DE = { empleo: "trabaja", patron: "trabaja", independiente: "trabaja", sin_empleo: "busca_trabajo", estudia: "estudia", hogar: "hogar", retiro: "retiro", limitacion: "limitacion" };
const tramo4 = (e) => (e <= 24 ? "18-24" : e <= 59 ? "25-59" : e <= 66 ? "60-66" : "67+");
const tramo3 = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
function elegirPesos(pares, x) { const t = pares.reduce((n, [, w]) => n + w, 0); if (!(t > 0)) return null; let r = x * t; for (const [k, w] of pares) { r -= w; if (r < 0) return k; } return pares.at(-1)[0]; }
const ordenar = (lista, etiqueta) => [...lista].sort((a, b) => u(a.key, etiqueta) - u(b.key, etiqueta) || (a.key < b.key ? -1 : 1));

// Verosimilitud lognormal del ingreso equivalente dentro de un oficio (p25, mediana, p75 de la ENOE) con tope duro.
function verosimilitud(P, y) {
	if (!P || !(P.mediana > 0) || !(P.n_con_ingreso >= TR.oficio.n_min_ingreso)) return 0;
	if (y > TR.oficio.tope_veces_p99 * P.tope_p99) return 0;
	const s = Math.max(TR.oficio.sigma_min, (Math.log(P.p75) - Math.log(P.p25)) / 1.349), z = (Math.log(Math.max(1, y)) - Math.log(P.mediana)) / s;
	return Math.exp(-0.5 * z * z) / s;
}
export function construir() {
	const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), hs = leerHogares(gs);
	const fen = new Map(); for (const h of hs) for (const z of procesar(h)) fen.set(z.g.id, { z, h });
	const T = new Map();
	// 1. Posición (ENOE): ocupación de 0.9 → posición; «sin pago» se sortea entre hogar, estudia y limitación con la parte de la ENOE por lugar y tramo.
	const cuentaNoAct = {};
	for (const g of gs) if (["hogar", "estudia", "limitacion"].includes(g.ocupacion)) { const k = g.lugar + "|" + tramo4(g.edad); cuentaNoAct[k] = (cuentaNoAct[k] ?? 0) + 1; }
	const cuentaLT = {}; for (const g of gs) { const k = g.lugar + "|" + tramo4(g.edad); cuentaLT[k] = (cuentaLT[k] ?? 0) + 1; }
	for (const g of gs) {
		const { z, h } = fen.get(g.id);
		let pos = POS_DE[g.ocupacion] ?? "no_activo";
		const k = g.lugar + "|" + tramo4(g.edad);
		if (pos === "no_activo" && ["hogar", "estudia", "limitacion"].includes(g.ocupacion)) {
			const p = ((CT.posicion_lugar[g.lugar]?.[tramo4(g.edad)]?.sin_pago ?? 0) / 100) * (cuentaLT[k] / cuentaNoAct[k]);
			if (u(g.person, SO.sin_pago) < p) pos = "sin_pago";
		}
		T.set(g.id, { id: g.id, person: g.person, key: g.person, hogar: h.id, lugar: g.lugar, edad: g.edad, escolaridad: g.escolaridad, ocupacion_09: g.ocupacion, posicion: pos, actividad: ACT_DE[g.ocupacion], ingresoMXN: Math.round(z.f.ingresoMXN), decil_nacional: h.decil_nacional, grupo: h.grupo, decide: h.miembros.find((mm) => mm.g.id === g.id)?.decide ?? false, menores: h.menores });
	}
	// 2. Ingreso equivalente: el rango del Min dentro de su posición (entre los Mins) llevado a los percentiles de la ENOE de esa posición.
	for (const pos of ["asalariado", "empleador", "por_su_cuenta"]) {
		const L = [...T.values()].filter((t) => t.posicion === pos).sort((a, b) => a.ingresoMXN - b.ingresoMXN || (a.id < b.id ? -1 : 1)), Q = CT.ingreso_percentiles_por_posicion[pos];
		L.forEach((t, i) => { const q = (i + 0.5) / L.length, x = Math.min(98, Math.max(0, q * 100 - 1)), j = Math.floor(x), f = x - j; t.rango_en_posicion = Math.round(q * 1000) / 1000; t.ingreso_equivalente = Math.round(Q[j] + (Q[Math.min(98, j + 1)] - Q[j]) * f); });
	}
	// 3. Oficio: prior = ocupados de la ENOE por subgrupo × posición × lugar × escolaridad; × verosimilitud del ingreso equivalente (con tope).
	for (const t of T.values()) {
		if (!["asalariado", "empleador", "por_su_cuenta", "sin_pago"].includes(t.posicion)) continue;
		const esc = CT.escolaridad_mins_a_enoe[t.escolaridad] ?? "secundaria";
		let prior = CT.prior_oficio[t.posicion + "|" + t.lugar + "|" + esc] ?? {};
		if (!Object.keys(prior).length) prior = CT.prior_oficio[t.posicion + "|" + t.lugar + "|secundaria"] ?? {};
		const pares = Object.entries(prior).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([sub, w]) => [sub, t.posicion === "sin_pago" ? w : w * verosimilitud(CT.oficios[sub]?.posiciones[t.posicion], t.ingreso_equivalente)]);
		let sub = elegirPesos(pares, u(t.person, SO.oficio));
		if (!sub) { // ingreso fuera del rango de todos los oficios de su celda: el de tope más alto de su posición (se marca)
			const cand = Object.entries(CT.oficios).filter(([, o]) => (o.posiciones[t.posicion]?.n_con_ingreso ?? 0) >= TR.oficio.n_min_ingreso).sort((a, b) => b[1].posiciones[t.posicion].tope_p99 - a[1].posiciones[t.posicion].tope_p99 || (a[0] < b[0] ? -1 : 1));
			sub = cand[0][0]; t.sobre_tope = true;
		}
		const O = CT.oficios[sub], P = O.posiciones[t.posicion] ?? {};
		t.oficio = sub; t.oficio_nombre = O.nombre; t.division = O.division; t.division_nombre = O.nombre_division;
		t.oficio_mediana = P.mediana ?? null; t.oficio_tope = P.tope_p99 ?? null; t.oficio_p90 = P.p90 ?? null; t.oficio_informal = P.pct_informal ?? null;
		t.sobre_tope = t.sobre_tope ?? (t.ingreso_equivalente !== undefined && P.tope_p99 ? t.ingreso_equivalente > P.tope_p99 : false);
		const sec = elegirPesos(Object.entries(O.sectores).sort((a, b) => Number(a[0]) - Number(b[0])), u(t.person, SO.sector));
		t.sector = Number(sec ?? 21); t.sector_nombre = CT.sectores[t.sector - 1] ?? "No especificado";
	}
	// 4. Estado (por hogar, Censo 2020), colonia segura o insegura (ENVIPE 2026 por estado × lugar) y hábitos por miedo (ENVIPE por lugar × edad × actividad × colonia).
	const HOG = new Map(hs.map((h) => [h.id, h]));
	const ent = new Map(), col = new Map();
	// 1.1: la zona (por cuadra) lleva la probabilidad a su zona con la razón zona/lugar de la ENVIPE; sin bloque «zona», igual que 1.0.
	const ZH = ZR ? zonasDeHogares(hs) : null, rz = (h, k) => (ZH ? razonZona(h.lugar, ZH.get(h.id).zona, k) : 1), AJ = new Set([...(ZR?.ajusta_habitos ?? []), ...(ZR ? ["victima"] : [])]);
	for (const h of hs) {
		const e = elegirPesos(Object.entries(CT.entidades.por_lugar[h.lugar]).sort(), u(h.id, SO.entidad)); ent.set(h.id, e);
		const p = CT.seguridad.colonia_insegura[h.lugar][e] ?? CT.seguridad.colonia_insegura[h.lugar]._lugar;
		col.set(h.id, u(h.id, SO.colonia) < Math.min(0.98, p * rz(h, "ins_colonia")) ? "insegura" : "segura");
	}
	const SEG = CT.seguridad, m = TR.seguridad.mezcla_miedo;
	for (const t of T.values()) {
		t.entidad = ent.get(t.hogar); t.estado_nombre = CT.entidades.nombres[t.entidad]; t.colonia = col.get(t.hogar);
		t.estado_inseguro_pct = Math.round(100 * (SEG.estado_inseguro[t.entidad] ?? 0));
		const P = SEG.habitos_por_grupo[t.lugar + "|" + tramo3(t.edad) + "|" + t.actividad + "|" + t.colonia] ?? SEG.habitos_por_lugar_colonia[t.lugar + "|" + t.colonia];
		const um = u(t.person, SO.miedo);
		t.habitos = {};
		const hh = HOG.get(t.hogar);
		for (const hb of SEG.habitos) { const base = hb.startsWith("confia") ? 1 - um : um, x = triUnif(m * base + (1 - m) * u(t.person, SO.habito + "." + hb)); t.habitos[hb] = x < Math.min(0.98, (P[hb] ?? 0) * (AJ.has(hb) ? rz(hh, hb) : 1)); }
		t.victima_2025 = u(t.person, SO.victima) < Math.min(0.98, (SEG.victima_2025[t.lugar] ?? 0) * (AJ.has("victima") ? rz(hh, "victima") : 1));
		if (ZH) t.zona = ZH.get(t.hogar).zona;
	}
	// 5. Conexiones (DENUE). Escala de los Mins: un centro de trabajo junta pocos Mins (tamaño por estrato en reglas.trabajo.conexiones.mins_por_estrato).
	const C = TR.conexiones, aristas = [], arista = (a, b, capa, extra = {}) => { if (a && b && a !== b) aristas.push({ src: a, dst: b, capa, cercania: C.cercania[capa], ...extra }); };
	const centros = [];
	const porLS = {}; for (const t of T.values()) if (t.posicion === "asalariado" || t.posicion === "sin_pago") (porLS[t.lugar + "|" + t.sector] ??= []).push(t);
	const duenos = {}; for (const t of T.values()) if (t.posicion === "empleador") (duenos[t.lugar + "|" + t.sector] ??= []).push(t);
	for (const k of Object.keys(porLS).sort()) {
		const [lugar, sector] = k.split("|"), dist = CT.denue.personal_por_sector_estrato[lugar + "|" + sector] ?? { 1: 1 };
		const porE = {}; for (const t of ordenar(porLS[k], SO.centro)) { const e = Number(elegirPesos(Object.entries(dist).sort(), u(t.person, SO.estrato))); (porE[e] ??= []).push(t); }
		const ds = ordenar(duenos[k] ?? [], SO.dueno); let di = 0;
		for (const e of Object.keys(porE).map(Number).sort((a, b) => a - b)) {
			const tam = C.mins_por_estrato[e];
			for (let i = 0; i < porE[e].length; i += tam) {
				const miembros = porE[e].slice(i, i + tam), id = "ct-" + lugar + "-" + sector + "-" + e + "-" + i;
				const dueno = e <= C.estrato_max_dueno_min && di < ds.length ? ds[di++] : null;
				centros.push({ id, lugar, sector: Number(sector), estrato: e, trabajadores: miembros.map((x) => x.id), dueno: dueno?.id ?? null });
				for (const x of miembros) { x.centro = id; x.centro_estrato = e; x.companeros = miembros.length - 1; x.jefe = dueno?.id ?? null; }
				if (dueno) { dueno.centro = id; dueno.centro_estrato = e; dueno.empleados_min = miembros.length; }
				for (const a of miembros) { for (const b of miembros) if (a.id < b.id) arista(a.id, b.id, "trabajo", { centro: id }); if (dueno) arista(dueno.id, a.id, "jefe", { centro: id }); }
			}
		}
		for (; di < ds.length; di++) { ds[di].centro = "ct-propio-" + ds[di].id; ds[di].empleados_min = 0; }
	}
	// Comercios: comerciantes (empleador o por su cuenta en comercio al por menor) → tipo por las proporciones del DENUE en su lugar.
	const TIPOS_COM = C.tipos_comercio;
	// Pesos por lugar: los tipos del DENUE y «otro comercio» = el resto de los establecimientos del comercio al por menor del lugar.
	const pesosCom = (lugar) => { const w = TIPOS_COM.map((tp) => [tp, CT.denue.tipos[tp]?.[lugar]?.n ?? 0]); const resto = (CT.denue.establecimientos_por_sector[lugar + "|7"] ?? 0) - w.reduce((s, x) => s + x[1], 0); return [...w, ["otro_comercio", Math.max(0, resto)]]; };
	const comercios = {};
	for (const t of T.values()) {
		if (!["empleador", "por_su_cuenta"].includes(t.posicion) || t.sector !== 7) continue;
		t.comercio = elegirPesos(pesosCom(t.lugar), u(t.person, SO.comercio)); (comercios[t.lugar + "|" + t.comercio] ??= []).push(t);
	}
	// Trabajadores del comercio al por menor en un centro: su centro toma tipo farmacia o tienda con la misma regla (así hay dependientes de farmacia).
	for (const c of centros) if (c.sector === 7) { c.comercio = elegirPesos(pesosCom(c.lugar), u(c.id, SO.comercio)); for (const id of c.trabajadores) { const x = T.get(id); x.comercio = c.comercio; (comercios[c.lugar + "|" + c.comercio] ??= []).push(x); } }
	const elegirDe = (lista, clave, etq) => (lista?.length ? lista[Math.floor(u(clave, etq) * lista.length)] : null);
	const maestros = {}, medicos = {};
	for (const t of T.values()) {
		if (t.oficio?.startsWith("23") && t.posicion !== "sin_pago") (maestros[t.lugar] ??= []).push(t);
		if (["241", "242", "243"].includes(t.oficio)) (medicos[t.lugar] ??= []).push(t);
	}
	const escuelas = {};
	for (const l of Object.keys(maestros).sort()) { const ms = ordenar(maestros[l], SO.escuela); escuelas[l] = []; for (let i = 0; i < ms.length; i += C.maestros_por_escuela) { const id = "es-" + l + "-" + i, grupo = ms.slice(i, i + C.maestros_por_escuela); escuelas[l].push({ id, maestros: grupo.map((x) => x.id), familias: [], estudiantes: [] }); for (const x of grupo) x.escuela_maestro = id; for (const a of grupo) for (const b of grupo) if (a.id < b.id) arista(a.id, b.id, "trabajo", { centro: id }); } }
	// Las listas de tiendas, farmacias y médicos de cada lugar no cambian dentro de este bucle: se ordenan una vez por lugar (antes, una vez por hogar).
	const porId = (a, b) => (a.id < b.id ? -1 : 1), ordenLugar = new Map();
	const listasDe = (lugar) => { if (!ordenLugar.has(lugar)) ordenLugar.set(lugar, { tiendas: ["abarrotes", "minisuper", "comercio_alimentos_menudeo", "supermercado"].flatMap((tp) => comercios[lugar + "|" + tp] ?? []).sort(porId),
		farmacias: (comercios[lugar + "|farmacia"] ?? []).sort(porId), medicos: (medicos[lugar] ?? []).sort(porId) }); return ordenLugar.get(lugar); };
	for (const h of [...hs].sort((a, b) => (a.id < b.id ? -1 : 1))) {
		const quien = h.miembros.find((mm) => mm.decide) ?? h.miembros[0], dec = T.get(quien.g.id), LL = listasDe(h.lugar);
		const tienda = elegirDe(LL.tiendas, h.id, SO.cliente_tienda), farm = elegirDe(LL.farmacias, h.id, SO.cliente_farmacia);
		const med = elegirDe(LL.medicos, h.id, SO.consultorio);
		for (const mm of h.miembros) { const x = T.get(mm.g.id); x.tienda = tienda?.id ?? null; x.farmacia = farm?.id ?? null; x.consultorio = med?.id ?? null; }
		if (tienda) arista(tienda.id, dec.id, "comercio", { tipo: tienda.comercio });
		if (farm) arista(farm.id, dec.id, "comercio", { tipo: "farmacia" });
		if (med) arista(med.id, dec.id, "salud");
		if (h.menores > 0) { const es = elegirDe(escuelas[h.lugar], h.id, SO.escuela_familia); if (es) { es.familias.push(dec.id); for (const mm of h.miembros) T.get(mm.g.id).escuela_familia = es.id; arista(elegirDe(es.maestros, h.id, SO.maestro), dec.id, "escuela"); } }
	}
	for (const t of [...T.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) if (t.ocupacion_09 === "estudia") { const es = elegirDe(escuelas[t.lugar], t.person, SO.escuela_estudiante); if (es) { es.estudiantes.push(t.id); t.escuela_estudiante = es.id; arista(elegirDe(es.maestros, t.person, SO.maestro), t.id, "escuela"); } }
	for (const l of Object.keys(escuelas)) for (const es of escuelas[l]) {
		for (const lista of [es.familias, es.estudiantes]) { const o = [...lista].sort((a, b) => u(a, SO.compas) - u(b, SO.compas) || (a < b ? -1 : 1)); for (let i = 0; i < o.length; i++) for (let k = 1; k <= C.compas_escuela && i + k < o.length; k++) arista(o[i], o[i + k], "escuela", { escuela: es.id }); }
	}
	// Grado por capa y clientes
	const grado = {}; for (const a of aristas) for (const x of [a.src, a.dst]) { const o = (grado[x] ??= {}); o[a.capa] = (o[a.capa] ?? 0) + 1; }
	for (const t of T.values()) t.grado = grado[t.id] ?? {};
	const clientes = {}; for (const a of aristas) if (a.capa === "comercio" || a.capa === "salud") clientes[a.src] = (clientes[a.src] ?? 0) + 1;
	for (const t of T.values()) t.clientes = clientes[t.id] ?? 0;
	return { T, aristas, centros, escuelas, HOG };
}
const POS_TXT = { asalariado: "trabaja para un patrón (asalariado)", empleador: "es dueño de un negocio y tiene empleados", por_su_cuenta: "trabaja por su cuenta", sin_pago: "ayuda en un negocio o trabajo familiar sin pago", desocupado: "está desocupado y busca trabajo", no_activo: "no trabaja por un pago" };
const ACT_TXT = { estudia: "estudia", hogar: "se dedica al hogar", retiro: "está retirado", limitacion: "tiene una limitación para trabajar", busca_trabajo: "busca trabajo", trabaja: "trabaja" };
const HAB_TXT = { dejo_comprar_en_linea: "comprar o vender por internet", dejo_banca_electronica: "usar la banca en el celular", dejo_salir_noche: "salir de noche", dejo_efectivo: "llevar efectivo", dejo_tarjeta: "llevar tarjeta", dejo_centros_comerciales: "ir a centros comerciales" };
const fmt = (x) => Math.round(x).toLocaleString("en-US");
export function lineaTrabajo(t) {
	if (!t.oficio) return "TRABAJO: " + POS_TXT[t.posicion] + (t.posicion === "no_activo" ? " (" + ACT_TXT[t.actividad] + ")" : "") + ".";
	const rango = t.oficio_mediana ? " En su oficio la mitad gana menos de " + fmt(t.oficio_mediana) + " MXN al mes y casi nadie más de " + fmt(t.oficio_tope) + " (ENOE)." : "";
	return "TRABAJO: " + t.oficio_nombre + "; " + POS_TXT[t.posicion] + "; sector: " + t.sector_nombre + "." + rango;
}
export function lineaSeguridad(t) {
	const dejo = Object.entries(HAB_TXT).filter(([k]) => t.habitos[k]).map(([, v]) => v);
	return "SEGURIDAD: vive en " + t.estado_nombre + " y siente " + t.colonia + " su colonia. Por miedo al delito dejó de: " + (dejo.length ? dejo.join(", ") : "nada") + ". Confía en sus vecinos: " + (t.habitos.confia_vecinos ? "sí" : "no") + ".";
}
export function lineaConexiones(t) {
	const p = [];
	if (t.posicion === "empleador") p.push(t.empleados_min ? "tiene " + t.empleados_min + " empleados que conoce" : "tiene un negocio pequeño");
	if (t.jefe) p.push("su jefe es dueño del negocio donde trabaja");
	if (t.companeros) p.push(t.companeros + " compañeros de trabajo");
	if (t.clientes) p.push("atiende a " + t.clientes + " familias clientes");
	if (t.escuela_maestro) p.push("da clases y conoce a las familias de sus alumnos");
	if (t.escuela_familia) p.push("sus hijos van a una escuela del barrio");
	if (t.escuela_estudiante) p.push("va a la escuela");
	return "CONEXIONES: " + (p.length ? p.join("; ") : "pocas fuera de su casa") + ".";
}
export function leerTrabajo() { return new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/trabajo.jsonl`).map((t) => [t.id, t])); }
if (import.meta.main) {
	if (!TR) { console.log("trabajo: las reglas no tienen bloque «trabajo»; no corre"); process.exit(0); }
	const { T, aristas, centros, escuelas } = construir();
	const filas = [...T.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map(({ key, ...t }) => t);
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/trabajo.jsonl`, filas);
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/conexiones.jsonl`, aristas);
	const porCapa = {}; for (const a of aristas) porCapa[a.capa] = (porCapa[a.capa] ?? 0) + 1;
	escribirJSON(`${CORRIDAS}/bolsillo-10000/trabajo-resumen.json`, { mins: filas.length, centros: centros.length, escuelas: Object.values(escuelas).flat().length, aristas: porCapa });
	console.log("trabajo: " + filas.length + " Mins, " + centros.length + " centros, " + Object.values(escuelas).flat().length + " escuelas, aristas " + JSON.stringify(porCapa));
}