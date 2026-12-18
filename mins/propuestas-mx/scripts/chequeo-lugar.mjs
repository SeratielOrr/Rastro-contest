// Chequeos de las reglas 0.6 (lugar). Imprime una tabla, escribe mins/tablas-lugar-0.6.md y sale con 1 si algo falla.
// Copia 0.6mx (T01): se corre desde mins/propuestas-mx (lee corridas-0.6mx y reglas-0.6mx.json).
// Uso: node mins/propuestas-mx/scripts/chequeo-lugar.mjs [--sin-05]   (despues de: node mins/harness.mjs --reglas 0.6 --sin-red)
// --sin-05 omite el chequeo f (que rehace la corrida 0.5 y compara con git). Con MINS_MEZCLA solo corren los hijos de e).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

process.env.MINS_REGLAS ??= "0.6mx";
if (process.env.MINS_REGLAS !== "0.6mx") throw Error("chequeo-lugar.mjs es de las reglas 0.6 (MINS_REGLAS=0.6mx)");
const { CORRIDAS, RAIZ, campana, escribir, importar, leerJSONL, reglas: R, rel } = await import("./comun.mjs");
const { datosLugar, mezclaLugar, elegirLugar } = await import("./lugar.mjs");
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const LUG = datosLugar().lugares, NOM = datosLugar().nombres;

// V1: una caché incompleta debe decirlo con claridad, no fallar a medias con ENOENT.
const faltan = [`${CORRIDAS}/mundo/mundo.jsonl`, `${CORRIDAS}/bolsillo-10000/genotipos.jsonl`, `${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`, `${CORRIDAS}/bolsillo-10000/hogares.jsonl`].filter((f) => !existsSync(join(RAIZ, f)));
if (faltan.length) {
	console.error(`chequeo-lugar: faltan ${faltan.length} archivos de la caché de corridas (0.6mx):\n  ${faltan.join("\n  ")}`);
	console.error("Copia la caché completa o vuelve a generarla (ver la cabecera de este script) y corre otra vez.");
	process.exit(2);
}

// Hijo de e): arma todo en proceso (sin escribir archivos) con la mezcla que traiga MINS_MEZCLA y cuenta a quienes les bloquea Bolsillo.
if (process.argv.includes("--hijo")) {
	const { genotipo } = await import("./genotipo.mjs"), { armarHogares } = await import("./hogares.mjs");
	const { procesar } = await import("./salud-familia.mjs"), { lectura } = await import("./fenotipo.mjs");
	const gs = leerJSONL(CORRIDAS + "/mundo/mundo.jsonl").map(genotipo);
	const { hogares } = armarHogares(gs);
	const porLugar = Object.fromEntries(LUG.map((l) => [l, { mins: 0, bloqueados: 0 }]));
	for (const h of hogares) for (const z of procesar(h)) { const c = porLugar[z.g.lugar]; c.mins++; if (lectura(z.g, z.f, R.propuestas_prueba.bolsillo).bloqueado) c.bloqueados++; }
	console.log("RESULTADO:" + JSON.stringify({ mezcla: mezclaLugar(), mins: gs.length, bloqueados: LUG.reduce((n, l) => n + porLugar[l].bloqueados, 0), porLugar }));
	process.exit(0);
}

const gs = leerJSONL(CORRIDAS + "/bolsillo-10000/genotipos.jsonl"), fen = new Map(leerJSONL(CORRIDAS + "/bolsillo-10000/fenotipos.jsonl").map((f) => [f.id, f]));
const hogares = leerJSONL(CORRIDAS + "/bolsillo-10000/hogares.jsonl"), gDe = new Map(gs.map((g) => [g.id, g]));
const pct = (n, d) => (100 * n) / d, f1 = (x) => (Math.round(x * 10) / 10).toFixed(1), f0 = (x) => Math.round(x).toLocaleString("en-US");
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length, mediana = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const L = ["# Tablas de lugar · reglas 0.6", "", "Generado por `node mins/scripts/chequeo-lugar.mjs` sobre `mins/corridas-0.6` (10,000 Mins, semilla " + campana.seed + "). Sin red. Parametros: `datos/mexico/mins/mx-2024-lugares.json` (pesos de noviembre de 2026, factor " + datosLugar().precios.factor + ").", ""];
const res = [];
const chequeo = (id, nombre, ok, detalle) => { res.push({ id, nombre, ok, detalle }); console.log(`${ok ? "OK   " : "FALLA"} ${id}) ${nombre}: ${detalle}`); };

