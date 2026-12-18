// T03 · Junta las medidas de probe.mjs, ledger.mjs, tokens.py y sustituto.mjs en mins/escala/escala.json (para la sala Proof).
// Uso: node mins/escala/resumen.mjs  (vuelve a correrlo cuando terminen las corridas de 300,000 y 1,000,000)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), M = join(AQUI, "medidas");
const leer = (f) => (existsSync(join(M, f + ".json")) ? JSON.parse(readFileSync(join(M, f + ".json"), "utf8")) : null);
const r1 = (x) => Math.round(x * 10) / 10;
// Constantes de la corrida real (mins/1.0/BITACORA.md tandas 6-7; comparacion-largo-corto.json; ESCALA.md de mins-1-0).
const REAL = { tokens_L_savant: 1031333, filas_L: 10000, snap_por_min: 3, ritmo_bitacora: 580, ritmo_mins_1_0: 489, limite_snap_org: 1200, contexto: 4000000, holgura: 0.1, snap_usd_por_M: 0.04, tokens_snap_por_min: 3006, savant_usd_por_M_in: 0.1 };
const corrida = (f) => { const r = leer(f); if (!r) return null; const et = Object.fromEntries(r.etapas.map((e) => [e.id, { segundos: e.segundos, memoria_pico_MB: e.memoria_pico_MB, salida: e.salida, ...(e.omitida ? { omitida: e.omitida } : {}) }]));
	return { archivo: `mins/escala/medidas/${f}.json`, comando: r.comando, n: r.n, prototipo_sin_tope: r.sin_tope, construccion_completa: !r.fallo, fallo: r.fallo ? { etapa: r.fallo.etapa, error: (r.fallo.error.match(/(RangeError|Error)[^\r\n]*/) ?? [r.fallo.error.split("\n")[0]])[0].trim() } : null,
		segundos_construccion: r.segundos_construccion, memoria_pico_MB: r.memoria_pico_MB, bytes_jsonl: r.bytes_jsonl, etapas: et,
		pruebas_pais: Object.fromEntries(Object.entries(r.pruebas ?? {}).map(([k, v]) => [k, { pasan: v.filter((x) => x.pasa).length, total: v.length, no_pasan: v.filter((x) => !x.pasa).map((x) => x.nombre) }])),
		celdas_raras: r.celdas_raras, igual_al_repo: r.igual_al_repo ? `${r.igual_al_repo.filter((x) => x.igual).length} de ${r.igual_al_repo.filter((x) => x.en_repo).length}` : null }; };
const tok = JSON.parse(execFileSync("python", [join(AQUI, "tokens.py")], { encoding: "utf8" })), led = JSON.parse(readFileSync(join(AQUI, "salidas", "ledger", "ledger.json"), "utf8"));
const o = tok.o200k_base, factor = REAL.tokens_L_savant / o["usuario-L.txt"];
const porFila = { actual_local: o["filas-L.txt"] / led.filas, compacto_local: o["filas-compacto.txt"] / led.filas };
porFila.actual_savant = porFila.actual_local * factor; porFila.compacto_savant_A = porFila.compacto_local * factor;
const util = REAL.contexto * (1 - REAL.holgura);
const caben = (fijo, c) => Math.floor((util - fijo * factor) / c);
const N = [10000, 30000, 100000, 300000, 1000000];
const tabla = N.map((n) => ({ n, snap_llamadas: n * REAL.snap_por_min, horas_a_580_por_min_I: r1((n * 3) / REAL.ritmo_bitacora / 60), horas_a_1200_por_min_I: r1((n * 3) / REAL.limite_snap_org / 60), snap_usd_A: Math.round(((n * REAL.tokens_snap_por_min) / 1e6) * REAL.snap_usd_por_M * 100) / 100,
	tokens_ledger_actual: Math.round(n * porFila.actual_savant), tokens_ledger_compacto_A: Math.round(n * porFila.compacto_savant_A), cabe_actual: n * porFila.actual_savant + o["fijo-L.txt"] * factor <= util, cabe_compacto_A: n * porFila.compacto_savant_A + o["fijo-compacto.txt"] * factor <= util }));
