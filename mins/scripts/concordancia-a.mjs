// CA (protocolo.json → CA): concordancia de cada forma con la forma A del 235 (Savant, un Min por llamada), sin pasar por el índice.
// Sin red. Uso: node mins/scripts/concordancia-a.mjs <corridas-0.x> → <corridas>/fase-3/concordancia-A.json
import { readFileSync, writeFileSync } from "node:fs";
const DIR = process.argv[2] ?? "mins/corridas-0.5";
const REP = process.argv.includes("--replica"), SUBDIR = REP ? "replica" : "muestra-100";
const FORMAS_ARG = process.argv.find((x) => x.startsWith("--formas="));
const L = (p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const reg = REP ? L("mins/corridas-replica-235.jsonl") : L("experimento/registros.jsonl").filter((r) => r.corrida === 1);
const A = new Map(reg.filter((r) => r.condicion === "A" && r.intent != null).map((r) => [`${r.mensaje}|${r.min_id}`, r]));
const mu = Object.fromEntries(JSON.parse(readFileSync(REP ? "mins/muestra-replica.json" : "experimento/muestra.json", "utf8")).mins.map((m) => [m.min_id, m]));
const indice = (i) => { const x = mu[i]; return x.match + x.readiness + x.apertura - x.escepticismo - 0.5 * x.price_sensitivity; };
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length, r3 = (x) => Math.round(x * 1000) / 1000;
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pe = (a, b) => { const ma = media(a), mb = media(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y); };
const rho = (a, b) => pe(rank(a), rank(b));
const BOLS = ["m1_hb17", "m2_anuncioA", "m3_a22"];
const FORMAS = FORMAS_ARG ? Object.fromEntries(FORMAS_ARG.slice(9).split(",").map((x) => [x, `decisiones-GH-${x}.jsonl`])) : { "GH-P34": "decisiones-GH-P34-b2.jsonl", "F + R": "decisiones-GH-P34-b0.jsonl", FI: "decisiones-GH-FI-P34-b2.jsonl" };
const PRIM = Object.keys(FORMAS)[0];
const dec = Object.fromEntries(Object.entries(FORMAS).map(([k, f]) => [k, Object.fromEntries(BOLS.map((m) => [m, new Map(L(`${DIR}/${SUBDIR}/bolsillo/${m}/${f}`).map((d) => [d.min_id, d]))]))]));
// Conjunto común por mensaje: les alcanza (misma en las 3 formas: el candado es de la fórmula) y hay dato de A.
const sub = Object.fromEntries(BOLS.map((m) => [m, [...dec[PRIM][m].values()].filter((d) => !d.motivo_candado && A.has(`${m}|${d.min_id}`)).map((d) => d.min_id).sort()]));
let s = 236; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const out = { fijado: "protocolo.json → CA", n_por_mensaje: Object.fromEntries(BOLS.map((m) => [m, sub[m].length])), formas: {} };
const val = (f, m, ids) => rho(ids.map((i) => dec[f][m].get(i).intent), ids.map((i) => A.get(`${m}|${i}`).intent));
for (const f of Object.keys(FORMAS)) {
	const por = Object.fromEntries(BOLS.map((m) => [m, r3(val(f, m, sub[m]))]));
	const acuerdo = media(BOLS.map((m) => sub[m].filter((i) => dec[f][m].get(i).reaction === A.get(`${m}|${i}`).reaction).length / sub[m].length));
	out.formas[f] = { CA: r3(media(Object.values(por))), por_mensaje: por, acuerdo_reaccion: r3(acuerdo) };
}
// IC de CA y de la diferencia FI − GH-P34 (bootstrap de Mins, mismo remuestreo para las formas)
const bs = Object.fromEntries([...Object.keys(FORMAS), "indice", "dif"].map((k) => [k, []]));
for (let k = 0; k < 2000; k++) {
	const smp = Object.fromEntries(BOLS.map((m) => [m, sub[m].map(() => sub[m][Math.floor(rnd() * sub[m].length)])]));
	const v = Object.fromEntries(Object.keys(FORMAS).map((f) => [f, media(BOLS.map((m) => val(f, m, smp[m])))]));
	const vi = media(BOLS.map((m) => rho(smp[m].map(indice), smp[m].map((i) => A.get(`${m}|${i}`).intent))));
	for (const f of Object.keys(FORMAS)) { bs[f].push(v[f]); (bs["d_" + f] ??= []).push(v[f] - vi); } bs.indice.push(vi); if (v.FI !== undefined && v["GH-P34"] !== undefined) bs.dif.push(v.FI - v["GH-P34"]);
}
for (const k of Object.keys(bs)) bs[k].sort((a, b) => a - b);
for (const f of Object.keys(FORMAS)) { out.formas[f].ic95 = [r3(bs[f][50]), r3(bs[f][1949])]; out.formas[f].menos_indice_ic95 = [r3(bs["d_" + f][50]), r3(bs["d_" + f][1949])]; }
if (bs.dif.length) out.FI_menos_GH = { dif: r3(out.formas.FI.CA - out.formas["GH-P34"].CA), ic95: [r3(bs.dif[50]), r3(bs.dif[1949])] };
const IND = out.indice_vs_A = r3(media(BOLS.map((m) => rho(sub[m].map(indice), sub[m].map((i) => A.get(`${m}|${i}`).intent)))));
for (const f of Object.keys(FORMAS)) out.formas[f].meta_CA = out.formas[f].CA >= IND + 0.05 && out.formas[f].menos_indice_ic95[0] > 0;
if (out.FI_menos_GH) out.lectura = out.FI_menos_GH.ic95[1] <= 0 || out.FI_menos_GH.ic95[0] <= 0 ? "FI NO supera a GH-P34 en CA (IC de la diferencia incluye 0 o en contra): su ventaja en M4c se considera circular (regla fijada)." : "FI supera a GH-P34 también en CA (IC de la diferencia > 0): su ventaja no es solo circular.";
writeFileSync(`${DIR}/fase-3/concordancia-A${REP ? "-replica" : ""}${FORMAS_ARG ? "-" + Object.keys(FORMAS).join("_").replace(/[^A-Za-z0-9_]/g, "") : ""}.json`, JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out));
