// P1 ronda 3 · Verificación de la cadena de datos de país (para T07): calibración → tabla → publicación oficial. Sin red.
// A. Cada sha256 de fuentes_sha256 en las tres calibraciones contra la tabla de datos/mexico/tablas (tal cual, y con CRLF).
// B. Cada calibración regenerada desde las tablas (en una copia temporal fuera del repo) = la del repo, campo por campo.
// C. Cifras oficiales: la comprobación escrita en *_origen.txt contra la cifra publicada (comunicado o boletín).
// D. Si existe rastro-app/runs/_country/**/population.json (T07, rama c/t07 o worktree contest-t07), cada fila → tabla.
// Uso: node mins/mejoras/03-verificacion-t07/run.mjs [--t07 <raíz del worktree de T07>] → resultados.json, tabla.md
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const CAL = ["calibracion.json", "calibracion-1.0.json", "calibracion-1.1.json"], DIRC = "mins/datos-pais/mx-inegi-2024/", TAB = "datos/mexico/tablas/";
const res = { A: [], B: [], C: [], D: null };
// A
for (const c of CAL) {
	const fs = JSON.parse(readFileSync(join(RAIZ, DIRC, c), "utf8")).fuentes_sha256 ?? {};
	for (const [f, h] of Object.entries(fs)) {
		const p = join(RAIZ, TAB, f); if (!existsSync(p)) { res.A.push({ calibracion: c, tabla: f, estado: "falta la tabla" }); continue; }
		const b = readFileSync(p), lf = Buffer.from(b.toString("utf8").replace(/\r\n/g, "\n")), crlf = Buffer.from(lf.toString("utf8").replace(/\n/g, "\r\n"));
		res.A.push({ calibracion: c, tabla: f, estado: sha(b) === h ? "igual" : sha(crlf) === h ? "igual solo con CRLF" : sha(lf) === h ? "igual solo con LF" : "DISTINTO" });
	}
}
// B: regenerar en una copia de HEAD (git archive), sin tocar el worktree
const tmp = mkdtempSync(join(tmpdir(), "p1-regen-"));
try {
	const tar = join(tmp, "h.tar");
	execFileSync("git", ["archive", "--format=tar", "-o", tar, "HEAD", "datos/mexico/tablas", "mins/scripts", DIRC.slice(0, -1), "mins/config.json", "mins/reglas-0.2.json", "rastro-app/evidence/campaign/configuration.json"], { cwd: RAIZ });
	execFileSync("tar", ["-xf", tar, "-C", tmp]);
	for (const [s, c] of [["calibracion-mx.mjs", CAL[0]], ["calibracion-mx-10.mjs", CAL[1]], ["calibracion-mx-11.mjs", CAL[2]]]) {
		execFileSync(process.execPath, ["mins/scripts/" + s], { cwd: tmp, stdio: "pipe" });
		const a = JSON.parse(readFileSync(join(RAIZ, DIRC, c), "utf8")), b = JSON.parse(readFileSync(join(tmp, DIRC, c), "utf8"));
		const dif = []; (function d(x, y, p) { if (x && y && typeof x === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) d(x[k], y[k], p + "." + k); } else if (x !== y && !(typeof x === "number" && Math.abs(x - y) < 1e-9)) dif.push(p); })(a, b, "");
		const fuera = dif.filter((p) => !p.startsWith(".fuentes_sha256."));
		res.B.push({ calibracion: c, script: s, campos_distintos: dif.length, fuera_de_fuentes_sha256: fuera.length, ejemplo: fuera.slice(0, 5) });
	}
} finally { rmSync(tmp, { recursive: true, force: true }); }
// C: comprobaciones contra publicaciones (texto de *_origen.txt; las cifras publicadas las leyó P1 en el PDF o la página, ver tabla.md)
const orig = (f) => readFileSync(join(RAIZ, TAB, f), "utf8");
const num = (t, re) => { const m = t.match(re); return m ? Number(m[1].replace(/,/g, "")) : null; };
const C = [
	["ENIGH 2024", "ingreso corriente medio trimestral por hogar", num(orig("enigh2024_origen.txt"), /ingreso corriente medio trimestral nacional (\d+)/), 77864, "INEGI comunicado 112/25, 30-jul-2025 (datos/mexico/originales/inegi-enigh2024-comunicado-112-25.pdf)", 5],
	["ENIGH 2024", "pobreza por ingreso, % personas", num(orig("enigh2024_origen.txt"), /linea de pobreza por ingreso ([\d.]+)/), 35.4, "INEGI comunicado 118/25 (pobreza multidimensional 2024)", 1.5],
	["ENOE 3T-2026", "trabajadores por cuenta propia, % ocupados", num(orig("enoe2026t3_origen.txt"), /'por_su_cuenta': ([\d.]+)/), 22.2, "INEGI boletín 703/26 (ENOE 3T-2026), citado en INFORME-1.0 §1", 0.15],
	["ENVIPE 2025", "inseguro en su entidad, % 18+", num(orig("envipe2026_origen.txt"), /Comprobación 2025: inseguro en su estado ([\d.]+)/), 75.6, "INEGI boletín 33/25 (ENVIPE 2025)", 0.15],
	["ENDUTIH 2024", "usuarios de internet 6+, %", num(orig("endutih2024_origen.txt"), /\(cuestionario de usuario elegido\) ([\d.]+)/), 83.1, "INEGI comunicado 57/25, 6-may-2025 (datos/mexico/originales/inegi-endutih2024-comunicado-57-25.pdf)", 0.15],
	["Censo 2020", "población total", num(orig("censo2020_origen.txt"), /poblacion_nacional=(\d+)/), 126014024, "INEGI, Censo de Población y Vivienda 2020, resultados (126,014,024)", 0],
];
// Cifras publicadas leídas por P1 el 13-dic-2026 (PDF guardado en git o página del INEGI); el valor del repo sale de la tabla.
const tab = (f) => readFileSync(join(RAIZ, TAB, f), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
const fila = (f, k) => tab(f).find((r) => r[0] === k);
const ent = (k) => Number(tab("envipe2026_inseguridad_por_entidad.csv").find((r) => r[0] === k)[3]);
const dn = (k) => Number(tab("enigh2024_deciles_dentro_de_lugar.csv").find((r) => r[0] === "nacional" && r[1] === k)[3]);
const ih = (k) => Number(fila("enigh2024_ingreso_hogar_por_lugar.csv", k)[5]);
C.push(
	["ENIGH 2024", "ingreso corriente promedio mensual por hogar", ih("ingreso_corriente_mes_media"), 25955, "comunicado 112/25 p. 1 (originales/inegi-enigh2024-comunicado-112-25.pdf)", 1],
	["ENIGH 2024", "gasto corriente monetario mensual por hogar", ih("gasto_monetario_mes_media"), 15891, "comunicado 112/25 p. 1", 1],
	["ENIGH 2024", "ingreso por trabajo, % del corriente", ih("pct_ingreso_trabajo"), 65.6, "comunicado 112/25 p. 2", 0.06],
	["ENIGH 2024", "transferencias, % del corriente", ih("pct_ingreso_transferencias"), 17.7, "comunicado 112/25 p. 2", 0.06],
	["ENIGH 2024", "alquiler imputado, % del corriente", ih("pct_ingreso_alquiler_imputado"), 11.6, "comunicado 112/25 p. 2", 0.06],
	["ENIGH 2024", "renta de la propiedad, % del corriente", ih("pct_ingreso_rentas_propiedad"), 4.9, "comunicado 112/25 p. 2", 0.06],
	["ENIGH 2024", "decil I, ingreso mensual", dn("1"), 5598, "comunicado 112/25 p. 3", 1],
	["ENIGH 2024", "decil X, ingreso mensual", dn("10"), 78698, "comunicado 112/25 p. 3", 1],
	["ENIGH 2024", "parte del decil X en el ingreso, %", ih("pct_ingreso_top10_hogares"), 30.3, "comunicado 112/25 p. 3, gráfica 1", 0.06],
	["ENIGH 2024", "CDMX, ingreso corriente mensual por hogar", Number(fila("enigh2024_ingreso_hogar_por_lugar.csv", "ingreso_corriente_mes_media")[1]), 36895, "comunicado 112/25 p. 4", 1],
	["ENIGH 2024", "CDMX, gasto monetario mensual por hogar", Number(fila("enigh2024_ingreso_hogar_por_lugar.csv", "gasto_monetario_mes_media")[1]), 22128, "comunicado 112/25 p. 6", 1],
	["ENVIPE 2026", "Coahuila, inseguro en su entidad, %", ent("05"), 27.8, "https://www.unotv.com/nacional/estados-mayor-menor-percepcion-inseguridad-mexico-envipe-2026 (cita INEGI ENVIPE2026_CP.pdf)", 0.05],
	["ENVIPE 2026", "Estado de México, inseguro en su entidad, %", ent("15"), 90.0, "misma fuente", 0.05],
	["ENVIPE 2026", "nacional, inseguro en su entidad, %", num(orig("envipe2026_origen.txt"), /'ins_estado': ([\d.]+)/), 74.0, "https://inegi.org.mx/contenidos/saladeprensa/boletines/2026/envipe/ENVIPE2026_CP.pdf", 0.05],
	["ENOE 3T-2026", "ocupados", num(orig("enoe2026t3_origen.txt"), /ocupados (\d+)/), 60162442, "https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/enoe/enoe2026_11.pdf (boletín 703/26, cuadro 2)", 0],
	["ENOE 3T-2026", "sin remuneración, % ocupados", num(orig("enoe2026t3_origen.txt"), /'sin_pago': ([\d.]+)/), 3.2, "boletín 703/26 p. 5", 0.05],
);
for (const [fuente, cifra, repo, oficial, publicacion, tol] of C) res.C.push({ fuente, cifra, repo, oficial, publicacion, diferencia: repo === null ? null : Math.round(1000 * (repo - oficial)) / 1000, dentro: repo !== null && Math.abs(repo - oficial) <= tol });
// D: population.json de T07, si existe
const i = process.argv.indexOf("--t07"), T07 = i > 0 ? process.argv[i + 1] : join(RAIZ, "../contest-t07");
// El worktree se guarda relativo al repo (la ruta de la máquina no va a los resultados).
const WORKTREE = relative(RAIZ, T07).replaceAll("\\", "/") || ".";
const dirP = join(T07, "rastro-app/runs/_country");
if (existsSync(dirP)) {
	const files = []; (function w(d) { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? w(join(d, e.name)) : e.name === "population.json" && files.push(join(d, e.name)); })(dirP);
	res.D = { worktree: WORKTREE, archivos: files.map((f) => f.slice(T07.length + 1)) };
} else res.D = { worktree: WORKTREE, archivos: [], nota: "T07 todavía no tiene population.json (rama c/t07 = contest 07ad8f77, sin commits). La sección D corre sola cuando exista." };
writeFileSync(join(AQUI, "resultados.json"), JSON.stringify(res, null, 1) + "\n");
const cuenta = (e) => res.A.filter((a) => a.estado === e).length;
const L = ["# 03 · Country-data chain verification (for T07) · generated by run.mjs", "",
	`## A. Registered source sha256 vs the table in git (${res.A.length} entries in 3 calibration files)`, "",
	`Equal as stored: **${cuenta("igual")}** · equal only after converting the table to CRLF: **${cuenta("igual solo con CRLF")}** · different: **${cuenta("DISTINTO")}** · missing table: ${cuenta("falta la tabla")}.`, "",
	"| Calibration | Table | Status |", "|---|---|---|", ...res.A.map((a) => `| ${a.calibracion} | ${a.tabla} | ${a.estado} |`), "",
	"## B. Calibration rebuilt from the tables (no network, temp copy of HEAD)", "", "| Calibration | Script | Fields that differ | Outside `fuentes_sha256` |", "|---|---|---:|---:|",
	...res.B.map((b) => `| ${b.calibracion} | ${b.script} | ${b.campos_distintos} | ${b.fuera_de_fuentes_sha256} |`), "",
	"## C. Repo check figure vs official publication", "", "| Source | Figure | Repo | Official | Difference | Within | Publication |", "|---|---|---:|---:|---:|---|---|",
	...res.C.map((c) => `| ${c.fuente} | ${c.cifra} | ${c.repo} | ${c.oficial} | ${c.diferencia} | ${c.dentro ? "yes" : "**no**"} | ${c.publicacion} |`), "",
	"## D. T07 population.json", "", res.D.archivos.length ? res.D.archivos.map((f) => "- " + f).join("\n") : res.D.nota, ""];
writeFileSync(join(AQUI, "tabla.md"), L.join("\n"));
console.log(L.join("\n"));