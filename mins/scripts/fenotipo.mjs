// Etapa «fenotipo»: triángulo (tiempo, dinero, energía), cuánto le duele y le vale cada cosa y los campos de los 14 rasgos.
// Todos los números se leen de reglas-0.2.json. Uso: node mins/scripts/fenotipo.mjs
import { config, leerJSONL, escribirJSONL, manifiesto, reglas, campana, CORRIDAS, RAIZ } from "./comun.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const R = reglas;
const clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const m = (v) => R.multiplicador.base + v;
let _href = null;
const calibHorasRef = () => (_href ??= JSON.parse(readFileSync(join(RAIZ, R.calibracion.archivo), "utf8")).exposicion.horas_ref);
export const x = (g, r) => (g.rasgos[r] - R.rasgo.min) / (R.rasgo.max - R.rasgo.min);
export function curva(nombre, edad) {
	const xs = R.curvas.edad, ys = R.curvas[nombre];
	if (edad <= xs[0]) return ys[0];
	for (let i = 1; i < xs.length; i++) if (edad <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (edad - xs[i - 1])) / (xs[i] - xs[i - 1]);
	return ys.at(-1);
}
const valor = (g, t) => { const v = t.var in g.rasgos ? x(g, t.var) : g[t.var]; if (typeof v !== "number") throw Error(`variable sin valor: ${t.var}`); return t.inverso ? 1 - v : v; };
const suma = (g, terminos) => terminos.reduce((n, t) => n + t.peso * valor(g, t), 0);
const poner = (o, ruta, v) => { const p = ruta.split("."); let c = o; for (const k of p.slice(0, -1)) c = c[k] ??= {}; c[p.at(-1)] = v; };
const tomar = (o, ruta) => ruta.split(".").reduce((c, k) => c?.[k], o);

export function fenotipo(g) {
	const T = R.triangulo, O = R.ocupacion, A = R.a_cargo;
	const k = g.factor_ingreso ?? 1;
	const ingresoMXN = Math.round(k * g.mediana_segmento * curva("ingreso", g.edad) * O.ingreso[g.ocupacion] * (R.escolaridad && g.escolaridad ? R.escolaridad.ingreso[g.escolaridad] : 1) * 2 ** (2 * T.ruido.ingreso_log2 * (g.u_ingreso - T.suerte_centro)));
	const margen = (g.margen_pct / 100) * (T.margen_suerte_base + g.u_margen) * (1 + A.margen * g.a_cargo);
	const disponibleMXN = Math.round(ingresoMXN * margen);
	const referencia = (g.referencia_mediana ?? g.mediana_segmento) * (g.margen_pct / 100);
	const dinero = clip(T.dinero.centro + Math.log2(Math.max(disponibleMXN, T.dinero.piso_mxn) / referencia) / T.dinero.escala_log2);
	const tiempo = clip(curva("tiempo", g.edad) + O.tiempo[g.ocupacion] + A.tiempo * g.a_cargo + T.ruido.tiempo * (g.u_tiempo - T.suerte_centro));
	const energia = clip(curva("energia", g.edad) + Object.entries(T.energia_rasgos).reduce((n, [r, p]) => n + p * x(g, r), 0) + A.energia * g.a_cargo + T.ruido.energia * (g.u_energia - T.suerte_centro));
	return campos(g, { ingresoMXN, disponibleMXN, tiempo, dinero, energia });
}
// Recalcula los campos derivados (duele, vale, propensiones…) sobre tiempo, dinero y energía ya fijados. Lo usa la fase 1b
// después de la salud y las transferencias. Con «recortar», recalcula también dinero desde el disponible y recorta a 0–1.
export function campos(g, f, { recortar = false } = {}) {
	if (recortar) {
		const T = R.triangulo;
		f.tiempo = clip(f.tiempo); f.energia = clip(f.energia);
		f.dinero = clip(T.dinero.centro + Math.log2(Math.max(f.disponibleMXN, T.dinero.piso_mxn) / ((g.referencia_mediana ?? g.mediana_segmento) * (g.margen_pct / 100))) / T.dinero.escala_log2);
	}
	const esc = (r) => R.escasez.piso + R.escasez.pendiente * (1 - f[r]);
	for (const c of R.campos) {
		let v;
		if (c.tipo === "escasez_por_multiplicador") v = esc(c.recurso) * m(suma(g, c.terminos));
		else if (c.tipo === "lineal") v = c.base + c.escala * suma(g, c.terminos);
		else if (c.tipo === "igual") v = tomar(f, c.campo);
		else throw Error(`tipo de campo desconocido: ${c.tipo}`);
		poner(f, c.id, v);
	}
	return f;
}

