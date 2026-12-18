// T03 · Sonda de escala (corrida R2). Construye el mundo y las capas de Mins con N personas, sin red, en una raíz aislada
// (copias byte a byte de los scripts de mins/ y de rastro-app/src; solo cambia la configuración de campaña escalada).
// No edita ningún archivo existente. Mide por etapa: tiempo, memoria pico (maxRSS del sistema = PeakWorkingSet en Windows),
// bytes y sha256 de cada archivo, y las pruebas de país (medir-07, medir-10, medir-11).
// Uso: node mins/escala/probe.mjs --n 10000 [--reglas 1.1] [--sin-tope] [--max-old <MB>] [--etiqueta x] [--sin-medir]
//   → mins/escala/salidas/n<N>[-etiqueta]/  (fuera de git) y mins/escala/medidas/n<N>[-etiqueta].json (resumen chico)
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, existsSync, linkSync, mkdirSync, openSync, readFileSync, readSync, closeSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createInterface } from "node:readline";
import { createReadStream } from "node:fs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = join(AQUI, "..", "..");
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const N = Number(arg("--n", 10000)), V = arg("--reglas", "1.1"), SIN_TOPE = process.argv.includes("--sin-tope"), MAXOLD = arg("--max-old", null);
const FLUJO = process.argv.includes("--flujo");
const ETQ = arg("--etiqueta", [SIN_TOPE ? "sin-tope" : null, FLUJO ? "flujo" : null].filter(Boolean).join("-") || null), MEDIR = !process.argv.includes("--sin-medir");
if (!Number.isInteger(N) || N < 100) throw Error("--n inválido");
const NOMBRE = `n${N}${ETQ ? "-" + ETQ : ""}`;
const BASE = join(AQUI, "salidas", NOMBRE), RAIZ = join(BASE, "raiz");
const log = (m) => console.log(`[escala ${NOMBRE}] ${m}`);

// Hash por bloques: sirve para archivos de cualquier tamaño.
function sha256Archivo(p) {
	const h = createHash("sha256"), fd = openSync(p, "r"), b = Buffer.alloc(1 << 22);
	try { let n; while ((n = readSync(fd, b, 0, b.length, null)) > 0) h.update(b.subarray(0, n)); } finally { closeSync(fd); }
	return h.digest("hex");
}
const enlazar = (a, b) => { mkdirSync(dirname(b), { recursive: true }); try { linkSync(a, b); } catch { copyFileSync(a, b); } };

// 1. Raíz aislada
rmSync(BASE, { recursive: true, force: true });
mkdirSync(RAIZ, { recursive: true });
const copiarDir = (rel, filtro = () => true) => cpSync(join(REPO, rel), join(RAIZ, rel), { recursive: true, filter: (s) => !s.includes("__pycache__") && filtro(s) });
copiarDir("rastro-app/src");
enlazar(join(REPO, "rastro-app/package.json"), join(RAIZ, "rastro-app/package.json"));
copiarDir("mins/scripts");
for (const d of ["mins/datos-pais", "mins/referencias", "mins/propuestas", "mins/esquemas", "mins/mejoras"]) if (existsSync(join(REPO, d))) copiarDir(d);
for (const f of readdirSync(join(REPO, "mins"))) if (f.endsWith(".json")) enlazar(join(REPO, "mins", f), join(RAIZ, "mins", f));
copiarDir("experimento/scripts");
for (const f of readdirSync(join(REPO, "experimento"))) if (f.endsWith(".json")) enlazar(join(REPO, "experimento", f), join(RAIZ, "experimento", f));
// Corridas anteriores de 10,000 que medir-07/10/11 leen para comparar «antes y después» (solo lectura).
const PREVIAS = { "0.6": ["genotipos", "hogares", "fenotipos"], "0.9": ["genotipos", "fenotipos", "hogares", "grupos"], "1.0": ["genotipos", "fenotipos", "hogares", "grupos", "conexiones", "trabajo"] };
// Las corridas previas viven en el archivo de datos data-v1: sin él, decirlo y parar.
for (const v of Object.keys(PREVIAS)) if (!existsSync(join(REPO, `mins/corridas-${v}/bolsillo-10000/genotipos.jsonl`))) {
	console.error(`Falta mins/corridas-${v}/bolsillo-10000/genotipos.jsonl.\nEs del archivo de datos data-v1, que no viaja en git: descarga rastro-mins-archive.tar.gz del release, ponlo en release/ y corre node scripts/fetch-archive.mjs (ver release/ARCHIVE.md).`);
	process.exit(2);
}
for (const [v, fs] of Object.entries(PREVIAS)) for (const f of fs) enlazar(join(REPO, `mins/corridas-${v}/bolsillo-10000/${f}.jsonl`), join(RAIZ, `mins/corridas-${v}/bolsillo-10000/${f}.jsonl`));

