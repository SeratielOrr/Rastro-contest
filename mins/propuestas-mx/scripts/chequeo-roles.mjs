// Chequeos h a l de los roles de género 0.6 (bloque roles_06) sobre la corrida real del harness 0.6 (modo por defecto: mexico, decisión de Alan 2026-12-13).
// Copia 0.6mx (T01): se corre desde mins/propuestas-mx (lee corridas-0.6mx y reglas-0.6mx.json).
// Uso: node mins/propuestas-mx/scripts/chequeo-roles.mjs [--sin-05]   (despues de: node mins/harness.mjs --reglas 0.6 --sin-red)
// El modo «neutral» (i) se mide en proceso con MINS_ROLES=neutral, sin escribir archivos: mins/corridas-0.6 queda en el modo por defecto (mexico).
// Escribe su seccion en mins/tablas-roles-0.6.md (entre las marcas chequeo-roles). Sale con 1 si algo falla.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

process.env.MINS_REGLAS ??= "0.6mx";
if (process.env.MINS_REGLAS !== "0.6mx") throw Error("chequeo-roles.mjs es de las reglas 0.6 (MINS_REGLAS=0.6mx)");
const { CORRIDAS, RAIZ, escribir, leerJSONL, reglas: R } = await import("./comun.mjs");
if (!R.roles_06) throw Error("reglas-0.6.json no tiene el bloque roles_06");
const { datosLugar } = await import("./lugar.mjs");
const LUG = datosLugar().lugares, NOM = datosLugar().nombres, B = R.roles_06;
// V1: una caché incompleta debe decirlo con claridad, no fallar a medias con ENOENT.
const faltan = [`${CORRIDAS}/mundo/mundo.jsonl`, `${CORRIDAS}/bolsillo-10000/genotipos.jsonl`, `${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`, `${CORRIDAS}/bolsillo-10000/hogares.jsonl`].filter((f) => !existsSync(join(RAIZ, f)));
if (faltan.length) {
	console.error(`chequeo-roles: faltan ${faltan.length} archivos de la caché de corridas (0.6mx):\n  ${faltan.join("\n  ")}`);
	console.error("Copia la caché completa o vuelve a generarla (ver la cabecera de este script) y corre otra vez.");
	process.exit(2);
}
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1), f3 = (x) => (Math.round(x * 1000) / 1000).toFixed(3), pct = (n, d) => (d ? (100 * n) / d : NaN);
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const ARR = ["los_dos", "solo_uno", "ninguno"];
const aDato = (a) => (a === "uno_y_medio" ? "los_dos" : a);

// Hijo de i): arma todo en proceso (sin escribir) con el modo que traiga MINS_ROLES y cuenta quien cuida en solo_uno.
if (process.argv.includes("--hijo")) {
	const { genotipo } = await import("./genotipo.mjs"), { armarHogares } = await import("./hogares.mjs"), { procesar } = await import("./salud-familia.mjs");
	const gs = leerJSONL(CORRIDAS + "/mundo/mundo.jsonl").map(genotipo), { hogares } = armarHogares(gs);
	const c = { modo: new Set(), solo_uno: { distinto: 0, mujer_distinto: 0, mismo: 0, mujer_mismo: 0 }, arreglos: {}, cubre: {} };
	for (const h of hogares) {
		procesar(h);
		if (!h.roles06) continue;
		c.modo.add(h.roles06.modo);
		c.arreglos[h.roles06.arreglo] = (c.arreglos[h.roles06.arreglo] ?? 0) + 1; c.cubre[h.roles06.cubre] = (c.cubre[h.roles06.cubre] ?? 0) + 1;
		if (h.roles06.arreglo !== "solo_uno") continue;
		const ad = h.miembros.filter((m) => m.rel === "adulto"), distinto = ad[0].g.sexo !== ad[1].g.sexo, ella = ad.find((m) => m.g.person === h.roles06.cuida).g.sexo === "mujer";
		c.solo_uno[distinto ? "distinto" : "mismo"]++; if (ella) c.solo_uno[distinto ? "mujer_distinto" : "mujer_mismo"]++;
	}
	console.log("RESULTADO:" + JSON.stringify({ ...c, modo: [...c.modo] }));
	process.exit(0);
}

