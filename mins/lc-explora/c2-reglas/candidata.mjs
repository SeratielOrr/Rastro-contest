// P4 · C2 · Historial de reglas: los 12 archivos de reglas 0.2 → 1.1c en una petición → parámetros que cambiaron dos o más veces o cambiaron de signo.
// Clave por script (diffs reales de los archivos) más 6 cambios temporales sembrados en copias (un valor distinto en una sola versión que luego vuelve).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, X, leerJSON, media, ordenar, r3, sha } from "../comun-x.mjs";

const P = leerJSON(join(X, "c2-reglas", "protocolo.json"));
const plano = (o, p = "", out = {}) => { if (o && typeof o === "object") { for (const k of Object.keys(o)) plano(o[k], p ? p + "." + k : k, out); } else out[p] = o; return out; };
function fijar(o, ruta, v) { const k = ruta.split("."); let x = o; for (const s of k.slice(0, -1)) x = x[s]; x[k.at(-1)] = v; }
export function historia(objs) {
	const F = objs.map((o) => plano(o)), rutas = [...new Set(F.flatMap((f) => Object.keys(f)))].filter((p) => F.every((f) => !(p in f) || typeof f[p] === "number"));
	const out = [];
	for (const p of rutas) {
		const seq = F.map((f, i) => ({ v: P.versiones[i], x: f[p] })).filter((s) => s.x !== undefined), comp = [];
		for (const s of seq) if (!comp.length || comp.at(-1).x !== s.x) comp.push(s);
		const pasos = comp.length - 1, signo = comp.some((c, i) => i && c.x * comp[i - 1].x < 0);
		if (pasos >= 2 || signo) out.push({ ruta: p, pasos, signo, valores: comp.map((c) => c.v + "=" + c.x) });
	}
	return out.sort((a, b) => (a.ruta < b.ruta ? -1 : 1));
}
export function construir() {
	const textos = P.versiones.map((v) => readFileSync(join(RAIZ, "mins", `reglas-${v}.json`), "utf8")), objs = textos.map((t) => JSON.parse(t));
	const real = historia(objs);
	// Siembra: parámetros numéricos con el mismo valor en todas las versiones 0.4 → 1.1c (sin cambios), valor ≠ 0; por hash, 6 de ellos.
	const F = objs.map((o) => plano(o)), i04 = P.versiones.indexOf("0.4");
	const estables = Object.keys(F.at(-1)).filter((p) => typeof F.at(-1)[p] === "number" && F.at(-1)[p] !== 0 && F.slice(i04).every((f) => f[p] === F.at(-1)[p]) && !/(^|\.)\d+(\.|$)/.test(p) && !/^version/.test(p));
	const elegidos = ordenar(estables, "p4-c2-siembra").slice(0, P.siembra.n);
	const siembra = elegidos.map((p, j) => { const v = P.siembra.versiones[j % P.siembra.versiones.length], k = P.versiones.indexOf(v), x = F[k][p]; const nuevo = r3(x * P.siembra.factores[j % P.siembra.factores.length]); return { ruta: p, version: v, original: x, sembrado: nuevo === x ? x + 1 : nuevo }; });
	const copias = objs.map((o) => JSON.parse(JSON.stringify(o)));
	for (const s of siembra) fijar(copias[P.versiones.indexOf(s.version)], s.ruta, s.sembrado);
	const clave = { versiones: P.versiones, sha256_originales: Object.fromEntries(P.versiones.map((v, i) => [v, sha(textos[i])])), real, siembra, esperado: historia(copias) };
	// Ítems: líneas de cada archivo (JSON con sangría de 1 espacio, como los originales).
	const items = []; let idx = 0;
	copias.forEach((o, i) => { for (const t of JSON.stringify(o, null, 1).split("\n")) items.push({ g: `reglas-${P.versiones[i]}.json`, idx: idx++, t }); });
	return { clave, brazos: [{ C: { id: "c2-reglas", protocolo: P.protocolo, semilla: P.semilla, items, tarea: P.tarea, esquema: P.esquema, cab: {}, razon: P.razon_caracteres_por_token, desc: P.descripcion_datos }, conds: P.condiciones, reps: P.repeticiones }] };
}
// Una ruta dada casa con una esperada si coincide entera, o si sus últimos 2 segmentos coinciden y eso identifica una sola esperada.
const seg = (p) => String(p ?? "").replace(/\[(\d+)\]/g, ".$1").replace(/^\.+|\.+$/g, "").split(".").filter(Boolean);
export function casar(dada, esperadas) {
	const d = seg(dada); if (!d.length) return null;
	const exacta = esperadas.find((e) => e.ruta === d.join(".")); if (exacta) return exacta.ruta;
	const cola = (p, n) => seg(p).slice(-n).join(".");
	for (const n of [3, 2]) { if (d.length < n) continue; const m = esperadas.filter((e) => cola(e.ruta, n) === d.slice(-n).join(".")); if (m.length === 1) return m[0].ruta; }
	return null;
}
export function calificarUna(ans, clave) {
	const dadas = Array.isArray(ans?.parameters) ? ans.parameters : [], esp = clave.esperado;
	const halladas = new Set(), sobrantes = [];
	for (const x of dadas) { const r = casar(x?.path, esp); if (r) halladas.add(r); else sobrantes.push(String(x?.path ?? "")); }
	const sembradas = new Set(clave.siembra.map((s) => s.ruta)), reales = esp.filter((e) => !sembradas.has(e.ruta));
	return { recall: halladas.size / esp.length, recall_sembradas: [...sembradas].filter((r) => halladas.has(r)).length / sembradas.size, recall_reales: reales.filter((e) => halladas.has(e.ruta)).length / (reales.length || 1), precision: dadas.length ? (dadas.length - sobrantes.length) / dadas.length : null, dadas: dadas.length, sobrantes: sobrantes.slice(0, 20) };
}
export function calificar({ clave, respuestas }) {
	const por = {};
	for (const cond of [...new Set(respuestas.map((r) => r.cond))]) {
		const cal = respuestas.filter((r) => r.cond === cond).map((r) => ({ rep: r.rep, estado: r.estado, ...(r.estado === "ok" ? calificarUna(r.ans, clave) : {}), tokens_entrada: r.usage?.prompt_tokens ?? null, tokens_salida: r.usage?.completion_tokens ?? null, segundos: r.segundos }));
		const ok = cal.filter((c) => c.estado === "ok"), m = (k) => (ok.filter((c) => c[k] !== null && c[k] !== undefined).length ? r3(media(ok.filter((c) => c[k] !== null).map((c) => c[k]))) : null);
		por[cond] = { repeticiones: cal, validas: ok.length, de: cal.length, recall: m("recall"), recall_sembradas: m("recall_sembradas"), recall_reales: m("recall_reales"), precision: m("precision") };
	}
	return { condiciones: por, resumen: Object.fromEntries(Object.entries(por).map(([c, r]) => [c, { validas: `${r.validas}/${r.de}`, recall: r.recall, precision: r.precision }])), clave_n: clave.esperado.length };
}
export function tabla(s) {
	const L = ["# C2 · Rules-history read (EXPLORATION, not a confirmed result)", "", `12 rules files 0.2 → 1.1c (copies with 6 planted one-version changes). Key: ${s.clave_n} numeric parameters changed in ≥ 2 steps or flipped sign (script diff).`, "",
		"| Cond | Valid | Recall | Recall planted | Recall real | Precision |", "|---|---|---:|---:|---:|---:|"];
	for (const [c, r] of Object.entries(s.condiciones)) L.push(`| ${c} | ${r.validas}/${r.de} | ${r.recall ?? "-"} | ${r.recall_sembradas ?? "-"} | ${r.recall_reales ?? "-"} | ${r.precision ?? "-"} |`);
	L.push("", "A script computes this key exactly (it is the key). The reader's value here is only what it says beyond the list.");
	return L.join("\n") + "\n";
}
