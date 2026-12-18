#!/usr/bin/env node
// fetch-archive.mjs - verifica y restaura el archivo de datos publicado en el release.
// Uso: node scripts/fetch-archive.mjs [--file release/rastro-mins-archive.tar.gz]
// El tar.gz no se versiona: se descarga del release (ver release/ARCHIVE.md).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const i = args.indexOf("--file");
const archivo = join(RAIZ, "release", i >= 0 ? args[i + 1] : "rastro-mins-archive.tar.gz");
if (!existsSync(archivo)) {
	console.error("No existe " + archivo + ". Descárgalo del release (ver release/ARCHIVE.md).");
	process.exit(2);
}
const esperado = readFileSync(join(RAIZ, "release", "SHA256SUMS.txt"), "utf8").trim().split(" ")[0];
const real = createHash("sha256").update(readFileSync(archivo)).digest("hex");
if (real !== esperado) {
	console.error("sha256 no coincide: esperado " + esperado + ", real " + real);
	process.exit(1);
}
// Rutas relativas desde release/: en Git Bash sobre Windows, GNU tar toma «C:...» por un host remoto.
const cwd = dirname(archivo);
const r = spawnSync("tar", ["-xzf", basename(archivo), "-C", relative(cwd, RAIZ) || "."], { cwd, stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);
console.log("Archivo restaurado en " + RAIZ);