// 2. Entradas escaladas: campaña (conteos × N/10,000) y casos (a otra escala solo «todos»: la muestra de 100 tiene ids del mundo de 10,000).
const cfg = JSON.parse(readFileSync(join(REPO, "mins/config.json"), "utf8"));
const rutaCamp = cfg.campana, camp0 = readFileSync(join(REPO, rutaCamp), "utf8"), camp = JSON.parse(camp0);
const total0 = camp.segments.reduce((n, s) => n + s.count, 0);
if (N === total0) enlazar(join(REPO, rutaCamp), join(RAIZ, rutaCamp));
else {
	const k = N / total0;
	camp.segments = camp.segments.map((s) => ({ ...s, count: Math.round(s.count * k), direct: Math.round(s.direct * k) }));
	const suma = camp.segments.reduce((n, s) => n + s.count, 0);
	if (suma !== N) throw Error(`los segmentos escalados suman ${suma}, no ${N}`);
	mkdirSync(dirname(join(RAIZ, rutaCamp)), { recursive: true });
	writeFileSync(join(RAIZ, rutaCamp), JSON.stringify(camp, null, "\t") + "\n");
	rmSync(join(RAIZ, "mins/config.json"));
	writeFileSync(join(RAIZ, "mins/config.json"), JSON.stringify({ ...cfg, casos: cfg.casos.filter((c) => c.seleccion === "todos") }, null, 1) + "\n");
	// estado.mjs lee muestra-100/genotipos.jsonl al importarse; medir-07 solo usa mensaje(), que no lo toca. Vacío a otra escala.
	mkdirSync(join(RAIZ, `mins/corridas-${V}/muestra-100`), { recursive: true });
	writeFileSync(join(RAIZ, `mins/corridas-${V}/muestra-100/genotipos.jsonl`), "");
}
// 3. --sin-tope: prototipo que quita las dos barreras de makeWorld solo en la copia aislada (no es el producto).
if (SIN_TOPE) {
	const g = join(RAIZ, "rastro-app/src/world/generator.ts"), t = readFileSync(g, "utf8");
	if (!t.includes("spec.population > 100000")) throw Error("no encontré el tope en generator.ts");
	// A 1 M el spread de data.direct.push(...direct) (600,000 argumentos) desborda la pila: se cambia por un bucle, mismo orden.
	if (!t.includes("data.direct.push(...direct);")) throw Error("no encontré data.direct.push(...direct) en generator.ts");
	writeFileSync(g, t.replace("spec.population > 100000", "spec.population > 100000000").replace("data.direct.push(...direct);", "for (const d of direct) data.direct.push(d);"));
	// A 1 M, hashWorld arma un solo string con todo el mundo y pasa el límite de V8 (snapshot.ts:53): se hashea por partes (mismo sha256, ver hash-por-partes.mjs).
	const sp = join(RAIZ, "rastro-app/src/world/snapshot.ts"), st = readFileSync(sp, "utf8"), viejo = "export function hashWorld(world: Frozen<WorldData>): string {";
	if (!st.includes(viejo)) throw Error("no encontré hashWorld en snapshot.ts");
	copyFileSync(join(AQUI, "hash-por-partes.mjs"), join(RAIZ, "rastro-app/src/world/hash-por-partes.mjs"));
	writeFileSync(sp, 'import { hashPorPartes } from "./hash-por-partes.mjs";\n' + st.replace(viejo, "export function hashWorld(world: Frozen<WorldData>): string {\n\treturn hashPorPartes(world, canonicalJSON);\n}\nexport function hashWorldOriginal(world: Frozen<WorldData>): string {"));
}

