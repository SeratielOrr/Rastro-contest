// T18 · Qué se mueve en el informe por sector de bolsillo-a (10,000 Mins, m2_anuncioA) al pasar de 1.1 a 1.1mx. Sin red.
// Uso: node mins/propuestas-mx/roles-1.1mx/comparar-sector.mjs <laboratorio> → resultados/sector-1.1-vs-1.1mx.json y .md
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const BASE = process.argv[3] ?? "1.1", VAR = { "1.1": "1.1mx", "1.1c": "1.1c-mx" }[BASE];
if (!VAR) throw Error("base: 1.1 o 1.1c");
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../.."), LAB = process.argv[2], SAL = join(AQUI, "resultados", BASE === "1.1" ? "" : VAR);
// La base de 1.1 está en el repo. La de 1.1c no tiene corrida de 10,000 en el repo: se corre en el laboratorio con MINS_REGLAS=1.1c (corridas-1.1c
// reconstruida por el control 1, igual al repo), protocolo → corrida_10000_1.1c.
const BDIR = BASE === "1.1" ? { inf: join(RAIZ, "mins/1.0/informe-sector-1.1"), cor: join(RAIZ, "mins/corridas-1.1") } : { inf: join(LAB, `mins/1.0/informe-sector-${BASE}`), cor: join(LAB, `mins/corridas-${BASE}`) };
const J = (p) => JSON.parse(readFileSync(p, "utf8")), JL = (p) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const A = J(join(BDIR.inf, "m2_anuncioA/exacto.json")), B = J(join(LAB, `mins/1.0/informe-sector-${VAR}/m2_anuncioA/exacto.json`));
const MET = ["adopcion", "critica", "le_alcanza", "alcanzado", "recomienda"], pp = (x) => Math.round(1000 * x) / 10;
const res = { base: BASE, variante: VAR, nota: "«1.1» = base, «1.1mx» = variante en las claves", total: Object.fromEntries(MET.map((m) => [m, { "1.1": pp(A.total[m]), "1.1mx": pp(B.total[m]), dif_pp: pp(B.total[m] - A.total[m]) }])), hueco_principal: [A.total.hueco_principal, B.total.hueco_principal], cambio_principal: [A.total.cambio_principal, B.total.cambio_principal], dimensiones: {}, mayores: [], cambia_hueco: [] };
const filas = [];
for (const dim of Object.keys(A.por)) for (const k of Object.keys(A.por[dim])) {
	const a = A.por[dim][k], b = B.por[dim]?.[k]; if (!b) continue;
	const f = { dim, celda: k, n: a.n, adop_11: pp(a.adopcion), adop_mx: pp(b.adopcion), dif: pp(b.adopcion - a.adopcion), alc_11: pp(a.le_alcanza), alc_mx: pp(b.le_alcanza), hueco_11: a.hueco_principal, hueco_mx: b.hueco_principal };
	filas.push(f); if (f.hueco_11 !== f.hueco_mx && a.n >= 100) res.cambia_hueco.push(f);
}
for (const dim of Object.keys(A.por)) { const fs = filas.filter((f) => f.dim === dim); res.dimensiones[dim] = { celdas: fs.length, max_abs_dif_pp: Math.max(...fs.map((f) => Math.abs(f.dif))) }; }
res.mayores = filas.filter((f) => f.n >= 100).sort((x, y) => Math.abs(y.dif) - Math.abs(x.dif)).slice(0, 12);
// Por papel y sexo, desde las decisiones (los papeles de 1.1mx no existen en el informe de 1.1).
const dA = new Map(JL(join(BDIR.cor, "diez-mil/m2_anuncioA/decisiones.jsonl")).map((d) => [d.min_id, d])), dB = new Map(JL(join(LAB, `mins/corridas-${VAR}/diez-mil/m2_anuncioA/decisiones.jsonl`)).map((d) => [d.min_id, d]));
const G = new Map(JL(join(LAB, `mins/corridas-${VAR}/bolsillo-10000/genotipos.jsonl`)).map((g) => [g.id, g]));
const papel = (dir) => { const m = new Map(); for (const h of JL(join(dir, "bolsillo-10000/hogares.jsonl"))) for (const i of h.integrantes) m.set(i.min_id, i.rol_pareja ?? "sin_pareja"); return m; };
const pA = papel(BDIR.cor), pB = papel(join(LAB, `mins/corridas-${VAR}`));
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const grupo = (ids) => ({ n: ids.length, adop_11: pp(media(ids.map((id) => dA.get(id).intent))), adop_mx: pp(media(ids.map((id) => dB.get(id).intent))), alcanza_11: pp(media(ids.map((id) => +dA.get(id).le_alcanza))), alcanza_mx: pp(media(ids.map((id) => +dB.get(id).le_alcanza))), hueco_precio_11: pp(media(ids.map((id) => +(dA.get(id).hueco === "precio")))), hueco_precio_mx: pp(media(ids.map((id) => +(dB.get(id).hueco === "precio")))) });
const ids = [...dA.keys()];
res.por_papel_mx = Object.fromEntries([...new Set(ids.map((id) => pB.get(id)))].sort().map((p) => [p, grupo(ids.filter((id) => pB.get(id) === p))]));
res.por_sexo = Object.fromEntries(["mujer", "hombre"].map((s) => [s, grupo(ids.filter((id) => G.get(id).sexo === s))]));
res.solo_cuida_11 = grupo(ids.filter((id) => pA.get(id) === "cuida"));
res.reaccion_cambia = ids.filter((id) => dA.get(id).reaction !== dB.get(id).reaction).length;
res.decision_cambia_05 = ids.filter((id) => (dA.get(id).intent >= 0.5) !== (dB.get(id).intent >= 0.5)).length;
mkdirSync(SAL, { recursive: true });
writeFileSync(join(SAL, BASE === "1.1" ? "sector-1.1-vs-1.1mx.json" : `sector-${BASE}-vs-${VAR}.json`), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify(res, null, 1));