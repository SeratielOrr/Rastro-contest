// P4 · lc-explora: único script de P4 que abre la red. Sin --red solo arma el plan, dice qué falta y califica desde la caché o desde respuestas.jsonl.
// Uso: node mins/lc-explora/correr-x.mjs --c <carpeta de candidata> [--red] [--sin-red] [--simultaneas 2] [--conds L,S,R,M]
// Exige protocolo.json y clave.json de la candidata en un commit y sin cambios, y la clave recalculada igual a la guardada.
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { COMUN, RAIZ, X, arg, escribir, escribirJSON, flag, git, leerJSON, leerJSONL, mapasM, parsear, peticion, sha, siguienteM } from "./comun-x.mjs";

const ID = arg("--c", null); if (!ID) { console.log("falta --c <candidata>"); process.exit(2); }
const DIR = join(X, ID), RED = flag("--red") && !flag("--sin-red");
const mod = await import(pathToFileURL(join(DIR, "candidata.mjs")).href);
const PROT = leerJSON(join(DIR, "protocolo.json"));
// construir() → { clave, brazos: [{ C, conds: [...], reps: n }] }. Un brazo = una variante de la entrada (p. ej. otra profundidad de la siembra).
const { clave, brazos } = mod.construir();
const SOLO = arg("--conds", null)?.split(",") ?? null;
const rawP = (h) => join(RAIZ, "mins/raw", h + ".json");
const RESP = join(DIR, "respuestas.jsonl"), guardadas = new Map(leerJSONL(RESP).map((r) => [r.huella, r]));
// Un archivo de mins/raw/ puede leerse a medio escribir (otro proceso): se reintenta; si sigue ilegible, cuenta como «en_escritura» (ni ok ni llamable).
const dormir = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function leerRaw(f) { for (let i = 0; i < 10; i++) { try { return JSON.parse(readFileSync(f, "utf8")); } catch { dormir(500); } } return { estado_final: "en_escritura" }; }
const SOLO_GUARDADAS = flag("--solo-guardadas");
const rawDe = (h) => (!SOLO_GUARDADAS && existsSync(rawP(h)) ? leerRaw(rawP(h)) : guardadas.get(h) ?? null);
const ok = (h) => rawDe(h)?.estado_final === "ok";
// Regla de llamada: se llama solo lo que nunca recibió respuesta del modelo (sin archivo, o fallo de llamada: transporte, 429, 5xx, tiempo).
const llamable = (h) => { const r = rawDe(h); return !r || r.estado_final === "fallo_llamada"; };

// Pre-registro: protocolo.json y clave.json en un commit y limpios; clave recalculada = guardada.
function exigirRegistro() {
	for (const f of ["protocolo.json", "clave.json"]) {
		const rel = `mins/lc-explora/${ID}/${f}`;
		try { git("ls-files", "--error-unmatch", rel); } catch { console.log(rel + " no está en un commit; no se llama"); process.exit(2); }
		if (git("status", "--porcelain", "--", rel)) { console.log(rel + " tiene cambios sin commit; no se llama"); process.exit(2); }
	}
	const g = leerJSON(join(DIR, "clave.json"));
	if (sha(JSON.stringify(g)) !== sha(JSON.stringify(JSON.parse(JSON.stringify(clave))))) { console.log("la clave recalculada no es la guardada; no se llama"); process.exit(2); }
	const r = { protocolo: git("log", "-1", "--format=%H %cI", "--", `mins/lc-explora/${ID}/protocolo.json`), clave: git("log", "-1", "--format=%H %cI", "--", `mins/lc-explora/${ID}/clave.json`), primera_llamada: new Date().toISOString() };
	const RP = join(DIR, "registro.json");
	if (!existsSync(RP)) escribirJSON(RP, r);
	return leerJSON(RP);
}

