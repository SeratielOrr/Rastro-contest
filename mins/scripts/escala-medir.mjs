// Mins (item 242, agregado de Alan: escala) · Mide desde la caché mins/raw lo que costó la corrida de 10,000 (1.0): llamadas, tokens y
// latencia por tipo de llamada a Snap, y las tres de Savant (L, C1, C2). Sin red. Uso: node mins/scripts/escala-medir.mjs
import { readdirSync, readFileSync, statSync } from "node:fs";
const D = "mins/raw", porEtapa = {};
let n = 0;
for (const f of readdirSync(D)) {
	let j; try { j = JSON.parse(readFileSync(`${D}/${f}`, "utf8")); } catch { continue; }
	n++;
	const e = j.etapa ?? "?"; if (!/^10k-|^informe-/.test(e)) continue;
	const u = j.usage ?? (j.intentos ?? []).at(-1)?.usage ?? {}, ti = u.prompt_tokens ?? u.input_tokens ?? 0, to = u.completion_tokens ?? u.output_tokens ?? 0;
	const lat = (j.intentos ?? []).map((x) => (x.segundos != null ? Math.round(x.segundos * 1000) : null)).filter((x) => x !== null);
	const o = (porEtapa[e] ??= { llamadas: 0, ok: 0, tokens_entrada: 0, tokens_salida: 0, lat: [], bytes: 0, cuentas: {} });
	o.llamadas++; if (j.estado_final === "ok") o.ok++; o.tokens_entrada += ti; o.tokens_salida += to; o.lat.push(...lat); o.bytes += statSync(`${D}/${f}`).size;
	o.cuentas[j.cuenta_etiqueta] = (o.cuentas[j.cuenta_etiqueta] ?? 0) + 1;
}
const med = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const out = Object.fromEntries(Object.entries(porEtapa).map(([k, o]) => [k, { llamadas: o.llamadas, ok: o.ok, tokens_entrada_media: Math.round(o.tokens_entrada / o.llamadas), tokens_salida_media: Math.round(o.tokens_salida / o.llamadas), tokens_entrada: o.tokens_entrada, tokens_salida: o.tokens_salida, latencia_mediana_ms: med(o.lat), latencia_p90_ms: o.lat.length ? [...o.lat].sort((a, b) => a - b)[Math.floor(0.9 * o.lat.length)] : null, kb_por_archivo: Math.round(o.bytes / o.llamadas / 1024 * 10) / 10, cuentas: o.cuentas }]));
const MED = { archivos_cache: n, por_etapa: out };
// Ritmo real: llamadas por minuto entre la primera y la última de cada etapa 10k (solo la corrida 1.0, sin cortes largos).
const ritmo = {};
for (const f of readdirSync(D)) {
	let j; try { j = JSON.parse(readFileSync(`${D}/${f}`, "utf8")); } catch { continue; }
	if (!/^10k-/.test(j.etapa ?? "")) continue;
	const t = Date.parse(j.intentos?.[0]?.inicio_iso ?? ""); if (!t) continue;
	(ritmo[j.etapa] ??= []).push(t);
}
const minutos = {};
for (const [e, v] of Object.entries(ritmo)) {
	v.sort((a, b) => a - b);
	const porMin = new Map(); for (const t of v) { const k = Math.floor(t / 60000); porMin.set(k, (porMin.get(k) ?? 0) + 1); }
	const activos = [...porMin.values()].sort((a, b) => b - a);
	minutos[e] = { llamadas: v.length, minutos_activos: activos.length, por_minuto_activo: Math.round(v.length / activos.length), mejor_minuto: activos[0], p50_minuto: activos[Math.floor(activos.length / 2)] };
}
MED.ritmo = minutos;
(await import("node:fs")).writeFileSync("mins/1.0/escala-medida.json", JSON.stringify(MED, null, 1) + "\n");
console.log("escala-medir: " + Object.keys(out).join(", "));