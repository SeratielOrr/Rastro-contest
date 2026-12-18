// Mins 1.1 (item 242, agregado de Alan) · Pruebas de la capa de zona, seguridad por zona, canales y casos raros contra los datos. Sin red.
// Uso: MINS_REGLAS=1.1 node mins/scripts/medir-11.mjs → mins/1.0/tablas-reglas-1.1.md
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { CORRIDAS, escribir, escribirJSON, leerJSONL, reglas as R } from "./comun.mjs";
import { CZ, construirZona, leerZona, lineaZona, lineaMedios } from "./zona.mjs";
import { leerTrabajo } from "./trabajo.mjs";
import { leerHogares } from "./hogares.mjs";
if (!R.zona) throw Error("usa MINS_REGLAS=1.1");
const TB = leerTrabajo(), Z = [...leerZona().values()].map((z) => ({ ...z, colonia: TB.get(z.id).colonia, habitos: TB.get(z.id).habitos, caso_raro: z.raro })), H = leerJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`), P = [], L = [];
const pct = (x) => Math.round(1000 * x) / 10, prueba = (nombre, pasa, detalle) => P.push({ nombre, pasa, detalle });
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const tramo3 = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
const EDAD = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`).map((g) => [g.id, g.edad]));
// 0. No cambia 0.9 ni 1.0
const igual = ["genotipos.jsonl", "fenotipos.jsonl", "hogares.jsonl", "grupos.jsonl", "conexiones.jsonl"].map((f) => [f, sha(`mins/corridas-1.0/bolsillo-10000/${f}`) === sha(`${CORRIDAS}/bolsillo-10000/${f}`)]);
prueba("1.1 no cambia genotipo, hogares, fenotipo, grupos ni conexiones de 1.0 (sha256 iguales); oficio y posición iguales", igual.every(([, b]) => b) && (() => { const T0 = new Map(leerJSONL("mins/corridas-1.0/bolsillo-10000/trabajo.jsonl").map((t) => [t.id, t])); return [...TB.values()].every((t) => T0.get(t.id).oficio === t.oficio && T0.get(t.id).posicion === t.posicion && T0.get(t.id).entidad === t.entidad); })(), igual.map(([f, b]) => f + (b ? " igual" : " DISTINTO")).join(", "));
// 1. Zona por decil (hogares)
const LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"], ZON = CZ.zonas;
const zH = new Map(Z.map((z) => [z.hogar, z.zona]));
let err = [], filasZ = [];
for (const l of LUG) for (const [d0, d1, et] of [[1, 3, "deciles 1-3"], [4, 7, "deciles 4-7"], [8, 10, "deciles 8-10"]]) {
	const hs = H.filter((h) => h.lugar === l && h.decil_lugar >= d0 && h.decil_lugar <= d1); if (hs.length < 50) continue;
	const ref = {}; for (const z of ZON) { let s = 0; for (let d = d0; d <= d1; d++) s += CZ.zona_por_decil[l][d][z]; ref[z] = s / (d1 - d0 + 1); }
	const fila = [l, et, hs.length];
	for (const z of ZON) { const m = hs.filter((h) => zH.get(h.id) === z).length / hs.length; err.push(Math.abs(m - ref[z])); fila.push(pct(m) + " (" + pct(ref[z]) + ")"); }
	filasZ.push(fila);
}
const eam = pct(err.reduce((a, b) => a + b, 0) / err.length);
prueba("zona por lugar y decil = ENIGH 2024 (error absoluto medio < 3 puntos)", eam < 3, `error medio ${eam} puntos en ${err.length} celdas`);
// ρ decil vs zona
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pe = (a, b) => { const m = (v) => v.reduce((s, x) => s + x, 0) / v.length, ma = m(a), mb = m(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y); };
const rho = pe(rank(H.map((h) => h.decil_nacional)), rank(H.map((h) => ZON.indexOf(zH.get(h.id)))));
prueba("decil más alto → zona más alta (ρ de Spearman > 0.3)", rho > 0.3, `ρ = ${rho.toFixed(3)} (hogares)`);
// 2. Casos raros (hogares), IC95 binomial
const n = H.length, ric = H.filter((h) => h.decil_nacional === 10 && zH.get(h.id) === "1_bajo").length, pob = H.filter((h) => h.decil_nacional === 1 && zH.get(h.id) === "4_alto").length;
const ic = (p) => [Math.max(0, n * p - 1.96 * Math.sqrt(n * p * (1 - p))), n * p + 1.96 * Math.sqrt(n * p * (1 - p))];
const pR = CZ.casos_raros.nacional.pct_hogares_decil10_y_zona_baja / 100, pP = CZ.casos_raros.nacional.pct_hogares_decil1_y_zona_alta / 100;
const icR = ic(pR), icP = ic(pP);
prueba("casos raros: hogares del decil 10 en zona baja y del decil 1 en zona alta = ENIGH 2024 (dentro del IC95 binomial)", ric >= Math.floor(icR[0]) && ric <= Math.ceil(icR[1]) && pob >= Math.floor(icP[0]) && pob <= Math.ceil(icP[1]),
	`rico en zona baja: ${ric} hogares de ${n} (ENIGH ${pct(pR)} % → esperado ${(n * pR).toFixed(1)}, IC [${icR.map((x) => x.toFixed(1)).join(", ")}]); pobre en zona alta: ${pob} (ENIGH ${pct(pP)} % → ${(n * pP).toFixed(1)}, IC [${icP.map((x) => x.toFixed(1)).join(", ")}])`);
