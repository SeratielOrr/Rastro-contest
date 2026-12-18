#!/usr/bin/env node
// exportar-limpio.mjs — genera una copia limpia de Rastro, sin historial y sin remoto.
//
// Uso (desde cualquier carpeta; Node 24):
//   node scripts/exportar-limpio.mjs [--source <repo Rastro>] [--ref <rama|commit>] [--dest <carpeta>]
//                                    [--max-mb 20] [--dry-run] [--no-commit]
//                                    [--author-name "Alan Ricardo Fuentes Orrala"] [--author-email noreply@example.invalid]
//
// Por defecto: dest = la carpeta que contiene scripts/, source = ../Rastro, ref = DEFAULT_REF.
//
// Qué hace
//   1. Lee el árbol del commit con `git ls-tree` y los blobs con `git cat-file --batch`.
//      NUNCA escribe en el repo de origen, no hace checkout, no toca sus worktrees.
//   2. Aplica reglas de exclusión (cachés, .env, archivos pesados, trabajo interno) y las lista.
//   3. Revisa el contenido: llaves/tokens (excluye el archivo y lo reporta), rutas de usuario
//      (las reescribe a una ruta relativa), correos personales (los redacta) y otros correos (solo reporta).
//      El reporte indica archivo y línea; JAMÁS imprime el valor encontrado.
//   4. Reescribe dest (conserva solo scripts/ y .work/), copia las plantillas de scripts/plantillas/
//      (LICENSE, THIRD_PARTY.md, README.md), y crea un repo git nuevo con un commit inicial.
//   5. Escribe el reporte en <dest>/.work/export-report.md y .json (no se versiona).
//
// Sin dependencias externas. Sin red. Sin remoto.

