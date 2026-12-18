// Concurso (T19) · R8 / B5.4: el anuncio placebo P-1 frente al anuncio A, mismos 10,000 Mins. Sin modelo.
// Regla registrada (protocolo-contest.json → corridas.bolsillo-placebo.regla): promesa_exagerada(placebo) ≤ promesa_exagerada(A) / 3,
// y la diferencia A − placebo pasa C3 (bootstrap 95 % excluye 0 y permutación pareada por signo p < 0.05). El precio se informa.
// Uso: MINS_REGLAS=1.1 node mins/corridas-contest/scripts/placebo.mjs → mins/corridas-contest/placebo/b54.json
import { escribirJSON, manifiesto } from "../../scripts/comun.mjs";
import { filas, gen } from "./estadistica.mjs";
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const [IA, IP] = arg("--ids", "bolsillo-a,bolsillo-placebo").split(","), DIRP = arg("--dir", "mins/corridas-contest/placebo");
const NB = 2000, r3 = (x) => Math.round(x * 1000) / 1000, r4 = (x) => Math.round(x * 10000) / 10000;
const A = filas(IA), P = new Map(filas(IP).map((f) => [f.min_id, f]));
const W = A.reduce((s, f) => s + f.w, 0);
function par(hueco) {
	const d = A.map((a) => ({ w: a.w, a: a.hueco === hueco ? 1 : 0, p: P.get(a.min_id).hueco === hueco ? 1 : 0 }));
	const pa = d.reduce((s, x) => s + x.w * x.a, 0) / W, pp = d.reduce((s, x) => s + x.w * x.p, 0) / W, d0 = pa - pp;
	const rb = gen(`b54|${hueco}|boot`), bs = new Float64Array(NB);
	for (let b = 0; b < NB; b++) { let s = 0, w = 0; for (let i = 0; i < d.length; i++) { const x = d[(rb() * d.length) | 0]; s += x.w * (x.a - x.p); w += x.w; } bs[b] = s / w; }
	bs.sort();
	const rp = gen(`b54|${hueco}|perm`); let ext = 0;
	for (let b = 0; b < NB; b++) { let s = 0; for (const x of d) s += (rp() < 0.5 ? -1 : 1) * x.w * (x.a - x.p); if (Math.abs(s / W) >= Math.abs(d0) - 1e-12) ext++; }
	return { A: r3(pa), placebo: r3(pp), A_menos_placebo: r3(d0), ic95: [r3(bs[Math.floor(0.025 * NB)]), r3(bs[Math.ceil(0.975 * NB) - 1])], p: r4((ext + 1) / (NB + 1)) };
}
const prom = par("promesa_exagerada"), precio = par("precio");
const c3 = prom.ic95[0] > 0 && prom.p < 0.05, tercio = prom.placebo <= prom.A / 3;
const ad = (G, fn) => r3(G.reduce((s, f) => s + f.w * fn(f), 0) / G.reduce((s, f) => s + f.w, 0));
const huecos = {}; for (const h of new Set([...A.map((f) => f.hueco), ...[...P.values()].map((f) => f.hueco)])) huecos[h] = { A: ad(A, (f) => (f.hueco === h ? 1 : 0)), placebo: ad([...P.values()], (f) => (f.hueco === h ? 1 : 0)) };
const res = { prueba: "B5.4 placebo P-1 «Bolsillo: una app para anotar tus gastos del día.» frente al anuncio A", alcance: "Opción (a): la oferta sigue mostrando 149 MXN, así que solo se prueba el hueco promesa_exagerada; se espera que precio se mantenga.",
	promesa_exagerada: { ...prom, un_tercio_de_A: r3(prom.A / 3), pasa_tercio: tercio, pasa_C3: c3 }, pasa: tercio && c3, precio_informativo: precio,
	adopcion: { A: ad(A, (f) => f.intent), placebo: ad([...P.values()], (f) => f.intent) }, huecos };
escribirJSON(`${DIRP}/b54.json`, res);
manifiesto(DIRP, ["b54.json"], { corridas: [IA, IP] });
console.log(JSON.stringify(res));