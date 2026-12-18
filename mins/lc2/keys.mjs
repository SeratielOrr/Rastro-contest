// LC-2 (T02) · Claves por script: celdas raras (K1), rutas reales (K2 o su respaldo), lista de costuras (K3). Sin red.
// Uso: node mins/lc2/keys.mjs --corrida <dir> --mundo <dir> [--salida mins/lc2/resultados/<id>/clave.json]
import { join } from "node:path";
import { RAIZ, arg, cargarCorrida, escribirJSON, leerJSON, leerProtocolo, ordenar, r3, sha } from "./comun-lc2.mjs";
import { barajar } from "./ledger.mjs";

export const NOMBRE_COL = { sector: "sector (SCIAN)", quintil: "income quintile", lugar: "place", division: "occupation division", posicion: "position", hogar: "household", estado: "state" };
const LUG = { cdmx: "CDMX", ciudad_grande: "big city", ciudad_chica: "small city", rural: "rural" };
export const valorVisible = (dim, v) => (dim === "lugar" ? LUG[v] ?? v : v);
export function principal(miembros) {
	const c = {}; for (const f of miembros) if (f.hueco !== "ninguno") c[f.hueco] = (c[f.hueco] ?? 0) + 1;
	const max = Math.max(0, ...Object.values(c));
	return { huecos: Object.keys(c).filter((k) => c[k] === max).sort(), cuenta: c };
}
export function celdasK1(filas, P = leerProtocolo()) {
	const K = P.tareas.K1, porFam = [];
	for (const [a, b] of K.familias) {
		const g = new Map(); for (const f of filas) { const k = f[a] + "\u0001" + f[b]; (g.get(k) ?? g.set(k, []).get(k)).push(f); }
		const cand = [...g].filter(([, m]) => m.length >= 8 && m.length <= 120).map(([k, m]) => { const [va, vb] = k.split("\u0001"); return { familia: a + "x" + b, dims: [a, b], valores: [va, vb], m }; });
		porFam.push(ordenar(cand, "lc2-K1|" + a + "x" + b, (c) => c.valores.join("|")));
	}
	const total = porFam.reduce((n, l) => n + l.length, 0);
	const POR = 3, MAX = POR * K.familias.length;
	let elegidas = porFam.flatMap((l) => l.slice(0, POR));
	if (elegidas.length < MAX) { const resto = ordenar(porFam.flatMap((l) => l.slice(POR)), "lc2-K1-resto", (c) => c.familia + "|" + c.valores.join("|")); elegidas = elegidas.concat(resto.slice(0, MAX - elegidas.length)); }
	elegidas = elegidas.slice(0, MAX);
	const media = filas.reduce((s, f) => s + f.intent, 0) / filas.length;
	const celdas = elegidas.map((c, i) => {
		const p = principal(c.m);
		return { id: "C" + String(i + 1).padStart(2, "0"), familia: c.familia, dims: c.dims, valores: c.valores,
			texto: `${NOMBRE_COL[c.dims[0]]} = ${valorVisible(c.dims[0], c.valores[0])} AND ${NOMBRE_COL[c.dims[1]]} = ${valorVisible(c.dims[1], c.valores[1])}`,
			n: c.m.length, miembros: c.m.map((f) => f.min_id).sort(), adopcion: r3(c.m.reduce((s, f) => s + f.intent, 0) / c.m.length), hueco_principal: p.huecos, huecos: p.cuenta };
	});
	const gen = principal(filas).huecos;
	return { candidatas: total, nula: total < 12, celdas, linea_base: { media_general: r3(media), hueco_mas_comun: gen } };
}
export function rutas(filas) {
	const por = new Map(filas.map((f) => [f.min_id, f]));
	return (id) => { const r = []; let c = por.get(id), k = 0; while (c && k++ < 50) { r.unshift(c.min_id); if (!c.de) break; c = por.get(c.de); } return r; };
}
export function objetivosK2(filas, P = leerProtocolo()) {
	const ruta = rutas(filas);
	const prof = filas.filter((f) => f.ronda !== null && f.ronda >= 2);
	const dist = {}; for (const f of filas) if (f.ronda !== null) dist[f.ronda] = (dist[f.ronda] ?? 0) + 1;
	if (prof.length >= 12) {
		const obj = ordenar(prof.map((f) => f.min_id), "lc2-K2").slice(0, 12);
		return { modo: "cadenas", profundidad_2_o_mas: prof.length, por_ronda: dist, objetivos: obj.map((id) => ({ id, ruta: ruta(id) })) };
	}
	// Respaldo fijado en el protocolo: los cinco Mins cuyas entregas alcanzan más sectores distintos.
	const hijos = new Map(); for (const f of filas) if (f.de) (hijos.get(f.de) ?? hijos.set(f.de, []).get(f.de)).push(f.min_id);
	const por = new Map(filas.map((f) => [f.min_id, f]));
	const sectores = (id) => { const s = new Set(), pila = [...(hijos.get(id) ?? [])]; while (pila.length) { const x = pila.pop(); s.add(por.get(x).sector); pila.push(...(hijos.get(x) ?? [])); } return s.size; };
	const top = [...hijos.keys()].map((id) => [id, sectores(id)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5);
	return { modo: "respaldo", profundidad_2_o_mas: prof.length, por_ronda: dist, cinco: top.map(([id, n]) => ({ id, sectores: n })) };
}
// Azar del control barajado: 1,000 permutaciones por hash; clave barajada contra la original.
export function azarBarajado(filas, celdas, n = 1000) {
	const comp = [], cit = [], orig = new Map(filas.map((f) => [f.min_id, f]));
	for (let i = 0; i < n; i++) {
		const B = new Map(barajar(filas, "lc2-azar|" + i).map((f) => [f.min_id, f]));
		let ok = 0, okc = 0;
		for (const c of celdas) {
			const mb = c.miembros.map((id) => B.get(id)), pb = principal(mb).huecos[0];
			if (c.hueco_principal.includes(pb)) ok++;
			// citas «ligadas al hueco»: dos miembros sorteados con el hueco barajado pb; ¿tienen pb en la clave original?
			const con = mb.filter((f) => f.hueco === pb).slice(0, 2);
			if (con.length && con.every((f) => orig.get(f.min_id).hueco === pb)) okc++;
		}
		comp.push(ok / celdas.length); cit.push(okc / celdas.length);
	}
	const q = (v, p) => { const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
	return { permutaciones: n, hueco: { p025: r3(q(comp, 0.025)), p975: r3(q(comp, 0.975)) }, citas_ligadas: { p025: r3(q(cit, 0.025)), p975: r3(q(cit, 0.975)) } };
}
export function costuras(dirPack) { return leerJSON(join(RAIZ, dirPack, "seams.json")); }
export function clave({ corrida, mundo, pack, azar = true }) {
	const P = leerProtocolo(), c = cargarCorrida({ corrida, mundo });
	const k1 = celdasK1(c.filas, P), k2 = objetivosK2(c.filas, P);
	const out = { protocolo: P.protocolo, corrida, mundo, sha256: c.sha256, filas: c.filas.length, K1: k1, K2: k2 };
	if (azar) out.barajado_azar = azarBarajado(c.filas, k1.celdas, 1000);
	if (pack) { const s = costuras(pack); out.K3 = { pack, sha256_pack: s.sha256_pack, costuras: s.costuras.length }; }
	return { clave: out, corrida: c };
}
if (import.meta.main) {
	const { clave: k } = clave({ corrida: arg("--corrida", "mins/corridas-1.0/diez-mil/m2_anuncioA"), mundo: arg("--mundo", "mins/corridas-1.0/bolsillo-10000"), pack: arg("--pack", null) });
	const sal = arg("--salida", null); if (sal) escribirJSON(join(RAIZ, sal), k);
	const n = k.K1.celdas.map((c) => c.n);
	console.log(JSON.stringify({ filas: k.filas, K1: { candidatas: k.K1.candidatas, elegidas: k.K1.celdas.length, nula: k.K1.nula, n_min: Math.min(...n), n_max: Math.max(...n), por_familia: k.K1.celdas.reduce((o, c) => ((o[c.familia] = (o[c.familia] ?? 0) + 1), o), {}), linea_base: k.K1.linea_base },
		K2: { modo: k.K2.modo, profundidad_2_o_mas: k.K2.profundidad_2_o_mas, por_ronda: k.K2.por_ronda, largos: (k.K2.objetivos ?? []).map((o) => o.ruta.length) }, barajado_azar: k.barajado_azar }, null, 1));
}
