// Mins 1.0 (item 242) · Pruebas de la capa de trabajo, seguridad y conexiones (variables nuevas de reglas-1.0.json) contra los datos.
// Sin red. Uso: MINS_REGLAS=1.0 node mins/scripts/medir-10.mjs → mins/1.0/tablas-reglas-1.0.md y <corridas>/medir-10.json
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { CORRIDAS, escribir, escribirJSON, leerJSONL, reglas as R } from "./comun.mjs";
import { CT, construir, leerTrabajo } from "./trabajo.mjs";
if (!R.trabajo) throw Error("usa MINS_REGLAS=1.0");
const T = [...leerTrabajo().values()], pct = (x) => Math.round(1000 * x) / 10, P = [], L = [];
const prueba = (nombre, pasa, detalle) => P.push({ nombre, pasa, detalle });
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pe = (a, b) => { const ma = media(a), mb = media(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y); };
// 0. 1.0 no cambia genotipo, hogar ni fenotipo de 0.9
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const igual = ["genotipos.jsonl", "fenotipos.jsonl", "hogares.jsonl", "grupos.jsonl"].map((f) => [f, sha(`mins/corridas-0.9/bolsillo-10000/${f}`) === sha(`${CORRIDAS}/bolsillo-10000/${f}`)]);
prueba("1.0 no cambia genotipo, fenotipo, hogares ni grupos de 0.9 (sha256 iguales)", igual.every(([, x]) => x), igual.map(([f, x]) => f + (x ? " igual" : " DISTINTO")).join(", "));
// 1. Posición de los ocupados. Viene de la ocupación de 0.9 (ENIGH 2024, que no se toca): se prueba contra la ENIGH y se informa la ENOE.
// ENIGH 2024 entre ocupados con pago, pesada con la población por tramo de la ENOE: empleo 77.0, patrón 8.9, por su cuenta 13.8 (PREGUNTAS P18).
const oc = T.filter((t) => ["asalariado", "empleador", "por_su_cuenta", "sin_pago"].includes(t.posicion)), ocP = oc.filter((t) => t.posicion !== "sin_pago");
const enigh = { asalariado: 77.0, empleador: 8.9, por_su_cuenta: 13.8 }, enoe = { asalariado: 68.4, empleador: 6.2, por_su_cuenta: 22.2, sin_pago: 3.2 };
const pos = Object.fromEntries(Object.keys(enigh).map((k) => [k, pct(ocP.filter((t) => t.posicion === k).length / ocP.length)]));
prueba("posición de los ocupados con pago = ENIGH 2024 (fuente de la ocupación de los Mins) ±5 puntos", Object.keys(enigh).every((k) => Math.abs(pos[k] - enigh[k]) <= 5), Object.keys(enigh).map((k) => `${k} ${pos[k]} (ENIGH ${enigh[k]}, ENOE ${enoe[k]})`).join("; ") + "; sin pago " + pct(oc.filter((t) => t.posicion === "sin_pago").length / oc.length) + " de todos los ocupados (ENOE 3.2)");
const notaPos = "> Diferencia conocida con la ENOE 3T-2026: los Mins tienen más asalariados (" + pos.asalariado + " % frente a 68.4 %) y menos por su cuenta (" + pos.por_su_cuenta + " % frente a 22.2 %). Viene de la ENIGH, la fuente de la ocupación de los Mins desde 0.7. Corregirlo cambiaría el genotipo de 0.9 y, con él, la puerta.";
// 2. Tope del oficio
const conOf = T.filter((t) => t.oficio && t.ingreso_equivalente), sobre = conOf.filter((t) => t.oficio_tope && t.ingreso_equivalente > t.oficio_tope);
prueba("ningún Min gana (ingreso equivalente ENOE) más que el tope p99 de su oficio", sobre.length === 0, `${sobre.length} de ${conOf.length} sobre el tope; marcados «sobre el tope»: ${T.filter((t) => t.sobre_tope).length}`);
const rho = pe(rank(conOf.map((t) => t.ingresoMXN)), rank(conOf.map((t) => t.oficio_mediana ?? 0)));
prueba("ingreso del Min más alto → mediana de su oficio más alta (ρ > 0.3)", rho > 0.3, `ρ de Spearman = ${Math.round(rho * 1000) / 1000}`);
const barr = conOf.filter((t) => t.oficio === "962"), maxB = Math.max(...barr.map((t) => t.ingresoMXN));
prueba("ejemplo de Alan: ningún trabajador de limpieza (SINCO 962) está en el 1 % de ingreso de los Mins", (() => { const s = [...T].map((t) => t.ingresoMXN).sort((a, b) => a - b), p99 = s[Math.floor(0.99 * s.length)]; return maxB < p99; })(), `${barr.length} Mins de limpieza; el que más gana: ${maxB.toLocaleString("en-US")} MXN; tope ENOE del oficio (asalariado): ${CT.oficios["962"].posiciones.asalariado.tope_p99.toLocaleString("en-US")}`);
// 3. Sector
const sp = {}; for (const r of CT.sector_posicion) if (r.scian <= 20) sp[r.scian] = (sp[r.scian] ?? 0) + r.ocupados; const totS = Object.values(sp).reduce((a, b) => a + b, 0);
const dif = Object.keys(sp).map((s) => [CT.sectores[s - 1], pct(oc.filter((t) => t.sector === Number(s)).length / oc.length), pct(sp[s] / totS)]);
prueba("reparto por sector = ENOE ±3 puntos en cada sector", dif.every(([, a, b]) => Math.abs(a - b) <= 3), "peor: " + dif.sort((a, b) => Math.abs(b[1] - b[2]) - Math.abs(a[1] - a[2])).slice(0, 3).map(([n, a, b]) => `${n} ${a} (ENOE ${b})`).join("; "));
// 4. Entidad
const ent = []; for (const l of CT.lugares) { const M = T.filter((t) => t.lugar === l), C = CT.entidades.por_lugar[l], tot = Object.values(C).reduce((a, b) => a + b, 0); for (const [e, a] of Object.entries(C)) ent.push(Math.abs(pct(M.filter((t) => t.entidad === e).length / M.length) - pct(a / tot))); }
prueba("Mins por estado dentro de cada lugar = Censo 2020 (error absoluto medio < 1 punto)", media(ent) < 1, `error medio ${Math.round(100 * media(ent)) / 100} puntos; 32 estados con Mins: ${new Set(T.map((t) => t.entidad)).size}`);
// 5. Colonia insegura y hábitos
const col = CT.lugares.map((l) => { const M = T.filter((t) => t.lugar === l); return [l, pct(M.filter((t) => t.colonia === "insegura").length / M.length), pct(CT.seguridad.colonia_insegura[l]._lugar)]; });
prueba("parte que siente insegura su colonia = ENVIPE 2026 por lugar ±4 puntos", col.every(([, a, b]) => Math.abs(a - b) <= 4), col.map(([l, a, b]) => `${l} ${a} (ENVIPE ${b})`).join("; "));
const dc = (c) => { const M = T.filter((t) => t.colonia === c); return pct(M.filter((t) => t.habitos.dejo_comprar_en_linea).length / M.length); };
prueba("colonia segura → insegura → sube la parte que dejó de comprar en línea", dc("insegura") > dc("segura"), `segura ${dc("segura")} %, insegura ${dc("insegura")} % (ENVIPE nacional 21.1 y 30.7)`);
const N = CT.seguridad.nacional, hb = [["dejo_comprar_en_linea", N.dejo_comprar_en_linea], ["dejo_salir_noche", N.dejo_salir_noche], ["dejo_efectivo", N.dejo_efectivo]].map(([k, v]) => [k, pct(T.filter((t) => t.habitos[k]).length / T.length), v]);
prueba("hábitos por miedo (comprar en línea, salir de noche, efectivo) = ENVIPE 2026 nacional ±3 puntos (sin peso por edad)", hb.every(([, a, b]) => Math.abs(a - b) <= 3), hb.map(([k, a, b]) => `${k} ${a} (ENVIPE ${b})`).join("; "));
// 6. Conexiones
const res = JSON.parse(readFileSync(`${CORRIDAS}/bolsillo-10000/trabajo-resumen.json`, "utf8"));
const asal = T.filter((t) => t.posicion === "asalariado"), hogMen = new Set(T.filter((t) => t.menores > 0).map((t) => t.hogar)), conEsc = new Set(T.filter((t) => t.escuela_familia).map((t) => t.hogar));
const lugMaestros = new Set(T.filter((t) => t.escuela_maestro).map((t) => t.lugar)), hogMenConMaestros = [...hogMen].filter((h) => lugMaestros.has(T.find((t) => t.hogar === h).lugar));
prueba("todo asalariado está en un centro; todo hogar con menores en una escuela si hay maestros en su lugar; todo hogar tiene tienda", asal.every((t) => t.centro) && hogMenConMaestros.every((h) => conEsc.has(h)) && T.every((t) => t.tienda),
	`asalariados sin centro ${asal.filter((t) => !t.centro).length}; hogares con menores sin escuela ${hogMenConMaestros.filter((h) => !conEsc.has(h)).length}; sin tienda ${T.filter((t) => !t.tienda).length}; centros ${res.centros}, escuelas ${res.escuelas}`);
