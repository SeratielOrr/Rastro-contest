// Informe comparativo (item 238): misma medida para todas las versiones, con lo guardado (sin red).
// Uso: node mins/informe-comparativo/comparar.mjs → mins/informe-comparativo/comparacion.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const L = (p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const J = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length, r3 = (x) => (x === null || x === undefined || Number.isNaN(x) ? null : Math.round(x * 1000) / 1000);
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pe = (a, b) => { const ma = media(a), mb = media(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return x && y ? s / Math.sqrt(x * y) : NaN; };
const rho = (a, b) => pe(rank(a), rank(b));
const ent = (rs) => { const c = {}; for (const r of rs) c[r] = (c[r] ?? 0) + 1; const n = rs.length, p = Object.values(c).map((v) => v / n); return -p.reduce((s, q) => s + q * Math.log2(q), 0) + (p.length - 1) / (2 * n * Math.log(2)); };
const BOLS = ["m1_hb17", "m2_anuncioA", "m3_a22"];
const reg = L("experimento/registros.jsonl").filter((r) => r.corrida === 1 && r.intent != null && BOLS.includes(r.mensaje));
const rep235 = L("mins/corridas-replica-235.jsonl").filter((r) => r.intent != null);
const muestra = { orig: Object.fromEntries(JSON.parse(readFileSync("experimento/muestra.json", "utf8")).mins.map((m) => [m.min_id, m])), rep: Object.fromEntries(JSON.parse(readFileSync("mins/muestra-replica.json", "utf8")).mins.map((m) => [m.min_id, m])) };
const indice = (m) => m.match + m.readiness + m.apertura - m.escepticismo - 0.5 * m.price_sensitivity;
const A = { orig: new Map(reg.filter((r) => r.condicion === "A").map((r) => [r.mensaje + "|" + r.min_id, r])), rep: new Map(rep235.filter((r) => r.condicion === "A").map((r) => [r.mensaje + "|" + r.min_id, r])) };
let seed = 236; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
// Métricas uniformes: para cada mensaje de Bolsillo, con TODOS los Mins que tienen dato de A (sin filtro de candado):
// CA_todos = ρ(intención de la forma, intención de A); M4_235 = ρ(índice del 235, intención); N4 = entropía de la reacción (con corrección).
function medir(dec, muestraK) {
	const out = { CA_todos: [], M4_235: [], N4: [], intent_media: [] }, ids = {};
	for (const m of BOLS) { const d = dec[m]; if (!d) return null; const xs = [...d.values()].filter((x) => A[muestraK].has(m + "|" + x.min_id) && x.intent != null); ids[m] = xs;
		out.CA_todos.push(rho(xs.map((x) => x.intent), xs.map((x) => A[muestraK].get(m + "|" + x.min_id).intent)));
		out.M4_235.push(rho(xs.map((x) => indice(muestra[muestraK][x.min_id])), xs.map((x) => x.intent)));
		if (xs.every((x) => x.reaction)) out.N4.push(ent(xs.map((x) => x.reaction)));
		out.intent_media.push(media(xs.map((x) => x.intent))); }
	const bs = []; for (let k = 0; k < 1000; k++) { const v = media(BOLS.map((m) => { const xs = ids[m], s = xs.map(() => xs[Math.floor(rnd() * xs.length)]); return rho(s.map((x) => x.intent), s.map((x) => A[muestraK].get(m + "|" + x.min_id).intent)); })); if (!Number.isNaN(v)) bs.push(v); }
	bs.sort((a, b) => a - b);
	return { CA_todos: r3(media(out.CA_todos)), CA_todos_ic95: [r3(bs[Math.floor(0.025 * bs.length)]), r3(bs[Math.floor(0.975 * bs.length) - 1])], M4_235: r3(media(out.M4_235)), N4: out.N4.length ? r3(media(out.N4)) : null, intent_media: r3(media(out.intent_media)), n: BOLS.map((m) => ids[m].length) };
}
const desdeArchivos = (f) => Object.fromEntries(BOLS.map((m) => { const p = f(m); return [m, existsSync(p) ? new Map(L(p).map((d) => [d.min_id, d])) : null]; }));
const desde235 = (cond, src) => Object.fromEntries(BOLS.map((m) => [m, new Map(src.filter((r) => r.condicion === cond && r.mensaje === m).map((r) => [r.min_id, r]))]));
const formas = [
	{ id: "235-A", grupo: "primer método (235)", nombre: "Forma A del 235: Savant, un Min por llamada (es la referencia de CA)", orig: desde235("A", reg), rep: desde235("A", rep235), referencia: true },
	{ id: "235-B", grupo: "primer método (235)", nombre: "Forma B: Savant, 100 Mins por llamada", orig: desde235("B", reg) },
	{ id: "235-C", grupo: "primer método (235)", nombre: "Forma C: Savant, 10 Mins por llamada", orig: desde235("C", reg) },
	{ id: "235-D", grupo: "primer método (235)", nombre: "Forma D: Snap con fenotipo + texto de Savant", orig: desde235("D", reg) },
	{ id: "235-E", grupo: "primer método (235)", nombre: "Forma E: Snap solo con la ficha del 235", orig: desde235("E", reg), rep: desde235("E", rep235) },
	{ id: "0.2-F", grupo: "primer método (fase 3, reglas 0.2)", nombre: "F: fórmula sola", orig: desdeArchivos((m) => `mins/corridas/muestra-100/bolsillo/${m}/decisiones-F.jsonl`) },
	{ id: "0.2-G", grupo: "primer método (fase 3, reglas 0.2)", nombre: "G: Snap solo con la ficha completa", orig: desdeArchivos((m) => `mins/corridas/muestra-100/bolsillo/${m}/decisiones-G.jsonl`) },
	{ id: "0.2-GH", grupo: "primer método (fase 3, reglas 0.2)", nombre: "GH (b = 3, P1): primer híbrido que pasó", orig: desdeArchivos((m) => `mins/corridas/muestra-100/bolsillo/${m}/decisiones-GH.jsonl`) },
	{ id: "0.3-F+R", grupo: "primer método (reglas 0.3)", nombre: "F + R: fórmula en la intención, reacción de Snap (b = 0)", orig: desdeArchivos((m) => `mins/corridas-0.3/muestra-100/bolsillo/${m}/decisiones-GH-P34-b0.jsonl`), rep: desdeArchivos((m) => `mins/corridas-0.3/replica/bolsillo/${m}/decisiones-GH-P34-b0.jsonl`) },
	{ id: "0.3-GH-P34", grupo: "intermedias", nombre: "GH-P34 (b = 2) con reglas 0.3", orig: desdeArchivos((m) => `mins/corridas-0.3/muestra-100/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`), rep: desdeArchivos((m) => `mins/corridas-0.3/replica/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`) },
	{ id: "0.5-GH-P34", grupo: "intermedias", nombre: "GH-P34 (b = 2) con reglas 0.5", orig: desdeArchivos((m) => `mins/corridas-0.5/muestra-100/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`), rep: desdeArchivos((m) => `mins/corridas-0.5/replica/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`) },
	...["0.6", "0.7", "0.8", "0.9"].map((v) => ({ id: v, grupo: v === "0.9" ? "propuesta" : "oficial", nombre: `GH-P34 (b = 2) con reglas ${v}`, orig: desdeArchivos((m) => `mins/corridas-${v}/muestra-100/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`), rep: desdeArchivos((m) => `mins/corridas-${v}/replica/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`) })),
];
const res = [];
for (const f of formas) res.push({ id: f.id, grupo: f.grupo, nombre: f.nombre, referencia: !!f.referencia, orig: medir(f.orig, "orig"), rep: f.rep ? medir(f.rep, "rep") : null });
// Puerta propia de cada versión (umbral de su propio protocolo)
const puerta = {};
for (const [v, d] of [["0.3", "mins/corridas-0.3/fase-3/numeros-fase-3-reglas-0.3-P34-b2"], ["0.5", "mins/corridas-0.5/fase-3/numeros-fase-3-reglas-0.3-P34-b2"], ["0.6", "mins/corridas-0.6/fase-3/numeros-fase-3-reglas-0.3-P34-b2"], ["0.7", "mins/corridas-0.7/fase-3/numeros-fase-3-reglas-0.3-P34-b2"], ["0.8", "mins/corridas-0.8/fase-3/numeros-fase-3-reglas-0.3-P34-b2"], ["0.9", "mins/corridas-0.9/fase-3/numeros-fase-3-reglas-0.3-P34-b2"], ["0.3-F+R", "mins/corridas-0.3/fase-3/numeros-fase-3-reglas-0.3-P34-b0"]]) {
	const o = {}; for (const [k, suf] of [["orig", ""], ["rep", "-replica"]]) { const n = J(d + suf + ".json"); if (!n) continue; const S = Object.entries(n.N1).filter(([x]) => /^S\d+ /.test(x));
		o[k] = { N1: S.filter(([, x]) => x.pasa).length + " de " + S.length, N1_min_pct: Math.min(...S.map(([, x]) => x.pct ?? 1)), N4: n.N4, N6: n.N6_bajan, M4c: n.M4c?.M4c ?? null, umbral_M4c: n.M4c?.umbral ?? null, A: n.M4c ? Object.values(n.M4c.por_mensaje)[0].A : null, M4_hogar: n.M4_hogar, M4_235: n.M4_235 }; }
	puerta[v] = o; }
// Comparación justa en el conjunto A de cada versión (Mins a los que les alcanza Bolsillo con esas reglas):
// CA de la versión, CA de Snap solo (forma E del 235) y CA del índice solo, con los mismos Mins.
const enA = {};
for (const v of ["0.5", "0.6", "0.7", "0.8", "0.9"]) { enA[v] = {};
	for (const [k, sub, src] of [["orig", "muestra-100", reg], ["rep", "replica", rep235]]) {
		const dec = desdeArchivos((m) => `mins/corridas-${v}/${sub}/bolsillo/${m}/decisiones-GH-P34-b2.jsonl`), E = desde235("E", src);
		const r = { CA_version: [], CA_snap_solo_E: [], CA_indice: [], n: [] };
		for (const m of BOLS) { const xs = [...dec[m].values()].filter((x) => !x.motivo_candado && A[k].has(m + "|" + x.min_id) && E[m].has(x.min_id)); r.n.push(xs.length);
			const a = xs.map((x) => A[k].get(m + "|" + x.min_id).intent);
			r.CA_version.push(rho(xs.map((x) => x.intent), a)); r.CA_snap_solo_E.push(rho(xs.map((x) => E[m].get(x.min_id).intent), a)); r.CA_indice.push(rho(xs.map((x) => indice(muestra[k][x.min_id])), a)); }
		enA[v][k] = { CA_version: r3(media(r.CA_version)), CA_snap_solo_E: r3(media(r.CA_snap_solo_E)), CA_indice: r3(media(r.CA_indice)), n: r.n }; } }
console.log(JSON.stringify(enA));
writeFileSync("mins/informe-comparativo/comparacion.json", JSON.stringify({ enA, nota: "CA_todos y M4_235 se calculan igual para todas las formas, con los mismos Mins (todos los que tienen dato de la forma A del 235) y sin el filtro del candado. La puerta de cada versión usa el umbral de su propio protocolo.", formas: res, puerta }, null, 1) + "\n");
console.log(JSON.stringify(res.map((r) => [r.id, r.orig?.CA_todos, r.orig?.CA_todos_ic95, r.orig?.M4_235, r.orig?.N4, r.rep?.CA_todos, r.rep?.M4_235, r.rep?.N4])));
console.log(JSON.stringify(puerta));