// 3b. --flujo: prototipo (propuesta) de leerJSONL/escribirJSONL por líneas, sin un string con todo el archivo (límite de V8 ~512 MB).
// Mismos bytes en disco: cada fila es JSON.stringify(f) + "\n", igual que join("\n") + "\n".
if (FLUJO) {
	const cp = join(RAIZ, "mins/scripts/comun.mjs"), ct = readFileSync(cp, "utf8");
	const L0 = 'export const leerJSONL = (p) => readFileSync(join(RAIZ, p), "utf8").split("\\n").filter(Boolean).map((l) => JSON.parse(l));';
	const E0 = 'export const escribirJSONL = (p, filas) => escribir(p, filas.map((f) => JSON.stringify(f)).join("\\n") + "\\n");';
	if (!ct.includes(L0) || !ct.includes(E0)) throw Error("no encontré leerJSONL/escribirJSONL en comun.mjs");
	const L1 = 'export const leerJSONL = (p) => { const b = readFileSync(join(RAIZ, p)), out = []; let i = 0; while (i < b.length) { let j = b.indexOf(10, i); if (j < 0) j = b.length; if (j > i) out.push(JSON.parse(b.toString("utf8", i, j))); i = j + 1; } return out; };';
	const E1 = 'export const escribirJSONL = (p, filas) => { const abs = join(RAIZ, p); mkdirSync(dirname(abs), { recursive: true }); const fd = openSync(abs, "w"); let buf = []; let n = 0; for (const f of filas) { const s = JSON.stringify(f) + "\\n"; buf.push(s); n += s.length; if (n > 1 << 24) { writeSync(fd, buf.join("")); buf = []; n = 0; } } if (buf.length) writeSync(fd, buf.join("")); closeSync(fd); return abs; };';
	writeFileSync(cp, ct.replace(L0, L1).replace(E0, E1).replace('import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";', 'import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync, writeSync } from "node:fs";'));
	if (!readFileSync(cp, "utf8").includes("writeSync }")) throw Error("no pude cambiar el import de comun.mjs");
}

