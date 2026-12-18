// P4 · C5 · Lectura del repositorio entero (dogfooding): documentos de Rastro en una petición → contradicciones entre README, reportes y guías.
// Clave: 8 costuras sembradas por script en copias: un número que aparece en dos o más documentos se cambia en UNA línea de UN documento.
// Los documentos se leen del commit fijado en el protocolo (git show), no del árbol de trabajo.
import { join } from "node:path";
import { X, git, gitShow, leerJSON, media, ordenar, r3, sha } from "../comun-x.mjs";

const P = leerJSON(join(X, "c5-repo", "protocolo.json"));
const colapsa = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const NUM = /\b\d{1,3}(?:,\d{3})+\b/g;
export function cambiar(n) { const v = Number(n.replace(/,/g, "")), x = Math.round(v * 1.37) + 3; return x.toLocaleString("en-US"); }
export function construir() {
	const archivos = git("ls-tree", "-r", "--name-only", P.commit, "--", ...P.carpetas).split("\n").filter((f) => f && P.patron_incluir.some((p) => new RegExp(p).test(f)) && !P.excluir.some((p) => new RegExp(p).test(f))).sort();
	const textos = Object.fromEntries(archivos.map((f) => [f, gitShow(P.commit, f).replace(/\r\n/g, "\n")]));
	// Ocurrencias de números con comas de miles (≥ 1,000) por archivo y línea.
	const occ = new Map();
	for (const f of archivos) textos[f].split("\n").forEach((l, i) => { for (const m of l.matchAll(NUM)) { const e = occ.get(m[0]) ?? occ.set(m[0], []).get(m[0]); e.push({ file: f, line: i + 1 }); } });
	const cands = [...occ].filter(([n, o]) => new Set(o.map((x) => x.file)).size >= 2 && new Set(o.map((x) => x.file)).size <= 6 && Number(n.replace(/,/g, "")) >= 1000 && !occ.has(cambiar(n)));
	const elegidos = [], usados = new Set();
	for (const [n, o] of ordenar(cands, "p4-c5-num", ([n]) => n)) {
		if (elegidos.length >= P.costuras) break;
		const archivosN = [...new Set(o.map((x) => x.file))];
		const f = ordenar(archivosN.filter((a) => !usados.has(a)), "p4-c5-arch|" + n)[0]; if (!f) continue;
		const lineas = o.filter((x) => x.file === f), ln = ordenar(lineas, "p4-c5-lin|" + n, (x) => x.line)[0];
		const texto = textos[f].split("\n")[ln.line - 1];
		if ((texto.match(NUM) ?? []).filter((x) => x === n).length !== 1 || colapsa(texto).length < 25) continue;
		if (new RegExp("[-:/.\\d]" + n.replace(/,/g, ",") + "|" + n.replace(/,/g, ",") + "[-:/\\d]").test(texto)) continue;
		const pal = (t) => new Set((t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z]{5,}/g) ?? []));
		const pw = pal(texto);
		const otros = o.filter((x) => x.file !== f).map((x) => ({ file: x.file, line: x.line, text: textos[x.file].split("\n")[x.line - 1] })).filter((x) => [...pal(x.text)].filter((w) => pw.has(w)).length >= 2);
		if (!otros.length) continue;
		usados.add(f);
		elegidos.push({ id: "C5-" + String(elegidos.length + 1).padStart(2, "0"), numero: n, nuevo: cambiar(n), file: f, line: ln.line, original: texto, sembrado: texto.replace(n, cambiar(n)), otros });
	}
	const copias = { ...textos };
	for (const s of elegidos) { const L = copias[s.file].split("\n"); L[s.line - 1] = s.sembrado; copias[s.file] = L.join("\n"); }
	const items = []; let idx = 0;
	for (const f of archivos) copias[f].split("\n").forEach((t, i) => { if (t.trim()) items.push({ g: `FILE ${f}`, idx: idx++, t: `${i + 1}: ${t}` }); });
	const clave = { commit: P.commit, archivos: archivos.length, sha256_archivos: sha(archivos.map((f) => f + "\0" + textos[f]).join("\0")), costuras: elegidos };
	return { clave, brazos: [{ C: { id: "c5-repo", protocolo: P.protocolo, semilla: P.semilla, items, tarea: P.tarea, esquema: P.esquema, cab: {}, razon: P.razon_caracteres_por_token, desc: P.descripcion_datos, copias }, conds: P.condiciones, reps: P.repeticiones }] };
}
// Una cita es verbatim si, colapsada, está dentro de alguna línea del archivo (copia sembrada).
const norm = (f) => String(f ?? "").replace(/^FILE\s+/i, "").trim();
export function calificarUna(ans, clave, copias) {
	const pares = Array.isArray(ans?.pairs) ? ans.pairs : [];
	const lineas = (f) => (copias[norm(f)] ?? "").split("\n").map(colapsa);
	const verb = (q) => { const t = colapsa(q?.quote); return t.length >= 3 && lineas(q?.file).some((l) => l.includes(t)); };
	const casa = (p, s) => {
		if (!verb(p?.a) || !verb(p?.b)) return false;
		const lado = (x, y) => norm(x.file) === s.file && colapsa(x.quote).includes(s.nuevo) && colapsa(s.sembrado).includes(colapsa(x.quote)) && norm(y.file) !== s.file && s.otros.some((o) => o.file === norm(y.file) && colapsa(y.quote).includes(s.numero));
		return lado(p.a, p.b) || lado(p.b, p.a);
	};
	const porCostura = clave.costuras.map((s) => ({ id: s.id, hallada: pares.some((p) => casa(p, s)) ? 1 : 0 }));
	const buenos = pares.filter((p) => clave.costuras.some((s) => casa(p, s))).length;
	const verbatim = pares.filter((p) => verb(p?.a) && verb(p?.b)).length;
	const no_sembrados = pares.filter((p) => verb(p?.a) && verb(p?.b) && !clave.costuras.some((s) => casa(p, s))).map((p) => ({ a: p.a, b: p.b, why: p.why }));
	const fuertes = porCostura.filter((c) => !(P.costuras_debiles ?? []).includes(c.id));
	return { recall: media(porCostura.map((c) => c.hallada)), recall_fuertes: media(fuertes.map((c) => c.hallada)), porCostura, pares: pares.length, buenos, precision_sembradas: pares.length ? buenos / pares.length : null, verbatim, no_sembrados };
}
export function calificar({ clave, respuestas, brazos }) {
	const copias = brazos[0].C.copias, por = {};
	for (const cond of [...new Set(respuestas.map((r) => r.cond))]) {
		const cal = respuestas.filter((r) => r.cond === cond).map((r) => ({ rep: r.rep, estado: r.estado, ...(r.estado === "ok" ? calificarUna(r.ans, clave, copias) : {}), tokens_entrada: r.usage?.prompt_tokens ?? null, tokens_salida: r.usage?.completion_tokens ?? null, segundos: r.segundos }));
		const ok = cal.filter((c) => c.estado === "ok"), m = (k) => (ok.filter((c) => c[k] !== null && c[k] !== undefined).length ? r3(media(ok.filter((c) => c[k] !== null && c[k] !== undefined).map((c) => c[k]))) : null);
		por[cond] = { repeticiones: cal, validas: ok.length, de: cal.length, recall: m("recall"), recall_fuertes: m("recall_fuertes"), precision_sembradas: m("precision_sembradas"), pares_medios: m("pares"), verbatim_medios: m("verbatim") };
	}
	return { condiciones: por, resumen: Object.fromEntries(Object.entries(por).map(([c, r]) => [c, { validas: `${r.validas}/${r.de}`, recall: r.recall, recall_fuertes: r.recall_fuertes, precision_sembradas: r.precision_sembradas }])) };
}
export function tabla(s) {
	const L = ["# C5 · Whole-repository read (EXPLORATION, not a confirmed result)", "", "Rastro's own docs at a fixed commit; 8 planted number seams (one line of one doc changed). Unplanted pairs are listed in resultados.json for a human to check; they are not graded.", "",
		"| Cond | Valid | Seam recall (8) | Recall strong (6) | Precision vs planted | Pairs per answer | Verbatim pairs |", "|---|---|---:|---:|---:|---:|---:|"];
	for (const [c, r] of Object.entries(s.condiciones)) L.push(`| ${c} | ${r.validas}/${r.de} | ${r.recall ?? "-"} | ${r.recall_fuertes ?? "-"} | ${r.precision_sembradas ?? "-"} | ${r.pares_medios ?? "-"} | ${r.verbatim_medios ?? "-"} |`);
	return L.join("\n") + "\n";
}
