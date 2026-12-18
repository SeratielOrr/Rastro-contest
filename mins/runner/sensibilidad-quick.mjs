// T13 · ¿Qué tan sensible es una corrida Quick de 300? Compara la tabla por segmento de la muestra Quick de bolsillo-a
// (la misma muestra estratificada que usa el runner) con la de los 10,000. Sin modelo: lee las decisiones ya hechas.
// Bootstrap 95 % (1,000 remuestreos, sorteo fijo) de la adopción de cada segmento en la muestra; marca n < 30.
//   MINS_REGLAS=1.1 node mins/runner/sensibilidad-quick.mjs [--n 300] → mins/runner/evidence/quick-vs-full.json
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { REPO, jsonText, loadMins, quickSample, world, writeAtomic } from "./pipeline.mjs";

const { values } = parseArgs({ options: { n: { type: "string" } } });
const N = Number(values.n ?? 300), B = 1000;
process.env.MINS_REGLAS ??= "1.1";
process.chdir(REPO);
const M = await loadMins(), W = world(M);
const dec = readFileSync(join(REPO, "mins/corridas-contest/bolsillo-a/decisiones.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const ex = JSON.parse(readFileSync(join(REPO, "mins/corridas-contest/bolsillo-a/exacto.json"), "utf8"));
const { ids } = quickSample(W, N), pick = new Set(ids);
const T = W.T, peso = M.comun.leerJSON(`${M.comun.CORRIDAS}/peso-edad.json`).grupos, w = (e) => peso.find((p) => e >= p.desde && e <= p.hasta).peso;
const ings = dec.map((d) => d.ingresoMXN).sort((a, b) => a - b), cuts = [0.2, 0.4, 0.6, 0.8].map((q) => ings[Math.floor(q * ings.length)]);
const POS = { asalariado: "asalariado", empleador: "empleador (dueño)", por_su_cuenta: "por su cuenta", sin_pago: "sin pago", desocupado: "desocupado", no_activo: "no trabaja por pago" };
const val = (d, dim) => { const t = T.get(d.min_id); return { sector: t.sector_nombre ?? "(no trabaja por pago)", division: t.division_nombre ?? "(sin oficio)", posicion: POS[t.posicion], quintil: "Q" + (1 + cuts.filter((c) => d.ingresoMXN > c).length), lugar: t.lugar, colonia: t.colonia, compra_linea: t.habitos.dejo_comprar_en_linea ? "dejó de comprar en línea" : "compra en línea sin miedo", hogar: d.tipo_hogar + (d.menores ? " con menores" : "") }[dim]; };
let a = createHash("sha256").update("t13-quick-boot").digest().readUInt32LE(0);
const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const wm = (G) => G.reduce((s, d) => s + w(d.edad) * d.intent, 0) / G.reduce((s, d) => s + w(d.edad), 0);
const r3 = (x) => Math.round(x * 1000) / 1000;
const S = dec.filter((d) => pick.has(d.min_id));
const rows = ex.segmentos.map((s) => {
	const G = S.filter((d) => val(d, s.dim) === s.valor);
	if (!G.length) return { seg: s.seg, dim: s.dim, valor: s.valor, n_full: s.n, n_quick: 0, full: s.adopcion, quick: null, ic95: null, covers: null, small: true };
	const v = Array.from({ length: B }, () => wm(Array.from(G, () => G[(rnd() * G.length) | 0]))).sort((x, y) => x - y);
	const ic = [r3(v[Math.floor(0.025 * B)]), r3(v[Math.ceil(0.975 * B) - 1])], q = r3(wm(G));
	return { seg: s.seg, dim: s.dim, valor: s.valor, n_full: s.n, n_quick: G.length, full: s.adopcion, quick: q, error: r3(q - s.adopcion), ic95: ic, width: r3(ic[1] - ic[0]), covers: s.adopcion >= ic[0] && s.adopcion <= ic[1], small: G.length < 30 };
});
const rank = (xs) => { const o = xs.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = Array(xs.length); o.forEach(([, i], k) => (r[i] = k)); return r; };
const ok = rows.filter((r) => r.quick !== null), rf = rank(ok.map((r) => r.full)), rq = rank(ok.map((r) => r.quick)), n = ok.length;
const rho = 1 - (6 * rf.reduce((s, x, i) => s + (x - rq[i]) ** 2, 0)) / (n * (n * n - 1));
const big = ok.filter((r) => !r.small);
const out = { format: "quick-vs-full-1", run: "bolsillo-a (rules 1.1, ad A)", quick_n: S.length, bootstrap: B,
	total: { full: ex.total.adopcion, quick: r3(wm(S)) },
	segments: rows.length, small_segments: rows.filter((r) => r.small).map((r) => `${r.seg} ${r.valor} (n=${r.n_quick})`),
	spearman_rho_all: r3(rho), mean_abs_error_n30: r3(big.reduce((s, r) => s + Math.abs(r.error), 0) / big.length), max_abs_error_n30: r3(Math.max(...big.map((r) => Math.abs(r.error)))),
	ci_covers_full: `${ok.filter((r) => r.covers).length} of ${ok.length}`, mean_ci_width_n30: r3(big.reduce((s, r) => s + r.width, 0) / big.length), rows };
writeAtomic(join(REPO, "mins/runner/evidence/quick-vs-full.json"), jsonText(out));
const { rows: _r, ...head } = out;
console.log(JSON.stringify(head, null, 1));