// 4. Etapas (mismo orden que produjo mins/corridas-1.1: mundo → genotipo → hogares → fenotipo → grupos → zona → trabajo), luego las pruebas de país.
const CONSTRUIR = [
	["mundo", "mins/scripts/mundo.mjs"], ["genotipo", "mins/scripts/genotipo.mjs"], ["hogares", "mins/scripts/hogares.mjs"],
	["fenotipo", "mins/scripts/fenotipo-hogar.mjs"], ["grupos", "mins/scripts/grupos.mjs"], ["zona", "mins/scripts/zona.mjs"], ["trabajo", "mins/scripts/trabajo.mjs"],
];
const PRUEBAS = MEDIR ? [["medir-07", "mins/scripts/medir-07.mjs"], ["medir-10", "mins/scripts/medir-10.mjs"], ["medir-11", "mins/scripts/medir-11.mjs"]] : [];
const medidor = pathToFileURL(join(AQUI, "medidor.mjs")).href;
const etapas = [];
let fallo = null;
// Las rutas del worktree temporal no van a las medidas: se guardan relativas al repo.
const limpiar = (s) => String(s ?? "").replaceAll("file:///" + RAIZ.replaceAll("\\", "/") + "/", "").replaceAll(RAIZ.replaceAll("\\", "/") + "/", "").replaceAll(RAIZ + "\\", "").replaceAll(RAIZ, "");
const t00 = Date.now();
for (const [id, script] of [...CONSTRUIR, ...PRUEBAS]) {
	const esPrueba = id.startsWith("medir");
	if (fallo && !esPrueba) break;
	if (fallo && esPrueba) { etapas.push({ id, omitida: "falló la construcción" }); continue; }
	const salidaMed = join(BASE, `medidor-${id}.json`);
	const args = [...(MAXOLD ? [`--max-old-space-size=${MAXOLD}`] : []), "--import", medidor, script];
	log(`inicia ${id}`);
	const t0 = process.hrtime.bigint();
	const r = spawnSync(process.execPath, args, { cwd: RAIZ, env: { ...process.env, MINS_REGLAS: V, ESCALA_MEDIDOR: salidaMed }, encoding: "utf8", maxBuffer: 1 << 28, windowsHide: true });
	const s = Number(process.hrtime.bigint() - t0) / 1e9;
	const med = existsSync(salidaMed) ? JSON.parse(readFileSync(salidaMed, "utf8")) : null;
	const cola = (x) => limpiar((x ?? "").trim().split("\n").slice(-6).join("\n"));
	const e = { id, comando: `MINS_REGLAS=${V} node ${args.map((a) => (a === medidor ? "mins/escala/medidor.mjs" : a)).join(" ")}`, segundos: Math.round(s * 10) / 10, salida: r.status, senal: r.signal ?? null,
		memoria_pico_MB: med ? Math.round(med.maxRSS_kB / 1024) : null, heap_final_MB: med ? Math.round(med.heapUsed / 2 ** 20) : null, stdout: cola(r.stdout), stderr: cola(r.stderr) };
	etapas.push(e);
	log(`${id}: ${e.salida === 0 ? "ok" : "salida " + e.salida} en ${e.segundos} s, pico ${e.memoria_pico_MB} MB`);
	if (!esPrueba && r.status !== 0) fallo = { etapa: id, salida: r.status, error: cola(r.stderr) || cola(r.stdout) };
}

// 5. Archivos: bytes y sha256
const DIRC = join(RAIZ, `mins/corridas-${V}`), archivos = [];
const recorrer = (d) => { if (!existsSync(d)) return; for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) recorrer(p); else archivos.push({ archivo: relative(DIRC, p).replaceAll("\\", "/"), bytes: statSync(p).size, sha256: sha256Archivo(p) }); } };
recorrer(DIRC);
archivos.sort((a, b) => (a.archivo < b.archivo ? -1 : 1));

// 6. Pruebas de país: resultado de cada prueba (la prueba 0 de medir-10/11 compara con la corrida de 10,000 y a otra escala falla por construcción).
const pruebas = {};
for (const m of ["medir-07", "medir-10", "medir-11"]) { const p = join(DIRC, `${m}.json`); if (existsSync(p)) pruebas[m] = JSON.parse(readFileSync(p, "utf8")).pruebas.map((x) => ({ nombre: x.nombre, pasa: x.pasa, detalle: String(x.detalle).slice(0, 300) })); }

