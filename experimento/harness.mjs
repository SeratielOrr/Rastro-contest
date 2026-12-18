// Harness del experimento 235 (protocolo 235-v2). Un solo ejecutor con etapas fijas.
// Uso:  node experimento/harness.mjs              ejecuta o reanuda desde la primera etapa incompleta
//       node experimento/harness.mjs --sin-red    solo etapas locales sobre lo guardado (reproduce numeros.json, tablas.md y resumen.html)
//       node experimento/harness.mjs --desde <id> repite desde esa etapa (la caché por huella evita repetir llamadas ya hechas)
// Fuente única de condiciones, prompts, parámetros y métricas: experimento/protocolo.json. Cuentas y límite: experimento/config.json.
// Estado: experimento/estado-harness.json. Registro: experimento/harness.log. Se detiene al llegar a config.limite.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const base = dirname(fileURLToPath(import.meta.url));
const raiz = join(base, "..");
const config = JSON.parse(readFileSync(join(base, "config.json"), "utf8"));
const LIMITE = Date.parse(config.limite);
if (!Number.isFinite(LIMITE)) throw Error("config.limite inválido");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const ETAPAS = [
	{ id: "muestra", red: false, cmd: ["node", "experimento/scripts/muestra.mjs"], salida: ["muestra.json", "mensajes.json"] },
	{ id: "ensayo", red: true, cmd: ["node", "experimento/scripts/correr.mjs", "ensayo"], salida: ["ensayo.json"], saltar_si: () => existsSync(join(base, "ensayo.json")) && JSON.parse(readFileSync(join(base, "ensayo.json"), "utf8")).pasa === true },
	{ id: "red", red: true, cmd: ["node", "experimento/scripts/correr.mjs", "red"], nota: "A, B, C, D-decisión y E en una sola cola mezclada; después D-razón" },
	{ id: "canonico", red: false, cmd: ["node", "experimento/scripts/canonico.mjs"], salida: ["registros.jsonl", "llamadas.jsonl"] },
	{ id: "analisis", red: false, cmd: ["python", "-I", "experimento/scripts/analizar.py"], salida: ["numeros.json"] },
	{ id: "lectura_ciegas", red: true, cmd: ["node", "experimento/scripts/lectura-ciegas.mjs"], salida: ["ciegas/respuesta.json"] },
	{ id: "resumen", red: false, cmd: ["node", "experimento/scripts/resumen.mjs"], salida: ["resumen.html", "tablas.md"] },
];
const huellaConfig = sha(readFileSync(join(base, "config.json")) + "|" + readFileSync(join(base, "protocolo.json")));
const pEstado = join(base, "estado-harness.json");
const estado = existsSync(pEstado) ? JSON.parse(readFileSync(pEstado, "utf8")) : { etapas: {} };
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); appendFileSync(join(base, "harness.log"), l + "\n"); };
const args = process.argv.slice(2);
const sinRed = args.includes("--sin-red");
const desde = args.includes("--desde") ? args[args.indexOf("--desde") + 1] : null;
if (estado.config !== huellaConfig) { if (estado.config) log("config.json o protocolo.json cambiaron: se revisan todas las etapas"); estado.etapas = {}; }
estado.config = huellaConfig;
if (desde) { let b = false; for (const e of ETAPAS) { if (e.id === desde) b = true; if (b) delete estado.etapas[e.id]; } }
for (const e of ETAPAS) {
	const pasado = Date.now() >= LIMITE;
	if (e.red && (sinRed || pasado)) { log(`omitida (${sinRed ? "sin red" : "límite alcanzado"}): ${e.id}`); continue; }
	if (!sinRed && estado.etapas[e.id]?.ok) { log(`completa, se salta: ${e.id}`); continue; }
	if (e.saltar_si?.()) { log(`ya resuelta, se salta: ${e.id}`); estado.etapas[e.id] = { ok: true, nota: "resuelta antes" }; continue; }
	log(`inicia: ${e.id}`);
	const t0 = Date.now();
	const r = spawnSync(e.cmd[0], e.cmd.slice(1), { cwd: raiz, stdio: "inherit", windowsHide: true });
	const ok = r.status === 0 && (e.salida ?? []).every((f) => existsSync(join(base, f)));
	estado.etapas[e.id] = { ok, exit: r.status, segundos: Math.round((Date.now() - t0) / 1000), fin: new Date().toISOString() };
	writeFileSync(pEstado, JSON.stringify(estado, null, 2) + "\n");
	log(`${ok ? "completa" : "FALLÓ"}: ${e.id} (${estado.etapas[e.id].segundos} s)`);
	if (!ok) { log("se detiene; vuelve a ejecutar el harness para reanudar desde esta etapa"); process.exit(1); }
}
log("harness terminado");
