#!/usr/bin/env node
// brand-scan.mjs: fails if a file name or a text line carries a third-party product or
// company name. Contest rule: nothing may suggest that a model or tool vendor endorses
// this project. Usage, from the repository root:
//   node scripts/contest/brand-scan.mjs             scan and exit 1 on any hit
//   node scripts/contest/brand-scan.mjs --self-test  check the matcher itself
//
// Scope: the whole repository except .git/ and node_modules/. Also excepted, and printed:
//   - mins/: the Mins workspace, whose existing files this task must not touch.
//   - the five contest docs another worker owns (README.contest.md, POST-X.md,
//     FORM-ANSWERS.md, NOT-PROVEN.md, CLAIMS.json).
//   - this script: it necessarily contains the patterns it looks for.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const RAIZ = join(import.meta.dirname, "..", "..");
const SALTAR_DIR = new Set([".git", "node_modules", "mins"]);
const BINARIO = /\.(?:pdf|png|jpe?g|gif|webp|ico|mp4|mov|webm|mp3|wav|woff2?|ttf|otf|zip|gz|tgz|bin)$/i;
const SALTAR_ARCHIVO = new Set([
	"scripts/contest/brand-scan.mjs",
	"docs/contest/README.contest.md",
	"docs/contest/POST-X.md",
	"docs/contest/FORM-ANSWERS.md",
	"docs/contest/NOT-PROVEN.md",
	"docs/contest/CLAIMS.json",
]);
// Word boundary, case-insensitive, except "cursor": that is also the CSS property and the
// Spanish word for the mouse pointer, so only the product (proper noun or product address)
// counts. Add a token here only if it is a product or company, never a common word.
const MARCAS = [
	["claude", /\bclaude\b/i],
	["codex", /\bcodex\b/i],
	["agy", /\bagy\b/i],
	["antigravity", /\bantigravity\b/i],
	["anthropic", /\banthropic\b/i],
	["openai", /\bopenai\b/i],
	["gemini", /\bgemini\b/i],
	["cursor", /(?:\bCursor\b|\bcursor\b(?=\.(?:sh|com|so)\b|\s*(?:ide|ai|editor)\b))/],
];

function* archivos(dir) {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		if (e.isDirectory()) {
			if (!SALTAR_DIR.has(e.name)) yield* archivos(join(dir, e.name));
		} else if (e.isFile()) yield join(dir, e.name);
	}
}

function marcasEn(texto) {
	return MARCAS.filter(([, re]) => re.test(texto)).map(([nombre]) => nombre);
}

if (process.argv.includes("--self-test")) {
	const casos = [
		["Claude", true],
		["sprites/agy/idle.svg", true],
		["an OpenAI-compatible endpoint", true],
		["Gemini con parámetros propios", true],
		["Cursor IDE", true],
		["cursor.sh", true],
		["cursor: pointer;", false],
		["bajo el cursor", false],
		["cursor", false],
		["el agyuntamiento", false],
	];
	const malos = casos.filter(([texto, espera]) => marcasEn(texto).length > 0 !== espera);
	console.log(malos.length ? "brand-scan self-test: FALLA " + JSON.stringify(malos) : `brand-scan self-test: ok (${casos.length} casos)`);
	process.exit(malos.length ? 1 : 0);
}

let escaneados = 0, saltados = 0, binarios = 0;
const hallazgos = [];
for (const ruta of archivos(RAIZ)) {
	const rel = relative(RAIZ, ruta).split(sep).join("/");
	if (SALTAR_ARCHIVO.has(rel)) { saltados++; continue; }
	for (const marca of marcasEn(rel)) hallazgos.push(`${rel}: path: ${marca}`);
	const buf = readFileSync(ruta);
	if (BINARIO.test(rel) || buf.subarray(0, 8000).includes(0)) { binarios++; continue; }
	escaneados++;
	const lineas = buf.toString("utf8").split(/\r?\n/);
	for (let i = 0; i < lineas.length; i++)
		for (const marca of marcasEn(lineas[i])) hallazgos.push(`${rel}:${i + 1}: ${marca}`);
}
for (const h of hallazgos) console.log(h);
console.log(
	`brand-scan: ${escaneados} text files, ${binarios} binary files, ${saltados} excepted files, ${hallazgos.length} hits`,
);
console.log("excepted roots: mins/ (cannot be touched by this task), .git/, node_modules/, five contest docs owned by another worker, this script");
process.exit(hallazgos.length ? 1 : 0);