const g09 = leerJSONL(`${CORRIDAS}/bolsillo-10000/grupos.jsonl`).length, nuevas = Object.values(res.aristas).reduce((a, b) => a + b, 0);
prueba("con las capas de trabajo, escuela y comercio → suben los contactos por Min frente a 0.9", nuevas > 0, `aristas 0.9 (hogar y grupo): ${g09}; nuevas 1.0: ${nuevas} (${Object.entries(res.aristas).map(([k, v]) => k + " " + v).join(", ")}); contactos por Min: ${Math.round((100 * g09) / 1e4) / 100} → ${Math.round((100 * (g09 + 2 * nuevas)) / 1e4) / 100}`);
// 7. Repetible
const a = construir(), b = construir(), sig = (x) => createHash("sha256").update(JSON.stringify([...x.T.values()].map(({ key, ...t }) => t)) + JSON.stringify(x.aristas)).digest("hex");
prueba("la capa 1.0 es determinista (dos construcciones, mismo sha256)", sig(a) === sig(b), sig(a).slice(0, 16));
// Tablas
const nOf = new Set(conOf.map((t) => t.oficio)).size;
L.push("# Reglas 1.0 · trabajo, seguridad y conexiones (pruebas)", "", "Generado por `MINS_REGLAS=1.0 node mins/scripts/medir-10.mjs`. Sin red. Calibración: `" + R.trabajo.calibracion + "`.", "",
	`Mins con oficio: ${conOf.length} de ${T.length}, en ${nOf} de los 163 subgrupos del SINCO 2019; sectores con Mins: ${new Set(oc.map((t) => t.sector)).size} de 20.`, "",
	"| Prueba | ¿Pasa? | Detalle |", "|---|---|---|", ...P.map((p) => `| ${p.nombre} | ${p.pasa ? "sí" : "**no**"} | ${p.detalle} |`), "", notaPos, "");
