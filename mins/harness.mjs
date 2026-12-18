// Harness de mins/ (plan 236, fase 1). Etapas fijas: mundo → genotipo → fenotipo → sensibilidad.
// Uso:  node mins/harness.mjs              ejecuta o reanuda desde la primera etapa incompleta
//       node mins/harness.mjs --sin-red    rehace todas las etapas locales desde lo guardado (esta fase no tiene etapas de red)
//       node mins/harness.mjs --desde <id> repite desde esa etapa
// Estado: mins/estado-harness.json. Al final imprime el sha256 de cada manifiesto.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const base = dirname(fileURLToPath(import.meta.url));
const raiz = join(base, "..");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const config = JSON.parse(readFileSync(join(base, "config.json"), "utf8"));
const FO = config.forma_oficial;
// --reglas 0.2|0.3. Por defecto 0.3, como pide la fase 1b; 0.2 reproduce las corridas anteriores con los mismos sha256.
const argv = process.argv.slice(2);
// Por defecto, las reglas de la forma oficial (config.json → forma_oficial, decisión de Alan del 13-dic-2026: GH-P34 con 0.6).
const VERSION = argv.includes("--reglas") ? argv[argv.indexOf("--reglas") + 1] : (config.forma_oficial?.reglas ?? "0.3");
process.env.MINS_REGLAS = VERSION;
const DIRC = VERSION === "0.2" ? "corridas" : `corridas-${VERSION}`;
const RECETA = argv.includes("--receta") ? argv[argv.indexOf("--receta") + 1] : null;
const casos = config.casos.map((c) => `${DIRC}/${c.id}`);
const ETAPAS_03 = [
	{ id: "revisar", red: false, cmd: ["node", "mins/scripts/revisar-reglas.mjs"], salida: [] },
	{ id: "mundo", red: false, cmd: ["node", "mins/scripts/mundo.mjs"], salida: [`${DIRC}/mundo/mundo.jsonl`] },
	{ id: "genotipo", red: false, cmd: ["node", "mins/scripts/genotipo.mjs"], salida: casos.map((c) => `${c}/genotipos.jsonl`) },
	{ id: "hogares", red: false, cmd: ["node", "mins/scripts/hogares.mjs"], salida: [`${DIRC}/bolsillo-10000/hogares.jsonl`] },
	{ id: "fenotipo", red: false, cmd: ["node", "mins/scripts/fenotipo-hogar.mjs"], salida: casos.map((c) => `${c}/fenotipos.jsonl`) },
	{ id: "grupos", red: false, cmd: ["node", "mins/scripts/grupos.mjs"], salida: [`${DIRC}/bolsillo-10000/grupos.jsonl`] },
	// Reglas 1.0: capa de trabajo, seguridad y conexiones (solo si las reglas tienen bloque «trabajo»; no cambia nada de lo anterior).
	{ id: "trabajo", red: false, cmd: ["node", "mins/scripts/trabajo.mjs"], salida: [] },
	{ id: "sensibilidad", red: false, cmd: ["node", "mins/scripts/sensibilidad.mjs"], salida: [`tablas-fase-1-reglas-${VERSION}.md`] },
	{ id: "medir_1b", red: false, cmd: ["node", "mins/scripts/medir-1b.mjs"], salida: [VERSION === "0.3" ? "tablas-fase-1b.md" : `tablas-fase-1b-reglas-${VERSION}.md`] },
	{ id: "manifiesto", red: false, cmd: ["node", "mins/scripts/manifiesto-1b.mjs"], salida: casos.map((c) => `${c}/manifiesto.json`) },
	{ id: "medir_10", red: false, cmd: ["node", "mins/scripts/medir-10.mjs"], salida: [], solo: "trabajo" },
	// Forma oficial (GH-P34, b = 2): decisiones de la muestra con la versión de reglas de la forma oficial, desde la caché (sin red).
	...(FO && FO.reglas === VERSION ? [{ id: "decision_oficial", red: false, env: { MINS_PLANTILLA: "P1", MINS_P03: "P34", MINS_B: String(FO.b), MINS_JOV: "0" }, cmd: ["node", "mins/scripts/fase3-reglas03.mjs"], salida: [`${DIRC}/fase-3/numeros-fase-3-reglas-0.3-P34-b${FO.b}.json`] }] : []),
	...(RECETA ? [{ id: `receta-${RECETA}`, red: false, cmd: ["node", "mins/scripts/receta.mjs", RECETA], salida: [`${DIRC}/bolsillo-10000@${RECETA}/manifiesto.json`] }] : []),
];
const ETAPAS_02 = [
	{ id: "revisar", red: false, cmd: ["node", "mins/scripts/revisar-reglas.mjs"], salida: [] },
	{ id: "mundo", red: false, cmd: ["node", "mins/scripts/mundo.mjs"], salida: ["corridas/mundo/mundo.jsonl"] },
	{ id: "genotipo", red: false, cmd: ["node", "mins/scripts/genotipo.mjs"], salida: [...casos.map((c) => `${c}/genotipos.jsonl`), "corridas/identidad.json"] },
	{ id: "fenotipo", red: false, cmd: ["node", "mins/scripts/fenotipo.mjs"], salida: casos.flatMap((c) => [`${c}/fenotipos.jsonl`, `${c}/manifiesto.json`]) },
	{ id: "sensibilidad", red: false, cmd: ["node", "mins/scripts/sensibilidad.mjs"], salida: ["tablas-fase-1.md"] },
	// Fase 2
	{ id: "propuesta", red: true, cmd: ["node", "mins/scripts/llamar-propuesta.mjs"], salida: [] },
	{ id: "lectura", red: false, cmd: ["node", "mins/scripts/lectura.mjs"], salida: ["corridas/lecturas-resumen.json"] },
	{ id: "palancas", red: false, cmd: ["node", "mins/scripts/palancas.mjs"], salida: ["tablas-fase-2.md", "corridas/fase-2.json"] },
	// Fase 3. La masiva solo corre si mins/ensayo-fase-3.json dice pasa = true.
	{ id: "ensayo", red: true, cmd: ["node", "mins/scripts/llamar-snap.mjs", "ensayo"], salida: [] },
	{ id: "ensayo_eval", red: false, cmd: ["node", "mins/scripts/ensayo.mjs"], salida: ["ensayo-fase-3.json"] },
	{ id: "decision", red: true, cmd: ["node", "mins/scripts/llamar-snap.mjs", "masiva"], salida: [] },
	{ id: "canonico", red: false, cmd: ["node", "mins/scripts/canonico.mjs"], salida: ["corridas/fase-3/entrada-analisis.json"] },
	{ id: "analisis", red: false, cmd: ["python", "-I", "mins/scripts/analizar.py"], salida: ["numeros-fase-3.json", "tablas-fase-3.md"] },
	// Fase 4 (provisional, con GB): voz y panel con Savant, tema con Snap; después, el texto para el juez a ciegas.
	{ id: "voz", red: true, cmd: ["node", "mins/scripts/voz/llamar-voz.mjs"], salida: [] },
	{ id: "panel", red: true, cmd: ["node", "mins/scripts/voz/llamar-panel.mjs"], salida: [] },
	{ id: "voces", red: false, cmd: ["node", "mins/scripts/voz/voces.mjs"], salida: ["numeros-fase-4-provisional.json", "tablas-fase-4.md"] },
	{ id: "ciegas", red: false, cmd: ["node", "mins/scripts/voz/ciegas.mjs"], salida: ["ciegas/entrada.txt", "ciegas/clave.json"] },
	// Fase 5 (las rondas con Snap esperan la decisión sobre la puerta de la fase 3; por ahora solo corre el modo fórmula).
	{ id: "red", red: false, cmd: ["node", "mins/scripts/rondas/red.mjs"], salida: ["corridas/bolsillo-1000/red.jsonl", "corridas/mesa/red.jsonl"] },
	{ id: "rondas_snap", red: true, cmd: ["node", "mins/scripts/rondas/llamar-rondas.mjs"], salida: [] },
	{ id: "rondas", red: false, cmd: ["node", "mins/scripts/rondas/correr-rondas.mjs"], salida: ["corridas/fase-5-rondas.json"] },
	{ id: "analisis_rondas", red: false, cmd: ["node", "mins/scripts/rondas/analizar-rondas.mjs"], salida: ["numeros-fase-5-provisional.json", "tablas-fase-5.md"] },
];
const REG = JSON.parse(readFileSync(join(base, `reglas-${VERSION}.json`), "utf8"));
const ETAPAS = (VERSION === "0.2" ? ETAPAS_02 : ETAPAS_03).filter((e) => !(e.id === "trabajo" || e.solo === "trabajo") || REG.trabajo);
const huella = sha(VERSION + (RECETA ?? "") + readFileSync(join(base, "config.json")) + "|" + readFileSync(join(base, `reglas-${VERSION}.json`)));
const pEstado = join(base, `estado-harness-${VERSION}.json`);
const estado = existsSync(pEstado) ? JSON.parse(readFileSync(pEstado, "utf8")) : { etapas: {} };
const log = (m) => console.log(`[mins] ${m}`);
const args = process.argv.slice(2);
const sinRed = args.includes("--sin-red");
const desde = args.includes("--desde") ? args[args.indexOf("--desde") + 1] : null;
if (estado.huella !== huella) { if (estado.huella) log("config.json o reglas-0.2.json cambiaron: se rehacen todas las etapas"); estado.etapas = {}; }
estado.huella = huella;
if (desde) { let b = false; for (const e of ETAPAS) { if (e.id === desde) b = true; if (b) delete estado.etapas[e.id]; } }
for (const e of ETAPAS) {
	if (e.red && sinRed) { log(`omitida (sin red): ${e.id}`); continue; }
	const salidas = e.salida.every((f) => existsSync(join(base, f)));
	if (!sinRed && estado.etapas[e.id]?.ok && salidas) { log(`completa, se salta: ${e.id}`); continue; }
	log(`inicia: ${e.id}`);
	const t0 = Date.now();
	const r = spawnSync(e.cmd[0], e.cmd.slice(1), { cwd: raiz, stdio: "inherit", windowsHide: true, env: { ...process.env, ...(e.env ?? {}) } });
	const ok = r.status === 0 && e.salida.every((f) => existsSync(join(base, f)));
	estado.etapas[e.id] = { ok, exit: r.status, segundos: Math.round((Date.now() - t0) / 1000) };
	writeFileSync(pEstado, JSON.stringify(estado, null, 2) + "\n");
	log(`${ok ? "completa" : "FALLÓ"}: ${e.id} (${estado.etapas[e.id].segundos} s)`);
	if (!ok) { log("se detiene; vuelve a ejecutar el harness para reanudar desde esta etapa"); process.exit(1); }
}
if (VERSION === "0.2") for (const f of ["numeros-fase-3.json"]) if (existsSync(join(base, f))) log(`sha256 ${f} = ${sha(readFileSync(join(base, f)))}`);
for (const c of [`${DIRC}/mundo`, ...casos]) if (existsSync(join(base, c, "manifiesto.json"))) log(`sha256 ${c}/manifiesto.json = ${sha(readFileSync(join(base, c, "manifiesto.json")))}`);
log("harness terminado");
