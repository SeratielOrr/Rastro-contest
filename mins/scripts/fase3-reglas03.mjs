// Fase 3 con reglas 0.3 (ajuste de familias), forma GH (plan B híbrido, plantilla P1). Estado de Snap = P1 + línea HOGAR.
// Uso: MINS_REGLAS=0.3 MINS_PLANTILLA=P1 node mins/scripts/fase3-reglas03.mjs [--red] → corridas-0.3/fase-3/
import { existsSync, readFileSync } from "node:fs";
import { campana, CORRIDAS, escribirJSON, escribirJSONL, leerJSONL, r3, reglas as R, sha256 } from "./comun.mjs";
import { FICHAS, P3, mensaje, rutaRaw } from "./estado.mjs";
import { lectura } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { estratos } from "./grupos.mjs";
import { ORDEN, REACCIONES, elegir, u } from "./sorteo.mjs";
import { aplicarCambio } from "./trabajos-snap.mjs";
import { correr } from "./red.mjs";
import { bloqueContexto, bloqueFichas } from "../../experimento/scripts/protocolo.mjs";
// Reglas 1.0: líneas TRABAJO, SEGURIDAD y CONEXIONES al final de la ficha (protocolo.json → reglas_10).
import { leerTrabajo, lineaTrabajo, lineaSeguridad, lineaConexiones } from "./trabajo.mjs";
const TRAB = R.trabajo ? leerTrabajo() : null;
const ZONA = R.zona ? (await import("./zona.mjs")) : null, ZON = ZONA ? ZONA.leerZona() : null;
const lineasTrabajo = (id) => (TRAB ? "\n" + [lineaTrabajo(TRAB.get(id)), lineaSeguridad(TRAB.get(id)), lineaConexiones(TRAB.get(id)), ...(ZON ? [ZONA.lineaZona(ZON.get(id)), ZONA.lineaMedios(ZON.get(id))] : [])].join("\n") : "");
if (!R.hogar) throw Error("usa MINS_REGLAS=0.3");
// Alias y segmento: los de la muestra del 235 si el Min está ahí; si no, como en rondas/red.mjs (alias = person).
const SEG = Object.fromEntries(campana.segments.map((s) => [s.id, s]));
const M235 = new Set(JSON.parse(readFileSync("experimento/muestra.json", "utf8")).mins.map((m) => m.min_id)); // la réplica usa alias = person (infoDe)
const infoDe = (g) => (M235.has(g.id) ? null : { alias: g.person, segment: g.segmento, segment_name: SEG[g.segmento].name, segment_description: SEG[g.segmento].description });
const B = Number(process.env.MINS_B ?? 3), SUF = (process.env.MINS_BASE === "indice" ? "-FI" : "") + ((process.env.MINS_P03 ?? "P1") === "P1" && Number(process.env.MINS_B ?? 3) === 3 && process.env.MINS_H !== "1" ? "" : `-${process.env.MINS_H === "1" ? "H" : ""}${process.env.MINS_P03 ?? "P1"}-b${process.env.MINS_B ?? 3}`), lg = (p) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, p)); return Math.log(q / (1 - q)); }, sg = (z) => 1 / (1 + Math.exp(-z));
const todos = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), F10 = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`).map((f) => [f.id, f]));
const hogares = leerHogares(todos); estratos(hogares, F10);
const hDe = new Map(); for (const h of hogares) for (const mm of h.miembros) hDe.set(mm.g.id, h);
// MINS_MUESTRA=replica: 100 Mins nuevos (mins/muestra-replica.json, semilla 236). Salidas en <corridas>/replica/.
const MUESTRA = process.env.MINS_MUESTRA === "replica" ? "mins/muestra-replica.json" : "experimento/muestra.json";
const DIRM = process.env.MINS_MUESTRA === "replica" ? "replica" : "muestra-100";
const ids = DIRM === "replica" ? JSON.parse(readFileSync(MUESTRA, "utf8")).mins.map((m) => m.min_id) : leerJSONL(`${CORRIDAS}/muestra-100/genotipos.jsonl`).map((g) => g.id);
const porId = new Map(todos.map((g) => [g.id, g]));
const TIPO = { unipersonal: "unipersonal", pareja: "pareja sin hijos", nuclear: "nuclear", monoparental: "monoparental", extendido: "extendido", companeros: "compañeros de casa" };
// Fenotipo 0.3 de un Min tras un cambio (en su hogar). opciones: las de procesar(); cambiar: sobre el Min.
function fenMin(id, o = {}) {
	const h = hDe.get(id);
	const M = procesar(h, o);
	return { z: M.find((x) => x.g.id === id), M, h };
}
function lineaHogar(z, M, h) {
	const n = h.miembros.length + h.menores;
	const quien = { hijo: "de sus padres", adulto: "de su pareja", padre_mayor: "de sus hijos", companero: "de sus compañeros" }[z.rel] ?? "de su familia";
	const rec = z.recibido >= 1 ? `Recibe ${Math.round(z.recibido)} MXN ${quien} (${z.etiqueta_apoyo}).` : z.dado >= 1 ? `Aporta ${Math.round(z.dado)} MXN a su casa.` : `No recibe ni da dinero (${z.etiqueta_apoyo}).`;
	const salud = z.salud === "sano" ? "sano" : z.salud === "leve" ? "enfermedad leve" : z.atendido ? "enfermedad grave, atendido en casa" : "enfermedad grave, sin dinero para atenderse";
	const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par" };
	const roles = R.roles && z.rol_pareja ? ` Rol en la casa: ${ROL[z.rol_pareja]}. Decide las compras de la casa: ${z.decide ? "sí" : "no"}.` : "";
	return `HOGAR: ${TIPO[h.tipo]} de ${n}, estrato ${h.estrato}. ${rec} Salud: ${salud}. Cuida a: ${z.cuida ? `${z.cuida} enfermo(s)` : "nadie"}.${roles}`;
}
export function estado(id, Mx, o = {}, PL = P03 === "P34" ? "P4" : P03) {
	const { z, M, h } = fenMin(id, o);
	const t = tarjeta(z.g, z.f, Mx.prop);
	const p1 = FICHAS.P1(z.g, z.f, t, infoDe(z.g)).split("\n");
	const sinTarjeta = p1.filter((l) => !l.startsWith("PARA ESTA PROPUESTA:"));
	if (PL === "P4") sinTarjeta.push(`Inclinación a criticar (0-1): ${(Math.round(z.f.propension.criticar * 100) / 100).toFixed(2)}.`);
	if (PL === "P3" || PL === "P4") sinTarjeta.push(`PARA ESTA PROPUESTA: le alcanza el dinero: ${t.le_alcanza ? "sí" : "no"}.`);
	const ficha = (PL === "P1" ? p1 : sinTarjeta).join("\n") + "\n" + lineaHogar(z, M, h) + lineasTrabajo(z.g.id);
	return { cuerpo: { model: P3.modelos.snap.id, state: `${bloqueContexto(Mx.oferta, Mx.msg)}\n\n${bloqueFichas([{ ficha }])}`, questions: Mx.preguntas }, z, t, h };
}
// Plantilla del estado en 0.3: P1 (por defecto) o P2 = P1 sin la línea «PARA ESTA PROPUESTA» (bucle de la puerta de 0.3).
const P03 = process.env.MINS_P03 ?? "P1", SOLO_BOLS = process.argv.includes("--solo-bolsillo");
// P34: reacción de Snap con P4 e intención de Snap con P3 (dos estados por decisión; ciclo P4 de la bitácora).
const huella = (c, PL = P03 === "P34" ? "P4" : P03) => sha256(JSON.stringify(["236-F3-v1", "reglas-0.3", PL, c]));
const huellaInt = (id, Mx) => (P03 === "P34" ? huella(estado(id, Mx, {}, "P3").cuerpo, "P3") : null);
const MENS = P3.mensajes.map((m) => m.id);
const leerRawF = (h) => (existsSync(rutaRaw(h)) ? JSON.parse(readFileSync(rutaRaw(h), "utf8")) : null);
// MINS_BASE=indice (línea base FI, bitácora R2): el nivel de base de Snap (hInt) se reemplaza por σ(índice_235 − 0.83). Sin llamadas.
const FI = process.env.MINS_BASE === "indice", HINT = new Map();
const MU = Object.fromEntries(JSON.parse(readFileSync(process.env.MINS_MUESTRA === "replica" ? "mins/muestra-replica.json" : "experimento/muestra.json", "utf8")).mins.map((m) => [m.min_id, m]));
const baseIndice = (id) => { const x = MU[id]; return 1 / (1 + Math.exp(-(x.match + x.readiness + x.apertura - x.escepticismo - 0.5 * x.price_sensitivity - 0.83))); };
const leer = (h) => (FI && HINT.has(h) ? { estado_final: "ok", answers: { intent: { noul: baseIndice(HINT.get(h)) } } } : leerRawF(h));
// Trabajos: base de los 7 mensajes y S12 (ira +30, crítica) en el estado modificado.
const trabajos = [];
const base = {};
for (const mid of MENS) { const Mx = mensaje(mid); for (const id of ids) { const e = estado(id, Mx); const hu = huella(e.cuerpo); base[`${mid}|${id}`] = { ...e, huella: hu, hInt: huellaInt(id, Mx) ?? hu }; trabajos.push({ tipo: "snap", etapa: "f3-0.3", mensaje: mid, ids: [id], cuerpo: e.cuerpo, huella: hu }); } }
const s12 = P3.sensibilidad_snap.pruebas.find((p) => p.id === "S12"), M12 = mensaje(s12.mensaje), s12h = {};
for (const id of ids) { const e = estado(id, M12, { cambiar: (mm) => (mm.g.id === id ? { rasgos: { ...mm.g.rasgos, ira: Math.min(100, mm.g.rasgos.ira + 30) } } : {}) }); const hu = huella(e.cuerpo); s12h[id] = hu; trabajos.push({ tipo: "snap", etapa: "f3-0.3-s12", mensaje: s12.mensaje, ids: [id], cuerpo: e.cuerpo, huella: hu }); }
// Muestra de jóvenes que viven con sus padres (protocolo.json → muestra_jovenes): 70 por estrato, orden por sha256.
const jovenesPor = {};
for (const h of hogares) for (const mm of h.miembros) if (mm.rel === "hijo" && mm.g.edad <= 29) (jovenesPor[h.estrato] ??= []).push(mm.g.id);
const JOV = Object.keys(jovenesPor).sort().flatMap((e) => jovenesPor[e].sort((a, b) => (sha256("236-F3-jovenes|" + a) < sha256("236-F3-jovenes|" + b) ? -1 : 1)).slice(0, Number(process.env.MINS_JOV ?? 70)));
const baseJ = {};
for (const mid of ["p_ahorra_tiempo", "m2_anuncioA"]) { const Mx = mensaje(mid); for (const id of JOV) { const e = estado(id, Mx); const hu = huella(e.cuerpo); baseJ[`${mid}|${id}`] = { ...e, huella: hu, hInt: huellaInt(id, Mx) ?? hu }; trabajos.push({ tipo: "snap", etapa: "f3-0.3-jovenes", mensaje: mid, ids: [id], cuerpo: e.cuerpo, huella: hu }); } }
if (P03 === "P34") for (const [k, b] of [...Object.entries(base), ...Object.entries(baseJ)]) { const [mid, id] = k.split("|"); const e = estado(id, mensaje(mid), {}, "P3"); trabajos.push({ tipo: "snap", etapa: "f3-0.3-int", mensaje: mid, ids: [id], cuerpo: e.cuerpo, huella: b.hInt }); }
if (FI) for (const [k, b] of [...Object.entries(base), ...Object.entries(baseJ)]) if (b.hInt !== b.huella) HINT.set(b.hInt, k.split("|")[1]);
const vistos = new Set(), unicos = (SOLO_BOLS ? trabajos.filter((t) => t.etapa === "f3-0.3" && ["m1_hb17", "m2_anuncioA", "m3_a22"].includes(t.mensaje)) : trabajos).filter((t) => (vistos.has(t.huella) ? false : (vistos.add(t.huella), true)));
console.log(`fase 3 con 0.3: ${unicos.length} trabajos, ${unicos.filter((t) => leer(t.huella)?.estado_final !== "ok").length} pendientes`);
if (process.argv.includes("--mostrar")) { console.log(unicos.find((t) => t.etapa === "f3-0.3-int")?.cuerpo.state ?? unicos[0].cuerpo.state); process.exit(0); }
if (process.argv.includes("--red")) await correr(unicos, { cuentas: { snap: P3.cuentas.snap }, urls: { snap: P3.modelos.snap.url }, prohibida: P3.cuentas.prohibida, limite: Date.parse(P3.limite_red), tope: Number(process.env.MINS_TOPE ?? 800), etiqueta: "f3-0.3" });
if (unicos.some((t) => leer(t.huella)?.estado_final !== "ok")) { console.log("faltan respuestas; no se analiza"); process.exit(4); }
if (SOLO_BOLS) { // ensayo de plantilla: solo N4 y M4-hogar en Bolsillo
	const BO = ["m1_hb17", "m2_anuncioA", "m3_a22"], md = (v) => v.reduce((a, b) => a + b, 0) / v.length;
	const rk = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
	const pr = (a, b) => { const ma = md(a), mb = md(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y); };
	const mu = Object.fromEntries(JSON.parse(readFileSync(MUESTRA, "utf8")).mins.map((m) => [m.min_id, m]));
	const ih = (b) => { const x = mu[b.z.g.id]; return x.match + x.readiness + x.apertura - x.escepticismo - 0.5 * x.price_sensitivity + 0.5 * (b.z.etiqueta_apoyo === "con apoyo" ? 1 : 0) - 0.5 * (b.z.salud === "grave" && !b.z.atendido ? 1 : 0) - 0.25 * (b.z.cuida ? 1 : 0) + 0.5 * Math.max(-1, Math.min(1, Math.log(Math.max(1, b.z.f.disponibleMXN) / Math.max(1, x.availableMXN)))); };
	const res = {};
	for (const bb of [3, 4, 6]) res["GH b=" + bb] = r3(md(BO.map((m) => pr(rk(ids.map((id) => ih(base[`${m}|${id}`]))), rk(ids.map((id) => { const b = base[`${m}|${id}`]; return b.t.le_alcanza ? sg(lg(b.t.p_intencion) + bb * lg(leer(b.hInt).answers.intent.noul)) : 0; }))))));
	res.snap_con_candado = r3(md(BO.map((m) => pr(rk(ids.map((id) => ih(base[`${m}|${id}`]))), rk(ids.map((id) => { const b = base[`${m}|${id}`]; return b.t.le_alcanza ? leer(b.hInt).answers.intent.noul : 0; }))))));
	const ent = (rs) => { const cc = {}; for (const r of rs) cc[r] = (cc[r] ?? 0) + 1; const n = rs.length, p = Object.values(cc).map((v) => v / n); return -p.reduce((s, q) => s + q * Math.log2(q), 0) + (p.length - 1) / (2 * n * Math.log(2)); };
	res.N4 = r3(md(BO.map((m) => ent(ids.map((id) => { const b = base[`${m}|${id}`], a = leer(b.huella).answers; return elegir(Object.fromEntries(REACCIONES.map((k) => [k, a.reaction.probabilities[k]])), ORDEN, u(b.z.g.person, "reaction")); })))));
	console.log(JSON.stringify({ plantilla: P03, ...res })); process.exit(0);
}
// Decisiones GH 0.3
const dec = {};
for (const mid of MENS) {
	const Mx = mensaje(mid);
	dec[mid] = ids.map((id) => { const b = base[`${mid}|${id}`], a = leer(b.huella).answers, g = b.z.g;
		const p = Object.fromEntries(REACCIONES.map((k) => [k, a.reaction.probabilities[k]]));
		return { min_id: id, estado: "ok", forma: "GH", reglas: R.version, reaction: elegir(p, ORDEN, u(g.person, "reaction")), p_reaction: p, intent: b.t.le_alcanza ? sg(lg(b.t.p_intencion) + B * lg(leer(b.hInt).answers.intent.noul)) : 0, intent_snap: leer(b.hInt).answers.intent.noul,
			intent_formula: b.t.p_intencion, motivo_candado: b.t.le_alcanza ? null : "no_le_alcanza", estrato: b.h.estrato, tipo_hogar: b.h.tipo, etiqueta_apoyo: b.z.etiqueta_apoyo, salud: b.z.salud, edad: g.edad }; });
	escribirJSONL(`${CORRIDAS}/${DIRM}/${P3.mensajes.find((m) => m.id === mid).propuesta}/${mid}/decisiones-GH${SUF}.jsonl`, dec[mid]);
}
// Métricas (mismos 100 Mins). Sensibilidad en GH: intención = fórmula del estado cambiado + 3 × Snap del estado base.
const rng = (() => { let s = 236; return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); })();
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const ic = (d) => { const ms = []; for (let k = 0; k < 2000; k++) { const m = d.map(() => d[Math.floor(rng() * d.length)]); ms.push(media(m)); } ms.sort((a, b) => a - b); return [r3(ms[50]), r3(ms[1949])]; };
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pe = (a, b) => { const ma = media(a), mb = media(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y); };
const muestra = Object.fromEntries(JSON.parse(readFileSync(MUESTRA, "utf8")).mins.map((m) => [m.min_id, m]));
const indice = (i) => { const x = muestra[i]; return x.match + x.readiness + x.apertura - x.escepticismo - 0.5 * x.price_sensitivity; };
const BOLS = ["m1_hb17", "m2_anuncioA", "m3_a22"];
const ent = (rs) => { const c = {}; for (const r of rs) c[r] = (c[r] ?? 0) + 1; const n = rs.length, p = Object.values(c).map((v) => v / n); return [-p.reduce((s, q) => s + q * Math.log2(q), 0) + (p.length - 1) / (2 * n * Math.log(2)), Math.max(...p)]; };
const out = { reglas: R.version, forma: "GH" };
out.N4 = r3(media(BOLS.map((m) => ent(dec[m].map((d) => d.reaction))[0]))); out.moda = r3(media(BOLS.map((m) => ent(dec[m].map((d) => d.reaction))[1])));
out.M4 = r3(media(BOLS.map((m) => pe(rank(dec[m].map((d) => indice(d.min_id))), rank(dec[m].map((d) => d.intent))))));
const n1 = {}; const DIAGV = {};
// Forma H-P34 (MINS_H=1): Snap en el estado evaluado (plantilla P3). Junta los trabajos que falten.
const HMODO = process.env.MINS_H === "1", HJOBS = [];
const snapEn = (id, Mx, o) => { const e = estado(id, Mx, o, "P3"), hu = huella(e.cuerpo, "P3"); const r = leer(hu); if (r?.estado_final !== "ok") { HJOBS.push({ tipo: "snap", etapa: "f3-0.3-H", mensaje: Mx.id, ids: [id], cuerpo: e.cuerpo, huella: hu }); return 0.5; } return r.answers.intent.noul; };
const intentGH = (id, Mx, o) => { const { z } = fenMin(id, o), t = tarjeta(z.g, z.f, Mx.prop); const sb = leer(base[`${Mx.id}|${id}`].hInt).answers.intent.noul; return t.le_alcanza ? sg(lg(t.p_intencion) + B * lg(sb)) : 0; };
const prueba = (nombre, signo, idsP, medir) => { const d = idsP.map(medir).filter((x) => x !== null), ne = d.filter((x) => Math.abs(x) > 1e-9), bien = ne.filter((x) => (signo === "+" ? x > 0 : x < 0)).length; const c = ic(d);
	n1[nombre] = { n: d.length, en_sentido: bien, al_reves: ne.length - bien, pct: ne.length ? r3(bien / ne.length) : null, efecto: r3(media(d)), ic95: c, pasa: ne.length > 0 && bien / ne.length >= 0.8 && (signo === "+" ? c[0] > 0 : c[1] < 0) }; };
for (const pr of P3.sensibilidad_snap.pruebas.filter((p) => !["S6b", "S8b"].includes(p.id))) {
	const Mx = mensaje(pr.mensaje);
	if (pr.id === "S12") { prueba(`${pr.id} ${pr.texto}`, pr.signo, ids, (id) => leer(s12h[id]).answers.reaction.probabilities.comment_critique - leer(base[`${pr.mensaje}|${id}`].huella).answers.reaction.probabilities.comment_critique); continue; }
	const camb = (lado) => (mm) => (mm.g.id === mm.__id ? {} : {});
	prueba(`${pr.id} ${pr.texto}`, pr.signo, ids, (id) => {
		const v = (lado) => { const g2 = aplicarCambio(porId.get(id), pr, lado), d = {}; for (const k of ["edad", "rasgos", "u_ingreso", "escepticismo", "sensibilidad_precio", "ocupacion"]) d[k] = g2[k];
			let h = hDe.get(id);
			if (pr.variable === "a_cargo") { const extra = lado === "despues" ? 1 : 0; h = { ...h, miembros: h.miembros.map((mm) => ({ ...mm, a_cargo03: mm.g.id === id ? Math.min(3, mm.a_cargo03 + extra) : mm.a_cargo03 })) }; }
			const M = procesar(h, { cambiar: (mm) => (mm.g.id === id ? d : {}) }), z = M.find((x) => x.g.id === id), t = tarjeta(z.g, z.f, Mx.prop);
			if (pr.medida?.startsWith("tarjeta.")) return t.gana[pr.medida.split(".")[2]];
			const sb = HMODO ? snapEn(id, Mx, { cambiar: (mm) => (mm.g.id === id ? d : {}) }) : leer(base[`${Mx.id}|${id}`].hInt).answers.intent.noul; DIAGV[lado] = { alc: t.le_alcanza, f: r3(t.p_intencion), sb: r3(sb) }; return t.le_alcanza ? sg(lg(t.p_intencion) + B * lg(sb)) : 0; };
		const dd = v("despues") - v("antes"); if (["S2", "S11"].includes(pr.id) && (pr.signo === "-" ? dd > 0 : dd < 0)) (out.reves ??= []).push({ prueba: pr.id, id, d: r3(dd), ...JSON.parse(JSON.stringify(DIAGV)) }); return dd; });
}
// Pruebas de familia (ajuste de la fase 3)
const MT = mensaje("p_ahorra_tiempo"), MB = mensaje("m2_anuncioA");
const conPadres = ids.filter((id) => { const h = hDe.get(id); return h.miembros.find((mm) => mm.g.id === id).rel === "hijo"; });
prueba("F1 ingreso de los padres ×2 → sube la intención del joven (servicio de 399 MXN), solo jóvenes que viven con sus padres", "+", conPadres, (id) => {
	const v = (k) => { const M = procesar(hDe.get(id), { factorIngreso: (mm) => (mm.rel === "adulto" ? k : 1) }), z = M.find((x) => x.g.id === id), t = tarjeta(z.g, z.f, MT.prop); const sb = leer(base[`p_ahorra_tiempo|${id}`].hInt).answers.intent.noul; return t.le_alcanza ? sg(lg(t.p_intencion) + B * lg(sb)) : 0; };
	return v(2) - v(1); });
prueba("F2 enfermedad grave sin atención → baja la intención en Bolsillo (anuncio A)", "-", ids, (id) => {
	const v = (grave) => { const o = grave ? { salud: (mm) => (mm.g.id === id ? "grave" : mm.g.salud), sinCobertura: (mm) => mm.g.id === id } : { salud: (mm) => (mm.g.id === id ? "sano" : mm.g.salud) };
		const M = procesar(hDe.get(id), o), z = M.find((x) => x.g.id === id), t = tarjeta(z.g, z.f, MB.prop); const sb = leer(base[`m2_anuncioA|${id}`].hInt).answers.intent.noul; return t.le_alcanza ? sg(lg(t.p_intencion) + B * lg(sb)) : 0; };
	return v(true) - v(false); });
const conOtro = ids.filter((id) => hDe.get(id).miembros.length >= 2);
prueba("F3 cuida a un enfermo grave → sube lo que le vale ahorrar tiempo (servicio de 399 MXN)", "+", conOtro, (id) => {
	const v = (enfermo) => { const otro = hDe.get(id).miembros.find((mm) => mm.g.id !== id).g.id; const M = procesar(hDe.get(id), { salud: (mm) => (mm.g.id === otro && enfermo ? "grave" : mm.g.id === otro ? "sano" : mm.g.salud) }); const z = M.find((x) => x.g.id === id); return z.cuida ? tarjeta(z.g, z.f, MT.prop).gana.tiempo : enfermo ? null : tarjeta(z.g, z.f, MT.prop).gana.tiempo; };
	const a = v(false), b = v(true); return b === null ? null : b - a; });
out.N1 = n1; out.N1_pasan = Object.values(n1).filter((x) => x.pasa).length; out.N1_de = Object.keys(n1).length;
// N6 (precio −25 %): en GH la parte de Snap es la del estado base
const MN = mensaje("p_ahorra_tiempo"), MN2 = mensaje("p_ahorra_tiempo", { precioMXN: Math.round(MN.oferta.precioMXN * 0.75) });
out.N6_bajan = ids.filter((id) => { const sb = leer(base[`p_ahorra_tiempo|${id}`].hInt).answers.intent.noul, sb2 = HMODO ? snapEn(id, MN2, {}) : sb, z = fenMin(id).z; const a = tarjeta(z.g, z.f, MN.prop), b = tarjeta(z.g, z.f, MN2.prop);
	const ia = a.le_alcanza ? sg(lg(a.p_intencion) + B * lg(sb)) : 0, ib = b.le_alcanza ? sg(lg(b.p_intencion) + B * lg(sb2)) : 0; return ib < ia - 1e-9; }).length;
if (HMODO) { const vis = new Set(), pend = HJOBS.filter((t) => (vis.has(t.huella) ? false : (vis.add(t.huella), true)));
	console.log(`H: ${pend.length} trabajos pendientes`);
	if (pend.length) { if (process.argv.includes("--red")) { await correr(pend, { cuentas: { snap: P3.cuentas.snap }, urls: { snap: P3.modelos.snap.url }, prohibida: P3.cuentas.prohibida, limite: Date.parse(P3.limite_red), tope: Number(process.env.MINS_TOPE ?? 800), etiqueta: "f3-0.3-H" }); console.log("vuelve a correr sin --red"); } process.exit(5); } }
// N10a: entre jóvenes, intención media con apoyo frente a sin apoyo (precio fijo, servicio de 399 MXN y Bolsillo)
const jov = ids.filter((id) => porId.get(id).edad <= 29);
out.N10a = {};
for (const mid of ["p_ahorra_tiempo", "m2_anuncioA"]) {
	const con = jov.filter((id) => fenMin(id).z.apoyo > 0), sin = jov.filter((id) => !(fenMin(id).z.apoyo > 0));
	const I = Object.fromEntries(dec[mid].map((d) => [d.min_id, d.intent]));
	const dif = media(con.map((i) => I[i])) - media(sin.map((i) => I[i]));
	const bs = []; for (let k = 0; k < 2000; k++) { const a = con.map(() => I[con[Math.floor(rng() * con.length)]]), b = sin.map(() => I[sin[Math.floor(rng() * sin.length)]]); bs.push(media(a) - media(b)); } bs.sort((a, b) => a - b);
	out.N10a[mid] = { con_apoyo: con.length, sin_apoyo: sin.length, dif: r3(dif), ic95: [r3(bs[50]), r3(bs[1949])], cumple: bs[50] > 0 };
}
// Reparto por estrato y por edad (GH, 0.3) para la comparación
const tramo = (e) => R.cortes_edad.find((c) => e >= c.desde && e <= c.hasta).id;
out.reparto = {};
for (const mid of MENS) { const por = (fn) => { const o = {}; for (const d of dec[mid]) { const k = fn(d); (o[k] ??= { n: 0, ...Object.fromEntries(REACCIONES.map((r) => [r, 0])), intent: 0 }); o[k].n++; o[k][d.reaction]++; o[k].intent += d.intent; } for (const v of Object.values(o)) { for (const r of REACCIONES) v[r] = r3(v[r] / v.n); v.intent = r3(v.intent / v.n); } return o; };
	out.reparto[mid] = { estrato: por((d) => d.estrato), edad: por((d) => tramo(d.edad)) }; }
// M4-hogar (protocolo.json → M4_hogar)
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
const indiceHogar = (b) => { const x = muestra[b.z.g.id]; return indice(b.z.g.id) + 0.5 * (b.z.etiqueta_apoyo === "con apoyo" ? 1 : 0) - 0.5 * (b.z.salud === "grave" && !b.z.atendido ? 1 : 0) - 0.25 * (b.z.cuida ? 1 : 0) + 0.5 * clip(Math.log(Math.max(1, b.z.f.disponibleMXN) / Math.max(1, x.availableMXN)), -1, 1); };
out.M4_235 = out.M4;
out.M4_hogar = r3(media(BOLS.map((m) => pe(rank(ids.map((id) => indiceHogar(base[`${m}|${id}`]))), rank(dec[m].map((d) => d.intent))))));
// Muestra de jóvenes: F1 y N10a
if (!JOV.length) { out.jovenes = null; } else {
const J = { n: JOV.length, por_estrato: Object.fromEntries(Object.keys(jovenesPor).sort().map((e) => [e, JOV.filter((id) => hDe.get(id).estrato == e).length])) };
const ghJ = (mid, id, o = {}) => { const Mx = mensaje(mid), M = procesar(hDe.get(id), o), z = M.find((x) => x.g.id === id), t = tarjeta(z.g, z.f, Mx.prop), sb = leer(baseJ[`${mid}|${id}`].hInt).answers.intent.noul; return t.le_alcanza ? sg(lg(t.p_intencion) + B * lg(sb)) : 0; };
const n1Antes = Object.keys(n1);
prueba("F1-jóvenes ingreso de los padres ×2 → sube la intención (servicio de 399 MXN), muestra de 350", "+", JOV, (id) => ghJ("p_ahorra_tiempo", id, { factorIngreso: (mm) => (mm.rel === "adulto" ? 2 : 1) }) - ghJ("p_ahorra_tiempo", id));
J.F1 = n1["F1-jóvenes ingreso de los padres ×2 → sube la intención (servicio de 399 MXN), muestra de 350"]; delete n1["F1-jóvenes ingreso de los padres ×2 → sube la intención (servicio de 399 MXN), muestra de 350"];
J.F1_por_estrato = Object.fromEntries(Object.keys(jovenesPor).sort().map((e) => { const d = JOV.filter((id) => hDe.get(id).estrato == e).map((id) => ghJ("p_ahorra_tiempo", id, { factorIngreso: (mm) => (mm.rel === "adulto" ? 2 : 1) }) - ghJ("p_ahorra_tiempo", id)); return [e, { n: d.length, cambian: d.filter((x) => Math.abs(x) > 1e-9).length, en_sentido: d.filter((x) => x > 1e-9).length, efecto: r3(media(d)) }]; }));
J.N10a = {};
for (const mid of ["p_ahorra_tiempo", "m2_anuncioA"]) {
	const I = Object.fromEntries(JOV.map((id) => [id, ghJ(mid, id)]));
	const con = JOV.filter((id) => fenMin(id).z.apoyo > 0), sin = JOV.filter((id) => !(fenMin(id).z.apoyo > 0));
	const bs = []; for (let k = 0; k < 2000; k++) { const a = con.map(() => I[con[Math.floor(rng() * con.length)]]), b = sin.map(() => I[sin[Math.floor(rng() * sin.length)]]); bs.push(media(a) - media(b)); } bs.sort((a, b) => a - b);
	J.N10a[mid] = { con_apoyo: con.length, sin_apoyo: sin.length, dif: r3(media(con.map((i) => I[i])) - media(sin.map((i) => I[i]))), ic95: [r3(bs[50]), r3(bs[1949])], cumple: bs[50] > 0 };
}
out.jovenes = J; }
// Diagnóstico: M4-hogar con cada parte por separado y por mensaje
out.diag = {};
for (const [k, f] of [["snap", (d) => d.intent_snap], ["formula", (d) => d.intent_formula], ["gh", (d) => d.intent]]) out.diag[k] = Object.fromEntries(BOLS.map((m) => [m, r3(pe(rank(ids.map((id) => indiceHogar(base[`${m}|${id}`]))), rank(dec[m].map(f))))]));
out.diag.snap_con_candado = Object.fromEntries(BOLS.map((m) => [m, r3(pe(rank(ids.map((id) => indiceHogar(base[`${m}|${id}`]))), rank(dec[m].map((d) => (d.motivo_candado ? 0 : d.intent_snap)))))]));
out.diag.alcanza = Object.fromEntries(BOLS.map((m) => [m, dec[m].filter((d) => d.motivo_candado === null).length]));
// M4c (protocolo.json → M4c, fijada por Alan antes de calcularla). Umbral: ρ de E del 235 (corrida 1) sobre el mismo A − 0.10.
{
	const regE = new Map((DIRM === "replica" && existsSync("mins/corridas-replica-235.jsonl") ? readFileSync("mins/corridas-replica-235.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l)) : readFileSync("experimento/registros.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.corrida === 1)).filter((r) => r.condicion === "E").map((r) => [`${r.mensaje}|${r.min_id}`, r.intent]));
	let s = 236; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
	const rho = (a, b) => pe(rank(a), rank(b));
	const por = {};
	for (const m of BOLS) {
		const A = ids.filter((id) => base[`${m}|${id}`].t.le_alcanza), noA = ids.filter((id) => !base[`${m}|${id}`].t.le_alcanza);
		const I = Object.fromEntries(dec[m].map((d) => [d.min_id, d.intent])), X = Object.fromEntries(ids.map((id) => [id, indiceHogar(base[`${m}|${id}`])]));
		const K = noA.length ? noA.filter((id) => I[id] === 0).length / noA.length : 1;
		const v = rho(A.map((i) => X[i]), A.map((i) => I[i]));
		const bs = []; for (let k = 0; k < 2000; k++) { const smp = A.map(() => A[Math.floor(rnd() * A.length)]); bs.push(rho(smp.map((i) => X[i]), smp.map((i) => I[i]))); } bs.sort((a, b) => a - b);
		const eOk = A.every((i) => regE.has(`${m}|${i}`)), e = eOk ? rho(A.map((i) => X[i]), A.map((i) => regE.get(`${m}|${i}`))) : null;
		const xs = A.map((i) => X[i]).concat(noA.map((i) => X[i])).sort((a, b) => a - b), med = xs[Math.floor(xs.length / 2)];
		por[m] = { A: A.length, K: r3(K), M4c: r3(v), ic95: [r3(bs[50]), r3(bs[1949])], E_sobre_A: r3(e), umbral: e === null ? 0.772 : r3(e - 0.1), discordancia: noA.length ? r3(noA.filter((i) => X[i] >= med).length / noA.length) : null };
	}
	const M = media(Object.values(por).map((x) => x.M4c)), U = media(Object.values(por).map((x) => x.umbral));
	out.M4c = { por_mensaje: por, M4c: r3(M), umbral: r3(U), pasa: M >= U && Object.values(por).every((x) => x.K === 1 && x.A >= 60) };
}
out.llamadas = unicos.length;
out.b = B;
escribirJSON(`${CORRIDAS}/fase-3/numeros-fase-3-reglas-0.3${SUF}${DIRM === "replica" ? "-replica" : ""}.json`, out);
console.log(JSON.stringify(out.diag)); console.log(JSON.stringify(Object.fromEntries(Object.entries(out.N1).filter(([, v]) => !v.pasa).map(([k, v]) => [k.slice(0, 30), [v.pct, v.ic95]])))); console.log(JSON.stringify({ M4c: out.M4c?.M4c, umbral: out.M4c?.umbral, pasa_M4c: out.M4c?.pasa, N1: `${out.N1_pasan}/${out.N1_de}`, N4: out.N4, M4_235: out.M4, M4_hogar: out.M4_hogar, jovenes: out.jovenes ? { F1: out.jovenes.F1?.pasa, N10a: out.jovenes.N10a } : null, N6: out.N6_bajan, N10a: out.N10a }));
