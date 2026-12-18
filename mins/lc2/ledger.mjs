// LC-2 (T02) · Libro de entrada: el mismo encabezado y el mismo formato de fila en todas las condiciones. Sin red.
// Uso como script: node mins/lc2/ledger.mjs --corrida <dir> --mundo <dir> [--codificacion plain|compact] → tamaños y estimación de tokens.
import { arg, cargarCorrida, leerProtocolo, ordenar, sha } from "./comun-lc2.mjs";

const LUG = { cdmx: "CDMX", ciudad_grande: "big city", ciudad_chica: "small city", rural: "rural" };
export const COLUMNAS = ["min_id", "age", "place", "state", "household", "income quintile", "monthly income MXN", "position", "occupation division", "sector (SCIAN)", "neighbourhood", "online shopping",
	"reaction", "intent 0-1", "main gap", "change asked", "round", "heard from (min_id)", "layer"];
const ronda = (f) => (f.ronda === null || f.ronda === undefined ? "-" : String(f.ronda));
export function filaPlana(f) {
	return [f.min_id, f.edad, LUG[f.lugar] ?? f.lugar, f.estado, f.hogar, f.quintil, f.ingresoMXN, f.posicion, f.division, f.sector, f.colonia === "insegura" ? "unsafe" : "safe",
		f.compra_linea === "dejó de comprar en línea" ? "stopped buying online" : "buys online", f.reaction, f.intent.toFixed(2), f.hueco, f.cambio, ronda(f), f.de ?? "-", f.capa ?? "-"].join("|");
}
// Codificación compacta (respaldo declarado): códigos para estado, división y sector, con leyenda.
export function leyenda(filas) {
	const m = { estado: new Map(), division: new Map(), sector: new Map() };
	for (const f of filas) { m.estado.set(f.cod.estado || "-", f.estado); m.division.set(f.cod.division || "-", f.division); m.sector.set(String(f.cod.sector || "-"), f.sector); }
	const txt = Object.entries(m).map(([k, v]) => `${k} codes: ` + [...v].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([c, n]) => `${c}=${n}`).join("; ")).join("\n");
	return txt;
}
export function filaCompacta(f) {
	return [f.min_id, f.edad, { cdmx: "M", ciudad_grande: "G", ciudad_chica: "C", rural: "R" }[f.lugar], f.cod.estado || "-", f.hogar, f.quintil, f.ingresoMXN, f.posicion, f.cod.division || "-", f.cod.sector || "-",
		f.colonia === "insegura" ? "U" : "S", f.compra_linea === "dejó de comprar en línea" ? "N" : "Y", f.reaction, f.intent.toFixed(2), f.hueco, f.cambio, ronda(f), f.de ?? "-", f.capa ?? "-"].join("|");
}
export const encabezado = (cod = "plain") => (cod === "compact" ? COLUMNAS.join("|") + "  (compact: place M=CDMX G=big city C=small city R=rural; neighbourhood U=unsafe S=safe; online shopping Y/N; codes below)" : COLUMNAS.join("|"));
export const fila = (f, cod = "plain") => (cod === "compact" ? filaCompacta(f) : filaPlana(f));
// Orden fijo del libro (decidido en el piloto, igual en todas las condiciones).
export const ordenLibro = (filas, etiqueta = "lc2-orden") => ordenar(filas, etiqueta, (f) => f.min_id);
// Texto del libro. filas ya seleccionadas; se presentan en el orden del libro.
export function textoLibro(filas, { cod = "plain", todas = null, etiqueta = "lc2-orden" } = {}) {
	const ord = ordenLibro(filas, etiqueta);
	const cab = cod === "compact" ? leyenda(todas ?? filas) + "\n" + encabezado(cod) : encabezado(cod);
	return cab + "\n" + ord.map((f) => fila(f, cod)).join("\n");
}
// Barajado de las columnas de resultado (control B5.2): se permutan entre Mins por orden de hash.
export const RESULTADO = ["reaction", "intent", "hueco", "cambio", "cree", "recomienda"];
export function barajar(filas, etiqueta = "lc2-barajar") {
	const ids = filas.map((f) => f.min_id).sort(), perm = ordenar(ids, etiqueta), por = new Map(filas.map((f) => [f.min_id, f]));
	return ids.map((id, i) => { const o = por.get(perm[i]); const f = { ...por.get(id) }; for (const k of RESULTADO) f[k] = o[k]; return f; });
}
export function estimarTokens(texto, tipo = "libro") { const P = leerProtocolo(); return Math.ceil(texto.length / P.presupuesto.razon_caracteres_por_token[tipo]); }

if (import.meta.main) {
	const c = cargarCorrida({ corrida: arg("--corrida", "mins/corridas-1.0/diez-mil/m2_anuncioA"), mundo: arg("--mundo", "mins/corridas-1.0/bolsillo-10000") });
	const out = {};
	for (const cod of ["plain", "compact"]) { const t = textoLibro(c.filas, { cod }); out[cod] = { filas: c.filas.length, caracteres: t.length, tokens_estimados: estimarTokens(t), caracteres_por_fila: Math.round(t.length / c.filas.length), sha256: sha(t) }; }
	console.log(JSON.stringify({ sha256_entrada: c.sha256, ...out }, null, 1));
	console.log(textoLibro(c.filas.slice(0, 3)));
	console.log(textoLibro(c.filas.slice(0, 3), { cod: "compact", todas: c.filas }).split("\n").slice(-4).join("\n"));
}