const sus = leer("sustituto");
const res = {
	tarea: "T03 · R2 scale probe", generado_por: "node mins/escala/resumen.mjs", etiquetas: { F: "medido", I: "inferido", A: "supuesto", P: "propuesto" },
	maquina: { cpu_logicos: 24, ram_GB: 32, node: "v24.12.0", nota: "Windows; memoria pico = process.resourceUsage().maxRSS (PeakWorkingSetSize)" },
	construccion_F: { n10000_a: corrida("n10000-a"), n10000_b: corrida("n10000-b"), n30000: corrida("n30000"), n100000: corrida("n100000"),
		n300000_con_tope: corrida("n300000-con-tope"), n300000_prototipo: corrida("n300000-sin-tope"),
		n1000000_solo_sin_tope_validate: corrida("n1000000-solo-tope"), n1000000_sin_pila: corrida("n1000000-sin-tope-y-pila"), n1000000_sin_hash: corrida("n1000000-sin-tope-y-hash"), n1000000_prototipo_flujo: corrida("n1000000-sin-tope-flujo"),
		despues_de_T03_1: { n10000: corrida("n10000-fix2"), n100000: corrida("n100000-fix2"), n300000_prototipo: corrida("n300000-sin-tope-fix2"), n1000000_prototipo_flujo: corrida("n1000000-sin-tope-flujo-fix2") } },
	determinismo_F: (() => { const a = leer("n10000-a"), b = leer("n10000-b"); if (!a || !b) return null; const iguales = a.archivos.every((x, i) => b.archivos[i]?.archivo === x.archivo && b.archivos[i].sha256 === x.sha256); return { archivos: a.archivos.length, iguales_entre_dos_corridas: iguales, iguales_al_repo: a.igual_al_repo.filter((x) => x.igual).length + " de " + a.igual_al_repo.filter((x) => x.en_repo).length, sha256_mundo: a.archivos.find((x) => x.archivo === "mundo/mundo.jsonl").sha256 }; })(),
	ledger: { filas: led.filas, tokenizador_local: "tiktoken o200k_base", tokens_locales: o, tokens_locales_cl100k: tok.cl100k_base, caracteres_por_fila: { actual: r1(led.caracteres_por_fila_L), compacto: r1(led.caracteres_por_fila_compacto) },
		tokens_por_fila: { actual_local_F: r1(porFila.actual_local), compacto_local_F: r1(porFila.compacto_local), actual_savant_F: r1(porFila.actual_savant), compacto_savant_A: r1(porFila.compacto_savant_A) },
		factor_savant_sobre_o200k_F: Math.round(factor * 1000) / 1000, nota_factor: "1,031,333 tokens reales de la petición L / tokens o200k del mismo texto de usuario; el sistema y el esquema no se cuentan localmente, así que el factor los absorbe. El compacto queda [A] hasta que T02 mande una petición real.",
		mins_por_peticion_4M_con_10pct: { actual: caben(o["fijo-L.txt"], porFila.actual_savant), compacto_A: caben(o["fijo-compacto.txt"], porFila.compacto_savant_A) }, ejemplo: { actual: led.ejemplo_L, compacto: led.ejemplo_compacto } },
	por_tamano_I: tabla,
	nota_snap: "Llamadas = 3 por Min [F]. Horas: extrapolación al ritmo de la bitácora (~580/min, tanda 7) y al límite de la organización (1,200/min, ESCALA.md de mins-1-0). Costo [A]: 3,006 tokens por Min × USD 0.04 por M (precio de Snap 1.3 citado en ESCALA.md de mins-1-0; no confirmado en la consola por D5).",
	sustituto_A: sus ? { advertencia: sus.advertencia, apartados: sus.apartados, acierto: sus.acierto, linea_base: sus.acierto_linea_base_moda_global, MAE_intencion: sus.MAE_intencion, MAE_linea_base: sus.MAE_intencion_linea_base, adopcion_total: sus.adopcion_total } : null,
};
writeFileSync(join(AQUI, "escala.json"), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify({ porFila: res.ledger.tokens_por_fila, caben: res.ledger.mins_por_peticion_4M_con_10pct, factor: res.ledger.factor_savant_sobre_o200k_F, tabla }, null, 1));