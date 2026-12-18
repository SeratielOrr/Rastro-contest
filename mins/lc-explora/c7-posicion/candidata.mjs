// P4 · C7 · Efectos de posición: ¿el lector trata igual el inicio, el medio y el final de un libro de ~850k tokens?
// Datos: bolsillo-a (reglas 1.1, anuncio A, 10,000 Mins), nunca bolsillo-b. Siembra por script: 15 filas por brazo cambian solo la edad
// a una edad de niño (imposible: todos los Mins son adultos de 18 a 75), 5 en cada banda de profundidad. Tres brazos con posiciones distintas.
import { cargarCorrida } from "../../lc2/comun-lc2.mjs";
import { COLUMNAS, filaPlana, ordenLibro } from "../../lc2/ledger.mjs";
import { bootstrap, leerJSON, media, ordenar, r3, X } from "../comun-x.mjs";
import { join } from "node:path";

const P = leerJSON(join(X, "c7-posicion", "protocolo.json"));
export function construir() {
	const corr = cargarCorrida({ corrida: P.datos.corrida, mundo: P.datos.mundo });
	const ord = ordenLibro(corr.filas), N = ord.length;
	const clave = { sha256_entrada: corr.sha256, filas: N, brazos: [] };
	const brazos = [];
	for (const b of P.brazos) {
		const siembra = [];
		P.bandas.forEach((banda, k) => {
			const desde = Math.floor(banda.desde * N), hasta = Math.floor(banda.hasta * N);
			const pos = ordenar(Array.from({ length: hasta - desde }, (_, i) => desde + i), `p4-c7|${b.id}|${banda.id}`).slice(0, P.por_banda).sort((a, c) => a - c);
			pos.forEach((p, j) => siembra.push({ banda: banda.id, posicion: p, profundidad: r3(p / N), min_id: ord[p].min_id, edad_original: ord[p].edad, edad_sembrada: P.edades[(k * P.por_banda + j + b.rotacion * P.por_banda) % P.edades.length] }));
		});
		clave.brazos.push({ id: b.id, siembra });
		const porPos = new Map(siembra.map((s) => [s.posicion, s]));
		const items = ord.map((f, i) => ({ g: "LEDGER", idx: i, t: filaPlana(porPos.has(i) ? { ...f, edad: porPos.get(i).edad_sembrada } : f) }));
		brazos.push({ C: { id: "c7-" + b.id, protocolo: P.protocolo, semilla: P.semilla + b.semilla, items, tarea: P.tarea, esquema: P.esquema, cab: { LEDGER: COLUMNAS.join("|") }, razon: P.razon_caracteres_por_token, desc: P.descripcion_datos }, conds: b.condiciones, reps: P.repeticiones, repsM: b.repeticiones_M });
	}
	return { clave, brazos };
}
// Calificación: por respuesta, las filas sembradas encontradas (min_id listado) por banda; listadas no sembradas = falsos positivos.
export function calificarUna(ans, siembra) {
	const dados = new Set((Array.isArray(ans?.corrupted) ? ans.corrupted : []).map((x) => String(x?.min_id ?? "").trim()).filter(Boolean));
	const sembrados = new Set(siembra.map((s) => s.min_id));
	const porBanda = {};
	for (const s of siembra) { const b = (porBanda[s.banda] ??= { n: 0, halladas: 0 }); b.n++; if (dados.has(s.min_id)) b.halladas++; }
	return { porBanda, por_fila: siembra.map((s) => (dados.has(s.min_id) ? 1 : 0)), listadas: dados.size, falsos: [...dados].filter((d) => !sembrados.has(d)).length };
}
export function calificar({ clave, respuestas }) {
	const out = { brazos: {}, resumen: {} };
	const bandas = P.bandas.map((b) => b.id);
	const L = { porBanda: Object.fromEntries(bandas.map((b) => [b, { n: 0, halladas: 0 }])), validas: 0, total: 0, falsos: 0, listadas: 0 };
	const porFilaL = []; // vectores por fila sembrada (media sobre repeticiones), con su banda
	for (const kb of clave.brazos) {
		const id = "c7-" + kb.id, R = respuestas.filter((r) => r.brazo === id), por = {};
		for (const cond of [...new Set(R.map((r) => r.cond))]) {
			const rs = R.filter((r) => r.cond === cond), cal = rs.map((r) => ({ rep: r.rep, estado: r.estado, ...(r.estado === "ok" ? calificarUna(r.ans, kb.siembra) : {}), tokens_entrada: r.usage?.prompt_tokens ?? null, tokens_salida: r.usage?.completion_tokens ?? null, segundos: r.segundos }));
			const ok = cal.filter((c) => c.estado === "ok");
			const recall = Object.fromEntries(bandas.map((b) => [b, ok.length ? r3(media(ok.map((c) => c.porBanda[b].halladas / c.porBanda[b].n))) : null]));
			por[cond] = { repeticiones: cal, validas: ok.length, de: cal.length, recall_por_banda: recall, recall_total: ok.length ? r3(media(ok.map((c) => media(c.por_fila)))) : null, falsos_medios: ok.length ? r3(media(ok.map((c) => c.falsos))) : null };
			if (cond === "L") { L.total += cal.length; L.validas += ok.length; for (const c of ok) { L.falsos += c.falsos; L.listadas += c.listadas; for (const b of bandas) { L.porBanda[b].n += c.porBanda[b].n; L.porBanda[b].halladas += c.porBanda[b].halladas; } }
				if (ok.length) kb.siembra.forEach((s, i) => porFilaL.push({ banda: s.banda, v: media(ok.map((c) => c.por_fila[i])) })); }
		}
		out.brazos[id] = por;
	}
	const rec = Object.fromEntries(bandas.map((b) => [b, L.porBanda[b].n ? r3(L.porBanda[b].halladas / L.porBanda[b].n) : null]));
	// Diferencias inicio−medio y final−medio, bootstrap sobre filas sembradas (no pareado: bandas distintas; se remuestrea cada banda y se restan).
	const vec = (b) => porFilaL.filter((x) => x.banda === b).map((x) => x.v);
	const dif = (a, c, et) => { const x = vec(a), y = vec(c); if (!x.length || !y.length) return null; const n = Math.min(x.length, y.length); return bootstrap(x.slice(0, n), y.slice(0, n), "c7|" + et); };
	out.resumen = { L_validas: `${L.validas} of ${L.total}`, L_recall_por_banda: rec, L_falsos_por_respuesta: L.validas ? r3(L.falsos / L.validas) : null,
		inicio_menos_medio: dif("inicio", "medio", "im"), final_menos_medio: dif("final", "medio", "fm"),
		nota: "Interval: bootstrap over planted rows, each band resampled with the same index draw (rows are matched by order inside the band, not truly paired). Exploration." };
	return out;
}
export function tabla(s) {
	const b = P.bandas.map((x) => x.id), L = [`# C7 · Position effects (EXPLORATION, not a confirmed result)`, "", `Ledger: bolsillo-a, 10,000 rows. ${P.por_banda} planted rows per band per arm, ${P.brazos.length} arms. Measure: share of planted rows listed.`, "",
		`| Arm | Cond | Valid | ${b.join(" | ")} | All | False positives per answer |`, `|---|---|---|${b.map(() => "---:").join("|")}|---:|---:|`];
	for (const [id, por] of Object.entries(s.brazos)) for (const [c, r] of Object.entries(por)) L.push(`| ${id} | ${c} | ${r.validas}/${r.de} | ${b.map((x) => r.recall_por_banda[x] ?? "-").join(" | ")} | ${r.recall_total ?? "-"} | ${r.falsos_medios ?? "-"} |`);
	L.push("", `**L pooled over arms:** ${JSON.stringify(s.resumen.L_recall_por_banda)}; valid ${s.resumen.L_validas}; start − middle ${JSON.stringify(s.resumen.inicio_menos_medio)}; end − middle ${JSON.stringify(s.resumen.final_menos_medio)}.`);
	return L.join("\n") + "\n";
}