// 3. Colonia insegura por lugar × zona
const errS = [], filasS = [];
for (const l of LUG) for (const z of ZON) {
	const c = CZ.seguridad_zona[l][z], g = Z.filter((x) => x.lugar === l && x.zona === z); if (g.length < 60 || c.fuente !== "lugar×zona") continue;
	const m = g.filter((x) => x.colonia === "insegura").length / g.length; errS.push([l, z, Math.abs(m - c.ins_colonia)]); filasS.push([l, z, g.length, pct(m), pct(c.ins_colonia)]);
}
const peorS = errS.sort((a, b) => b[2] - a[2])[0];
prueba("colonia insegura por lugar × zona = ENVIPE 2026 ±6 puntos (celdas con 200+ casos en la ENVIPE y 60+ Mins)", errS.every((e) => e[2] <= 0.06), `${errS.length} celdas; la más lejana ${peorS[0]} ${peorS[1]} a ${pct(peorS[2])} puntos`);
// mantener el total de 1.0 por lugar
const tot = LUG.map((l) => { const g = Z.filter((x) => x.lugar === l); return [l, pct(g.filter((x) => x.colonia === "insegura").length / g.length)]; });
prueba("colonia insegura por lugar sigue = ENVIPE ±4 puntos (como en 1.0)", tot.every(([l, a]) => Math.abs(a - { cdmx: 45.1, ciudad_grande: 39.0, ciudad_chica: 34.3, rural: 26.4 }[l]) <= 4), tot.map(([l, a]) => `${l} ${a}`).join("; "));
// confianza por zona (dirección de la ENVIPE)
const conf = (z, k) => { const g = Z.filter((x) => x.zona === z); return k === "vecinos" ? g.filter((x) => x.habitos.confia_vecinos).length / g.length : g.filter((x) => x.confia_mp).length / g.length; };
prueba("zona baja → alta: sube la confianza en vecinos y baja la confianza en el Ministerio Público (ENVIPE: 61.5 → 77.3 y 70.6 → 47.8)", conf("4_alto", "vecinos") > conf("1_bajo", "vecinos") && conf("4_alto", "mp") < conf("1_bajo", "mp"),
	`vecinos ${pct(conf("1_bajo", "vecinos"))} → ${pct(conf("4_alto", "vecinos"))}; Ministerio Público ${pct(conf("1_bajo", "mp"))} → ${pct(conf("4_alto", "mp"))}`);
