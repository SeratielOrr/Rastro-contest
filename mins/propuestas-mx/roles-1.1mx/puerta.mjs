// T18 · Puerta de 1.1mx frente a 1.1, sin red, desde los archivos del laboratorio: N1 (S1–S12), N4, N6, M4c (umbral, K, |A|), CA e IC de CA − índice,
// en la muestra original y en la réplica, con los mismos umbrales de protocolo.json → reglas_11 (no se bajan). También: reacciones que cambian (anuncio A),
// llamadas y tokens desde mins/raw, y sha256 de las salidas (N5). Uso: node mins/propuestas-mx/roles-1.1mx/puerta.mjs <laboratorio>
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const BASE = process.argv[3] ?? "1.1", VAR = { "1.1": "1.1mx", "1.1c": "1.1c-mx" }[BASE];
if (!VAR) throw Error("base: 1.1 o 1.1c");
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../.."), LAB = process.argv[2], SAL = join(AQUI, "resultados", BASE === "1.1" ? "" : VAR);
if (!LAB || !existsSync(join(LAB, `mins/corridas-${VAR}/fase-3`))) throw Error("uso: node puerta.mjs <laboratorio> [1.1|1.1c]");
const J = (b, p) => JSON.parse(readFileSync(join(b, p), "utf8")), L = (b, p) => readFileSync(join(b, p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const V = { [BASE]: [RAIZ, `mins/corridas-${BASE}`], [VAR]: [LAB, `mins/corridas-${VAR}`] };
const N4_MIN = 1.7902;
const res = { umbrales: "protocolo.json → reglas_11 (iguales a reglas_10): N1 12 de 12, N4 ≥ 1.7902, N5 100 %, N6 0, M4c ≥ umbral con K = 1 y |A| ≥ 60, CA ≥ índice + 0.05 con IC95 de (CA − índice) > 0", puerta: {}, reacciones: {}, llamadas: null, n5: null };
for (const [v, [b, d]] of Object.entries(V)) for (const [m, suf] of [["original", ""], ["replica", "-replica"]]) {
	const n = J(b, `${d}/fase-3/numeros-fase-3-reglas-0.3-P34-b2${suf}.json`), cc = J(b, `${d}/fase-3/concordancia-A${suf}-P34b2.json`), c = cc.formas["P34-b2"], ci = cc.indice_vs_A;
	const S = Object.entries(n.N1).filter(([k]) => /^S\d/.test(k)), pm = Object.values(n.M4c.por_mensaje);
	const K = Math.min(...pm.map((x) => x.K)), A = Math.min(...pm.map((x) => x.A));
	const pasa = { N1: S.every(([, x]) => x.pasa), N4: n.N4 >= N4_MIN, N6: n.N6_bajan === 0, M4c: n.M4c.pasa, CA: c.meta_CA };
	res.puerta[`${v}|${m}`] = { N1_S: `${S.filter(([, x]) => x.pasa).length} de ${S.length}`, N1_falla: S.filter(([, x]) => !x.pasa).map(([k]) => k), F1: n.N1[Object.keys(n.N1).find((k) => k.startsWith("F1"))]?.pasa ?? null, N4: n.N4, N6: n.N6_bajan, M4c: n.M4c.M4c, umbral: n.M4c.umbral, K, A, CA: c.CA, indice: ci, CA_menos_indice_ic95: c.menos_indice_ic95, pasa_por_metrica: pasa, pasa: Object.values(pasa).every(Boolean) };
}
for (const [m, dir] of [["original", "muestra-100"], ["replica", "replica"]]) {
	const f = (b, d) => new Map(L(b, `${d}/${dir}/bolsillo/m2_anuncioA/decisiones-GH-P34-b2.jsonl`).map((x) => [x.min_id, x]));
	const a = f(...V[BASE]), b = f(...V[VAR]); let cambia = 0, dI = 0, dS = 0, n = 0;
	for (const [id, x] of a) { const y = b.get(id); if (!y) continue; n++; if (x.reaction !== y.reaction) cambia++; dI += Math.abs(x.intent - y.intent); dS += Math.abs(x.intent_snap - y.intent_snap); }
	res.reacciones[m] = { mins: n, reaccion_cambia: cambia, intencion_mueve_media: dI / n, snap_mueve_media: dS / n };
}
// Llamadas: las respuestas de mins/raw que piden las dos corridas de 1.1mx (por huella), con cuenta y tokens.
const lista = (d, p = "") => readdirSync(join(d, p)).flatMap((x) => (statSync(join(d, p, x)).isDirectory() ? lista(d, p + x + "/") : [p + x]));
const out = join(LAB, `mins/corridas-${VAR}`);
res.n5 = lista(out).filter((f) => !f.includes("estado-harness")).sort().map((f) => `${sha(readFileSync(join(out, f))).slice(0, 16)}  ${f}`);
const pasaTodo = [`${VAR}|original`, `${VAR}|replica`].every((k) => res.puerta[k].pasa);
res.variante = VAR; res.pasa = pasaTodo; if (BASE === "1.1") res.pasa_1_1mx = pasaTodo;
mkdirSync(SAL, { recursive: true });
writeFileSync(join(SAL, `puerta-${VAR}.json`), JSON.stringify({ ...res, n5: undefined }, null, 1) + "\n");
writeFileSync(join(SAL, `sha256-corridas-${VAR}.txt`), res.n5.join("\n") + "\n");
for (const f of ["numeros-fase-3-reglas-0.3-P34-b2.json", "numeros-fase-3-reglas-0.3-P34-b2-replica.json", "concordancia-A-P34b2.json", "concordancia-A-replica-P34b2.json"]) writeFileSync(join(SAL, f), readFileSync(join(out, "fase-3", f)));
for (const f of ["medir-10.json", "medir-11.json"]) if (existsSync(join(out, f))) writeFileSync(join(SAL, f), readFileSync(join(out, f)));
console.log(JSON.stringify({ puerta: res.puerta, reacciones: res.reacciones, pasa: pasaTodo }, null, 1));