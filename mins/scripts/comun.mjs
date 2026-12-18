// Utilidades compartidas de mins/ (fase 1). Sin red.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const MINS = join(dirname(fileURLToPath(import.meta.url)), "..");
export const RAIZ = join(MINS, "..");
export const leerJSON = (p) => JSON.parse(readFileSync(join(RAIZ, p), "utf8"));
export const config = leerJSON("mins/config.json");
// Versión de reglas: MINS_REGLAS=0.3 la pone el harness con --reglas 0.3. Por defecto, la de config.json (0.2).
export const VERSION = process.env.MINS_REGLAS ?? "0.2";
export const RUTA_REGLAS = VERSION === "0.2" ? config.reglas : `mins/reglas-${VERSION}.json`;
export const reglas = leerJSON(RUTA_REGLAS);
// Reglas 0.7+: datos de país desde un archivo de calibración separado (formato calibracion-1; mins/GUIA-calibracion.md).
export const calib = reglas.calibracion ? leerJSON(reglas.calibracion.archivo) : null;
// Utilidades de la calibración: fila por edad («hasta») y la uniforme de una mezcla de dos uniformes (triangular → uniforme).
export const porHasta = (lista, edad) => lista.find((t) => edad <= t.hasta) ?? lista.at(-1);
export const triUnif = (s) => (s <= 0.5 ? 2 * s * s : 1 - 2 * (1 - s) * (1 - s));
export const campana = leerJSON(config.campana);
// Raíz de las corridas. La fase 1b usará otra (p. ej. mins/corridas-1b) para comparar antes y después sin pisar esta.
export const CORRIDAS = VERSION === "0.2" ? (config.corridas ?? "mins/corridas") : `mins/corridas-${VERSION}`;
export const importar = (p) => import(pathToFileURL(join(RAIZ, p)).href);
export const sha256 = (b) => createHash("sha256").update(b).digest("hex");
export const leerJSONL = (p) => readFileSync(join(RAIZ, p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
export function escribir(p, texto) {
	const abs = join(RAIZ, p);
	mkdirSync(dirname(abs), { recursive: true });
	writeFileSync(abs, texto);
	return abs;
}
export const escribirJSONL = (p, filas) => escribir(p, filas.map((f) => JSON.stringify(f)).join("\n") + "\n");
export const escribirJSON = (p, o) => escribir(p, JSON.stringify(o, null, 1) + "\n");
// Manifiesto sin fecha: dos corridas iguales dan el mismo archivo.
export function manifiesto(dir, archivos, extra = {}) {
	const lista = archivos.map((f) => {
		const b = readFileSync(join(RAIZ, dir, f));
		return { archivo: f, bytes: b.length, sha256: sha256(b) };
	});
	escribirJSON(join(dir, "manifiesto.json"), { reglas: reglas.version, sha256_reglas: sha256(readFileSync(join(RAIZ, RUTA_REGLAS))), ...extra, archivos: lista });
	return lista;
}
export const existe = (p) => existsSync(join(RAIZ, p));
export const rel = (abs) => relative(RAIZ, abs).replaceAll("\\", "/");
export const r3 = (x) => (x === null || x === undefined ? null : Math.round(x * 1000) / 1000);
export const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
export const tramoEdad = (edad) => reglas.cortes_edad.find((c) => edad >= c.desde && edad <= c.hasta)?.id ?? "fuera";
