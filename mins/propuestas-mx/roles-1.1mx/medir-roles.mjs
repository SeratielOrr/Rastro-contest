// T18 · Mide la capa de roles 1.1mx sin red: chequeos de roles de mexico-datos (h a k de chequeo-roles.mjs, adaptados a 1.1) y qué cambia
// frente a 1.1 en ingreso, tiempo, «le alcanza», intención de la fórmula (los 10,000 y las dos muestras de la puerta).
// Uso: node mins/propuestas-mx/roles-1.1mx/medir-roles.mjs <laboratorio>   (laboratorio armado por laboratorio.ps1, con corridas-1.1mx)
// Escribe resultados/medir-roles.json y resultados/tablas-roles-1.1mx.md junto a este script (en el worktree, no en el laboratorio).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const BASE = process.argv[3] ?? "1.1", VAR = { "1.1": "1.1mx", "1.1c": "1.1c-mx" }[BASE];
if (!VAR) throw Error("base: 1.1 o 1.1c");
const AQUI = dirname(fileURLToPath(import.meta.url)), REPO = join(AQUI, "../../.."), SALIDA = join(AQUI, "resultados", BASE === "1.1" ? "" : VAR);
const LAB = process.argv[2];
if (!LAB) throw Error("uso: node medir-roles.mjs <laboratorio>");
process.chdir(LAB);
process.env.MINS_REGLAS = VAR;
const imp = (p) => import(pathToFileURL(join(LAB, p)).href);
const { reglas: R } = await imp("mins/scripts/comun.mjs");
const { leerHogares } = await imp("mins/scripts/hogares.mjs"), { procesar } = await imp("mins/scripts/salud-familia.mjs"), { mensaje } = await imp("mins/scripts/estado.mjs"), { tarjeta } = await imp("mins/scripts/lectura.mjs");
const { bloqueRoles, modoRoles } = await imp("mins/propuestas-mx/roles-1.1mx/roles-mx.mjs");
const B = bloqueRoles(R);
if (modoRoles(B) !== "mx") throw Error("medir-roles mide el modo mx (quita MINS_ROLES)");
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1), f3 = (x) => (Math.round(x * 1000) / 1000).toFixed(3), pct = (n, d) => (d ? (100 * n) / d : NaN);
const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN), mediana = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const C = { "1.1": join(REPO, `mins/corridas-${BASE}`), "1.1mx": join(LAB, `mins/corridas-${VAR}`) };   // claves fijas: "1.1" = base, "1.1mx" = variante
const JL = (p) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const L10 = (v, f) => JL(join(C[v], "bolsillo-10000", f));
const G = L10("1.1mx", "genotipos.jsonl"), gDe = new Map(G.map((g) => [g.id, g])), sexoDe = new Map(G.map((g) => [g.person, g.sexo]));
const F = { "1.1": new Map(L10("1.1", "fenotipos.jsonl").map((f) => [f.id, f])), "1.1mx": new Map(L10("1.1mx", "fenotipos.jsonl").map((f) => [f.id, f])) };
const H = { "1.1": L10("1.1", "hogares.jsonl"), "1.1mx": L10("1.1mx", "hogares.jsonl") };
const out = { reglas: R.version, base: BASE, modo: "mx", nota: "En este archivo, «1.1» es la base (" + BASE + ") y «1.1mx» la variante (" + VAR + ").", chequeos: [], cambios: {} };
const MD = ["# Roles " + VAR + " · layer measured without network", "", "Written by `medir-roles.mjs` in the lab of `laboratorio.ps1` (no network). Compares `corridas-" + VAR + "` (mode mx) with the repo's `corridas-" + BASE + "`. Columns \"1.1\" = base " + BASE + ", \"1.1mx\" = " + VAR + ".", ""];
const chequeo = (id, nombre, ok, detalle) => { out.chequeos.push({ id, nombre, ok, detalle }); console.log(`${ok ? "OK   " : "FALLA"} ${id}) ${nombre}: ${detalle}`); };
// hogares en proceso (roles06.cubre y costo no se guardan en hogares.jsonl)
const hogares = leerHogares(G);
for (const h of hogares) procesar(h);
const parejas = hogares.filter((h) => h.roles06);
const ARR = ["los_dos", "solo_uno", "ninguno"], aDato = (a) => (a === "uno_y_medio" ? "los_dos" : a);
{ // h
	let ok = true, maxd = 0, peor = "", fuera = 0; const filas = [];
	for (const l of Object.keys(B.arreglos)) {
		const hs = parejas.filter((h) => h.lugar === l), esp = { los_dos: 0, solo_uno: 0, ninguno: 0 };
		for (const h of hs) { const t = h.menores > 0 ? B.arreglos[l].con_menores_12 : B.arreglos[l].todas; esp.los_dos += t.los_dos.p; esp.solo_uno += t.solo_el.p + t.solo_ella.p; esp.ninguno += t.ninguno.p; }
		for (const a of ARR) { const sim = pct(hs.filter((h) => aDato(h.roles06.arreglo) === a).length, hs.length), e = (100 * esp[a]) / hs.length, d = sim - e; if (Math.abs(d) > 5) { ok = false; fuera++; } if (Math.abs(d) > Math.abs(maxd)) { maxd = d; peor = `${l} ${a}`; } filas.push(`| ${l} | ${hs.length} | ${a} | ${f1(e)} | ${f1(sim)} | ${f1(d)} |`); }
	}
	const serie = []; for (let d = 1; d <= 10; d++) { const s = parejas.filter((h) => h.decil_nacional === d); serie.push(pct(s.filter((h) => aDato(h.roles06.arreglo) === "los_dos").length, s.length)); }
	const bajo = media(serie.slice(0, 3)), alto = media(serie.slice(7));
	out.cambios.arreglos = Object.fromEntries(["los_dos", "uno_y_medio", "solo_uno", "ninguno"].map((a) => [a, parejas.filter((h) => h.roles06.arreglo === a).length]));
	MD.push("## h) Couple arrangements by place (±5 pts of the data)", "", "| Place | Couples | Arrangement | Data % | Simulated % | Diff. |", "|---|---:|---|---:|---:|---:|", ...filas, "", `both work (los_dos) by national decile: ${serie.map(f1).join(" · ")}.`, "");
	chequeo("h", "arreglos por lugar ±5 pp y los_dos sube con el decil", ok && alto > bajo, `mayor diferencia ${f1(maxd)} pp (${peor}); fuera de ±5: ${fuera} de 12; los_dos I-III ${f1(bajo)} % → VIII-X ${f1(alto)} %`);
}
{ // i
	const solo = parejas.filter((h) => h.roles06.arreglo === "solo_uno"), c = { distinto: 0, mujer: 0, mismo: 0, mujer_mismo: 0 };
	for (const h of solo) { const ad = h.miembros.filter((m) => m.rel === "adulto"), dist = ad[0].g.sexo !== ad[1].g.sexo, ella = sexoDe.get(h.roles06.cuida) === "mujer"; c[dist ? "distinto" : "mismo"]++; if (ella) c[dist ? "mujer" : "mujer_mismo"]++; }
	const dist = parejas.filter((h) => { const ad = h.miembros.filter((m) => m.rel === "adulto"); return ad[0].g.sexo !== ad[1].g.sexo; }), m2 = dist.filter((h) => sexoDe.get(h.roles06.cuida) === "mujer").length;
	out.cambios.quien_cuida = { solo_uno: c, distinto_sexo_cuida_mujer_pct: pct(m2, dist.length) };
	chequeo("i", "solo_uno en parejas de distinto sexo: cuida una mujer > 90 %", pct(c.mujer, c.distinto) > 90, `${f1(pct(c.mujer, c.distinto))} % (${c.mujer}/${c.distinto}); mismo sexo ${c.mujer_mismo}/${c.mismo}; todos los arreglos, distinto sexo: cuida la mujer en ${f1(pct(m2, dist.length))} %`);
}
{ // j
	const por = {}; for (const h of parejas) for (const m of h.miembros.filter((m) => m.rel === "adulto")) (por[m.rol_pareja] ??= []).push(F["1.1mx"].get(m.g.id).tiempo);
	const otros = Object.entries(por).filter(([k]) => k !== "trabaja_y_cuida").flatMap(([, v]) => v), a = media(por.trabaja_y_cuida ?? []), b = media(otros), c = media(por.trabaja ?? []);
	MD.push("## j) Mean time by role (final phenotype, 0 to 1)", "", "| Role | Adults | Mean time |", "|---|---:|---:|", ...Object.entries(por).sort().map(([k, v]) => `| ${k} | ${v.length} | ${f3(media(v))} |`), "");
	chequeo("j", "quien trabaja y cuida tiene menos tiempo que los demás en pareja", a < b && a < c, `trabaja_y_cuida ${f3(a)} < resto ${f3(b)} y < trabaja ${f3(c)}`);
}
{ // k
	const apl = parejas.filter((h) => h.roles06.cubre !== "no_aplica"), pp = []; for (let d = 1; d <= 10; d++) { const s = apl.filter((h) => h.decil_nacional === d); pp.push(pct(s.filter((h) => h.roles06.cubre === "pagado").length, s.length)); }
	const pag = apl.filter((h) => h.roles06.cubre === "pagado"), sinCosto = pag.filter((h) => !(h.roles06.costo_cuidado > 0)).length;
	out.cambios.cubre = Object.fromEntries(["otro_adulto", "pagado", "nadie"].map((k) => [k, apl.filter((h) => h.roles06.cubre === k).length]));
	out.cambios.cubre_pagado_por_decil = pp;
	chequeo("k", "cuidado pagado: decil 10 > decil 1, con costo", pp[9] > pp[0] && sinCosto === 0 && pag.length > 0, `pagado decil 1 ${f1(pp[0])} % → decil 10 ${f1(pp[9])} %; ${pag.length} hogares pagan; sin costo ${sinCosto}; quién cubre ${JSON.stringify(out.cambios.cubre)}`);
}
{ // m
	const G11 = L10("1.1", "genotipos.jsonl"), igualG = JSON.stringify(G11) === JSON.stringify(G);
	const miembros = (hs) => JSON.stringify(hs.map((h) => [h.id, h.tipo, h.menores, h.lugar, h.integrantes.map((i) => i.min_id)]));
	const igualH = miembros(H["1.1"]) === miembros(H["1.1mx"]);
	chequeo("m", "1.1mx no cambia genotipos ni la composición de los hogares", igualG && igualH, `genotipos iguales: ${igualG}; hogares (id, tipo, menores, lugar, integrantes) iguales: ${igualH}`);
}
{ // cambios en los 10,000
	const ids = G.map((g) => g.id);
	const rolDe = new Map(); for (const h of H["1.1mx"]) for (const i of h.integrantes) rolDe.set(i.min_id, i.rol_pareja ?? "sin_pareja");
	const rol11 = new Map(); for (const h of H["1.1"]) for (const i of h.integrantes) rol11.set(i.min_id, i.rol_pareja ?? "sin_pareja");
	const porRol = {}; for (const id of ids) (porRol[rolDe.get(id)] ??= []).push(id);
	const fila = (r, s) => ({ papel: r, mins: s.length, mujeres_pct: pct(s.filter((id) => gDe.get(id).sexo === "mujer").length, s.length), ingreso_mediano_11: mediana(s.map((id) => F["1.1"].get(id).ingresoMXN)), ingreso_mediano_mx: mediana(s.map((id) => F["1.1mx"].get(id).ingresoMXN)), tiempo_11: media(s.map((id) => F["1.1"].get(id).tiempo)), tiempo_mx: media(s.map((id) => F["1.1mx"].get(id).tiempo)) });
	out.cambios.por_papel = Object.entries(porRol).sort().map(([r, s]) => fila(r, s));
	out.cambios.mins = { total: ids.length, ingreso_cambia_mas_1pct: ids.filter((id) => Math.abs(F["1.1mx"].get(id).ingresoMXN / Math.max(1, F["1.1"].get(id).ingresoMXN) - 1) > 0.01).length, tiempo_cambia: ids.filter((id) => Math.abs(F["1.1mx"].get(id).tiempo - F["1.1"].get(id).tiempo) > 1e-9).length, disponible_cambia: ids.filter((id) => Math.abs(F["1.1mx"].get(id).disponibleMXN - F["1.1"].get(id).disponibleMXN) > 0.5).length };
	const solo = (v, rm) => { const s = G.filter((g) => rm.get(g.id) === "cuida"); return { mins: s.length, mujeres_pct: pct(s.filter((g) => g.sexo === "mujer").length, s.length), ingreso_mediano: mediana(s.map((g) => F[v].get(g.id).ingresoMXN)) }; };
	out.cambios.solo_cuida = { "1.1": solo("1.1", rol11), "1.1mx": solo("1.1mx", rolDe) };
	const sexoCuida = (rm, papeles) => { const s = G.filter((g) => papeles.includes(rm.get(g.id))); return { mins: s.length, mujeres_pct: pct(s.filter((g) => g.sexo === "mujer").length, s.length) }; };
	out.cambios.cuidan = { "1.1": sexoCuida(rol11, ["cuida"]), "1.1mx": sexoCuida(rolDe, ["cuida", "trabaja_y_cuida", "cuida_y_trabaja_poco"]) };
	const S = out.cambios.solo_cuida;
	MD.push("## Changes against 1.1 (10,000 Mins)", "", `Income changes by more than 1 %: ${out.cambios.mins.ingreso_cambia_mas_1pct}; time changes: ${out.cambios.mins.tiempo_cambia}; available money changes: ${out.cambios.mins.disponible_cambia}.`, "",
		"| Role (1.1mx) | Mins | Women % | Median income 1.1 | Median income 1.1mx | Time 1.1 | Time 1.1mx |", "|---|---:|---:|---:|---:|---:|---:|",
		...out.cambios.por_papel.map((x) => `| ${x.papel} | ${x.mins} | ${f1(x.mujeres_pct)} | ${Math.round(x.ingreso_mediano_11)} | ${Math.round(x.ingreso_mediano_mx)} | ${f3(x.tiempo_11)} | ${f3(x.tiempo_mx)} |`), "",
		`Only cares (cuida): 1.1 ${S["1.1"].mins} Mins (${f1(S["1.1"].mujeres_pct)} % women, median income ${Math.round(S["1.1"].ingreso_mediano)}); 1.1mx ${S["1.1mx"].mins} (${f1(S["1.1mx"].mujeres_pct)} % women, median income ${Math.round(S["1.1mx"].ingreso_mediano)}).`, "");
}
{ // muestras de la puerta
	const muestras = { original: JL(join(C["1.1"], "muestra-100/genotipos.jsonl")).map((g) => g.id), replica: JSON.parse(readFileSync(join(LAB, "mins/muestra-replica.json"), "utf8")).mins.map((m) => m.min_id) };
	const rolMx = new Map(); for (const h of H["1.1mx"]) for (const i of h.integrantes) rolMx.set(i.min_id, i.rol_pareja);
	out.cambios.muestras = {};
	for (const [k, ids] of Object.entries(muestras)) for (const mid of ["m1_hb17", "m2_anuncioA", "m3_a22"]) {
		const Mx = mensaje(mid); let fen = 0, alc = 0, rol = 0; const dI = [];
		for (const id of ids) { const a = F["1.1"].get(id), b = F["1.1mx"].get(id), g = gDe.get(id);
			if (Math.abs(a.ingresoMXN - b.ingresoMXN) > 0.5 || Math.abs(a.tiempo - b.tiempo) > 1e-9 || Math.abs(a.disponibleMXN - b.disponibleMXN) > 0.5) fen++;
			const ta = tarjeta(g, a, Mx.prop), tb = tarjeta(g, b, Mx.prop); if (ta.le_alcanza !== tb.le_alcanza) alc++; dI.push(Math.abs(ta.p_intencion - tb.p_intencion));
			if (rolMx.get(id) && rolMx.get(id) !== "ambos") rol++; }
		out.cambios.muestras[`${k}|${mid}`] = { mins: ids.length, fenotipo_cambia: fen, papel_nuevo: rol, le_alcanza_cambia: alc, p_intencion_formula_mueve_media: media(dI), p_intencion_formula_mueve_max: Math.max(...dI) };
	}
	MD.push("## Gate samples (formula side, no network)", "", "| Sample · message | Mins | Phenotype changes | With an mx role | \"Can afford\" changes | Formula: mean change of p_intencion | max |", "|---|---:|---:|---:|---:|---:|---:|",
		...Object.entries(out.cambios.muestras).map(([k, x]) => `| ${k} | ${x.mins} | ${x.fenotipo_cambia} | ${x.papel_nuevo} | ${x.le_alcanza_cambia} | ${f3(x.p_intencion_formula_mueve_media)} | ${f3(x.p_intencion_formula_mueve_max)} |`), "");
}
MD.splice(4, 0, "| Check | Result | Detail |", "|---|---|---|", ...out.chequeos.map((c) => `| ${c.id}) ${c.nombre} | ${c.ok ? "pass" : "**fail**"} | ${c.detalle} |`), "");
mkdirSync(SALIDA, { recursive: true });
writeFileSync(join(SALIDA, "medir-roles.json"), JSON.stringify(out, null, 1) + "\n");
writeFileSync(join(SALIDA, BASE === "1.1" ? "tablas-roles-1.1mx.md" : `tablas-roles-${VAR}.md`), MD.join("\n") + "\n");
console.log(`medir-roles: ${out.chequeos.filter((c) => c.ok).length} de ${out.chequeos.length} chequeos ok`);
process.exitCode = out.chequeos.every((c) => c.ok) ? 0 : 1;