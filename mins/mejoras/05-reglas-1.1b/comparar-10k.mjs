// P1 · 05 · Comparación del informe por sector de Bolsillo (10,000 Mins, m2_anuncioA): 1.1 → 1.1b. Sin red.
// Uso: node mins/mejoras/05-reglas-1.1b/comparar-10k.mjs <laboratorio> → comparacion-10k.json, comparacion-10k.md
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../.."), LAB = process.argv[2];
const L = (p) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)), J = (p) => JSON.parse(readFileSync(p, "utf8"));
const V = { "1.1": RAIZ, "1.1b": LAB }, r3 = (x) => Math.round(1000 * x) / 1000, r1 = (x) => Math.round(10 * x) / 10;
const tramo = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
let s = 419; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const res = { exacto: {}, dims: {} };
const data = {};
for (const [v, b] of Object.entries(V)) {
	const D = `${b}/mins/corridas-${v}`, dec = L(`${D}/diez-mil/m2_anuncioA/decisiones.jsonl`), Z = new Map(L(`${D}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])), G = new Map(L(`${D}/bolsillo-10000/genotipos.jsonl`).map((g) => [g.id, g]));
	const peso = J(`${D}/peso-edad.json`).grupos, w = (e) => peso.find((p) => e >= p.desde && e <= p.hasta).peso;
	const ex = J(`${b}/mins/1.0/informe-sector-${v}/m2_anuncioA/exacto.json`);
	res.exacto[v] = { adopcion: ex.total.adopcion, critica: ex.total.critica, le_alcanza: ex.total.le_alcanza, hueco: ex.total.hueco_principal, cambio: ex.total.cambio_principal, sin_tarjeta_efectivo: ex.total.huecos.sin_tarjeta_efectivo, precio: ex.total.huecos.precio };
	const ings = dec.map((d) => d.ingresoMXN).sort((a, b) => a - b), cortes = [0.2, 0.4, 0.6, 0.8].map((q) => ings[Math.floor(q * ings.length)]);
	data[v] = dec.map((d) => ({ id: d.min_id, a: d.intent ?? d.adopta ?? 0, w: w(d.edad), zona: Z.get(d.min_id).zona, quintil: "Q" + (1 + cortes.filter((c) => d.ingresoMXN > c).length), esc: G.get(d.min_id).escolaridad, edad: tramo(d.edad), hueco: d.hueco ?? d.critica?.hueco ?? null }));
}
// campo de adopción en decisiones
const k0 = Object.keys(L(`${RAIZ}/mins/corridas-1.1/diez-mil/m2_anuncioA/decisiones.jsonl`).slice(0, 1)[0]);
res.campos_decision = k0;
const media = (rs) => rs.reduce((a, r) => a + r.w * r.a, 0) / rs.reduce((a, r) => a + r.w, 0);
const ic = (rs) => { const bs = []; for (let k = 0; k < 1000; k++) { const m = rs.map(() => rs[Math.floor(rnd() * rs.length)]); bs.push(media(m)); } bs.sort((a, b) => a - b); return [r3(bs[25]), r3(bs[974])]; };
for (const dim of ["zona", "quintil", "esc", "edad"]) {
	const vals = [...new Set([...data["1.1"], ...data["1.1b"]].map((r) => r[dim]))].sort();
	res.dims[dim] = vals.map((x) => { const a = data["1.1"].filter((r) => r[dim] === x), b = data["1.1b"].filter((r) => r[dim] === x); return { valor: x, n_11: a.length, adop_11: a.length ? r3(media(a)) : null, n_11b: b.length, adop_11b: b.length ? r3(media(b)) : null, ic95_11b: b.length >= 30 ? ic(b) : null, cambio_pts: a.length && b.length ? r1(100 * (media(b) - media(a))) : null }; });
}
writeFileSync(join(AQUI, "comparacion-10k.json"), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify(res, null, 1));