import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, linkSync, mkdirSync, readdirSync, rmdirSync, rmSync, writeFileSync, readFileSync, renameSync, statSync } from "node:fs";
import { dirname, join, resolve, relative, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { userInfo } from "node:os";
import { createHash } from "node:crypto";

// ───────────────────────── configuración ─────────────────────────
// Fuente por defecto: la rama de integración del concurso. Fija un commit con --ref para una copia reproducible.
const DEFAULT_REF = "contest";
const AQUI = dirname(fileURLToPath(import.meta.url));
const args = parseArgs(process.argv.slice(2));
const DEST = resolve(args.dest ?? join(AQUI, ".."));
const SOURCE = resolve(args.source ?? join(DEST, "..", "Rastro"));
const REF = args.ref ?? DEFAULT_REF;
const MAX_BYTES = Number(args["max-mb"] ?? 20) * 1024 * 1024;
const DRY = Boolean(args["dry-run"]);
const NO_COMMIT = Boolean(args["no-commit"]);
const AUTHOR_NAME = args["author-name"] ?? "Alan Ricardo Fuentes Orrala";
const AUTHOR_EMAIL = args["author-email"] ?? "noreply@example.invalid";
const WORK = join(DEST, ".work");
const MENSAJE_COMMIT_EXTRA = "";

// Reglas por ruta. Cada una: [regex sobre la ruta con «/», categoría, motivo].
const REGLAS_RUTA = [
	[/(^|\/)node_modules\//, "cache", "dependencias instaladas (se recuperan con npm ci)"],
	[/(^|\/)(dist|coverage|\.runs|\.private|\.omni)\//, "cache", "salidas generadas o carpetas privadas de ejecución"],
	[/\.tsbuildinfo$/, "cache", "caché de TypeScript"],
	[/(^|\/)__pycache__\//, "cache", "caché de Python"],
	[/\.pyc$/, "cache", "bytecode de Python"],
	[/(^|\/)(\.DS_Store|Thumbs\.db)$/, "cache", "basura del sistema operativo"],
	[/\.(log|err)$/, "cache", "registro de ejecución local"],
	[/\.omni$/, "cache", "archivo de herramienta local"],
	[/(^|\/)\.env($|\.)(?!example$)/, "secreto", "variables de entorno (.env)"],
	[/\.(pem|key|p12|pfx|jks|keystore)$/i, "secreto", "llave o certificado"],
	[/(^|\/)(id_rsa|id_ed25519)(\.pub)?$/, "secreto", "llave SSH"],
	[/(^|\/)(credentials|secrets?)\.(json|ya?ml|txt)$/i, "secreto", "archivo de credenciales"],
	[/(^|\/)\.(orca|vscode|idea)\//, "cache", "configuración local de herramientas"],
];

// Trabajo interno que no sirve a un usuario externo. SE LISTA en el reporte antes de quitarlo.
// Los demás candidatos (encargos/, tareas/, BITACORA-bucle.md, PLAN-COMPETENCIA.md…) quedan en la
// copia a propósito: el resto del repo los enlaza y no contienen datos privados. Ver CANDIDATOS_A_REVISAR.
const REGLAS_INTERNAS = [
	[/^Kit-ContextMax\.md$/, "interno", "kit de candidatura con marcadores (PUBLIC_REPO_URL) y texto para X; solo sirve a la persona que envía el concurso"],
	[/^mins\/revision-/, "interno", "pedido interno de revisión «preparado, no corrido»; menciona al coordinador interno y a mensajes internos"],
];

// Solo se reportan (no se quitan). Ayudan a decidir antes de hacerlo público.
const CANDIDATOS_A_REVISAR = [
	[/^rastro-app\/docs\/PLAN-COMPETENCIA\.md$/, "calendario interno de la candidatura; lo enlaza rastro-app/README.md"],
	[/^Rastro-Parque-Central\/(encargos|tareas|plan)\//, "encargos a agentes, tarjetas de tareas y plan de trabajo; los enlaza Rastro-Parque-Central/README.md"],
	[/^Rastro-Parque-Central\/(Plan|Ciudad-Mins|Visuales)\.html$/, "planes y visuales de trabajo"],
	[/^mins\/BITACORA-bucle\.md$/, "bitácora del bucle de calibración (cita órdenes internas y mensajes del coordinador)"],
	[/^mins\/raw\//, "caché de respuestas de modelo por huella (130 MB; la necesita `harness --sin-red`)"],
	[/^Rastro-Parque-Central\/recursos\/sprites\/alan\//, "avatar ilustrado con el nombre del autor"],
];

// Secretos: patrones de alta confianza. El archivo se EXCLUYE y se reporta archivo:línea.
const PATRONES_SECRETO = [
	["API key with sk- prefix", /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/g],
	["aws access key", /\bAKIA[0-9A-Z]{16}\b/g],
	["github token", /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g],
	["github fine-grained token", /\bgithub_pat_[A-Za-z0-9_]{30,}/g],
	["slack token", /\bxox[baprs]-[A-Za-z0-9-]{10,}/g],
	["private key block", /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
	["google api key", /\bAIza[0-9A-Za-z_-]{30,}/g],
	["jwt", /\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g],
	["bearer token", /\bBearer [A-Za-z0-9._~+/-]{24,}=*/g],
];
// Asignaciones sospechosas: solo aviso (puede ser un falso positivo), no excluyen.
// Marcadores que no son secretos: centinelas y valores de prueba evidentes (no son llaves reales).
const RE_MARCADOR_NO_SECRETO = /sk-(?:SENTINEL|TEST|FAKE|DUMMY|EXAMPLE|PLACEHOLDER)/i;
const PATRON_ASIGNACION = /\b(?:api[_-]?key|secret|token|passw(?:or)?d|authorization)["']?\s*[:=]\s*["'][A-Za-z0-9_\-./+=]{20,}["']/gi;

// Datos personales.
const RE_RUTA_USUARIO = /[A-Za-z]:[\\/]+(?:\\{1,2})?Users[\\/]+(?:\\{1,2})?[^\\/\s"'<>|:*?]+|\/Users\/[a-z0-9._-]+|\/home\/[a-z0-9._-]+/gi;
const RE_CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// Los datos personales de quien exporta NO se escriben en este archivo (se versiona): se leen del entorno.
//   correos personales = user.email de git (global y del repo de origen) + EXPORT_CORREOS (separados por coma)
//   nombre de usuario local = usuario del sistema operativo + EXPORT_USUARIOS (separados por coma)
const _git = (a) => spawnSync("git", a, { encoding: "utf8" }).stdout?.trim() ?? "";
const CORREOS_PERSONALES = new Set(
	[_git(["config", "--global", "user.email"]), _git(["-C", SOURCE, "config", "user.email"]), ...(process.env.EXPORT_CORREOS ?? "").split(",")]
		.map((c) => c.trim().toLowerCase()).filter((c) => c.includes("@")),
);
const CORREOS_PERMITIDOS = [/@example\.(invalid|com|org)$/i, /\.gob\.mx$/i, /@users\.noreply\.github\.com$/i, /^noreply@/i];
const NOMBRES_USUARIO_LOCAL = [userInfo().username, ...(process.env.EXPORT_USUARIOS ?? "").split(",")].map((n) => n.trim()).filter((n) => n.length >= 3); // se buscan también dentro de binarios (PDF, imágenes)
const MARCAS_INTERNAS = /Sertiel|orca_session|\bmsg_[0-9a-f]{8,}/g; // solo conteo informativo

const EXT_BINARIA = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".mp4", ".woff", ".woff2", ".zip", ".ico", ".mov", ".webm"]);

// ───────────────────────── utilidades ─────────────────────────
function parseArgs(argv) {
	const o = {};
	for (let i = 0; i < argv.length; i++) {
		if (!argv[i].startsWith("--")) continue;
		const k = argv[i].slice(2);
		if (argv[i + 1] === undefined || argv[i + 1].startsWith("--")) o[k] = true;
		else o[k] = argv[++i];
	}
	return o;
}
const git = (cwd, ...a) => {
	const r = spawnSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
	if (r.status !== 0) throw new Error(`git ${a.join(" ")} falló: ${r.stderr?.trim()}`);
	return r.stdout;
};
const dentro = (hijo, padre) => {
	const r = relative(padre, hijo);
	return r === "" || (!r.startsWith("..") && !isAbsolute(r));
};
const ext = (p) => {
	const m = /\.[^./]+$/.exec(p);
	return m ? m[0].toLowerCase() : "";
};
const esTexto = (p, buf) => {
	if (EXT_BINARIA.has(ext(p))) return false;
	const n = Math.min(buf.length, 8000);
	for (let i = 0; i < n; i++) if (buf[i] === 0) return false;
	return true;
};
function lineaDe(texto, idx, cache) {
	// cuenta saltos de línea hasta idx de forma incremental (los índices llegan crecientes)
	let { pos, linea } = cache;
	if (idx < pos) { pos = 0; linea = 1; }
	for (let i = texto.indexOf("\n", pos); i !== -1 && i < idx; i = texto.indexOf("\n", pos)) { linea++; pos = i + 1; }
	cache.pos = pos; cache.linea = linea;
	return linea;
}
const mb = (n) => (n / 1048576).toFixed(1);

// ───────────────────────── validaciones de seguridad ─────────────────────────
if (!existsSync(join(SOURCE, ".git"))) throw new Error(`No es un repo git: ${SOURCE}`);
if (dentro(DEST, SOURCE) || dentro(SOURCE, DEST)) throw new Error("dest y source no pueden contenerse entre sí.");
for (const l of git(SOURCE, "worktree", "list", "--porcelain").split("\n")) {
	if (l.startsWith("worktree ") && dentro(DEST, resolve(l.slice(9)))) throw new Error(`dest está dentro del worktree ${l.slice(9)}.`);
}
if (!dentro(resolve(AQUI), DEST)) throw new Error("exportar-limpio.mjs debe vivir en <dest>/scripts/.");
const COMMIT = git(SOURCE, "rev-parse", "--verify", `${REF}^{commit}`).trim();
const COMMIT_CORTO = COMMIT.slice(0, 8);
// ───────────────────────── derechos (T04) y política de tamaño (D7) ─────────────────────────
const D4 = args["d4"] ?? "exclude"; // replace | exclude | keep. Mientras no exista el juego de reemplazo, el defecto quita.
// Emparejador de globos por segmentos: ** cruza carpetas, * dentro de un segmento. Sin regex que escapar.
const globero = (g) => (p) => {
	const gp = g.split("/"), pp = p.split("/");
	const m = (gi, pi) => {
		if (gi === gp.length) return pi === pp.length;
		if (gp[gi] === "**") return m(gi + 1, pi) || (pi < pp.length && m(gi, pi + 1));
		if (pi >= pp.length) return false;
		if (gp[gi].indexOf("*") === -1) return gp[gi] === pp[pi] && m(gi + 1, pi + 1);
		const [a, b] = gp[gi].split("*");
		return pp[pi].startsWith(a) && pp[pi].endsWith(b) && m(gi + 1, pi + 1);
	};
	return m(0, 0);
};
let RIGHTS = null;
try { RIGHTS = JSON.parse(git(SOURCE, "show", COMMIT + ":docs/contest/rights.json")); } catch { RIGHTS = null; }
const FILAS_DERECHOS = (RIGHTS?.rows ?? []).map((r) => ({ ...r, res: r.paths.map(globero) }));
const INTERNAS_DERECHOS = (RIGHTS?.internal ?? []).map((r) => ({ ...r, res: r.paths.map(globero) }));
function derechosDe(p) {
	for (const r of FILAS_DERECHOS) if (r.res.some((f) => f(p))) {
		if (r.status === "exclude") return { id: r.id, status: r.status, tipo: "excluir" };
		if (r.status === "decide-D4") return { id: r.id, status: r.status, tipo: D4 === "keep" ? "copiar" : "excluir" };
		if (r.status === "release-archive") return { id: r.id, status: r.status, tipo: "archivar" };
		return { id: r.id, status: r.status, tipo: "copiar" };
	}
	for (const r of INTERNAS_DERECHOS) if (r.res.some((f) => f(p))) return { id: "internal", status: r.status, tipo: r.status === "exclude" ? "excluir" : "copiar" };
	return null;
}
// Raw que necesitan los replays del concurso: huellas citadas por sus corridas y su código.
const base = (p) => p.slice(p.lastIndexOf("/") + 1);
const neededRaw = new Set();
try {
	for (const l of git(SOURCE, "grep", "-h", "-o", "-E", "[0-9a-f]{64}", COMMIT, "--", "mins/corridas-contest", "rastro-app").split("\n")) if (l.length === 64) neededRaw.add(l);
} catch { /* sin coincidencias: se conserva todo raw */ }
const archivarRaw = neededRaw.size > 0;
const VIEJAS_CORRIDAS = /^mins\/corridas(-0\.[2-9]|-1\.0)?\//;
// Datos de personas que la app lee para simular una idea propia (arreglo 1 de la revisión): viajan en git, no en el archivo.
// Son los genotipos y fenotipos de los 10,000, sus hogares y grupos, las conexiones, la zona y el trabajo.
const DATOS_PERSONAS = /^mins\/corridas-1\.1c\/bolsillo-10000\/(?:genotipos|fenotipos|hogares|grupos|conexiones|zona|trabajo)\.jsonl$/;
const esArchivo = (p, size = 0) => { if (DATOS_PERSONAS.test(p)) return false; const d = derechosDe(p); return (d?.tipo === "archivar") || VIEJAS_CORRIDAS.test(p) || (p.startsWith("mins/raw/") && archivarRaw && !neededRaw.has(base(p))) || (/^mins\/corridas(?!-contest)/.test(p) && size > 2 * 1024 * 1024); };
// Redacción de marcas internas en la copia (nunca en crudo de modelo ni evidencia).
const REDACCIONES = [
	[/\bSertiel\b/g, "the coordinator"],
	[/\bmsg_[0-9a-f]{8,}\b/g, "[internal message]"],
	[/orca_session_id:[0-9a-f-]{8,}/g, "[internal session]"],
	[/\bctx_[0-9a-f]{8,}\b/g, "[internal context]"],
];
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const redactados = [];
const STAGE_ARCH = join(WORK, "archive-stage");
console.log(`origen:  ${SOURCE}\nreferencia: ${REF} → ${COMMIT_CORTO}\ndestino: ${DEST}${DRY ? "\n(--dry-run: no se escribe nada en dest salvo .work/)" : ""}`);

// ───────────────────────── 1. árbol ─────────────────────────
const entradas = [];
for (const reg of git(SOURCE, "ls-tree", "-r", "-z", "-l", COMMIT).split("\0")) {
	if (!reg) continue;
	const tab = reg.indexOf("\t");
	const [modo, tipo, sha, tam] = reg.slice(0, tab).split(/\s+/);
	entradas.push({ modo, tipo, sha, size: tam === "-" ? 0 : Number(tam), path: reg.slice(tab + 1) });
}
console.log(`archivos en el commit: ${entradas.length}`);

const excluidos = []; // {path, categoria, motivo, size}
const avisos = { secretosGenericos: [], correos: [], rutasReescritas: [], correosRedactados: [], binarios: [], marcasInternas: {}, marcadoresNoSecretos: [], nombreUsuario: [] };
const hallazgosSecreto = []; // {path, linea, regla}
const aCopiar = [];
for (const e of entradas) {
	if (e.tipo === "commit") { excluidos.push({ path: e.path, categoria: "submodulo", motivo: "submódulo", size: 0 }); continue; }
	if (e.modo === "120000") { excluidos.push({ path: e.path, categoria: "enlace", motivo: "enlace simbólico", size: e.size }); continue; }
	const rr = [...REGLAS_RUTA, ...(RIGHTS ? [] : REGLAS_INTERNAS)].find(([re]) => re.test(e.path));
	if (rr) { excluidos.push({ path: e.path, categoria: rr[1], motivo: rr[2], size: e.size }); continue; }
	const der = derechosDe(e.path);
	if (der?.tipo === "excluir") { excluidos.push({ path: e.path, categoria: "derechos", motivo: `${der.id}: ${der.status}`, size: e.size }); continue; }
	if (esArchivo(e.path, e.size)) { e.archivar = true; aCopiar.push(e); continue; }
	if (e.size > MAX_BYTES) { excluidos.push({ path: e.path, categoria: "pesado", motivo: `${mb(e.size)} MB > ${mb(MAX_BYTES)} MB`, size: e.size }); continue; }
	aCopiar.push(e);
}
console.log(`tras reglas de ruta y tamaño: ${aCopiar.length} por revisar y copiar; ${excluidos.length} excluidos`);

// ───────────────────────── 2. contenido (stream de cat-file --batch) ─────────────────────────
mkdirSync(WORK, { recursive: true });
const STAGE = join(WORK, "stage");
if (!DRY) { rmSync(STAGE, { recursive: true, force: true }); rmSync(STAGE_ARCH, { recursive: true, force: true }); }

const marcasPorArchivo = {};
function revisar(e, buf) {
	let contenido = buf;
	const p = e.path;
	if (!esTexto(p, buf)) {
		const hits = [];
		for (const n of NOMBRES_USUARIO_LOCAL) {
			if (buf.includes(Buffer.from(n, "latin1")) || buf.includes(Buffer.from(n, "utf16le"))) hits.push(`contiene «${n}»`);
		}
		if (hits.length) avisos.binarios.push({ path: p, detalle: hits.join(", ") });
		return { buf, excluir: null };
	}
	let texto = buf.toString("utf8");
	let cambiado = false;
	// secretos de alta confianza
	const cache = { pos: 0, linea: 1 };
	for (const [nombre, re] of PATRONES_SECRETO) {
		re.lastIndex = 0;
		for (let m = re.exec(texto); m; m = re.exec(texto)) {
			if (RE_MARCADOR_NO_SECRETO.test(m[0])) { avisos.marcadoresNoSecretos.push({ path: p, regla: nombre }); continue; }
			hallazgosSecreto.push({ path: p, linea: lineaDe(texto, m.index, { pos: 0, linea: 1 }), regla: nombre });
			if (hallazgosSecreto.length > 5000) break;
		}
	}
	if (hallazgosSecreto.some((h) => h.path === p)) return { buf, excluir: "secreto" };
	// asignaciones sospechosas (solo aviso)
	PATRON_ASIGNACION.lastIndex = 0;
	for (let m = PATRON_ASIGNACION.exec(texto); m; m = PATRON_ASIGNACION.exec(texto)) {
		avisos.secretosGenericos.push({ path: p, linea: lineaDe(texto, m.index, cache) });
		if (avisos.secretosGenericos.length > 500) break;
	}
	// rutas de usuario → ruta relativa
	RE_RUTA_USUARIO.lastIndex = 0;
	if (RE_RUTA_USUARIO.test(texto)) {
		const lineas = [];
		const c2 = { pos: 0, linea: 1 };
		RE_RUTA_USUARIO.lastIndex = 0;
		for (let m = RE_RUTA_USUARIO.exec(texto); m; m = RE_RUTA_USUARIO.exec(texto)) lineas.push(lineaDe(texto, m.index, c2));
		avisos.rutasReescritas.push({ path: p, lineas: [...new Set(lineas)].slice(0, 20), total: lineas.length });
		texto = texto.replace(RE_RUTA_USUARIO, "<ruta-local>");
		cambiado = true;
	}
	// correos
	RE_CORREO.lastIndex = 0;
	if (RE_CORREO.test(texto)) {
		const c3 = { pos: 0, linea: 1 };
		RE_CORREO.lastIndex = 0;
		for (let m = RE_CORREO.exec(texto); m; m = RE_CORREO.exec(texto)) {
			const correo = m[0].toLowerCase();
			if (CORREOS_PERSONALES.has(correo)) avisos.correosRedactados.push({ path: p, linea: lineaDe(texto, m.index, c3) });
			else if (!CORREOS_PERMITIDOS.some((r) => r.test(correo))) avisos.correos.push({ path: p, linea: lineaDe(texto, m.index, c3) });
		}
		for (const c of CORREOS_PERSONALES) {
			const re = new RegExp(c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
			if (re.test(texto)) { texto = texto.replace(re, "redactado@example.invalid"); cambiado = true; }
		}
	}
	// marcas internas: se cuentan en el texto original y se redactan (T04)
	MARCAS_INTERNAS.lastIndex = 0;
	const marcasAntes = (buf.toString("utf8").match(MARCAS_INTERNAS) ?? []).length;
	if (marcasAntes) marcasPorArchivo[p] = marcasAntes;
	const protegido = /^(rastro-app\/evidence|mins\/raw|experimento\/raw)\//.test(p);
	if (!protegido) {
		for (const [re, rep] of REDACCIONES) {
			re.lastIndex = 0;
			if (re.test(texto)) { texto = texto.replace(re, rep); cambiado = true; }
		}
	}
	// nombre de usuario local en texto
	for (const n of NOMBRES_USUARIO_LOCAL) {
		const limpio = n.replace(/[^A-Za-z0-9._-]/g, "");
		if (!limpio) continue;
		const re = new RegExp("(?<![A-Za-z0-9._-])" + limpio + "(?![A-Za-z0-9._-])", "gi");
		if (re.test(texto)) { avisos.nombreUsuario.push({ path: p }); texto = texto.replace(re, "<usuario-local>"); cambiado = true; }
	}
	if (cambiado && buf.toString("utf8") !== texto) redactados.push({ path: p, antes: sha256(buf), despues: sha256(Buffer.from(texto, "utf8")) });
	return { buf: cambiado ? Buffer.from(texto, "utf8") : buf, excluir: null };
}

async function procesar() {
	if (aCopiar.length === 0) return;
	const proc = spawn("git", ["cat-file", "--batch"], { cwd: SOURCE, stdio: ["pipe", "pipe", "inherit"] });
	proc.stdin.end(aCopiar.map((e) => e.sha).join("\n") + "\n");
	let chunks = [], total = 0, estado = "cabecera", necesita = 0, idx = 0, hechos = 0;
	const termino = new Promise((res, rej) => { proc.on("close", (c) => (c === 0 ? res() : rej(new Error(`cat-file salió con ${c}`)))); });
	proc.stdout.on("data", (d) => {
		chunks.push(d); total += d.length;
		for (;;) {
			if (estado === "cabecera") {
				const buf = chunks.length > 1 ? Buffer.concat(chunks) : chunks[0];
				chunks = [buf];
				const nl = buf.indexOf(10);
				if (nl === -1) return;
				const cab = buf.subarray(0, nl).toString("utf8").split(" ");
				if (cab[1] !== "blob") throw new Error(`objeto inesperado: ${cab.join(" ")}`);
				necesita = Number(cab[2]);
				chunks = [buf.subarray(nl + 1)]; total = chunks[0].length; estado = "cuerpo";
			}
			if (estado === "cuerpo") {
				if (total < necesita + 1) return;
				const buf = chunks.length > 1 ? Buffer.concat(chunks) : chunks[0];
				const cuerpo = buf.subarray(0, necesita);
				chunks = [buf.subarray(necesita + 1)]; total = chunks[0].length; estado = "cabecera";
				const e = aCopiar[idx++];
				const r = revisar(e, cuerpo);
				if (r.excluir) excluidos.push({ path: e.path, categoria: r.excluir, motivo: "patrón de llave o token (ver archivo:línea en el reporte)", size: e.size });
				else if (!DRY) {
					const destino = join(e.archivar ? STAGE_ARCH : STAGE, ...e.path.split("/"));
					mkdirSync(dirname(destino), { recursive: true });
					writeFileSync(destino, r.buf);
					if (e.modo === "100755") chmodSync(destino, 0o755);
				}
				if (!r.excluir) e.copiado = true;
				if (++hechos % 5000 === 0) console.log(`  revisados ${hechos}/${aCopiar.length}`);
				if (idx === aCopiar.length) return;
			}
		}
	});
	await termino;
	if (idx !== aCopiar.length) throw new Error(`se leyeron ${idx} de ${aCopiar.length} blobs`);
}
await procesar();
const copiados = aCopiar.filter((e) => !e.archivar && e.copiado);
const archivados = aCopiar.filter((e) => e.archivar);
console.log(`copiables: ${copiados.length}; al archivo: ${archivados.length} (${mb(archivados.reduce((s, e) => s + e.size, 0))} MB); excluidos en total: ${excluidos.length}`);

// ───────────────────────── 3. reporte ─────────────────────────
const porCategoria = {};
for (const x of excluidos) (porCategoria[x.categoria] ??= []).push(x);
const candidatos = entradas.filter((e) => CANDIDATOS_A_REVISAR.some(([re]) => re.test(e.path)));
const candResumen = CANDIDATOS_A_REVISAR.map(([re, motivo]) => {
	const f = entradas.filter((e) => re.test(e.path));
	return { motivo, archivos: f.length, bytes: f.reduce((s, e) => s + e.size, 0), ejemplo: f[0]?.path };
}).filter((c) => c.archivos);
const resumenDir = (arr) => {
	const m = new Map();
	for (const x of arr) {
		const k = x.path.split("/").slice(0, Math.min(3, x.path.split("/").length - 1 || 1)).join("/") || x.path;
		const o = m.get(k) ?? { archivos: 0, bytes: 0 }; o.archivos++; o.bytes += x.size; m.set(k, o);
	}
	return [...m].sort((a, b) => b[1].bytes - a[1].bytes);
};
const json = {
	fecha: new Date().toISOString(), origen: "(repo Rastro)", ref: REF, commit: COMMIT, archivos_en_commit: entradas.length,
	copiados: copiados.length, bytes_copiados: copiados.reduce((s, e) => s + e.size, 0),
	archivados: archivados.length, bytes_archivados: archivados.reduce((s, e) => s + e.size, 0),
	raw_conservado: neededRaw.size, redacciones: redactados,
	excluidos: excluidos.map(({ path, categoria, motivo, size }) => ({ path, categoria, motivo, size })),
	hallazgos_de_llaves: hallazgosSecreto, avisos_asignaciones_sospechosas: avisos.secretosGenericos,
	rutas_de_usuario_reescritas: avisos.rutasReescritas, correos_personales_redactados: avisos.correosRedactados,
	otros_correos: avisos.correos, binarios_con_nombre_de_usuario: avisos.binarios, marcas_internas: marcasPorArchivo,
	marcadores_no_secretos: avisos.marcadoresNoSecretos, nombre_de_usuario_local_en_texto: avisos.nombreUsuario,
	candidatos_a_revisar_antes_de_publicar: candResumen,
};
mkdirSync(WORK, { recursive: true });
writeFileSync(join(WORK, "export-report.json"), JSON.stringify(json, null, 1));
const L = [];
L.push(`# Reporte de exportación limpia`, ``, `- Referencia: \`${REF}\` → \`${COMMIT_CORTO}\``, `- Archivos en el commit: ${entradas.length}; copiados: ${copiados.length} (${mb(json.bytes_copiados)} MB); excluidos: ${excluidos.length}`, `- Límite de tamaño por archivo: ${mb(MAX_BYTES)} MB`, ``);
L.push(`## Llaves y tokens`, ``, hallazgosSecreto.length ? hallazgosSecreto.map((h) => `- ${h.path}:${h.linea} (${h.regla}) — archivo excluido`).join("\n") : "Ninguno con patrones de alta confianza (claves sk-, AWS, GitHub, Slack, Google, JWT, Bearer, bloques de llave privada).", ``);
L.push(`Asignaciones sospechosas (solo aviso, no se excluyen): ${avisos.secretosGenericos.length}`);
L.push(`Marcadores de prueba que no son secretos (solo aviso): ${avisos.marcadoresNoSecretos.length}`);
for (const a of avisos.marcadoresNoSecretos.slice(0, 20)) L.push(`- ${a.path} (${a.regla})`);
for (const a of avisos.secretosGenericos.slice(0, 50)) L.push(`- ${a.path}:${a.linea}`);
L.push(``, `## Datos personales`, ``);
L.push(`Nombre de usuario local en texto, sustituido por \`<usuario-local>\`: ${avisos.nombreUsuario.length} archivos`); for (const a of avisos.nombreUsuario.slice(0, 50)) L.push(`- ${a.path}`);
L.push(`Rutas de usuario reescritas a \`<ruta-local>\`: ${avisos.rutasReescritas.length} archivos`); for (const a of avisos.rutasReescritas) L.push(`- ${a.path}: líneas ${a.lineas.join(", ")} (${a.total})`);
L.push(``, `Correos personales redactados: ${avisos.correosRedactados.length}`); for (const a of avisos.correosRedactados) L.push(`- ${a.path}:${a.linea}`);
L.push(``, `Otros correos (solo reporte): ${avisos.correos.length}`); for (const a of avisos.correos) L.push(`- ${a.path}:${a.linea}`);
L.push(``, `Binarios que contienen el nombre de usuario local: ${avisos.binarios.length}`); for (const a of avisos.binarios) L.push(`- ${a.path}: ${a.detalle}`);
L.push(``, `## Excluidos por categoría`, ``);
for (const [cat, arr] of Object.entries(porCategoria)) {
	L.push(`### ${cat} (${arr.length} archivos, ${mb(arr.reduce((s, x) => s + x.size, 0))} MB)`, ``);
	const motivos = [...new Set(arr.map((x) => x.motivo))];
	for (const m of motivos) L.push(`- Motivo: ${m}`);
	L.push(``);
	for (const [k, v] of resumenDir(arr).slice(0, 40)) L.push(`- \`${k}\`: ${v.archivos} archivos, ${mb(v.bytes)} MB`);
	L.push(``);
}
L.push(`## Candidatos a revisar antes de publicar (SE QUEDAN en la copia)`, ``);
for (const c of candResumen) L.push(`- ${c.archivos} archivos, ${mb(c.bytes)} MB — ${c.motivo} (p. ej. \`${c.ejemplo}\`)`);
L.push(``, `## Marcas internas (Sertiel, ids de mensajes) por archivo de texto`, ``);
for (const [p, n] of Object.entries(marcasPorArchivo).sort((a, b) => b[1] - a[1]).slice(0, 40)) L.push(`- ${p}: ${n}`);
writeFileSync(join(WORK, "export-report.md"), L.join("\n") + "\n");
console.log(`reporte: ${join(WORK, "export-report.md")}`);
if (hallazgosSecreto.length) console.log(`⚠ ${hallazgosSecreto.length} hallazgos de llaves (solo archivo:línea en el reporte).`);
if (DRY) { console.log("dry-run terminado."); process.exit(hallazgosSecreto.length ? 3 : 0); }

// ───────────────────────── 4. reescribir dest ─────────────────────────
// Con --no-commit se conserva .git: la exportación se comitea encima de la historia local existente.
for (const nombre of readdirSync(DEST)) {
	if (nombre === "scripts" || nombre === ".work") continue;
	if (NO_COMMIT && nombre === ".git") continue;
	rmSync(join(DEST, nombre), { recursive: true, force: true, maxRetries: 3 });
}
// mover el stage a la raíz de dest (los scripts propios de la copia tienen prioridad)
function mover(src, dst) {
	if (!existsSync(dst)) { renameSync(src, dst); return; }
	for (const n of readdirSync(src)) {
		const s = join(src, n), d = join(dst, n);
		if (!existsSync(d)) renameSync(s, d);
		else if (statSync(s).isDirectory() && statSync(d).isDirectory()) mover(s, d);
	}
}
for (const nombre of readdirSync(STAGE)) mover(join(STAGE, nombre), join(DEST, nombre));
rmSync(STAGE, { recursive: true, force: true });
// plantillas (LICENSE, THIRD_PARTY.md, README.md) con sustituciones
function licenciasTransitivas() {
	const ruta = join(DEST, "rastro-app", "package-lock.json");
	if (!existsSync(ruta)) return "(package-lock.json not found)";
	const lock = JSON.parse(readFileSync(ruta, "utf8"));
	const cuenta = new Map(), noMit = [];
	for (const [k, v] of Object.entries(lock.packages ?? {})) {
		if (!k) continue;
		const lic = typeof v.license === "string" ? v.license : "(not declared in lockfile)";
		cuenta.set(lic, (cuenta.get(lic) ?? 0) + 1);
		if (lic !== "MIT") noMit.push(`${k.replace(/^.*node_modules\//, "")}@${v.version ?? "?"} — ${lic}`);
	}
	const filas = [...cuenta].sort((a, b) => b[1] - a[1]).map(([l, n]) => `| ${l} | ${n} |`);
	return ["### Transitive licenses (from `rastro-app/package-lock.json`, generated at export time)", "", "| License | Packages |", "|---|---:|", ...filas, "", "Packages whose license is not plain MIT:", "", ...noMit.sort().map((x) => `- ${x}`)].join("\n");
}
const sust = (s) => s.replaceAll("{{SOURCE_COMMIT}}", COMMIT_CORTO).replaceAll("{{YEAR}}", "2026").replaceAll("{{TRANSITIVE}}", licenciasTransitivas());
const PLANT = join(AQUI, "plantillas");
const FETCH_SCRIPT = "#!/usr/bin/env node\n// fetch-archive.mjs - verifica y restaura el archivo de datos publicado en el release.\n// Uso: node scripts/fetch-archive.mjs [--file release/rastro-mins-archive.tar.gz]\n// El tar.gz no se versiona: se descarga del release (ver release/ARCHIVE.md).\nimport { createHash } from \"node:crypto\";\nimport { existsSync, readFileSync } from \"node:fs\";\nimport { spawnSync } from \"node:child_process\";\nimport { basename, dirname, join, relative } from \"node:path\";\nimport { fileURLToPath } from \"node:url\";\n\nconst RAIZ = join(dirname(fileURLToPath(import.meta.url)), \"..\");\nconst args = process.argv.slice(2);\nconst i = args.indexOf(\"--file\");\nconst archivo = join(RAIZ, \"release\", i >= 0 ? args[i + 1] : \"rastro-mins-archive.tar.gz\");\nif (!existsSync(archivo)) {\n\tconsole.error(\"No existe \" + archivo + \". Descárgalo del release (ver release/ARCHIVE.md).\");\n\tprocess.exit(2);\n}\nconst esperado = readFileSync(join(RAIZ, \"release\", \"SHA256SUMS.txt\"), \"utf8\").trim().split(\" \")[0];\nconst real = createHash(\"sha256\").update(readFileSync(archivo)).digest(\"hex\");\nif (real !== esperado) {\n\tconsole.error(\"sha256 no coincide: esperado \" + esperado + \", real \" + real);\n\tprocess.exit(1);\n}\n// Rutas relativas desde release/: en Git Bash sobre Windows, GNU tar toma «C:...» por un host remoto.\nconst cwd = dirname(archivo);\nconst r = spawnSync(\"tar\", [\"-xzf\", basename(archivo), \"-C\", relative(cwd, RAIZ) || \".\"], { cwd, stdio: \"inherit\" });\nif (r.status !== 0) process.exit(r.status ?? 1);\nconsole.log(\"Archivo restaurado en \" + RAIZ);";
for (const f of ["LICENSE", "THIRD_PARTY.md"]) {
	const ruta = join(PLANT, f);
	if (!existsSync(ruta)) { console.warn(`falta plantilla ${f}`); continue; }
	writeFileSync(join(DEST, f), sust(readFileSync(ruta, "utf8")));
}
// README raíz: el del commit exportado (el README final del repo) y, si existe, el apéndice de la
// copia (scripts/plantillas/README-copia.md: qué es la copia y dónde está el archivo de datos).
let readme = null;
try { readme = git(SOURCE, "show", `${COMMIT}:README.md`); } catch {}
if (readme === null) {
	const ruta = join(PLANT, "README.md");
	if (existsSync(ruta)) readme = readFileSync(ruta, "utf8");
}
const apendice = join(PLANT, "README-copia.md");
if (readme !== null) {
	if (existsSync(apendice)) readme = readme.trimEnd() + "\n\n" + readFileSync(apendice, "utf8");
	writeFileSync(join(DEST, "README.md"), sust(readme));
}
// ───────────────────────── 4b. huellas después de la redacción ─────────────────────────
// La redacción cambia bytes de archivos que otros archivos citan por su sha256 (pines de
// population.json, bundle.json, manifiestos…). Se recalculan esas citas en todos los archivos de
// texto; nunca dentro de un archivo ya redactado (su contenido final ya está fijado).
const mapaHuellas = new Map(redactados.map((x) => [x.antes, x.despues]));
const rutasRedactadas = new Set(redactados.map((x) => x.path));
function rehash(dir, { saltar, respetarRedactadas }) {
	let archivos = 0, reemplazos = 0;
	const visitar = (d) => {
		for (const e of readdirSync(d, { withFileTypes: true })) {
			if (saltar.has(e.name)) continue;
			const p = join(d, e.name);
			if (e.isDirectory()) { visitar(p); continue; }
			if (!e.isFile()) continue;
			if (respetarRedactadas && rutasRedactadas.has(relative(DEST, p).split(sep).join("/"))) continue;
			const buf = readFileSync(p);
			if (buf.subarray(0, 8000).includes(0)) continue; // binario
			const texto = buf.toString("utf8");
			let n = 0;
			const nuevo = texto.replace(/[0-9a-f]{64}/g, (m) => { const d2 = mapaHuellas.get(m); if (d2) { n++; return d2; } return m; });
			if (n) { writeFileSync(p, nuevo); archivos++; reemplazos += n; }
		}
	};
	visitar(dir);
	return { archivos, reemplazos };
}
// ───────────────────────── archivo de release (D7) ─────────────────────────
let archiveSha = "";
if (archivados.length) {
	const REL = join(DEST, "release");
	mkdirSync(REL, { recursive: true });
	const tar = join(REL, "rastro-mins-archive.tar.gz");
	const rehashArchivo = rehash(STAGE_ARCH, { saltar: new Set(), respetarRedactadas: false });
	const r = spawnSync("tar", ["-czf", tar, "-C", STAGE_ARCH, "."], { encoding: "utf8" });
	if (r.status !== 0) throw new Error("tar falló: " + (r.stderr || r.status));
	archiveSha = sha256(readFileSync(tar));
	writeFileSync(join(REL, "SHA256SUMS.txt"), archiveSha + "  rastro-mins-archive.tar.gz\n");
	writeFileSync(join(REL, ".gitignore"), "*.tar.gz\n");
	writeFileSync(join(REL, "ARCHIVE.md"), [
		"# Release archive",
		"",
		"The heavy data files are not in git. They ship as one release asset.",
		"",
		"- Asset: rastro-mins-archive.tar.gz",
		"- sha256: " + archiveSha,
		"- Files: " + archivados.length,
		"- Bytes before compression: " + archivados.reduce((s, e) => s + e.size, 0),
		"",
		"What is inside: the model response cache mins/raw (except what the contest replays need), the runs of versions 0.2 to 1.0, and anything rights.json marks release-archive.",
		"",
		"To restore: put the tar.gz in release/, then run",
		"",
		"    node scripts/fetch-archive.mjs",
	].join("\n"));
	writeFileSync(join(DEST, "scripts", "fetch-archive.mjs"), FETCH_SCRIPT);
	console.log(`huellas recalculadas en el archivo de release: ${rehashArchivo.reemplazos} en ${rehashArchivo.archivos} archivos`);
}
const rehashCopia = rehash(DEST, { saltar: new Set([".git", ".work", "node_modules"]), respetarRedactadas: true });
console.log(`huellas recalculadas en la copia: ${rehashCopia.reemplazos} en ${rehashCopia.archivos} archivos`);
// proof-pack lee datos que viven en el archivo de release: se enlazan temporalmente en la copia y se
// quitan al terminar (el archivo de release se borra después).
const enlaces = [], dirsCreados = [];
const enlazar = (src, dst) => {
	for (const n of readdirSync(src)) {
		const s = join(src, n), d = join(dst, n);
		if (statSync(s).isDirectory()) {
			if (!existsSync(d)) { mkdirSync(d); dirsCreados.push(d); }
			enlazar(s, d);
		} else if (!existsSync(d)) { linkSync(s, d); enlaces.push(d); }
	}
};
if (existsSync(STAGE_ARCH)) enlazar(STAGE_ARCH, DEST);
// proof.json se arma desde archivos redactados: se regenera para que vuelva a cuadrar con sus fuentes.
const proofScript = join(DEST, "rastro-app", "scripts", "proof-pack.mjs");
if (existsSync(proofScript)) {
	const pr = spawnSync(process.execPath, [join("rastro-app", "scripts", "proof-pack.mjs")], { cwd: DEST, encoding: "utf8" });
	if (pr.status !== 0) throw new Error(`proof-pack falló: ${pr.stderr?.trim() || pr.status}`);
	console.log(`proof.json regenerado · ${pr.stdout?.trim()}`);
}
for (const f of enlaces) rmSync(f, { force: true });
for (const d of dirsCreados.reverse()) { try { rmdirSync(d); } catch {} }
rmSync(STAGE_ARCH, { recursive: true, force: true });

// ───────────────────────── 5. repo git nuevo ─────────────────────────
if (NO_COMMIT) { console.log("--no-commit: terminado sin git."); process.exit(0); }
rmSync(join(DEST, ".git"), { recursive: true, force: true });
const g = (...a) => git(DEST, ...a);
g("init", "-b", "main");
g("config", "user.name", AUTHOR_NAME);
g("config", "user.email", AUTHOR_EMAIL);
g("config", "core.autocrlf", "false");
g("config", "core.longpaths", "true");
g("config", "core.safecrlf", "false");
mkdirSync(join(DEST, ".git", "info"), { recursive: true });
writeFileSync(join(DEST, ".git", "info", "exclude"), ".work/\n");
console.log("git add (tarda unos minutos)…");
g("add", "-A");
const msg = [
	"Initial commit: Rastro (clean export for #BuiltWithSavant)",
	"",
	`Clean copy generated by scripts/exportar-limpio.mjs from an internal snapshot (${COMMIT_CORTO}).`,
	"No history is carried over. MIT license; see THIRD_PARTY.md for data and asset terms.",
	"",
	MENSAJE_COMMIT_EXTRA,
	"",
].join("\n");
writeFileSync(join(WORK, "commit-msg.txt"), msg);
g("commit", "-F", join(WORK, "commit-msg.txt"));
const remotos = g("remote").trim();
console.log(`commit inicial: ${g("rev-parse", "--short", "HEAD").trim()} · remotos: ${remotos || "(ninguno)"}`);
console.log(`archivos versionados: ${g("ls-files").split("\n").length - 1}`);
console.log(`árbol (tree): ${g("rev-parse", "HEAD^{tree}").trim()}${archiveSha ? " · archivo de release sha256 " + archiveSha : ""}`);
