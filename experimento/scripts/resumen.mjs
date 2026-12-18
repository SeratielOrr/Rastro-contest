// Arma resumen.html y tablas.md desde numeros.json, ciegas/ y conclusiones.json. Sin red y determinista.
// Uso: node experimento/scripts/resumen.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const base = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (f) => (existsSync(join(base, f)) ? JSON.parse(readFileSync(join(base, f), "utf8")) : null);
const N = leer("numeros.json");
const ciegas = leer("ciegas/respuesta.json");
const clave = leer("ciegas/clave.json");
const concl = leer("conclusiones.json") ?? { titular: "Conclusiones pendientes", puntos: [], recomendacion: "", limites: [] };
const C = N.condiciones;
const NOMBRE = { A: "A · Savant, 1 Min por llamada", B: "B · Savant, 100 Mins en una llamada", C: "C · Savant, 10 Mins por llamada", D: "D · Snap con fenotipo + Savant redacta", E: "E · Solo Snap (ficha + mensaje)" };
const COLOR = { A: "#2f6fbd", B: "#c2572b", C: "#3b9a5a", D: "#8a4fbf", E: "#b08a1e" };
const K = ["share", "comment_support", "comment_critique", "ignore", "read_silent"];
const KN = { share: "Comparte", comment_support: "Comenta a favor", comment_critique: "Comenta con crítica", ignore: "Ignora", read_silent: "Lee sin reaccionar" };
const KC = { share: "#2f6fbd", comment_support: "#3b9a5a", comment_critique: "#c2572b", ignore: "#9aa0a6", read_silent: "#e0c25c" };
const pct = (x) => (x == null ? "—" : `${Math.round(x * 100)} %`);
const f2 = (x) => (x == null ? "—" : Number(x).toFixed(2));
const f3 = (x) => (x == null ? "—" : Number(x).toFixed(3));
const n0 = (x) => (x == null ? "—" : Math.round(x).toLocaleString("es-MX"));
const usd = (x) => (x == null ? "sin tarifa" : `${Number(x).toFixed(4)} USD`);
const ic = (b) => (b?.ic95 ? `[${f3(b.ic95[0])}, ${f3(b.ic95[1])}]` : "—");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pares = Object.keys(N.M2_coincidencia.comparaciones);
const etiquetaPar = (p) => (N.primarias.includes(p) ? `${p} (primaria)` : `${p} (secundaria, descriptiva)`);
const NOMMET = { M1_tvd: "M1 reparto (Δ TVD)", M2_acuerdo_reaction: "M2 acuerdo de reacción (Δ)", M2_intent_dif_abs: "M2 |Δ intención| (Δ)", M2_sentiment_dif_abs: "M2 |Δ sentimiento| (Δ)", M3_entropia: "M3 entropía (dif.)", M3_moda: "M3 peso de la moda (dif.)", M4_rho: "M4 fidelidad a la ficha (dif. ρ)" };

