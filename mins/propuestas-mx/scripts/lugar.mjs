// Reglas 0.6: lugar (cdmx, ciudad_grande, ciudad_chica, rural). Sorteo con clave propia (vida.lugar), lugar compartido por el hogar
// y calibración del ingreso y del margen por lugar con la ENIGH 2024 (datos/mexico/mins/mx-2024-lugares.json). Sin red.
// Todo corre solo si las reglas tienen el bloque «lugar»; con 0.5 este módulo no se usa.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CORRIDAS, RAIZ, campana, config, escribirJSONL, importar, leerJSONL, reglas as R } from "./comun.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");

let datos, mezcla;
export const datosLugar = () => (datos ??= JSON.parse(readFileSync(join(RAIZ, R.lugar.archivo), "utf8")));
// Mezcla: «pais» (mezcla_pais del archivo), un objeto {lugar: p} o la variable de entorno MINS_MEZCLA (JSON), que manda sobre las reglas.
export function mezclaLugar() {
	if (mezcla) return mezcla;
	const D = datosLugar(), env = process.env.MINS_MEZCLA;
	const m = env ? JSON.parse(env) : R.lugar.mezcla === "pais" ? D.mezcla_pais : R.lugar.mezcla;
	const raros = Object.keys(m).filter((k) => !D.lugares.includes(k));
	if (raros.length) throw Error(`mezcla de lugares: nombres desconocidos ${raros.join(", ")}`);
	const total = D.lugares.reduce((n, lg) => n + (m[lg] ?? 0), 0);
	if (Math.abs(total - 1) > 1e-3) throw Error(`mezcla de lugares: suma ${total}, debe sumar 1`);
	return (mezcla = Object.fromEntries(D.lugares.map((lg) => [lg, m[lg] ?? 0])));
}
export function elegirLugar(u) {
	const m = mezclaLugar(), lugares = datosLugar().lugares;
	let x = u;
	for (const lg of lugares) { x -= m[lg]; if (x < 0) return lg; }
	return [...lugares].reverse().find((lg) => m[lg] > 0);
}
export function sortearLugar(g) {
	g.lugar = elegirLugar(worldDraw(campana.seed, g.person, R.lugar.sorteo));
	return g;
}
// El hogar toma el lugar del integrante con person menor y se lo copia a todos.
export function unificarLugar(hogares) {
	for (const h of hogares) {
		const p = h.miembros.reduce((a, b) => (b.g.person < a.g.person ? b : a));
		h.lugar = p.g.lugar;
		for (const mm of h.miembros) mm.g.lugar = h.lugar;
	}
}
// Los genotipos de los tres casos se escriben antes de armar hogares: se reescriben con el lugar del hogar (idempotente).
export function sincronizarGenotipos(hogares) {
	const de = new Map(hogares.flatMap((h) => h.miembros.map((mm) => [mm.g.id, h.lugar])));
	for (const caso of config.casos) {
		const ruta = `${CORRIDAS}/${caso.id}/genotipos.jsonl`;
		escribirJSONL(ruta, leerJSONL(ruta).map((g) => ({ ...g, lugar: de.get(g.id) ?? g.lugar })));
	}
}
// Cuantil interpolado de la tabla margen_cuantiles de un decil (niveles 0.05 a 0.95); fuera de ese rango, el extremo de la tabla.
const NIVELES = [["p05", 0.05], ["p10", 0.1], ["p25", 0.25], ["p50", 0.5], ["p75", 0.75], ["p90", 0.9], ["p95", 0.95]];
export function cuantilMargen(fila, u) {
	if (u <= NIVELES[0][1]) return fila[NIVELES[0][0]];
	for (let i = 1; i < NIVELES.length; i++) {
		const [k0, p0] = NIVELES[i - 1], [k1, p1] = NIVELES[i];
		if (u <= p1) return fila[k0] + ((fila[k1] - fila[k0]) * (u - p0)) / (p1 - p0);
	}
	return fila[NIVELES.at(-1)[0]];
}
// Calibración por lugar: los hogares de cada lugar se ordenan por su ingreso y reciben los deciles DE ESE LUGAR
// (ingreso_corriente_mes × factor de precios). El margen de cada hogar se sortea dentro de su decil y lugar (clave vida.lugar.margen):
// cuantil interpolado de margen_cuantiles (ENIGH 2024: (ingreso monetario − gasto monetario) / ingreso corriente), con el piso de datos_pais.margen.
// ingDisp(mm) → [ingreso, disponible] del integrante con su rol, antes de calibrar. Pone en cada hogar factor_pais, factor_margen,
// margen_objetivo, decil_lugar y decil_pais (decil nacional equivalente: cortes entre promedios de los deciles nacionales).
// El factor de margen es por hogar y multiplica por igual a todos sus integrantes: conserva su reparto del disponible y no invierte el orden.
export function calibrarPorLugar(hogares, ingDisp) {
	const D = datosLugar(), DP = R.datos_pais, infl = DP.inflacion && D.precios ? D.precios.factor : 1;
	const N = D.deciles_nacionales.ingreso_corriente_mes.map((v) => infl * v), cortes = N.slice(1).map((v, i) => (N[i] + v) / 2);
	const decilNacional = (x) => 1 + cortes.filter((c) => x > c).length;
	const tot = new Map(hogares.map((h) => { let ing = 0, disp = 0; for (const mm of h.miembros) { const [i, d] = ingDisp(mm); ing += i; disp += d; } return [h, { ing, disp }]; }));
	for (const lg of D.lugares) {
		const hs = hogares.filter((h) => h.lugar === lg).sort((a, b) => tot.get(a).ing - tot.get(b).ing || (a.id < b.id ? -1 : 1));
		const T = D.por_lugar[lg].deciles;
		for (let d = 0; d < 10; d++) {
			const s = hs.slice(Math.floor((d * hs.length) / 10), Math.floor(((d + 1) * hs.length) / 10));
			if (!s.length) continue;
			const ing = s.reduce((n, h) => n + tot.get(h).ing, 0);
			const f = (infl * T.ingreso_corriente_mes[d] * s.length) / ing, Q = D.por_lugar[lg].margen_cuantiles?.[d];
			for (const h of s) {
				h.factor_pais = f; h.decil_lugar = d + 1; h.decil_pais = decilNacional(tot.get(h).ing * f);
				if (!DP.margen) continue;
				const t = tot.get(h);
				h.margen_u = worldDraw(campana.seed, h.id, R.lugar.sorteo_margen);
				h.margen_objetivo = Math.max(DP.margen.piso, Q ? cuantilMargen(Q, h.margen_u) : (T.ingreso_monetario_mes[d] - T.gasto_monetario_mes[d]) / T.ingreso_corriente_mes[d]);
				h.factor_margen = t.disp > 0 && t.ing > 0 ? h.margen_objetivo / (t.disp / t.ing) : 1;
			}
		}
	}
}