const top = {}; for (const t of conOf) top[t.oficio] = (top[t.oficio] ??= { n: 0, nombre: t.oficio_nombre, ing: [] }), top[t.oficio].n++, top[t.oficio].ing.push(t.ingresoMXN);
L.push("## Los 15 oficios con más Mins", "", "| SINCO | Oficio | Mins | Ingreso mediano del Min (MXN) | Mediana y tope de la ENOE (asalariado) |", "|---|---|---:|---:|---|");
for (const [k, o] of Object.entries(top).sort((a, b) => b[1].n - a[1].n).slice(0, 15)) { const s = o.ing.sort((a, b) => a - b), E = CT.oficios[k].posiciones.asalariado ?? Object.values(CT.oficios[k].posiciones)[0]; L.push(`| ${k} | ${o.nombre} | ${o.n} | ${s[Math.floor(s.length / 2)].toLocaleString("en-US")} | ${E?.mediana?.toLocaleString("en-US") ?? "-"} / ${E?.tope_p99?.toLocaleString("en-US") ?? "-"} |`); }
escribir("mins/1.0/tablas-reglas-1.0.md", L.join("\n") + "\n");
escribirJSON(`${CORRIDAS}/medir-10.json`, { pruebas: P });
console.log(P.map((p) => (p.pasa ? "ok  " : "NO  ") + p.nombre + " · " + p.detalle).join("\n"));
if (P.some((p) => !p.pasa)) process.exitCode = 1;