const D = CORRIDAS + "/bolsillo-10000/";
const gs = leerJSONL(D + "genotipos.jsonl"), fen = new Map(leerJSONL(D + "fenotipos.jsonl").map((f) => [f.id, f])), hogares = leerJSONL(D + "hogares.jsonl");
const sexoDe = new Map(gs.map((g) => [g.person, g.sexo]));
const parejas = hogares.filter((h) => h.roles06);
const L = ["<!-- chequeo-roles:inicio -->", "## Chequeos de la corrida real 0.6 (h a l)", "", "Generado por `node mins/scripts/chequeo-roles.mjs` sobre `mins/corridas-0.6` (10,000 Mins, harness 0.6, modo **" + [...new Set(parejas.map((h) => h.roles06.modo))].join(", ") + "**). Hogares con pareja de adultos: " + parejas.length + " de " + hogares.length + ".", ""];
const res = [];
const chequeo = (id, nombre, ok, detalle) => { res.push({ id, nombre, ok, detalle }); console.log(`${ok ? "OK   " : "FALLA"} ${id}) ${nombre}: ${detalle}`); };
const modos = new Set(parejas.map((h) => h.roles06.modo));
if (modos.size !== 1 || !modos.has(B.modo)) throw Error(`la corrida de mins/corridas-0.6 no esta en el modo por defecto (${B.modo}): ` + [...modos]);