// 4. Canales por zona × edad (nacional)
const CK = ["tv", "radio", "internet", "whatsapp", "facebook", "youtube", "tiktok", "instagram"];
const errC = [], filasC = [];
for (const z of ZON) for (const t of ["18-29", "30-59", "60+"]) {
	const g = Z.filter((x) => x.zona === z && tramo3(EDAD.get(x.id)) === t); if (g.length < 100) continue;
	const ref = CZ.canales.nacional[z][t], fila = [z, t, g.length];
	for (const k of CK) { const m = g.filter((x) => (k === "internet" ? x.internet : x.canales[k])).length / g.length; errC.push([z, t, k, Math.abs(m - ref[k])]); fila.push(`${pct(m)} (${pct(ref[k])})`); }
	filasC.push(fila);
}
const peorC = [...errC].sort((a, b) => b[3] - a[3])[0], eamC = pct(errC.reduce((a, e) => a + e[3], 0) / errC.length);
prueba("uso de cada canal por zona × edad = ENDUTIH 2024 ±5 puntos (celdas con 100+ Mins)", errC.every((e) => e[3] <= 0.05), `error medio ${eamC} puntos en ${errC.length} celdas; la más lejana ${peorC.slice(0, 3).join(" ")} a ${pct(peorC[3])}`);
const usa = (f, k) => { const g = Z.filter(f); return g.filter((x) => (k === "internet" ? x.internet : x.canales[k])).length / g.length; };
const tk = ["18-29", "30-59", "60+"].map((t) => usa((x) => tramo3(EDAD.get(x.id)) === t, "tiktok")), ig = ZON.map((z) => usa((x) => x.zona === z, "instagram")), st = ZON.map((z) => usa((x) => x.zona === z, "internet"));
prueba("más edad → menos TikTok; zona más alta → más Instagram y más internet (ENDUTIH)", tk[0] > tk[1] && tk[1] > tk[2] && ig.every((v, i) => i === 0 || v >= ig[i - 1]) && st.every((v, i) => i === 0 || v >= st[i - 1]),
	`TikTok por edad ${tk.map(pct).join(" / ")}; Instagram por zona ${ig.map(pct).join(" / ")}; internet por zona ${st.map(pct).join(" / ")}`);