// Lectura personal mínima (plan, sección 2) para medir la sensibilidad. La fase 2 la completa.
export function lectura(g, f, prop) {
	const L = R.lectura;
	const carga = {
		dinero: prop.pide.dineroMXN / (prop.pide.dineroMXN + f.disponibleMXN + L.carga.dinero_extra),
		tiempo: prop.pide.tiempoMin / (prop.pide.tiempoMin + L.minutos_libres_semana * f.tiempo + L.carga.tiempo_min_extra),
		energia: prop.pide.energia / (prop.pide.energia + f.energia + L.carga.energia_extra),
	};
	const C = L.credibilidad;
	const cred = clip(C.base + C.prueba * prop.mensaje.prueba - C.escepticismo * g.escepticismo * (1 - prop.mensaje.prueba), C.minimo, 1);
	const gana = Object.fromEntries(["dinero", "tiempo", "energia", "estatus"].map((k) => [k, cred * f.vale[k] * (prop.ofrece[k] ?? 0)]));
	const cuesta = { dinero: f.duele.dinero * carga.dinero, tiempo: f.duele.tiempo * carga.tiempo, energia: f.duele.energia * carga.energia, riesgo: f.teme_riesgo * prop.pide.riesgo };
	const s = (o) => Object.values(o).reduce((a, b) => a + b, 0);
	const U = s(gana) - s(cuesta);
	const P = L.postura, A = L.atencion, I = L.intencion;
	const postura = Math.tanh(P.utilidad * U + P.afinidad * (g.afinidad - P.centro_afinidad));
	const gancho = Math.max(...Object.values(gana));
	const sig = (z) => 1 / (1 + Math.exp(-z));
	const p_atencion = sig(A.base + A.afinidad * (g.afinidad - A.centro) + A.gancho * (gancho - A.centro_gancho) + A.curiosidad * (g.curiosidad - A.centro) + A.tiempo * (f.tiempo - A.centro) + A.energia * (f.energia - A.centro) - A.falta_claridad * (1 - prop.mensaje.claridad) + (R.exposicion ? R.exposicion.parametro.sin_dinero * (1 - f.dinero) : 0) + (R.exposicion?.datos && f.horas_internet !== undefined ? R.exposicion.datos.peso * Math.log(Math.max(0.05, f.horas_internet) / calibHorasRef()) : 0));
	const bloqueado = L.candado_solo_con_precio ? prop.pide.dineroMXN > 0 && prop.pide.dineroMXN > f.disponibleMXN : prop.pide.dineroMXN > f.disponibleMXN;
	const p_intencion = bloqueado ? 0 : sig(I.base + I.postura * postura - I.dolor_precio * cuesta.dinero);
	const mayor = (o) => Object.entries(o).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
	return { U, postura, p_atencion, p_intencion, bloqueado, gancho: mayor(gana), freno: mayor(cuesta), gana, cuesta, carga, credibilidad: cred };
}

if (import.meta.main) {
	if (R.hogar) { console.log("fenotipo: con reglas de hogar se corre mins/scripts/fenotipo-hogar.mjs"); process.exit(0); }
	const f03 = null;
	for (const caso of config.casos) {
		const dir = `${CORRIDAS}/${caso.id}`;
		const gs = leerJSONL(`${dir}/genotipos.jsonl`);
		escribirJSONL(`${dir}/fenotipos.jsonl`, gs.map((g) => ({ id: g.id, ...(f03 ? f03.get(g.id) : fenotipo(g)) })));
		manifiesto(dir, ["genotipos.jsonl", "fenotipos.jsonl"], { caso: caso.id, semilla: campana.seed, mins: gs.length });
		console.log(`fenotipo ${caso.id}: ${gs.length}`);
	}
}
