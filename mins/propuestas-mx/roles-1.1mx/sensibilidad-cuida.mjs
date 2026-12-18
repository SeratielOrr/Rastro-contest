// T18 · Sensibilidad sin red: ¿la diferencia 0.04 vs 0.4 (ingreso de quien solo cuida) se ve en las decisiones, o la absorbe el dinero del hogar?
// Arma en el laboratorio una copia de 1.1mx con efectos.ingreso_cuida_solo_uno = 0.4 (versión 1.1mx04, solo para medir; no es una variante) y compara,
// del lado de la fórmula (sin Snap), con anuncio A: ingreso, disponible, «le alcanza» y p_intencion de la fórmula para quien solo cuida y para todos.
// Uso: node mins/propuestas-mx/roles-1.1mx/sensibilidad-cuida.mjs <laboratorio con corridas-1.1mx>  → resultados/sensibilidad-cuida.json
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), LAB = process.argv[2], SAL = join(AQUI, "resultados");
if (process.argv[3] !== "--hijo") {
	const R = JSON.parse(readFileSync(join(LAB, "mins/reglas-1.1mx.json"), "utf8"));
	R.version = "1.1mx04"; R.roles_mx.efectos.ingreso_cuida_solo_uno = 0.4;
	writeFileSync(join(LAB, "mins/reglas-1.1mx04.json"), JSON.stringify(R, null, 1) + "\n");
	const env = { ...process.env, MINS_REGLAS: "1.1mx04" }; delete env.MINS_ROLES;
	const h = spawnSync(process.execPath, ["mins/harness.mjs", "--reglas", "1.1mx04", "--sin-red"], { cwd: LAB, env, encoding: "utf8" });
	const res = {};
	for (const v of ["1.1", "1.1mx", "1.1mx04"]) {
		const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), LAB, "--hijo"], { cwd: LAB, env: { ...env, MINS_REGLAS: v }, encoding: "utf8", maxBuffer: 1 << 26 });
		const l = r.stdout.split("\n").find((x) => x.startsWith("RES:")); if (!l) throw Error(r.stderr + h.stderr);
		res[v] = JSON.parse(l.slice(4));
	}
	mkdirSync(SAL, { recursive: true });
	writeFileSync(join(SAL, "sensibilidad-cuida.json"), JSON.stringify({ nota: "Lado de la fórmula, sin Snap, anuncio A (m2_anuncioA), 10,000 Mins. 1.1mx04 = 1.1mx con quien solo cuida a 0.4; no es una variante, solo una medición.", ...res }, null, 1) + "\n");
	console.log(JSON.stringify(res, null, 1));
} else {
	process.chdir(LAB);
	const imp = (p) => import(pathToFileURL(join(LAB, p)).href);
	const { CORRIDAS, leerJSONL } = await imp("mins/scripts/comun.mjs"), { mensaje } = await imp("mins/scripts/estado.mjs"), { tarjeta } = await imp("mins/scripts/lectura.mjs");
	const G = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), F = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`).map((f) => [f.id, f])), Hs = leerJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`);
	const papel = new Map(); for (const h of Hs) for (const i of h.integrantes) papel.set(i.min_id, i.rol_pareja ?? "sin_pareja");
	const Mx = mensaje("m2_anuncioA"), med = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; }, mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
	const grupo = (ids) => { const t = ids.map((id) => tarjeta(G.find((g) => g.id === id), F.get(id), Mx.prop)); return { mins: ids.length, ingreso_mediano: Math.round(med(ids.map((id) => F.get(id).ingresoMXN))), disponible_mediano: Math.round(med(ids.map((id) => F.get(id).disponibleMXN))), no_le_alcanza_pct: Math.round(1000 * mean(t.map((x) => Number(!x.le_alcanza)))) / 10, p_intencion_formula: Math.round(1000 * mean(t.map((x) => x.p_intencion))) / 1000 }; };
	const gDe = new Map(G.map((g) => [g.id, g]));
	const ids = G.map((g) => g.id), cuida = ids.filter((id) => papel.get(id) === "cuida"), sus = new Set(); for (const h of Hs) if (h.integrantes.some((i) => papel.get(i.min_id) === "cuida")) for (const i of h.integrantes) sus.add(i.min_id);
	console.log("RES:" + JSON.stringify({ todos: grupo(ids), solo_cuida: grupo(cuida), hogares_con_quien_solo_cuida: grupo([...sus]), mujeres: grupo(ids.filter((id) => gDe.get(id).sexo === "mujer")), hombres: grupo(ids.filter((id) => gDe.get(id).sexo === "hombre")) }));
}