const CUENTA_P = join(X, "llamadas.json"), CUENTA = existsSync(CUENTA_P) ? leerJSON(CUENTA_P) : {};
const bit = (l) => appendFileSync(join(X, "BITACORA.md"), `- ${new Date().toISOString()} · ${ID} · ${l}\n`);
let red = null, registro = null;
const LIMITE = Date.parse(arg("--limite", "2026-12-14T01:55:00-06:00"));
async function ejecutar(trabajos, etiqueta) {
	let pend = trabajos.filter((t) => llamable(t.huella));
	if (!RED || !pend.length) return { pendientes: pend.length };
	registro ??= exigirRegistro();
	red ??= await import(pathToFileURL(join(RAIZ, "mins/scripts/red.mjs")).href);
	const sim = Number(arg("--simultaneas", COMUN.cuentas.simultaneas_por_cuenta));
	for (let ronda = 0; ronda < 6 && pend.length; ronda++) {
		if (ronda) { const s = 30 * 2 ** (ronda - 1); console.log(`${etiqueta}: ${pend.length} sin respuesta (429/transporte); espero ${s}s y reintento`); bit(`${etiqueta}: reintento ${ronda} de ${pend.length} sin respuesta, espera ${s}s`); await new Promise((r) => setTimeout(r, s * 1000)); }
		const r = await red.correr(pend.map((t) => ({ ...t })), { cuentas: { savant: COMUN.cuentas.usar.map((e) => ({ etiqueta: e, simultaneas: sim })) }, urls: { savant: COMUN.modelo.url }, prohibida: COMUN.cuentas.prohibida, limite: LIMITE, tope: pend.length, etiqueta: "p4-" + ID + "-" + etiqueta });
		const c = (CUENTA[ID] ??= { llamadas_http: 0, trabajos: 0, largas: 0, cortas: 0, tokens_entrada: 0, tokens_cache: 0, tokens_salida: 0 });
		for (const t of pend) { const x = existsSync(rawP(t.huella)) ? leerRaw(rawP(t.huella)) : null; if (!x) continue; c.trabajos++; c.llamadas_http += (x.intentos ?? []).filter((i) => i.http_status).length; c[t.est_tokens > COMUN.presupuesto.contexto_corto_tokens ? "largas" : "cortas"]++; const u = x.usage ?? {}; c.tokens_entrada += u.prompt_tokens ?? 0; c.tokens_cache += u.prompt_tokens_details?.cached_tokens ?? 0; c.tokens_salida += u.completion_tokens ?? 0; }
		escribirJSON(CUENTA_P, CUENTA); bit(`${etiqueta}: ${JSON.stringify(r)}`);
		if (Date.now() >= LIMITE) { bit("límite de la promoción alcanzado; alto"); break; }
		pend = pend.filter((t) => rawDe(t.huella)?.estado_final === "fallo_llamada");
	}
	return { pendientes: pend.length };
}

