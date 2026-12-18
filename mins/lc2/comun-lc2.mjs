// LC-2 (T02) · utilidades compartidas, sin red.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const LC2 = dirname(fileURLToPath(import.meta.url));
export const RAIZ = join(LC2, "..", "..");
export const sha = (s) => createHash("sha256").update(s).digest("hex");
export const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
export const flag = (k) => process.argv.includes(k);
export const r3 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 1000) / 1000);
export const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
// Versión del protocolo: lc2-v1.1 en protocolo-lc2.json (por defecto); otras con --protocolo <v> (protocolo-lc2-<v>.json) o LC2_PROTOCOLO.
export const archivoProtocolo = () => process.env.LC2_PROTOCOLO ?? (process.argv.includes("--protocolo") ? `protocolo-lc2-${process.argv[process.argv.indexOf("--protocolo") + 1]}.json` : "protocolo-lc2.json");
export const leerProtocolo = () => JSON.parse(readFileSync(join(LC2, archivoProtocolo()), "utf8"));
export const textoProtocolo = () => readFileSync(join(LC2, archivoProtocolo()), "utf8");
export const leerJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
export const leerJSONL = (p) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
export function escribir(p, texto) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, texto); return p; }
export const escribirJSON = (p, o) => escribir(p, JSON.stringify(o, null, 1) + "\n");
export const existe = existsSync;