// 5. Determinista
const gsD = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), a = construirZona(leerHogares(gsD)), b = construirZona(leerHogares(gsD)), h = (M) => createHash("sha256").update(JSON.stringify(M)).digest("hex").slice(0, 16);
prueba("la capa 1.1 es determinista (dos construcciones, mismo sha256)", h(a) === h(b), h(a));
// Tablas
L.push("# Reglas 1.1 · zona, seguridad por zona, canales y casos raros (pruebas)", "", "Generado por `MINS_REGLAS=1.1 node mins/scripts/medir-11.mjs`. Sin red. Calibración: `" + R.zona.calibracion + "`. Zona = estrato socioeconómico del INEGI de la manzana (1 bajo … 4 alto).", "",
	`Mins por zona: ${ZON.map((z) => `${z} ${Z.filter((x) => x.zona === z).length}`).join(", ")}. Casos raros: ${Z.filter((x) => x.caso_raro === "rico_en_zona_baja").length} Mins ricos (decil 10 del país) en zona baja y ${Z.filter((x) => x.caso_raro === "pobre_en_zona_alta").length} pobres (decil 1) en zona alta.`, "",
	"| Prueba | ¿Pasa? | Detalle |", "|---|---|---|", ...P.map((p) => `| ${p.nombre} | ${p.pasa ? "sí" : "**no**"} | ${p.detalle} |`), "",
	"## Zona por lugar y decil: Mins (ENIGH 2024), %", "", "| Lugar | Deciles | Hogares | " + ZON.join(" | ") + " |", "|---|---|---:|" + ZON.map(() => "---:").join("|") + "|", ...filasZ.map((f) => "| " + f.join(" | ") + " |"), "",
	"## Colonia insegura por lugar × zona: Mins y ENVIPE 2026, %", "", "| Lugar | Zona | Mins | Mins | ENVIPE |", "|---|---|---:|---:|---:|", ...filasS.map((f) => "| " + f.join(" | ") + " |"), "",
	"## Canales por zona × edad: Mins (ENDUTIH 2024), %", "", "| Zona | Edad | Mins | " + CK.join(" | ") + " |", "|---|---|---:|" + CK.map(() => "---:").join("|") + "|", ...filasC.map((f) => "| " + f.join(" | ") + " |"), "",
	"## Lo que dice la zona fuera de los Mins (datos, no simulación)", "",
	"| Zona | Hogares (ENIGH) | Ingreso mediano del hogar | Por ocupado | Por ocupado, deciles 4-7 | Drenaje | Internet | Jefe con prepa o más |", "|---|---:|---:|---:|---:|---:|---:|---:|",
	...ZON.map((z) => { const s = CZ.servicios.nacional[z]; return `| ${z} | ${s.pct_hogares} % | ${Math.round(s.mediana_ing_hogar).toLocaleString("en-US")} | ${Math.round(s.mediana_ing_por_ocupado).toLocaleString("en-US")} | ${Math.round(s.mediana_ing_por_ocupado_deciles_4a7).toLocaleString("en-US")} | ${s.drenaje_red} % | ${s.internet_hogar} % | ${s.jefe_prepa_o_mas} % |`; }), "",
	"Mismo decil (4 a 7 de su lugar), distinta zona: el ingreso por ocupado va de " + Math.round(CZ.servicios.nacional["1_bajo"].mediana_ing_por_ocupado_deciles_4a7).toLocaleString("en-US") + " (zona baja) a " + Math.round(CZ.servicios.nacional["4_alto"].mediana_ing_por_ocupado_deciles_4a7).toLocaleString("en-US") + " MXN (zona alta). Es el efecto de vecindario que pide Alan; en 1.1 los Mins lo heredan solo por su decil, no se agrega encima (ver INFORME, «qué no se logró»).", "",
	"### Resolución de delitos por zona (ENVIPE 2026, por delito)", "", "| Zona | Delitos en la muestra | Se denuncia | Se abre carpeta | «No pasó nada» | Se resolvió (recuperó, reparación o ante juez) | Trámite > 4 h | Trato malo | No denunció por tiempo o desconfianza |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
	...[...ZON, "nacional"].map((z) => { const r = CZ.resolucion_zona[z]; return `| ${z} | ${r.n_delitos.toLocaleString("en-US")} | ${pct(r.denuncio)} | ${pct(r.carpeta)} | ${pct(r.nada)} | ${pct(r.resuelto)} | ${pct(r.tramite_mas_4h)} | ${pct(r.trato_malo)} | ${pct(r.no_denuncio_tiempo_o_desconfianza)} |`; }), "",
	"> Lo que dice el dato sobre la idea de Alan: en zona alta hay **menos** colonia insegura (24 % frente a 31-40 %) pero **más** victimización declarada (25 % frente a 11 %), y la resolución es parecida en todas las zonas (13-15 %). La diferencia grande está en la **confianza**: en zona alta se confía más en los vecinos y mucho menos en el Ministerio Público.", "",
	"## Ejemplo de ficha 1.1", "", "```", lineaZona(Z.find((z) => z.caso_raro === "rico_en_zona_baja")), lineaMedios(Z.find((z) => z.caso_raro === "rico_en_zona_baja")), "```", "");
escribir("mins/1.0/tablas-reglas-1.1.md", L.join("\n") + "\n");
escribirJSON(`${CORRIDAS}/medir-11.json`, { pruebas: P });
for (const p of P) console.log((p.pasa ? "ok  " : "NO  ") + p.nombre + " · " + p.detalle);
process.exitCode = P.every((p) => p.pasa) ? 0 : 1;