// 7. Celdas raras (se leen por líneas: sirve con archivos de cualquier tamaño).
async function* lineas(p) { const rl = createInterface({ input: createReadStream(p, { encoding: "utf8" }), crlfDelay: Infinity }); for await (const l of rl) if (l) yield JSON.parse(l); }
let raras = null;
const pT = join(DIRC, "bolsillo-10000/trabajo.jsonl"), pZ = join(DIRC, "bolsillo-10000/zona.jsonl");
if (existsSync(pT) && existsSync(pZ)) {
	const zona = new Map(); for await (const z of lineas(pZ)) zona.set(z.id, { zona: z.zona, raro: z.raro });
	const c = { oficio: {}, oficio_lugar: {}, oficio_lugar_zona: {}, estado: {}, estado_lugar: {}, sector_lugar: {} };
	let maestros = 0, farmacia = 0, medicos = 0, n = 0, ricoBaja = 0, pobreAlta = 0;
	const sum = (o, k) => (o[k] = (o[k] ?? 0) + 1);
	for await (const t of lineas(pT)) {
		n++; const z = zona.get(t.id);
		if (z?.raro === "rico_en_zona_baja") ricoBaja++; if (z?.raro === "pobre_en_zona_alta") pobreAlta++;
		if (t.oficio) { sum(c.oficio, t.oficio); sum(c.oficio_lugar, t.oficio + "|" + t.lugar); sum(c.oficio_lugar_zona, t.oficio + "|" + t.lugar + "|" + z?.zona); if (t.oficio.startsWith("23") && t.posicion !== "sin_pago") maestros++; if (["241", "242", "243"].includes(t.oficio)) medicos++; }
		if (t.comercio === "farmacia") farmacia++;
		sum(c.estado, t.entidad); sum(c.estado_lugar, t.entidad + "|" + t.lugar); if (t.sector) sum(c.sector_lugar, t.sector + "|" + t.lugar);
	}
	const cuenta = (o) => ({ celdas: Object.keys(o).length, con_n_30: Object.values(o).filter((v) => v >= 30).length, con_n_100: Object.values(o).filter((v) => v >= 100).length });
	raras = { mins: n, maestros, medicos, en_farmacia: farmacia, mins_rico_en_zona_baja: ricoBaja, mins_pobre_en_zona_alta: pobreAlta, celdas: Object.fromEntries(Object.entries(c).map(([k, o]) => [k, cuenta(o)])) };
}

// 8. Comparación con la corrida guardada en el repo (solo a 10,000)
let igualRepo = null;
if (N === total0 && !SIN_TOPE) {
	igualRepo = archivos.filter((a) => a.archivo.endsWith(".jsonl")).map((a) => { const p = join(REPO, `mins/corridas-${V}`, a.archivo); return { archivo: a.archivo, en_repo: existsSync(p), igual: existsSync(p) ? sha256Archivo(p) === a.sha256 : null }; });
}
const bytesMundo = archivos.filter((a) => a.archivo.endsWith(".jsonl")).reduce((n, a) => n + a.bytes, 0);
const res = { n: N, reglas: V, sin_tope: SIN_TOPE, max_old_space_MB: MAXOLD ? Number(MAXOLD) : null, node: process.version, comando: `node mins/escala/probe.mjs ${process.argv.slice(2).join(" ")}`,
	segundos_total: Math.round((Date.now() - t00) / 100) / 10, segundos_construccion: Math.round(etapas.filter((e) => !e.id.startsWith("medir")).reduce((n, e) => n + (e.segundos ?? 0), 0) * 10) / 10,
	memoria_pico_MB: Math.max(0, ...etapas.filter((e) => !e.id.startsWith("medir")).map((e) => e.memoria_pico_MB ?? 0)), fallo, etapas, bytes_jsonl: bytesMundo, archivos, pruebas, celdas_raras: raras, igual_al_repo: igualRepo };
writeFileSync(join(BASE, "resultado.json"), JSON.stringify(res, null, 1) + "\n");
mkdirSync(join(AQUI, "medidas"), { recursive: true });
const corto = { ...res, archivos: res.archivos.map(({ archivo, bytes, sha256 }) => ({ archivo, bytes, sha256 })), etapas: res.etapas.map(({ stdout, ...e }) => ({ ...e, stdout: limpiar((stdout ?? "").slice(0, 400)), stderr: limpiar((e.stderr ?? "").slice(0, 600)) })) };
writeFileSync(join(AQUI, "medidas", `${NOMBRE}.json`), JSON.stringify(corto, null, 1) + "\n");
log(`terminado en ${res.segundos_total} s; ${fallo ? "FALLÓ en " + fallo.etapa : "construcción completa"}; ${archivos.length} archivos, ${Math.round(bytesMundo / 2 ** 20)} MB jsonl`);
if (igualRepo) log(`igual al repo: ${igualRepo.filter((x) => x.igual).length} de ${igualRepo.filter((x) => x.en_repo).length} archivos .jsonl presentes en el repo`);
process.exitCode = fallo ? 2 : 0;