// Orden fijo por hash: nunca Math.random().
export function ordenar(lista, etiqueta, clave = (x) => x) {
	return lista.map((x) => [sha(etiqueta + "|" + clave(x)), x]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([, x]) => x);
}
// Generador determinista sembrado por sha256 (mulberry32): nunca Math.random().
export function azar(etiqueta) {
	let a = parseInt(sha(etiqueta).slice(0, 8), 16) >>> 0;
	return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Corrida de Mins desde rutas explícitas (solo lectura): decisiones.jsonl y difusion.jsonl de la corrida, trabajo.jsonl del mundo.
// Misma lógica de etiquetas que mins/scripts/informe-sector-10.mjs (quintil por cortes de la corrida, posición, hogar), sin pesos.
const POS = { asalariado: "asalariado", empleador: "empleador (dueño)", por_su_cuenta: "por su cuenta", sin_pago: "sin pago", desocupado: "desocupado", no_activo: "no trabaja por pago" };
// Una ruta relativa se busca en este repo; si no existe y hay base externa (--base o LC2_BASE, p. ej. el worktree de T19), ahí.
export const ubicar = (p, base = process.env.LC2_BASE) => { if (isAbsolute(p)) return p; const aqui = resolve(RAIZ, p); return existsSync(aqui) || !base ? aqui : resolve(base, p); };
export function cargarCorrida({ corrida, mundo }) {
	const pDec = join(ubicar(corrida), "decisiones.jsonl"), pDif = join(ubicar(corrida), "difusion.jsonl"), pTra = join(ubicar(mundo), "trabajo.jsonl");
	const dec = leerJSONL(pDec), dif = new Map(leerJSONL(pDif).map((d) => [d.min_id, d])), T = new Map(leerJSONL(pTra).map((t) => [t.id, t]));
	const ings = dec.map((d) => d.ingresoMXN).sort((a, b) => a - b), cortes = [0.2, 0.4, 0.6, 0.8].map((q) => ings[Math.floor(q * ings.length)]);
	const filas = dec.map((d) => {
		const t = T.get(d.min_id), f = dif.get(d.min_id) ?? {};
		if (!t) throw Error("Min sin ficha de trabajo: " + d.min_id);
		return { min_id: d.min_id, edad: d.edad, lugar: t.lugar, estado: t.estado_nombre, hogar: d.tipo_hogar + (d.menores ? " con menores" : ""), quintil: "Q" + (1 + cortes.filter((c) => d.ingresoMXN > c).length),
			ingresoMXN: d.ingresoMXN, posicion: POS[t.posicion], division: t.division_nombre ?? "(sin oficio)", oficio: t.oficio_nombre ?? "(sin oficio)", sector: t.sector_nombre ?? "(no trabaja por pago)",
			colonia: t.colonia, compra_linea: t.habitos?.dejo_comprar_en_linea ? "dejó de comprar en línea" : "compra en línea sin miedo", reaction: d.reaction, intent: d.intent, hueco: d.hueco, cambio: d.cambio,
			cree: d.cree, recomienda: d.recomienda, ronda: f.ronda ?? null, de: f.oyo_de ?? null, capa: f.capa ?? null,
			cod: { estado: t.entidad ?? "", sector: t.sector ?? "", division: t.division ?? "", oficio: t.oficio ?? "" } };
	});
	filas.sort((a, b) => (a.min_id < b.min_id ? -1 : 1));
	const huella = (p) => sha(readFileSync(p));
	return { corrida, mundo, filas, sha256: { decisiones: huella(pDec), difusion: huella(pDif), trabajo: huella(pTra) } };
}

// BM25 (k1=1.2, b=0.75), misma tokenización que rastro-app/src/benchmark/open.ts en mexico-datos.
export const tokens = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
export function bm25(docs, pregunta) {
	const D = docs.map((d) => { const m = new Map(); const tk = tokens(d); for (const w of tk) m.set(w, (m.get(w) ?? 0) + 1); return { m, n: tk.length }; });
	const avg = D.reduce((n, d) => n + d.n, 0) / D.length || 1;
	const df = new Map(); for (const d of D) for (const w of d.m.keys()) df.set(w, (df.get(w) ?? 0) + 1);
	const terms = [...new Set(tokens(pregunta))].map((t) => ({ t, idf: Math.log(1 + (D.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5)) }));
	return D.map((d) => terms.reduce((s, { t, idf }) => { const tf = d.m.get(t) ?? 0; return s + (idf * (tf * 2.2)) / (tf + 1.2 * (0.25 + (0.75 * d.n) / avg)); }, 0));
}

// Regla de llamada (P3 B1). Una huella con archivo en mins/raw/ y respuesta del modelo es final: «truncado», «invalido», «no_json» u «ok»
// no se vuelven a llamar. En confirmar tampoco se repite un fallo de llamada: los reintentos por transporte, 5xx, 429 o tiempo los hace
// el cliente dentro de la misma llamada (máximo 2, igual en todas las condiciones). Solo se puede llamar lo que nunca se intentó:
// sin archivo, o con todos sus intentos cortados por el límite de hora antes de enviar nada («limite_alcanzado»).
// lc2-v2 (reintentar429): un fallo cuyos intentos son todos http 429 o límite de hora, sin respuesta del modelo, se vuelve a llamar.
export const solo429 = (raw) => raw?.estado_final === "fallo_llamada" && Array.isArray(raw.intentos) && raw.intentos.length > 0 && raw.intentos.every((i) => i.http_status === 429 || (i.error === "limite_alcanzado" && !i.http_status));
export function sePuedeLlamar(raw, confirmar, reintentar429 = false) {
	if (!raw) return true;
	if (raw.estado_final === "ok") return false;
	if (reintentar429 && solo429(raw)) return true;
	const it = Array.isArray(raw.intentos) ? raw.intentos : [];
	const nunca = it.length > 0 && it.every((i) => i.error === "limite_alcanzado" && !i.http_status);
	if (confirmar) return nunca;
	return true;
}
// Archivos congelados (P3 B2): su sha256 se fija en mins/lc2/CONGELADO.json y correr.mjs se niega a llamar si alguno cambia.
export const CONGELADOS = ["mins/lc2/protocolo-lc2.json", "mins/lc2/protocolo-lc2-v2.json", "mins/lc2/comun-lc2.mjs", "mins/lc2/ledger.mjs", "mins/lc2/keys.mjs", "mins/lc2/tareas.mjs", "mins/lc2/correr.mjs", "mins/lc2/calificar.mjs",
	"mins/lc2/pack/generar.mjs", "mins/lc2/pack/confirmar/seams.json", ...["prd", "landing", "pricing", "faq", "terms", "onboarding", "support-macros", "changelog"].map((a) => `mins/lc2/pack/confirmar/${a}.md`),
	"mins/lc2/pack/confirmar-v2/seams.json", ...["prd", "landing", "pricing", "faq", "terms", "onboarding", "support-macros", "changelog"].map((a) => `mins/lc2/pack/confirmar-v2/${a}.md`),
	"mins/scripts/red.mjs", "mins/scripts/comun.mjs", "experimento/scripts/api.mjs", "experimento/scripts/protocolo.mjs"];
export const huellasCongeladas = () => Object.fromEntries(CONGELADOS.map((p) => [p, sha(readFileSync(join(RAIZ, p)))]));