// h) arreglos por lugar contra el dato y gradiente por decil
{
	L.push("### h) Arreglos de pareja por lugar contra `mx-2024-lugares.json`", "", "Esperado = tabla del lugar (`con_menores_12` si el hogar tiene menores, `todas` si no) ponderada por los hogares simulados de ese lugar. los_dos = los_dos + uno_y_medio; solo_uno = solo él + solo ella. Tolerancia ±5 pp.", "", "| Lugar | Parejas | Arreglo | Esperado % | Simulado % | Dif. (pp) | Dentro |", "|---|---:|---|---:|---:|---:|---|");
	let ok = true, maxd = 0, peor = "", fuera = 0;
	for (const l of LUG) {
		const hs = parejas.filter((h) => h.lugar === l), T = datosLugar().por_lugar[l].parejas;
		const esp = { los_dos: 0, solo_uno: 0, ninguno: 0 };
		for (const h of hs) { const t = h.menores > 0 ? T.con_menores_12 : T.todas; esp.los_dos += t.los_dos.p; esp.solo_uno += t.solo_el.p + t.solo_ella.p; esp.ninguno += t.ninguno.p; }
		for (const a of ARR) {
			const sim = pct(hs.filter((h) => aDato(h.roles06.arreglo) === a).length, hs.length), e = (100 * esp[a]) / hs.length, d = sim - e, bien = Math.abs(d) <= 5;
			if (!bien) { ok = false; fuera++; } if (Math.abs(d) > Math.abs(maxd)) { maxd = d; peor = `${l} ${a}`; }
			L.push(`| ${NOM[l]} | ${hs.length} | ${a} | ${f1(e)} | ${f1(sim)} | ${d >= 0 ? "+" : ""}${f1(d)} | ${bien ? "si" : "**no**"} |`);
		}
	}
	L.push("");
	// por decil (decil_pais final): los_dos sube de deciles bajos a altos
	const dec = (a, b, f = () => true) => { const s = parejas.filter((h) => h.decil_pais >= a && h.decil_pais <= b && f(h)); return { n: s.length, p: pct(s.filter((h) => aDato(h.roles06.arreglo) === "los_dos").length, s.length) }; };
	L.push("**los_dos (los dos trabajan) por decil nacional equivalente, todas las parejas**", "", "| Decil | Parejas | los_dos % | de ellas, uno_y_medio % | los_dos % solo con menores |", "|---:|---:|---:|---:|---:|");
	const serie = [];
	for (let d = 1; d <= 10; d++) {
		const s = parejas.filter((h) => h.decil_pais === d), m = dec(d, d, (h) => h.menores > 0), ld = s.filter((h) => aDato(h.roles06.arreglo) === "los_dos");
		serie.push(pct(ld.length, s.length));
		L.push(`| ${d} | ${s.length} | ${f1(serie.at(-1))} | ${f1(pct(ld.filter((h) => h.roles06.arreglo === "uno_y_medio").length, ld.length))} | ${f1(m.p)} (${m.n}) |`);
	}
	const bajo = dec(1, 3), alto = dec(8, 10), pend = (() => { const xs = serie.map((_, i) => i + 1), mx = media(xs), my = media(serie); return xs.reduce((n, x, i) => n + (x - mx) * (serie[i] - my), 0) / xs.reduce((n, x) => n + (x - mx) ** 2, 0); })();
	L.push("", `Deciles I-III: ${f1(bajo.p)} % (${bajo.n} parejas); VIII-X: ${f1(alto.p)} % (${alto.n}). Pendiente por decil: ${f3(pend)} pp. Dato (parejas con menores, nacional): 41.5 / 38.3 / 37.0 en I-III y 57.0 / 63.2 / 66.1 en VIII-X.`, "");
	chequeo("h", "arreglos por lugar ±5 pp y los_dos sube con el decil", ok && alto.p > bajo.p && pend > 0, `mayor diferencia ${f1(maxd)} pp (${peor}), celdas fuera de ±5: ${fuera} de 12; los_dos I-III ${f1(bajo.p)} % → VIII-X ${f1(alto.p)} %, pendiente ${f3(pend)} pp/decil`);
}
// i) quien cuida en solo_uno: neutral y mexico
{
	const solo = parejas.filter((h) => h.roles06.arreglo === "solo_uno"), cuentaArchivo = { distinto: 0, mujer_distinto: 0, mismo: 0, mujer_mismo: 0 };
	for (const h of solo) { const ad = h.integrantes.filter((i) => i.relacion === "adulto"), distinto = sexoDe.get(ad[0].person) !== sexoDe.get(ad[1].person), ella = sexoDe.get(h.roles06.cuida) === "mujer"; cuentaArchivo[distinto ? "distinto" : "mismo"]++; if (ella) cuentaArchivo[distinto ? "mujer_distinto" : "mujer_mismo"]++; }
	const hijo = (modo) => { const env = { ...process.env, MINS_REGLAS: "0.6mx", MINS_ROLES: modo }; delete env.MINS_MEZCLA;
		const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--hijo"], { cwd: RAIZ, env, encoding: "utf8", maxBuffer: 1 << 26 });
		const l = (r.stdout ?? "").split("\n").find((x) => x.startsWith("RESULTADO:")); if (!l) throw Error("hijo sin resultado: " + r.stderr); return JSON.parse(l.slice(10)); };
	const neu = hijo("neutral"), mex = hijo("mexico");
	const control = mex.solo_uno.distinto === cuentaArchivo.distinto && mex.solo_uno.mujer_distinto === cuentaArchivo.mujer_distinto && mex.solo_uno.mismo === cuentaArchivo.mismo && mex.solo_uno.mujer_mismo === cuentaArchivo.mujer_mismo;
	const pN = pct(neu.solo_uno.mujer_distinto, neu.solo_uno.distinto), pM = pct(cuentaArchivo.mujer_distinto, cuentaArchivo.distinto);
	L.push("### i) Quién cuida en solo_uno (% de mujeres, parejas de distinto sexo)", "", "| Modo | Origen | Parejas solo_uno de distinto sexo | Cuida una mujer | % | Mismo sexo: cuida una mujer (de) | Meta |", "|---|---|---:|---:|---:|---:|---|",
		`| mexico (por defecto) | corridas-0.6 (archivos) | ${cuentaArchivo.distinto} | ${cuentaArchivo.mujer_distinto} | ${f1(pM)} | ${cuentaArchivo.mujer_mismo} de ${cuentaArchivo.mismo} | > 90 |`,
		`| mexico | en proceso (control) | ${mex.solo_uno.distinto} | ${mex.solo_uno.mujer_distinto} | ${f1(pct(mex.solo_uno.mujer_distinto, mex.solo_uno.distinto))} | ${mex.solo_uno.mujer_mismo} de ${mex.solo_uno.mismo} | igual a los archivos: ${control ? "si" : "**no**"} |`,
		`| neutral | en proceso (MINS_ROLES=neutral, sin escribir) | ${neu.solo_uno.distinto} | ${neu.solo_uno.mujer_distinto} | ${f1(pN)} | ${neu.solo_uno.mujer_mismo} de ${neu.solo_uno.mismo} | 50 ± 5 |`, "",
		`Arreglos en mexico: ${JSON.stringify(mex.arreglos)}; en neutral: ${JSON.stringify(neu.arreglos)} (el arreglo no depende del modo: misma clave y mismas probabilidades). Quien cubre el cuidado en mexico: ${JSON.stringify(mex.cubre)}; en neutral: ${JSON.stringify(neu.cubre)}. Con mismo sexo, mexico sortea neutral (cerca de 50 %).`, "");
	chequeo("i", "solo_uno: mujeres que cuidan > 90 en mexico (por defecto) y ≈ 50 ±5 con MINS_ROLES=neutral", Math.abs(pN - 50) <= 5 && pM > 90 && control && mex.modo.join() === "mexico" && neu.modo.join() === "neutral", `mexico (archivos) ${f1(pM)} % (${cuentaArchivo.mujer_mismo !== undefined ? cuentaArchivo.mujer_distinto : ""}/${cuentaArchivo.distinto}); neutral ${f1(pN)} % (${neu.solo_uno.mujer_distinto}/${neu.solo_uno.distinto}); control mexico en proceso = archivos: ${control}`);
}
// j) tiempo de quien trabaja y cuida
{
	const por = {}; let n = 0;
	for (const h of parejas) for (const i of h.integrantes.filter((i) => i.relacion === "adulto")) { (por[i.rol_pareja] ??= []).push(fen.get(i.min_id).tiempo); n++; }
	const orden = ["trabaja_y_cuida", "trabaja", "cuida_y_trabaja_poco", "provee", "cuida", "sin_empleo"], otros = Object.entries(por).filter(([k]) => k !== "trabaja_y_cuida").flatMap(([, v]) => v);
	L.push("### j) Tiempo medio por papel (adultos de hogares con pareja; fenotipo final, 0 a 1)", "", "| Papel | Adultos | Tiempo medio |", "|---|---:|---:|", ...orden.filter((k) => por[k]).map((k) => `| ${k} | ${por[k].length} | ${f3(media(por[k]))} |`), "", `Los demás adultos en pareja (todos menos trabaja_y_cuida): ${otros.length}, tiempo medio ${f3(media(otros))}.`, "");
	const a = media(por.trabaja_y_cuida), b = media(otros), c = media(por.trabaja);
	chequeo("j", "quien trabaja y cuida tiene menos tiempo que los demás en pareja", a < b && a < c, `trabaja_y_cuida ${f3(a)} < resto ${f3(b)} y < trabaja ${f3(c)} (${por.trabaja_y_cuida.length} adultos)`);
}
// k) cuidado pagado
{
	const apl = parejas.filter((h) => h.roles06.cubre !== "no_aplica"), cub = (s, c) => s.filter((h) => h.roles06.cubre === c).length;
	L.push("### k) Quién cubre el cuidado (los dos trabajan, con menores): pagado por decil", "", "| Decil | Hogares con cuidado por cubrir | otro_adulto % | pagado % | nadie % | Costo mensual del pagado (MXN) |", "|---:|---:|---:|---:|---:|---:|");
	const pp = [];
	for (let d = 1; d <= 10; d++) { const s = apl.filter((h) => h.decil_pais === d), costo = s.filter((h) => h.roles06.cubre === "pagado").map((h) => h.roles06.costo_cuidado); pp.push(pct(cub(s, "pagado"), s.length));
		L.push(`| ${d} | ${s.length} | ${f1(pct(cub(s, "otro_adulto"), s.length))} | ${f1(pp.at(-1))} (${cub(s, "pagado")}) | ${f1(pct(cub(s, "nadie"), s.length))} | ${costo.length ? Math.round(media(costo)) : "—"} |`); }
	const bajo = apl.filter((h) => h.decil_pais <= 3), alto = apl.filter((h) => h.decil_pais >= 8);
	// disponible del hogar antes del cuidado = suma del disponible final + gasto de salud (las transferencias suman cero dentro del hogar)
	const pag = apl.filter((h) => h.roles06.cubre === "pagado"); let negativos = 0, sinCosto = 0, minDespues = Infinity;
	for (const h of pag) { const fin = h.integrantes.reduce((n, i) => n + fen.get(i.min_id).disponibleMXN, 0), salud = h.integrantes.reduce((n, i) => n + (fen.get(i.min_id).gasto_salud ?? 0), 0), despues = fin + salud; minDespues = Math.min(minDespues, despues); if (despues < -1) negativos++; if (!(h.roles06.costo_cuidado > 0)) sinCosto++; }
	const pagadosFinalNeg = pag.filter((h) => h.integrantes.reduce((n, i) => n + fen.get(i.min_id).disponibleMXN, 0) < 0).length, ajenos = apl.filter((h) => h.roles06.cubre !== "pagado" && h.roles06.costo_cuidado !== 0).length;
	L.push("", `Deciles I-III: pagado ${f1(pct(cub(bajo, "pagado"), bajo.length))} % de ${bajo.length}; VIII-X: ${f1(pct(cub(alto, "pagado"), alto.length))} % de ${alto.length}. Hogares con cuidado pagado: ${pag.length}; su disponible después del cuidado (antes de la salud) es ≥ 0 en todos: **${negativos === 0 ? "si" : "no (" + negativos + ")"}** (mínimo ${Math.round(minDespues)} MXN). Con pagado y sin costo: ${sinCosto}. Con costo sin ser pagado: ${ajenos}. Hogares pagados que terminan con disponible < 0 (por la salud, no por el cuidado): ${pagadosFinalNeg}.`, "");
	chequeo("k", "pagado: decil 10 > decil 1 y el cuidado no deja a nadie en negativo", pp[9] > pp[0] && negativos === 0 && sinCosto === 0 && ajenos === 0 && pag.length > 0, `pagado decil 10 ${f1(pp[9])} % > decil 1 ${f1(pp[0])} % (I-III ${f1(pct(cub(bajo, "pagado"), bajo.length))} → VIII-X ${f1(pct(cub(alto, "pagado"), alto.length))}); ${pag.length} hogares pagan, ${negativos} quedan con disponible < 0 por el cuidado (mínimo ${Math.round(minDespues)})`);
}
// l) 0.5 intacto y pruebas del modulo
{
	const git = (...a) => spawnSync("git", a, { cwd: RAIZ, encoding: "buffer" }), envLimpio = { ...process.env }; delete envLimpio.MINS_ROLES; delete envLimpio.MINS_MEZCLA;
	const p = spawnSync(process.execPath, ["mins/propuestas-mx/scripts/prueba-roles-genero.mjs"], { cwd: RAIZ, encoding: "utf8", env: { ...envLimpio, MINS_REGLAS: "0.6mx" }, maxBuffer: 1 << 26 });
	const ultima = (p.stdout ?? "").trim().split("\n").at(-1), checks = ((p.stdout ?? "").match(/^✔ /gm) ?? []).length;
	let filas = [], ok05 = true, stat = "", cambiados = "", h05 = { status: "omitido" };
	if (process.argv.includes("--sin-05")) L.push("### l) Reglas 0.5 intactas y pruebas del módulo", "", "0.5: omitido (--sin-05).", "");
	else {
		h05 = spawnSync(process.execPath, ["mins/harness.mjs", "--reglas", "0.5", "--sin-red"], { cwd: RAIZ, encoding: "utf8", env: { ...envLimpio, MINS_REGLAS: "0.5" } });
		const manif = []; const rec = (d) => { for (const n of readdirSync(join(RAIZ, d))) { const q = d + "/" + n; if (statSync(join(RAIZ, q)).isDirectory()) rec(q); else if (n === "manifiesto.json") manif.push(q); } }; rec("mins/corridas-0.5");
		const sha = (b) => createHash("sha256").update(b).digest("hex");
		for (const m of manif) { const a = sha(readFileSync(join(RAIZ, m))), g = git("show", "HEAD:" + m), b = g.status === 0 ? sha(g.stdout) : "(no esta en git)"; filas.push({ m, a, b, igual: a === b }); }
		stat = git("diff", "--stat", "mins/corridas-0.5").stdout.toString().trim(); cambiados = git("status", "--short", "mins/corridas-0.5").stdout.toString().trim();
		ok05 = h05.status === 0 && filas.every((x) => x.igual) && stat === "" && cambiados === "";
		L.push("### l) Reglas 0.5 intactas y pruebas del módulo", "", `Se rehizo \`node mins/harness.mjs --reglas 0.5 --sin-red\` (salida ${h05.status}) y se comparó el sha256 de cada manifiesto con el de \`git HEAD\`.`, "", "| Manifiesto | sha256 hoy | sha256 en git | Igual |", "|---|---|---|---|", ...filas.map((x) => `| ${x.m} | ${x.a.slice(0, 16)}… | ${x.b.slice(0, 16)}… | ${x.igual ? "si" : "**no**"} |`), "", `\`git diff --stat mins/corridas-0.5\`: ${stat || "vacío"}. \`git status --short mins/corridas-0.5\`: ${cambiados || "vacío"}.`, "");
	}
	L.push(`\`node mins/scripts/prueba-roles-genero.mjs\`: salida ${p.status}, ${checks} pruebas con ✔; última línea: «${ultima}».`, "");
	chequeo("l", "0.5 intacto y prueba-roles-genero.mjs pasa", ok05 && p.status === 0, `harness 0.5 salida ${h05.status}; ${filas.filter((x) => x.igual).length}/${filas.length} manifiestos iguales a git; git diff ${stat === "" ? "vacío" : "CON CAMBIOS"}; prueba-roles-genero: salida ${p.status} (${checks} pruebas ✔)`);
}
L.splice(4, 0, "| Chequeo | Resultado | Detalle |", "|---|---|---|", ...res.map((r) => `| ${r.id}) ${r.nombre} | ${r.ok ? "pasa" : "**falla**"} | ${r.detalle} |`), "");
L.push("<!-- chequeo-roles:fin -->");
const ruta = join(RAIZ, "mins/propuestas-mx/tablas-roles-0.6mx.md"), previo = existsSync(ruta) ? readFileSync(ruta, "utf8") : "", sec = L.join("\n") + "\n";
const i0 = previo.indexOf("<!-- chequeo-roles:inicio -->"), i1 = previo.indexOf("<!-- chequeo-roles:fin -->");
writeFileSync(ruta, i0 >= 0 && i1 > i0 ? previo.slice(0, i0) + sec + previo.slice(i1 + "<!-- chequeo-roles:fin -->".length).replace(/^\r?\n/, "") : previo.trimEnd() + "\n\n" + sec);
const fallan = res.filter((r) => !r.ok);
console.log(`\nchequeo-roles: ${fallan.length ? `FALLA (${fallan.map((r) => r.id).join(", ")})` : "todo ok"} · mins/propuestas-mx/tablas-roles-0.6mx.md`);
process.exit(fallan.length ? 1 : 0);
