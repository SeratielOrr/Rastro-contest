// Fase 1b · Mediciones contra el prototipo (familias §1 a §7), pruebas de hogar, familia promedio y tablas. Sin red.
// Uso: MINS_REGLAS=0.3 node mins/scripts/medir-1b.mjs
import { CORRIDAS, escribir, escribirJSON, leerJSON, leerJSONL, r3, reglas as R , VERSION } from "./comun.mjs";
import { fenotipo, lectura } from "./fenotipo.mjs";
import { existsSync } from "node:fs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { armarGrupos, aristasHogar, estratos } from "./grupos.mjs";
import { campana, importar } from "./comun.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");

const P = R.propuestas_prueba, T = R.transferencias;
const ref = leerJSON("mins/referencias/prototipo-familias.json");
const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), fs = leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`);
const fen = new Map(fs.map((f) => [f.id, f]));
const hogares = leerHogares(gs); estratos(hogares, fen);
const hDe = new Map(); for (const h of hogares) for (const mm of h.miembros) hDe.set(mm.g.id, { h, rel: mm.rel });
const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const mediana = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
const tramoEdad = (e) => R.cortes_edad.find((c) => e >= c.desde && e <= c.hasta).id;
const pearson = (pares) => { const ma = media(pares.map((p) => p[0])), mb = media(pares.map((p) => p[1])); let s = 0, a = 0, b = 0; for (const [x, y] of pares) { s += (x - ma) * (y - mb); a += (x - ma) ** 2; b += (y - mb) ** 2; } return s / Math.sqrt(a * b); };
const out = {}, comp = [];
const cmp = (seccion, nombre, construido, prototipo, tipo = "media") => {
	const d = construido - prototipo; const tol = tipo === "conteo" ? Math.max(1, Math.abs(prototipo) * 0.02) : 0.02;
	comp.push({ seccion, nombre, construido: tipo === "conteo" ? construido : r3(construido), prototipo, dif: r3(d), dentro: Math.abs(d) <= tol + 1e-9 });
};
// §1
const tipos = ["unipersonal", "pareja", "nuclear", "monoparental", "extendido", "companeros"];
cmp("§1", "hogares", hogares.length, ref.hogares, "conteo");
for (const t of tipos) { const hs = hogares.filter((h) => h.tipo === t), r = ref.tipos.find((x) => x.tipo === t); cmp("§1", `hogares ${t}`, hs.length, r.hogares, "conteo"); cmp("§1", `menores ${t}`, hs.reduce((n, h) => n + h.menores, 0), r.menores, "conteo"); }
cmp("§1", "tamaño medio", media(hogares.map((h) => h.miembros.length + h.menores)), ref.tamano_medio);
const jov = gs.filter((g) => g.edad <= 29), jovHijo = jov.filter((g) => hDe.get(g.id).rel === "hijo");
cmp("§1", "jóvenes con sus padres", jovHijo.length, ref.jovenes.con_padres, "conteo");
cmp("§1", "mujeres", gs.filter((g) => g.sexo === "mujer").length, ref.sexo.mujer, "conteo");
// §2 triángulo
// La corrida base 0.2 es un dato generado que no siempre está en la copia limpia. Si falta, se avisa
// claro y se omiten solo las columnas 0.2; las comparaciones contra la versión actual siguen igual.
const F02 = "mins/corridas/bolsillo-10000/fenotipos.jsonl";
const hayF02 = existsSync(F02);
if (!hayF02)
	console.error(`[medir-1b] requiere-datos: falta la corrida base 0.2 (${F02}). Para generarla: node mins/harness.mjs --sin-red --reglas 0.2. Se omite la comparación 0.2 vs ${VERSION}.`);
const f02 = hayF02 ? new Map(leerJSONL(F02).map((f) => [f.id, f])) : null;
out.triangulo = R.cortes_edad.map((c) => { const g = gs.filter((x) => tramoEdad(x.edad) === c.id); const v = (k, m) => (m ? media(g.map((x) => m.get(x.id)[k])) : null);
	return { tramo: c.id, mins: g.length, t02: r3(v("tiempo", f02)), t03: r3(v("tiempo", fen)), d02: r3(v("dinero", f02)), d03: r3(v("dinero", fen)), e02: r3(v("energia", f02)), e03: r3(v("energia", fen)), disp02: f02 ? mediana(g.map((x) => f02.get(x.id).disponibleMXN)) : null, disp03: Math.round(mediana(g.map((x) => fen.get(x.id).disponibleMXN))) }; });
for (const t of out.triangulo) { const r = ref.triangulo.find((x) => x.tramo === t.tramo); for (const k of ["t03", "d03", "e03"]) cmp("§2", `${t.tramo} ${k}`, t[k], r[k]); }
// §3 transferencias
const lec = (g, f, p) => lectura(g, f, P[p]);
const g03 = (g) => ({ ...g, a_cargo: fen.get(g.id).a_cargo });
out.transferencias = [1, 2, 3, 4, 5].map((e) => { const js = jovHijo.filter((g) => hDe.get(g.id).h.estrato === e), z = js.map((g) => fen.get(g.id));
	return { estrato: e, jovenes: js.length, pct_con_apoyo: pct(z.filter((q) => q.apoyo >= T.etiquetas.con_apoyo).length, js.length), apoyo_medio_MXN: Math.round(media(z.map((q) => q.recibido)) ?? 0), dinero_antes: f02 ? r3(media(js.map((g) => f02.get(g.id).dinero))) : null, dinero_despues: r3(media(z.map((q) => q.dinero))),
		bloq_bolsillo_antes: f02 ? pct(js.filter((g) => lec(g, f02.get(g.id), "bolsillo").bloqueado).length, js.length) : null, bloq_bolsillo_despues: pct(js.filter((g) => lec(g03(g), fen.get(g.id), "bolsillo").bloqueado).length, js.length),
		intencion_ahorra_tiempo_despues: r3(media(js.map((g) => lec(g03(g), fen.get(g.id), "ahorra_tiempo").p_intencion))) }; });
for (const t of out.transferencias) { const r = ref.transferencias.find((x) => x.estrato === t.estrato); cmp("§3", `estrato ${t.estrato} jóvenes`, t.jovenes, r.jovenes, "conteo"); cmp("§3", `estrato ${t.estrato} dinero después`, t.dinero_despues, r.dinero_despues); cmp("§3", `estrato ${t.estrato} apoyo medio MXN`, t.apoyo_medio_MXN, r.apoyo_medio_MXN, "conteo"); }
cmp("§3", "jóvenes que aportan a sus padres", jovHijo.filter((g) => fen.get(g.id).dado > 0).length, ref.jovenes_aportan.n, "conteo");
// §5 salud
const graves = gs.filter((g) => fen.get(g.id).salud === "grave");
out.salud_grave_por_estrato = [1, 2, 3, 4, 5].map((e) => { const x = graves.filter((g) => hDe.get(g.id).h.estrato === e); return { estrato: e, graves: x.length, sin_atencion_pct: pct(x.filter((g) => !fen.get(g.id).atendido).length, x.length) }; });
const grupoS = (fn) => { const x = gs.filter(fn); return { n: x.length, tiempo: r3(media(x.map((g) => fen.get(g.id).tiempo))), energia: r3(media(x.map((g) => fen.get(g.id).energia))), dinero: r3(media(x.map((g) => fen.get(g.id).dinero))) }; };
out.salud_efecto = { sano: grupoS((g) => fen.get(g.id).salud === "sano"), leve: grupoS((g) => fen.get(g.id).salud === "leve"), grave_atendido: grupoS((g) => fen.get(g.id).salud === "grave" && fen.get(g.id).atendido), grave_sin_atencion: grupoS((g) => fen.get(g.id).salud === "grave" && !fen.get(g.id).atendido), cuidadores: grupoS((g) => fen.get(g.id).cuida > 0) };
for (const [k, v] of Object.entries(out.salud_efecto)) { const r = ref.salud_efecto[k]; cmp("§5", `${k} n`, v.n, r.n, "conteo"); cmp("§5", `${k} energía`, v.energia, r.energia); cmp("§5", `${k} tiempo`, v.tiempo, r.tiempo); cmp("§5", `${k} dinero`, v.dinero, r.dinero); }
cmp("§5", "graves solos sin cuidador", gs.filter((g) => fen.get(g.id).sin_cuidador).length, ref.salud_graves_solos_sin_cuidador, "conteo");
// §6 grupos
const dineroDe = new Map(gs.map((g) => [g.person, fen.get(g.id).dinero])), estDe = new Map(); for (const h of hogares) for (const mm of h.miembros) estDe.set(mm.g.person, h.estrato);
out.grupos = {};
for (const hom of [0, 0.5, 0.8, 1]) { const { grupos, aristas } = armarGrupos(hogares, hom); out.grupos[hom] = { grupos: grupos.size, aristas: aristas.length, mismo_estrato_pct: pct(aristas.filter((a) => estDe.get(a.src) === estDe.get(a.dst)).length, aristas.length), corr_dinero: r3(pearson(aristas.map((a) => [dineroDe.get(a.src), dineroDe.get(a.dst)]))) };
	cmp("§6", `homofilia ${hom} mismo estrato %`, out.grupos[hom].mismo_estrato_pct, ref.grupos.por_homofilia[hom].mismo_estrato_pct, "conteo"); }
armarGrupos(hogares);
const red02 = leerJSONL("mins/corridas/bolsillo-1000/red.jsonl").length;
out.contactos = { mundo_10000: 6, hogar: r3(aristasHogar(hogares).length / gs.length), grupo: r3(out.grupos[0.8].aristas / gs.length) };
// §7 pruebas de hogar (0 al revés)
const S = campana.seed;
const conJoven = hogares.filter((h) => h.miembros.some((mm) => mm.rel === "hijo" && mm.g.edad <= 29) && h.miembros.some((mm) => mm.rel === "adulto"));
const conDos = hogares.filter((h) => h.miembros.length >= 2).sort((a, b) => worldDraw(S, a.id, "prueba") - worldDraw(S, b.id, "prueba")).slice(0, 2000);
const joven = (h) => h.miembros.find((mm) => mm.rel === "hijo" && mm.g.edad <= 29).g.id;
const base0 = new Map(conJoven.map((h) => [h.id, procesar(h)]));
const conJovenRecibe = conJoven.filter((h) => { const z = base0.get(h.id).find((q) => q.g.id === joven(h)); return z.recibido > z.dado; });
const primero = (h) => h.miembros[0].g.id, esAd = (mm) => mm.rel === "adulto";
const sube = (r) => (mm) => (esAd(mm) ? { rasgos: { ...mm.g.rasgos, [r]: Math.min(100, mm.g.rasgos[r] + 30) } } : {});
const grave1 = (mm) => (mm.g.id === mm.__h0 ? "grave" : mm.g.salud);
const conGrave = (h) => ({ salud: (mm) => (mm.g.id === primero(h) ? "grave" : mm.g.salud) });
const pruebas = [
	["Ingreso de los padres ×2 → sube el apoyo al joven", conJoven, joven, "+", (z) => z.recibido, () => ({}), () => ({ factorIngreso: (mm) => (esAd(mm) ? 2 : 1) })],
	["Ingreso de los padres ×0.4 → baja el apoyo al joven", conJoven, joven, "-", (z) => z.recibido, () => ({}), () => ({ factorIngreso: (mm) => (esAd(mm) ? 0.4 : 1) })],
	["Avaricia de los padres +30 → baja el apoyo al joven", conJoven, joven, "-", (z) => z.recibido, () => ({}), () => ({ cambiar: sube("avaricia") })],
	["Generosidad de los padres +30 → sube el apoyo al joven", conJoven, joven, "+", (z) => z.recibido, () => ({}), () => ({ cambiar: sube("generosidad") })],
	["Sin transferencias → baja la intención en Bolsillo del joven que recibe", conJovenRecibe, joven, "-", (z) => lectura(z.g, z.f, P.bolsillo).p_intencion, () => ({}), () => ({ sinTransferencias: true })],
	["Sin transferencias → baja el dinero del joven que recibe", conJovenRecibe, joven, "-", (z) => z.f.dinero, () => ({}), () => ({ sinTransferencias: true })],
	["Ingreso de los padres ×2 → baja el temor al riesgo del joven", conJoven, joven, "-", (z) => z.f.teme_riesgo, () => ({}), () => ({ factorIngreso: (mm) => (esAd(mm) ? 2 : 1) })],
	["Enfermedad grave → baja la energía del enfermo", conDos, primero, "-", (z) => z.f.energia, () => ({}), conGrave],
	["Enfermedad grave → sube lo que le vale ahorrar esfuerzo", conDos, primero, "+", (z) => lectura(z.g, z.f, P.sin_esfuerzo).gana.energia, () => ({}), conGrave],
	["Enfermedad grave → baja el tiempo de los demás del hogar", conDos, null, "-", (M, h) => M.filter((z) => z.g.id !== primero(h)).reduce((n, z) => n + z.f.tiempo, 0), () => ({}), conGrave],
	["Grave sin cobertura → baja su dinero", conDos, primero, "-", (z) => z.f.disponibleMXN, conGrave, (h) => ({ ...conGrave(h), sinCobertura: (mm) => mm.g.id === primero(h) })],
	["Un menor más → sube a_cargo del adulto (tope 3)", conDos.filter((h) => h.miembros.length + h.menores < R.hogar.tamano_max && h.miembros.some(esAd)), (h) => h.miembros.find(esAd).g.id, "+", (z) => z.g.a_cargo, () => ({}), (h) => ({ cambiar: (mm) => ({}), _menores: 1 })],
];
out.sensibilidad = pruebas.map(([nombre, hs, quien, signo, mide, oa, ob]) => {
	let si = 0, igual = 0, reves = 0;
	for (const h of hs) {
		let hb = h;
		const o2 = ob(h);
		if (o2._menores) { hb = { ...h, menores: h.menores + 1, miembros: h.miembros.map((mm) => ({ ...mm, a_cargo03: esAd(mm) ? Math.min(R.hogar.a_cargo.tope, mm.a_cargo03 + 1) : mm.a_cargo03 })) }; }
		const A = procesar(h, oa(h)), B = procesar(hb, o2);
		const va = quien ? mide(A.find((z) => z.g.id === quien(h))) : mide(A, h), vb = quien ? mide(B.find((z) => z.g.id === quien(h))) : mide(B, h);
		const d = vb - va; if (Math.abs(d) <= 1e-9) igual++; else if ((d > 0) === (signo === "+")) si++; else reves++;
	}
	return { prueba: nombre, casos: hs.length, en_sentido: si, sin_cambio: igual, al_reves: reves };
});
const hp = [0.5, 0.8, 1].map((x) => out.grupos[x].mismo_estrato_pct);
out.sensibilidad.push({ prueba: "Homofilia 0.5 → 0.8 → 1 → sube la parte del mismo estrato", casos: "global", en_sentido: hp.join(" → "), sin_cambio: "", al_reves: hp[0] <= hp[1] && hp[1] <= hp[2] ? 0 : 1 });
// Familias tipo: un hogar nuclear por estrato 1, 3 y 5 con un joven hijo (regla fija: el de id menor).
const tipoDe = (e) => hogares.filter((h) => h.estrato === e && h.tipo === "nuclear" && h.miembros.some((mm) => mm.rel === "hijo" && mm.g.edad <= 24)).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
const variantes = { "familia tal cual": () => ({}), "padres con dinero (×2.5)": () => ({ factorIngreso: (mm) => (esAd(mm) ? 2.5 : 1) }), "padres sin dinero (×0.4)": () => ({ factorIngreso: (mm) => (esAd(mm) ? 0.4 : 1) }),
	"padres avaros (+30)": () => ({ cambiar: sube("avaricia") }), "un padre enfermo grave sin cobertura": (h) => { const p = h.miembros.find(esAd).g.id; return { salud: (mm) => (mm.g.id === p ? "grave" : mm.g.salud), sinCobertura: (mm) => mm.g.id === p }; } };
out.familias_tipo = [1, 3, 5].map((e) => { const h = tipoDe(e); if (!h) return { estrato: e, hogar: null };
	return { estrato: e, hogar: h.id, integrantes: h.miembros.map((mm) => `${mm.rel} ${mm.g.edad} (${mm.g.ocupacion})`).join(", ") + (h.menores ? ` + ${h.menores} menor(es)` : ""),
		variantes: Object.entries(variantes).map(([n, o]) => { const M = procesar(h, o(h)), j = M.find((z) => z.rel === "hijo"); const la = lectura(j.g, j.f, P.ahorra_tiempo);
			return { variante: n, joven_recibe: Math.round(j.recibido), joven_disponible: Math.round(j.f.disponibleMXN), joven_dinero: r3(j.f.dinero), intencion_bolsillo: r3(lectura(j.g, j.f, P.bolsillo).p_intencion), intencion_399: la.bloqueado ? "0 (no le alcanza)" : r3(la.p_intencion) }; }) }; });
out.comparacion = comp;
escribirJSON(`${CORRIDAS}/fase-1b.json`, out);
// Tablas
const L = ["# Tablas de la fase 1b · familias (reglas 0.3)", "", "Generado por `node mins/scripts/medir-1b.mjs` (reglas 0.3). Sin modelos ni red. Referencia: `familias/evidencia/prototipo-familias.md`.", "",
	"## 1. Prototipo contra construido", "", "| Sección | Número | Construido | Prototipo | Diferencia | Dentro (±2 % o ±0.02) |", "|---|---|---:|---:|---:|---|"];
for (const c of comp) L.push(`| ${c.seccion} | ${c.nombre} | ${c.construido} | ${c.prototipo} | ${c.dif} | ${c.dentro ? "sí" : "**no**"} |`);
L.push("", "## 2. Triángulo 0.2 → 0.3", "", "| Tramo | Tiempo | Dinero | Energía | Disponible (mediana) |", "|---|---|---|---|---|");
for (const t of out.triangulo) L.push(`| ${t.tramo} | ${t.t02} → ${t.t03} | ${t.d02} → ${t.d03} | ${t.e02} → ${t.e03} | ${t.disp02} → ${t.disp03} |`);
L.push("", "## 3. Dinero en familia (jóvenes que viven con sus padres)", "", "| Estrato | Jóvenes | Con apoyo % | Apoyo medio MXN | Dinero antes → después | No le alcanza Bolsillo % | Intención servicio 399 |", "|---:|---:|---:|---:|---|---|---:|");
for (const t of out.transferencias) L.push(`| ${t.estrato} | ${t.jovenes} | ${t.pct_con_apoyo} | ${t.apoyo_medio_MXN} | ${t.dinero_antes} → ${t.dinero_despues} | ${t.bloq_bolsillo_antes} → ${t.bloq_bolsillo_despues} | ${t.intencion_ahorra_tiempo_despues} |`);
L.push("", "## 4. Salud", "", `Graves sin atención por estrato: ${out.salud_grave_por_estrato.map((x) => `${x.estrato}: ${x.sin_atencion_pct} %`).join(" · ")}`, "", "| Grupo | Mins | Tiempo | Energía | Dinero |", "|---|---:|---:|---:|---:|");
for (const [k, v] of Object.entries(out.salud_efecto)) L.push(`| ${k} | ${v.n} | ${v.tiempo} | ${v.energia} | ${v.dinero} |`);
L.push("", "## 5. Grupos", "", "| Homofilia | Grupos | Aristas | Mismo estrato % | Correlación de dinero |", "|---:|---:|---:|---:|---:|");
for (const [k, v] of Object.entries(out.grupos)) L.push(`| ${k} | ${v.grupos} | ${v.aristas} | ${v.mismo_estrato_pct} | ${v.corr_dinero} |`);
L.push("", `Contactos por Min: mundo 6 · hogar ${out.contactos.hogar} · grupo ${out.contactos.grupo}.`, "", "## 6. Pruebas de sensibilidad de hogar", "", "| Prueba | Casos | En sentido | Sin cambio | Al revés |", "|---|---:|---:|---:|---:|");
for (const p of out.sensibilidad) L.push(`| ${p.prueba} | ${p.casos} | ${p.en_sentido} | ${p.sin_cambio} | ${p.al_reves} |`);
L.push("", "## 7. Familias tipo (caso `familias-tipo`)", "");
for (const f of out.familias_tipo) { L.push(`**Estrato ${f.estrato}** · ${f.hogar} · ${f.integrantes}`, "", "| Variante | El joven recibe | Su disponible | Su dinero | Intención Bolsillo | Intención servicio 399 |", "|---|---:|---:|---:|---:|---|");
	for (const v of f.variantes ?? []) L.push(`| ${v.variante} | ${v.joven_recibe} | ${v.joven_disponible} | ${v.joven_dinero} | ${v.intencion_bolsillo} | ${v.intencion_399} |`); L.push(""); }
L.push("## 8. Campos que puede usar una extensión", "", "Genotipo: `edad, rasgos.<14>, curiosidad, apertura, escepticismo, presion_social, sensibilidad_precio, afinidad, intereses, valores, readiness, mediana_segmento, margen_pct, u_ingreso, u_margen, u_tiempo, u_energia, ocupacion, a_cargo, sexo, rol, salud`.",
	"Hogar: `hogar.id, hogar.tipo, hogar.menores, hogar.estrato, hogar.grupo, hogar.rol`.", "Fenotipo: `ingresoMXN, disponibleMXN, tiempo, dinero, energia, duele.*, vale.*, teme_riesgo, indices.D, indices.C, propension.*, freno_impulso, peso_estatus, apoyo, recibido, dado, respaldo, cobertura, atendido, cuida`.", "");
escribir(VERSION === "0.3" ? "mins/tablas-fase-1b.md" : `mins/tablas-fase-1b-reglas-${VERSION}.md`, L.join("\n"));
const fuera = comp.filter((c) => !c.dentro).length, reves = out.sensibilidad.reduce((n, p) => n + (Number(p.al_reves) || 0), 0);
console.log(JSON.stringify({ comparados: comp.length, fuera, al_reves: reves }));