// ---------- tablas.md ----------
const md = ["# Tablas del experimento 235 · protocolo 235-v2", "", "Generadas por `experimento/scripts/resumen.mjs` desde `numeros.json`. Corridas 1 y 2; la corrida 3 solo entra en M6.", ""];
md.push("## Veredictos de las comparaciones primarias (Holm por métrica)", "", "| Métrica | Par | Efecto | IC 95 % | p | p Holm | Umbral | Veredicto |", "|---|---|---:|---|---:|---:|---:|---|");
for (const [m, v] of Object.entries(N.veredictos_primarias)) for (const [p, x] of Object.entries(v)) md.push(`| ${NOMMET[m] ?? m} | ${p} | ${f3(x.efecto)} | ${x.ic95 ? `[${f3(x.ic95[0])}, ${f3(x.ic95[1])}]` : "—"} | ${f3(x.p)} | ${f3(x.p_holm)} | ${typeof x.umbral === "number" ? x.umbral : "—"} | **${x.veredicto}** |`);
md.push("", "## M1 · Reparto de reacciones", "", `| Condición | ${K.map((k) => KN[k]).join(" | ")} | n |`, `|---|${K.map(() => "---:").join("|")}|---:|`);
for (const c of C) { const t = N.M1_reparto.reparto[c]; md.push(`| ${c} | ${K.map((k) => pct(t[k])).join(" | ")} | ${t.n} |`); }
md.push("", "| Par | TVD entre | TVD ruido | Δ | IC 95 % |", "|---|---:|---:|---:|---|");
for (const p of pares) { const x = N.M1_reparto.comparaciones[p]; md.push(`| ${etiquetaPar(p)} | ${f3(x.tvd_entre)} | ${f3(x.tvd_ruido)} | ${f3(x.delta.valor)} | ${ic(x.delta)} |`); }
md.push("", "Medias por condición y mensaje (intención, sentimiento, tasa de compartir):", "", "| Condición | Mensaje | Intención | Sentimiento | Comparte |", "|---|---|---:|---:|---:|");
for (const c of C) for (const [m, x] of Object.entries(N.M1_reparto.medias[c])) md.push(`| ${c} | ${m} | ${f2(x.intent)} | ${f2(x.sentiment)} | ${pct(x.would_share)} |`);
md.push("", "## M2 · Coincidencia por Min", "", "Ruido (corrida 1 contra corrida 2 de la misma condición):", "", "| Condición | Misma reacción | Mismo compartir | |Δ intención| | |Δ sentimiento| |", "|---|---:|---:|---:|---:|");
for (const c of C) { const x = N.M2_coincidencia.ruido[c]; md.push(`| ${c} | ${pct(x.acuerdo_reaction)} | ${pct(x.acuerdo_would_share)} | ${f3(x.intent_dif_abs)} | ${f3(x.sentiment_dif_abs)} |`); }
md.push("", "| Par | Acuerdo entre | Acuerdo ruido | κ | Spearman intención | Δ acuerdo [IC] | Δ |intención| [IC] |", "|---|---:|---:|---:|---:|---|---|");
for (const p of pares) { const x = N.M2_coincidencia.comparaciones[p]; md.push(`| ${etiquetaPar(p)} | ${pct(x.acuerdo_entre)} | ${pct(x.acuerdo_ruido)} | ${f2(x.kappa)} | ${f2(x.intent_spearman)} | ${f3(x.delta_acuerdo.valor)} ${ic(x.delta_acuerdo)} | ${f3(x.delta_intent_dif_abs.valor)} ${ic(x.delta_intent_dif_abs)} |`); }
md.push("", "Snap, acuerdo esperado exacto Σ p·q:", "", ...Object.entries(N.M2_coincidencia.snap_acuerdo_esperado).map(([k, v]) => `- ${k}: ${JSON.stringify(v)}`));
md.push("", "## M3 · Diversidad", "", "| Condición | Entropía (bits, Miller–Madow) | Peso de la moda | σ sentimiento | σ intención | Razones distintas | Inicios distintos | Jaccard entre razones | |ΔH| entre corridas |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|");
for (const c of C) { const x = N.M3_diversidad.por_condicion[c]; md.push(`| ${c} | ${f2(x.entropia_mm_bits)} | ${pct(x.peso_moda)} | ${f2(x.sd_sentiment)} | ${f2(x.sd_intent)} | ${pct(x.razones_distintas_frac)} | ${pct(x.inicios_distintos_frac)} | ${f3(x.jaccard_razones)} | ${f3(x.dif_entropia_entre_corridas)} |`); }
md.push("", "## M4 · Consistencia con la ficha", "", "| Condición | ρ índice–intención | ρ índice–sentimiento | Signos esperados | afinidad | apertura | escepticismo | sens. precio | disponible |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|");
for (const c of C) { const x = N.M4_ficha.por_condicion[c], r = x.rho_rasgo_intent; md.push(`| ${c} | ${f2(x.rho_indice_intent)} | ${f2(x.rho_indice_sentiment)} | ${x.signos_esperados} | ${f2(r.match)} | ${f2(r.apertura)} | ${f2(r.escepticismo)} | ${f2(r.price_sensitivity)} | ${f2(r.availableMXN)} |`); }
md.push("", "## M5 · Calibración de Snap contra A", "", "| Condición | Brier | Brier base (reparto de A) | BSS [IC] | log-loss | ECE | BSS de compartir |", "|---|---:|---:|---|---:|---:|---:|");
for (const [c, x] of Object.entries(N.M5_calibracion)) md.push(`| ${c} | ${f3(x.brier)} | ${f3(x.brier_base_reparto_A)} | ${f3(x.BSS.valor)} ${ic(x.BSS)} | ${f3(x.logloss)} | ${f3(x.ece)} | ${f3(x.BSS_would_share)} |`);
md.push("", "## M6 · Posición en la lista (B y C)", "", "| Condición | ρ posición–intención | ρ posición–sentimiento | ρ posición–palabras | TVD primer vs último tercio | p de permutación | Acuerdo r1–r3 (mismo orden) | Acuerdo r1–r2 | Orden puro [IC] |", "|---|---:|---:|---:|---:|---|---:|---:|---|");
for (const [c, x] of Object.entries(N.M6_posicion)) md.push(`| ${c} | ${f3(x.spearman_pos_intent)} | ${f3(x.spearman_pos_sentiment)} | ${f3(x.spearman_pos_palabras)} | ${f3(x.tvd_primer_vs_ultimo_tercio)} | ${Object.entries(x.p_permutacion).map(([k, v]) => `${k} ${f3(v)}`).join(", ")} | ${pct(x.acuerdo_r1_r3_mismo_orden)} | ${pct(x.acuerdo_r1_r2_otro_orden)} | ${f3(x.orden_puro.valor)} ${ic(x.orden_puro)} |`);
md.push("", "## M7 · Fallos de formato", "", "| Condición | Válidos / esperados | Tasa de fallo | Llamadas | Con reintento | Fallo final | Truncadas | Estados |", "|---|---:|---:|---:|---:|---:|---:|---|");
for (const c of C) { const x = N.M7_formato[c]; md.push(`| ${c} | ${x.validos}/${x.esperados} | ${pct(x.tasa_fallo)} | ${x.llamadas} | ${x.llamadas_con_reintento} | ${x.llamadas_fallo_final} | ${x.llamadas_truncadas} | ${JSON.stringify(x.por_estado)}${x.texto ? ` · texto ${JSON.stringify(x.texto.por_estado)}` : ""} |`); }
md.push("", "## M8 · Tokens, tiempo y costo (corridas 1 y 2, todos los intentos)", "", "| Condición | Llamadas | Prompt | Caché | Completion | Razonamiento | Snap entrada | Tokens Savant por Min | s por Min | Mediana s/llamada | p95 | USD Savant (tarifa post-promo) |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
for (const c of C) { const x = N.M8_costo[c]; md.push(`| ${c} | ${x.llamadas} | ${n0(x.prompt_tokens)} | ${n0(x.cached_tokens)} | ${n0(x.completion_tokens)} | ${n0(x.reasoning_tokens)} | ${n0(x.snap_input_tokens)} | ${n0(x.tokens_savant_por_min)} | ${f2(x.segundos_por_min)} | ${f2(x.mediana_s_llamada_decision)} | ${f2(x.p95_s_llamada_decision)} | ${usd(x.usd_savant_tarifa_post_promo)} |`); }
md.push("", N.M8_nota);
writeFileSync(join(base, "tablas.md"), md.join("\n") + "\n");

// ---------- HTML ----------
const fila = (et, contenido) => `<div class="fila"><span class="et">${et}</span>${contenido}</div>`;
const barra = (v, max, color, txt) => `<div class="barra fina"><div style="width:${Math.max(0, Math.min(100, (v / max) * 100))}%;background:${color}">${txt}</div></div>`;
const reparto = C.map((c) => { const t = N.M1_reparto.reparto[c]; return fila(NOMBRE[c], `<div class="barra">${K.map((k) => { const w = (t[k] ?? 0) * 100; return `<div style="width:${w}%;background:${KC[k]}" title="${KN[k]} ${pct(t[k])}">${w >= 7 ? pct(t[k]) : ""}</div>`; }).join("")}</div>`); }).join("");
const ruido = C.map((c) => fila(`${c} contra sí misma (ruido)`, barra(N.M2_coincidencia.ruido[c].acuerdo_reaction, 1, COLOR[c], pct(N.M2_coincidencia.ruido[c].acuerdo_reaction)))).join("")
	+ N.primarias.filter((p) => N.M2_coincidencia.comparaciones[p]).map((p) => fila(`${p.replace("-", " contra ")}`, barra(N.M2_coincidencia.comparaciones[p].acuerdo_entre, 1, "#555", pct(N.M2_coincidencia.comparaciones[p].acuerdo_entre)))).join("");
const div = C.map((c) => fila(NOMBRE[c], barra(N.M3_diversidad.por_condicion[c].entropia_mm_bits, Math.log2(5), COLOR[c], `${f2(N.M3_diversidad.por_condicion[c].entropia_mm_bits)} bits`))).join("");
const fic = C.map((c) => { const v = N.M4_ficha.por_condicion[c].rho_indice_intent ?? 0; return fila(NOMBRE[c], barra(Math.max(0, v), 1, COLOR[c], f2(v))); }).join("");
const maxS = Math.max(...C.map((c) => N.M8_costo[c].segundos_por_min ?? 0));
const tiempo = C.map((c) => fila(NOMBRE[c], barra(N.M8_costo[c].segundos_por_min, maxS, COLOR[c], `${f2(N.M8_costo[c].segundos_por_min)} s por Min`))).join("");
const maxT = Math.max(...C.map((c) => N.M8_costo[c].tokens_savant_por_min ?? 0), 1);
const tokens = C.map((c) => fila(NOMBRE[c], barra(N.M8_costo[c].tokens_savant_por_min ?? 0, maxT, COLOR[c], `${n0(N.M8_costo[c].tokens_savant_por_min)} tokens Savant · ${n0(N.M8_costo[c].snap_input_por_min)} Snap`))).join("");
const verd = Object.entries(N.veredictos_primarias).map(([m, v]) => `<tr><th>${NOMMET[m] ?? m}</th>${N.primarias.map((p) => { const x = v[p]; if (!x) return "<td>—</td>"; const cls = x.veredicto === "diferencia real" ? "real" : x.veredicto === "diferencia pequeña" ? "peq" : "ruido"; return `<td class="${cls}">${esc(x.veredicto)}<br><small>${f3(x.efecto)} · p<sub>Holm</sub> ${f3(x.p_holm)}</small></td>`; }).join("")}</tr>`).join("");
let lectura = "<p>Pendiente.</p>";
if (ciegas?.texto) {
	let j = null; try { j = JSON.parse(ciegas.texto.trim().replace(/^```json\s*|```$/g, "")); } catch {}
	const sust = (s) => esc(s).replace(/\b([VWXYZ])\b/g, (m) => { const c = clave && Object.keys(clave.clave).find((k) => clave.clave[k] === m); return c ? `${m}<sub>=${c}</sub>` : m; });
	lectura = j ? `<dl><dt>¿Alguna hace que suenen o decidan igual?</dt><dd>${sust(j.suenan_igual)}</dd><dt>¿Alguna contradice las fichas?</dt><dd>${sust(j.contradicen_fichas)}</dd><dt>Otras diferencias</dt><dd>${sust(j.otras_diferencias)}</dd><dt>Qué se pierde sin texto</dt><dd>${sust(j.sin_texto)}</dd><dt>Preferencia del lector (seguridad ${esc(j.seguridad)})</dt><dd>${sust(j.preferencia)}</dd></dl><p class="nota">Clave revelada después de la lectura: ${clave ? Object.entries(clave.clave).map(([c, l]) => `${l} = ${c}`).join(", ") : "—"}.</p>` : `<pre>${esc(ciegas.texto)}</pre>`;
}
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Experimento 235 · ¿Cómo preguntarles a los Mins?</title>
<style>
body{font-family:system-ui,Segoe UI,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem;color:#222;line-height:1.5;background:#fbfaf7}
h1{font-size:1.7rem;margin-bottom:.2rem}h2{margin-top:2.2rem;font-size:1.25rem;border-bottom:2px solid #eee;padding-bottom:.2rem}
.lead{font-size:1.1rem;background:#fff;border-left:5px solid #2f6fbd;padding:.8rem 1rem}
.fila{display:flex;align-items:center;gap:.6rem;margin:.35rem 0}.et{width:17rem;font-size:.88rem;flex-shrink:0}
.barra{flex:1;display:flex;height:1.6rem;background:#eee;border-radius:4px;overflow:hidden}.barra>div{color:#fff;font-size:.75rem;display:flex;align-items:center;justify-content:center;white-space:nowrap}
.fina>div{justify-content:flex-start;padding-left:.4rem}
.ley span{display:inline-block;margin-right:.8rem;font-size:.85rem}.ley i{display:inline-block;width:.8rem;height:.8rem;margin-right:.25rem;vertical-align:middle}
.nota{color:#666;font-size:.88rem}dt{font-weight:600;margin-top:.6rem}dd{margin-left:1rem}
table{border-collapse:collapse;width:100%;font-size:.85rem;background:#fff}th,td{border:1px solid #e3e3e3;padding:.35rem .5rem;text-align:left;vertical-align:top}
td.real{background:#fde2d6}td.peq{background:#fdf3d0}td.ruido{background:#e8f2e8}
.formas{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.6rem}.formas div{background:#fff;padding:.6rem;border-radius:6px;border-top:4px solid;font-size:.9rem}
</style></head><body>
<h1>¿Cómo conviene preguntarles a los Mins?</h1>
<p class="nota">Experimento 235 · Rastro · protocolo ${esc(N.protocolo)} · ${N.registros.toLocaleString("es-MX")} respuestas de Mins y ${N.llamadas.toLocaleString("es-MX")} llamadas</p>
<p class="lead">${esc(concl.titular)}</p>
<div class="formas">${C.map((c) => `<div style="border-color:${COLOR[c]}"><b>${NOMBRE[c]}</b></div>`).join("")}</div>
<p class="nota">Los mismos 100 Mins de Bolsillo (40 aprendices activos, 40 principiantes y 20 facilitadores), los mismos 3 mensajes de Rastro (uno es el de Hugo, hilo hb17) y 2 corridas reales por forma. Todo por la API directa de SubQ, con las mismas instrucciones y el mismo formato.</p>
<h2>Lo que encontramos</h2><ul>${concl.puntos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
<h2>Veredicto de las comparaciones principales</h2>
<p class="nota">Cada comparación cambia un solo factor; A–E cambia dos, porque E además no escribe texto. «Diferencia real» exige que la diferencia supere al ruido (p corregido por Holm &lt; 0.05) y que sea grande. Las demás comparaciones son solo descriptivas y están en tablas.md.</p>
<table><tr><th>Métrica</th>${N.primarias.map((p) => `<th>${p}</th>`).join("")}</tr>${verd}</table>
<h2>1. ¿Qué responden los Mins en cada forma?</h2>
<div class="ley">${K.map((k) => `<span><i style="background:${KC[k]}"></i>${KN[k]}</span>`).join("")}</div>${reparto}
<h2>2. ¿Cambia la respuesta de un mismo Min?</h2>
<p>Porcentaje de Mins con la misma reacción. «Contra sí misma» es la misma forma corrida dos veces: el ruido de base.</p>${ruido}
<h2>3. ¿Qué tan variados son?</h2><p>Entropía de las reacciones: 0 bits significa que todos reaccionan igual y 2.32 bits que las cinco reacciones aparecen por igual.</p>${div}
<h2>4. ¿Respetan su ficha?</h2><p>Correlación entre un índice fijo de la ficha y la intención de probar. Que sea más alta indica más fidelidad a la ficha, no más realismo: si es muy alta, los Mins pueden estar respondiendo de forma mecánica.</p>${fic}
<h2>5. ¿Cuánto cuesta?</h2><p>Segundos de modelo por Min, sumando todas las llamadas (con llamadas en paralelo, el tiempo real es menor).</p>${tiempo}${tokens}
<p class="nota">El costo en USD de Savant se calcula con la tarifa posterior a la promoción; Snap no tiene tarifa documentada. La tabla completa está en tablas.md.</p>
<h2>6. Lectura a ciegas (Savant, sin saber qué letra era cada forma)</h2>${lectura}
<h2>Recomendación para Rastro</h2><p>${esc(concl.recomendacion)}</p>
<h2>Límites</h2><ul>${concl.limites.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
<p class="nota">Página generada por <code>experimento/scripts/resumen.mjs</code> a partir de <code>numeros.json</code>. Para reproducirla sin red: <code>node experimento/harness.mjs --sin-red</code>.</p>
</body></html>`;
writeFileSync(join(base, "resumen.html"), html);
console.log("resumen.html y tablas.md escritos");