const plan = { id: ID, protocolo: PROT.protocolo, finales: [], todas: [] };
const reg = (t, final = true, extra = {}) => { plan.todas.push(t.huella); if (final) plan.finales.push({ huella: t.huella, brazo: t.brazo, cond: t.cond, rep: t.rep, n_items: t.n_items ?? null, est_tokens: t.est_tokens, ...extra }); };
const conds = (b) => b.conds.filter((c) => !SOLO || SOLO.includes(c));
const reps = (b) => Array.from({ length: b.reps ?? COMUN.repeticiones }, (_, i) => i + 1);
const conBrazo = (b, t) => ({ ...t, brazo: b.C.id });
const simples = brazos.flatMap((b) => conds(b).filter((c) => c !== "M").flatMap((c) => reps(b).map((r) => conBrazo(b, peticion(b.C, c, r)))));
// Primero las largas (tardan más), intercaladas con las cortas.
simples.sort((a, b) => b.est_tokens - a.est_tokens);
await ejecutar(simples, "simples"); simples.forEach((t) => reg(t));
for (const b of brazos.filter((b) => conds(b).includes("M"))) {
	const C = b.C, mreps = Array.from({ length: b.repsM ?? b.reps ?? COMUN.repeticiones }, (_, i) => i + 1);
	const G = mreps.map((rep) => ({ rep, mapas: mapasM(C, rep).map((t) => conBrazo(b, t)) }));
	await ejecutar(G.flatMap((g) => g.mapas), "M-mapas");
	for (const g of G) { g.mapas.forEach((t) => reg(t, false)); g.notas = g.mapas.map((t) => (ok(t.huella) ? rawDe(t.huella).texto : null)); g.nivel = 0; g.partes = g.mapas.length; }
	let vivos = G;
	while (vivos.length) {
		const sig = vivos.map((g) => ({ g, s: siguienteM(C, { rep: g.rep, nivel: g.nivel, notas: g.notas, partes: g.partes }) }));
		const fin = sig.filter((x) => x.s.final), fus = sig.filter((x) => x.s.fusiones);
		fin.forEach((x) => { x.s.final = conBrazo(b, x.s.final); }); fus.forEach((x) => { x.s.fusiones = x.s.fusiones.map((t) => conBrazo(b, t)); });
		if (fin.length) await ejecutar(fin.map((x) => x.s.final), "M-final");
		fin.forEach((x) => reg(x.s.final, true, { llamadas_M: x.g.mapas.length + x.g.nivel + 1 }));
		if (fus.length) await ejecutar(fus.flatMap((x) => x.s.fusiones), "M-fusion");
		for (const x of fus) { x.s.fusiones.forEach((t) => reg(t, false)); x.g.notas = x.s.fusiones.map((t) => (ok(t.huella) ? rawDe(t.huella).texto : null)); x.g.nivel++; }
		vivos = fus.map((x) => x.g);
	}
}
// Volcado: respuestas sin el cuerpo (el cuerpo se reconstruye por script).
const lineas = [...new Set(plan.todas)].map(rawDe).filter(Boolean).map(({ cuerpo, intentos, ...r }) => ({ ...r, intentos: (intentos ?? []).map(({ n, inicio_iso, segundos, http_status, cuenta, seed, error, usage }) => ({ n, inicio_iso, segundos, http_status, cuenta, seed, error, usage })) }));
if (lineas.length && !SOLO_GUARDADAS) escribir(RESP, lineas.map((l) => JSON.stringify(l)).join("\n") + "\n");
if (!SOLO_GUARDADAS) escribirJSON(join(DIR, "plan.json"), plan);
const resp = new Map(lineas.map((l) => [l.huella, l]));
const respuestas = plan.finales.map((f) => { const r = resp.get(f.huella); const a = r?.estado_final === "ok" ? parsear(r.texto) : null; return { ...f, estado: !r ? "sin_respuesta" : r.estado_final !== "ok" ? r.estado_final : a ? "ok" : "no_json", ans: a, usage: r?.usage ?? null, segundos: r?.intentos?.at(-1)?.segundos ?? null }; });
const res = mod.calificar({ clave, respuestas, brazos });
const RP = join(DIR, "registro.json"); registro ??= existsSync(RP) ? leerJSON(RP) : null;
const falta = [...new Set(plan.todas)].filter((h) => !ok(h)).length;
const salida = { id: ID, protocolo: PROT.protocolo, registro: registro ?? null, exploracion: "EXPLORATION ONLY: not a confirmed result", trabajos: [...new Set(plan.todas)].length, sin_ok: falta, ...res };
const SALIDA = arg("--salida", null);
if (SALIDA) escribirJSON(SALIDA, salida); else { escribirJSON(join(DIR, "resultados.json"), salida); if (mod.tabla) escribir(join(DIR, "TABLA.md"), mod.tabla(salida)); }
console.log(JSON.stringify({ id: ID, red: RED, trabajos: salida.trabajos, sin_ok: falta, resumen: res.resumen ?? null }, null, 1));