// a) mezcla
{
	const M = mezclaLugar(), cuenta = (f) => Object.fromEntries(LUG.map((l) => [l, gs.filter((g) => f(g) === l).length]));
	const hogar = cuenta((g) => g.lugar), indiv = cuenta((g) => elegirLugar(worldDraw(campana.seed, g.person, R.lugar.sorteo)));
	L.push("## a) Mins por lugar contra la mezcla", "", "| Lugar | Mezcla | Sorteo individual | Despues del hogar (final) | Diferencia final (pp) | Dentro de ±2 pp |", "|---|---:|---:|---:|---:|---|");
	let ok = true;
	for (const l of LUG) { const d = pct(hogar[l], gs.length) - 100 * M[l], bien = Math.abs(d) <= 2; ok &&= bien; L.push(`| ${NOM[l]} | ${f1(100 * M[l])} % | ${f1(pct(indiv[l], gs.length))} % | ${f1(pct(hogar[l], gs.length))} % (${hogar[l]}) | ${d >= 0 ? "+" : ""}${f1(d)} | ${bien ? "si" : "**no**"} |`); }
	L.push("");
	chequeo("a", "proporcion de Mins por lugar", ok, LUG.map((l) => `${l} ${f1(pct(hogar[l], gs.length))} % (mezcla ${f1(100 * M[l])})`).join(" · "));
}
// b) lugar compartido
{
	let malos = 0, sinLugar = 0;
	for (const h of hogares) { const ls = new Set(h.integrantes.map((i) => gDe.get(i.min_id).lugar)); if (ls.size !== 1 || !LUG.includes([...ls][0])) malos++; if (!ls.has(h.lugar)) malos++; }
	for (const g of gs) if (!LUG.includes(g.lugar)) sinLugar++;
	const multi = hogares.filter((h) => h.integrantes.length > 1).length;
	L.push("## b) Lugar compartido en el hogar", "", `${hogares.length} hogares (${multi} con 2 o mas Mins): hogares con lugares distintos o distinto del de \`hogares.jsonl\`: **${malos}**; Mins sin lugar valido: **${sinLugar}**.`, "");
	chequeo("b", "integrantes del hogar con el mismo lugar", malos === 0 && sinLugar === 0, `${hogares.length} hogares (${multi} con 2 o mas), ${malos} con lugares distintos, ${sinLugar} Mins sin lugar`);
}
// c) ingreso por lugar y decil
const ing = new Map(hogares.map((h) => [h.id, h.integrantes.reduce((n, i) => n + fen.get(i.min_id).ingresoMXN, 0)]));
{
	const D = datosLugar(), F = D.precios.factor, med = {};
	L.push("## c) Ingreso de hogar por lugar y decil (MXN al mes, noviembre de 2026)", "", "Ingreso de hogar = suma del ingreso de sus Mins (los menores no son Mins). Objetivo = ingreso corriente del decil del lugar × " + F + ".", "");
	let maxDev = 0, peor = "";
	for (const l of LUG) {
		const hs = hogares.filter((h) => h.lugar === l); med[l] = mediana(hs.map((h) => ing.get(h.id)));
		L.push(`**${NOM[l]}** (${hs.length} hogares): mediana ${f0(med[l])}`, "", "| Decil | Hogares | Media simulada | Dato × factor | Dif. % | Decil nacional equivalente (moda) |", "|---:|---:|---:|---:|---:|---:|");
		for (let d = 1; d <= 10; d++) {
			const s = hs.filter((h) => h.decil_lugar === d), m = media(s.map((h) => ing.get(h.id))), obj = D.por_lugar[l].deciles.ingreso_corriente_mes[d - 1] * F, dev = (100 * (m - obj)) / obj;
			const nac = {}; for (const h of s) nac[h.decil_pais] = (nac[h.decil_pais] ?? 0) + 1;
			const moda = Object.entries(nac).sort((a, b) => b[1] - a[1])[0][0];
			if (Math.abs(dev) > Math.abs(maxDev)) { maxDev = dev; peor = `${l} decil ${d}`; }
			L.push(`| ${d} | ${s.length} | ${f0(m)} | ${f0(obj)} | ${dev >= 0 ? "+" : ""}${(Math.round(dev * 100) / 100).toFixed(2)} | ${moda} |`);
		}
		L.push("");
	}
	const orden = med.cdmx > med.ciudad_grande && med.ciudad_grande > med.ciudad_chica && med.ciudad_chica > med.rural;
	L.push(`Medianas: ${LUG.map((l) => `${NOM[l]} ${f0(med[l])}`).join(" > ")}. Orden cdmx > ciudad grande > ciudad chica > rural: **${orden ? "si" : "no"}**. Mayor desviacion de una media de decil: **${(Math.round(maxDev * 100) / 100).toFixed(2)} %** (${peor}).`, "");
	chequeo("c", "medianas ordenadas y deciles = dato × factor (±1 %)", orden && Math.abs(maxDev) <= 1, `medianas ${LUG.map((l) => f0(med[l])).join(" > ")}; mayor desviacion ${(Math.round(maxDev * 100) / 100).toFixed(2)} % (${peor})`);
	// c2) mediana del margen del hogar por lugar × decil contra el p50 del dato (con el piso). Con 45 a 230 hogares por celda hay ruido de muestreo:
	// el criterio es |dif| ≤ 3 errores estándar de la mediana, EE = (p75 − p25) / √n (de la dispersión del dato en esa celda). Se informa también cuántas celdas pasarían con ±0.10 fijo.
	const NSE = 3, TOL = 0.10, piso = R.datos_pais.margen.piso, fm = (x) => (Math.round(x * 1000) / 1000).toFixed(3);
	L.push("### c2) Mediana del margen del hogar (disponible / ingreso) por lugar y decil", "", `Margen simulado = disponible de hogar / ingreso de hogar (ya con salud y transferencias). Dato = p50 de \`margen_cuantiles\` con el piso (${piso}). Criterio: |dif| ≤ ${NSE} errores estándar de la mediana, EE = (p75 − p25) / √n con p25 y p75 del dato (celdas de 45 a 230 hogares, deciles I muy dispersos). «Objetivo» es la mediana del margen sorteado antes de la salud. Columna ±0.10: criterio fijo anterior, solo informativo.`, "", "| Lugar | Decil | Hogares | Mediana simulada | Mediana del objetivo sorteado | p50 del dato | Dif. | EE | Dif./EE | Dentro | ±0.10 |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|");
	const disp = (h) => h.integrantes.reduce((n, i) => n + fen.get(i.min_id).disponibleMXN, 0);
	let maxM = 0, peorM = "", malM = 0, maxZ = 0, peorZ = "", fuera10 = 0;
	for (const l of LUG) for (let d = 1; d <= 10; d++) {
		const s = hogares.filter((h) => h.lugar === l && h.decil_lugar === d), m = mediana(s.map((h) => disp(h) / ing.get(h.id))), o = mediana(s.map((h) => h.margen_objetivo));
		const q = datosLugar().por_lugar[l].margen_cuantiles[d - 1], p50 = Math.max(piso, q.p50), dif = m - p50, ee = (Math.max(piso, q.p75) - Math.max(piso, q.p25)) / Math.sqrt(s.length), z = dif / ee, bien = Math.abs(z) <= NSE;
		if (!bien) malM++; if (Math.abs(dif) > TOL) fuera10++; if (Math.abs(dif) > Math.abs(maxM)) { maxM = dif; peorM = `${l} decil ${d}`; } if (Math.abs(z) > Math.abs(maxZ)) { maxZ = z; peorZ = `${l} decil ${d}`; }
		L.push(`| ${NOM[l]} | ${d} | ${s.length} | ${fm(m)} | ${fm(o)} | ${fm(p50)} | ${dif >= 0 ? "+" : ""}${fm(dif)} | ${fm(ee)} | ${(Math.round(z * 100) / 100).toFixed(2)} | ${bien ? "si" : "**no**"} | ${Math.abs(dif) <= TOL ? "si" : "no"} |`);
	}
	L.push("");
	chequeo("c2", `mediana de margen por lugar × decil cerca de p50 (≤ ${NSE} EE)`, malM === 0, `mayor |dif|/EE ${(Math.round(maxZ * 100) / 100).toFixed(2)} (${peorZ}); mayor diferencia ${fm(maxM)} (${peorM}); celdas fuera de ${NSE} EE: ${malM} de 40; con ±0.10 fijo fallarían ${fuera10}`);
}
// d) hogares con disponible < 0
{
	const csv = readFileSync(join(RAIZ, "datos/mexico/tablas/enigh2024_ingreso_hogar_por_lugar.csv"), "utf8").split(/\r?\n/).filter(Boolean).map((l) => l.split(","));
	const cab = csv[0], fila = csv.find((r) => r[0] === "pct_hogares_gasto_mayor_ingreso_monetario"), dato = Object.fromEntries(LUG.map((l) => [l, Number(fila[cab.indexOf(l)])]));
	const disp = (h) => h.integrantes.reduce((n, i) => n + fen.get(i.min_id).disponibleMXN, 0);
	L.push("## d) Hogares con disponible negativo", "", "Disponible de hogar = suma del disponible de sus Mins (ya con salud y transferencias, que no cambian la suma salvo el gasto de salud). Dato: `pct_hogares_gasto_mayor_ingreso_monetario` de `enigh2024_ingreso_hogar_por_lugar.csv`.", "", "| Lugar | Hogares con disponible < 0 | % simulado | % dato ENIGH 2024 | Dif. (pp) | Dentro de ±10 pp | Mins con disponible < 0 |", "|---|---:|---:|---:|---:|---|---:|");
	let ok = true; const partes = [];
	for (const l of LUG) {
		const hs = hogares.filter((h) => h.lugar === l), n = hs.filter((h) => disp(h) < 0).length, p = pct(n, hs.length), d = p - dato[l], bien = Math.abs(d) <= 10; ok &&= bien;
		const mins = hs.flatMap((h) => h.integrantes), nm = mins.filter((i) => fen.get(i.min_id).disponibleMXN < 0).length;
		partes.push(`${l} ${f1(p)} (dato ${f1(dato[l])})`);
		L.push(`| ${NOM[l]} | ${n} de ${hs.length} | ${f1(p)} | ${f1(dato[l])} | ${d >= 0 ? "+" : ""}${f1(d)} | ${bien ? "si" : "**no**"} | ${nm} de ${mins.length} (${f1(pct(nm, mins.length))} %) |`);
	}
	L.push("", "No se fuerza: el margen se calibra por decil (todo el decil queda en negativo o ninguno), asi que el % simulado es la suma de los deciles con margen negativo, no un ajuste a este dato.", "");
	chequeo("d", "% de hogares con disponible < 0 dentro de ±10 pp del dato", ok, partes.join(" · "));
	// disponible negativo: dinero 0 y bloqueo
	const neg = gs.filter((g) => fen.get(g.id).disponibleMXN < 0), P = R.propuestas_prueba;
	const dineroMal = neg.filter((g) => fen.get(g.id).dinero !== 0).length;
	L.push("### Tolerancia al disponible negativo", "", `Mins con disponible < 0: ${neg.length}. Con dinero distinto de 0: **${dineroMal}**.`, "", "| Propuesta | Precio | Bloqueados entre los de disponible < 0 | Bloqueados entre todos los Mins |", "|---|---:|---:|---:|");
	let malBloq = 0; const { lectura } = await import("./fenotipo.mjs");
	for (const [id, p] of Object.entries(P)) {
		const bn = neg.filter((g) => lectura(g, fen.get(g.id), p).bloqueado).length, bt = gs.filter((g) => lectura(g, fen.get(g.id), p).bloqueado).length;
		if (p.pide.dineroMXN > 0) malBloq += neg.length - bn; else malBloq += bn;
		L.push(`| ${id} | ${p.pide.dineroMXN} | ${bn} de ${neg.length} | ${bt} (${f1(pct(bt, gs.length))} %) |`);
	}
	L.push("", "Con precio 0 (ingreso_extra) nadie queda bloqueado; con cualquier precio > 0 quedan bloqueados todos los de disponible negativo.", "");
	chequeo("g", "disponible negativo: dinero 0 y bloqueo con precio > 0", dineroMal === 0 && malBloq === 0, `${neg.length} Mins con disponible < 0; dinero ≠ 0 en ${dineroMal}; propuestas mal bloqueadas ${malBloq}`);
}
// e) todos rurales
{
	const correr = (mezcla) => { const env = { ...process.env, MINS_REGLAS: "0.6mx" }; delete env.MINS_MEZCLA; if (mezcla) env.MINS_MEZCLA = JSON.stringify(mezcla);
		const r = spawnSync(process.execPath, [new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"), "--hijo"], { cwd: RAIZ, env, encoding: "utf8" });
		const l = (r.stdout ?? "").split("\n").find((x) => x.startsWith("RESULTADO:")); if (!l) throw Error("hijo sin resultado: " + r.stderr); return JSON.parse(l.slice(10)); };
	const pais = correr(null), rural = correr({ cdmx: 0, ciudad_grande: 0, ciudad_chica: 0, rural: 1 });
	// la corrida con la mezcla del pais en proceso debe coincidir con la de archivos
	const { lectura } = await import("./fenotipo.mjs");
	const enArchivo = gs.filter((g) => lectura(g, fen.get(g.id), R.propuestas_prueba.bolsillo).bloqueado).length;
	const todosRurales = rural.porLugar.rural.mins === rural.mins && LUG.filter((l) => l !== "rural").every((l) => rural.porLugar[l].mins === 0);
	L.push("## e) Todos rurales (MINS_MEZCLA = rural 1)", "", "Se arma el mundo en proceso (sin escribir archivos) con cada mezcla y se cuenta a quienes les bloquea Bolsillo (149 MXN: disponible < 149).", "", "| Mezcla | Mins | Rurales | Bloqueados en Bolsillo | % |", "|---|---:|---:|---:|---:|",
		`| del pais | ${pais.mins} | ${pais.porLugar.rural.mins} | ${pais.bloqueados} | ${f1(pct(pais.bloqueados, pais.mins))} |`, `| todos rurales | ${rural.mins} | ${rural.porLugar.rural.mins} | ${rural.bloqueados} | ${f1(pct(rural.bloqueados, rural.mins))} |`, "",
		`Control: con la mezcla del pais, los archivos de \`corridas-0.6\` dan ${enArchivo} bloqueados (en proceso: ${pais.bloqueados}).`, "", "Bloqueados por lugar con la mezcla del pais:", "", "| Lugar | Mins | Bloqueados | % |", "|---|---:|---:|---:|", ...LUG.map((l) => `| ${NOM[l]} | ${pais.porLugar[l].mins} | ${pais.porLugar[l].bloqueados} | ${f1(pct(pais.porLugar[l].bloqueados, pais.porLugar[l].mins))} |`), "");
	chequeo("e", "todos rurales y mas bloqueados en Bolsillo", todosRurales && rural.bloqueados > pais.bloqueados && enArchivo === pais.bloqueados, `rural ${rural.bloqueados}/${rural.mins} (${f1(pct(rural.bloqueados, rural.mins))} %) contra pais ${pais.bloqueados} (${f1(pct(pais.bloqueados, pais.mins))} %); todos rurales: ${todosRurales}; archivos = proceso: ${enArchivo === pais.bloqueados}`);
}
// f) 0.5 intacto
if (process.argv.includes("--sin-05")) { L.push("## f) Reglas 0.5 intactas", "", "Omitido (--sin-05).", ""); console.log("OMITIDO f) 0.5 intacto (--sin-05)"); }
else {
	const git = (...a) => spawnSync("git", a, { cwd: RAIZ, encoding: "buffer" });
	const h = spawnSync(process.execPath, ["mins/harness.mjs", "--reglas", "0.5", "--sin-red"], { cwd: RAIZ, encoding: "utf8", env: { ...process.env, MINS_REGLAS: "0.5" } });
	delete process.env.MINS_MEZCLA;
	const manif = []; const rec = (d) => { for (const n of readdirSync(join(RAIZ, d))) { const p = d + "/" + n; if (statSync(join(RAIZ, p)).isDirectory()) rec(p); else if (n === "manifiesto.json") manif.push(p); } }; rec("mins/corridas-0.5");
	const sha = (b) => createHash("sha256").update(b).digest("hex"), filas = [];
	for (const m of manif) { const a = sha(readFileSync(join(RAIZ, m))), g = git("show", "HEAD:" + m), b = g.status === 0 ? sha(g.stdout) : "(no esta en git)"; filas.push({ m, a, b, igual: a === b }); }
	const stat = git("diff", "--stat", "mins/corridas-0.5").stdout.toString().trim(), cambiados = git("status", "--short", "mins/corridas-0.5").stdout.toString().trim();
	const ok = h.status === 0 && filas.every((x) => x.igual) && stat === "" && cambiados === "";
	L.push("## f) Reglas 0.5 intactas", "", `Se rehizo \`node mins/harness.mjs --reglas 0.5 --sin-red\` (salida ${h.status}) y se comparo el sha256 de cada manifiesto con el de \`git HEAD\`.`, "", "| Manifiesto | sha256 hoy | sha256 en git | Igual |", "|---|---|---|---|", ...filas.map((x) => `| ${x.m} | ${x.a.slice(0, 16)}… | ${x.b.slice(0, 16)}… | ${x.igual ? "si" : "**no**"} |`), "", `\`git diff --stat mins/corridas-0.5\`: ${stat || "vacio"}. \`git status --short mins/corridas-0.5\`: ${cambiados || "vacio"}.`, "");
	chequeo("f", "0.5 intacto", ok, `harness 0.5 salida ${h.status}; ${filas.filter((x) => x.igual).length}/${filas.length} manifiestos iguales a git; git diff ${stat === "" ? "vacio" : "CON CAMBIOS"}`);
}
L.splice(4, 0, "## Resumen", "", "| Chequeo | Resultado | Detalle |", "|---|---|---|", ...res.map((r) => `| ${r.id}) ${r.nombre} | ${r.ok ? "pasa" : "**falla**"} | ${r.detalle} |`), "");
escribir("mins/propuestas-mx/tablas-lugar-0.6mx.md", L.join("\n") + "\n");
const fallan = res.filter((r) => !r.ok);
console.log(`\nchequeo-lugar: ${fallan.length ? `FALLA (${fallan.map((r) => r.id).join(", ")})` : "todo ok"} · mins/propuestas-mx/tablas-lugar-0.6mx.md`);
process.exit(fallan.length ? 1 : 0);
