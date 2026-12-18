// Análisis de la fase 5 (sin red): alcance y reacciones por ronda, críticas por tema, N8, prueba de tema y validación de eventos
// contra rastro-app/spec/v1/contratos/evento.schema.json. Escribe numeros-fase-5.json y tablas-fase-5.md.
// (En JavaScript y no en Python como pedía el encargo: así reutiliza las mismas funciones de influencia que la simulación.)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, CORRIDAS, campana, escribir, escribirJSON, leerJSON, leerJSONL, r3, reglas, sha256 } from "../comun.mjs";
import { mensaje } from "../estado.mjs";
import { red } from "./red.mjs";
import { lecturaRonda, interesNuevo } from "./rondas.mjs";

const RR = reglas.rondas, M = mensaje(RR.mensaje);
const sch = JSON.parse(readFileSync(join(RAIZ, "rastro-app/spec/v1/contratos/evento.schema.json"), "utf8"));
function validar(ev) {
	const errores = [];
	for (const k of sch.required) if (!(k in ev)) errores.push(`falta ${k}`);
	for (const k of Object.keys(ev)) if (!(k in sch.properties)) errores.push(`sobra ${k}`);
	for (const [k, p] of Object.entries(sch.properties)) {
		const v = ev[k]; if (v === undefined) continue;
		const ok = (q) => { if (q.anyOf) return q.anyOf.some(ok); if (q.type === "null") return v === null; if (q.type === "string") return typeof v === "string" && (!q.pattern || new RegExp(q.pattern).test(v)) && (!q.enum || q.enum.includes(v)) && (q.maxLength === undefined || v.length <= q.maxLength);
			if (q.type === "integer") return Number.isInteger(v) && (q.minimum === undefined || v >= q.minimum) && (q.maximum === undefined || v <= q.maximum);
			if (q.type === "number") return typeof v === "number" && (q.minimum === undefined || v >= q.minimum) && (q.maximum === undefined || v <= q.maximum); return true; };
		if (!ok(p)) errores.push(`${k}=${JSON.stringify(v)}`);
	}
	return errores;
}
const res = {};
const T = ["# Tablas de la fase 5 · rondas de crítica e influencia", "", `Generado por \`node mins/scripts/rondas/analizar-rondas.mjs\` desde lo guardado. Mensaje: ${RR.mensaje}.`, ""];
const MODOS = Object.keys(leerJSON(`${CORRIDAS}/fase-5-rondas.json`)).map((k) => k.split("|")[1]).filter((v, i, s) => s.indexOf(v) === i);
for (const caso of ["mesa", "bolsillo-1000"]) for (const modo of MODOS) {
	if (!(`${caso}|${modo}` in leerJSON(`${CORRIDAS}/fase-5-rondas.json`))) continue;
	const ruta = `${CORRIDAS}/${caso}/${RR.mensaje}/rondas-${{ gb: "provisional-gb", gh: "planB-hibrido" }[modo] ?? modo}.jsonl`;
	const ev = leerJSONL(ruta);
	const porR = {};
	for (const e of ev) { const p = (porR[e.ronda] ??= { expuestos: new Set(), acciones: {}, criticas_tema: {} }); if (e.action === "expose") p.expuestos.add(e.person); else p.acciones[e.action] = (p.acciones[e.action] ?? 0) + 1; }
	// tema de cada crítica: de la publicación que vieron sus receptores
	for (const e of ev) for (const v of e.vio ?? []) if (v.reaction === "comment_critique") { const p = porR[e.ronda - 1]; if (p) p.criticas_tema[v.tema] = (p.criticas_tema[v.tema] ?? 0) + 0; }
	const temas = {};
	const pubs = new Map(); for (const e of ev) for (const v of e.vio ?? []) pubs.set(v.evento, v);
	for (const v of pubs.values()) if (v.reaction === "comment_critique") temas[v.tema] = (temas[v.tema] ?? 0) + 1;
	const errores = {}; let malos = 0;
	for (const e of ev) { const er = validar(e.evento); if (er.length) { malos++; for (const x of er) errores[x.split("=")[0]] = (errores[x.split("=")[0]] ?? 0) + 1; } }
	const sum = leerJSON(`${CORRIDAS}/fase-5-rondas.json`)[`${caso}|${modo}`];
	res[`${caso}|${modo}`] = { sha256_rondas: sha256(readFileSync(join(RAIZ, ruta))), eventos: ev.length, parada: sum.parada, resumen: sum.resumen, por_ronda: Object.fromEntries(Object.entries(porR).map(([r, p]) => [r, { alcanzados: p.expuestos.size, acciones: p.acciones }])),
		criticas_vistas_por_tema: temas, schema: { invalidos: malos, campos: errores } };
	if (caso === "bolsillo-1000") {
		T.push(`## ${caso} · ${modo}`, "", `Parada: **${sum.parada.regla}** en la ronda ${sum.parada.ronda}. Eventos: ${ev.length}. Esquema: ${malos} eventos con diferencias ${JSON.stringify(errores)}.`, "",
			"| Ronda | Alcanzados | Decisiones | Publicaciones | Cambio medio de interés | Acciones |", "|---:|---:|---:|---:|---:|---|");
		for (const s of sum.resumen) T.push(`| ${s.ronda} | ${porR[s.ronda]?.expuestos.size ?? 0} | ${s.decisiones} | ${s.publicaciones} | ${r3(s.cambio_medio)} | ${JSON.stringify(porR[s.ronda]?.acciones ?? {})} |`);
		T.push("", `Críticas vistas por tema: ${JSON.stringify(temas)}`, "");
	}
}
// N8 y prueba de tema: experimento controlado sobre los 1,000 (sin red). Cada Min «ve» una crítica de un contacto con peso fijo.
const { gs } = red("bolsillo-1000");
const P = RR.prueba_tema;
const efecto = (g, tema, presion) => {
	const h = presion === undefined ? g : { ...g, presion_social: presion };
	const vistas = [{ reaction: "comment_critique", tema }];
	const base = interesNuevo(h, lecturaRonda(h, M, []).t, 0, 0, true);
	const despues = interesNuevo(h, lecturaRonda(h, M, vistas).t, base, P.stance, false);
	const sin = interesNuevo(h, lecturaRonda(h, M, []).t, base, 0, false);
	return despues - sin;
};
const rng = (() => { let s = 236; return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); })();
const boot = (vals, fn, B = 2000) => { const ds = []; for (let b = 0; b < B; b++) { const m = vals.map(() => vals[Math.floor(rng() * vals.length)]); ds.push(fn(m)); } ds.sort((a, b) => a - b); return [r3(ds[Math.floor(0.025 * B)]), r3(ds[Math.floor(0.975 * B) - 1])]; };
// N8: pendiente del efecto contra la presión social, y pares por Min (presión +0.3).
const pares = gs.map((g) => efecto(g, P.tema, Math.min(1, g.presion_social + 0.3)) - efecto(g, P.tema));
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const ef = gs.map((g) => efecto(g, P.tema)), ps = gs.map((g) => g.presion_social);
const pend = (idx) => { const xs = idx.map((i) => ps[i]), ys = idx.map((i) => ef[i]); const mx = media(xs), my = media(ys); return xs.reduce((n, x, k) => n + (x - mx) * (ys[k] - my), 0) / xs.reduce((n, x) => n + (x - mx) ** 2, 0); };
const idx = gs.map((_, i) => i);
const N8 = { n: gs.length, cambio_medio_por_presion_mas_0_3: r3(media(pares)), ic95: boot(pares, media), al_reves: pares.filter((d) => d > 1e-12).length, sin_cambio: pares.filter((d) => Math.abs(d) <= 1e-12).length,
	pendiente_efecto_vs_presion: r3(pend(idx)), ic95_pendiente: boot(idx, pend) };
N8.cumple = N8.ic95[1] < 0;
// Prueba de tema: crítica «por el precio» en el cuartil al que más le duele el dinero vs el que menos.
const duele = gs.map((g) => lecturaRonda(g, M, []).f.duele.dinero);
const q = (v, p) => [...v].sort((a, b) => a - b)[Math.floor(p * (v.length - 1))];
const alto = idx.filter((i) => duele[i] >= q(duele, 0.75)), bajo = idx.filter((i) => duele[i] <= q(duele, 0.25));
const efP = gs.map((g) => efecto(g, "precio"));
const tema = { tema: "precio", cuartil_mas_duele: { n: alto.length, cambio_medio: r3(media(alto.map((i) => efP[i]))) }, cuartil_menos_duele: { n: bajo.length, cambio_medio: r3(media(bajo.map((i) => efP[i]))) } };
tema.diferencia = r3(tema.cuartil_mas_duele.cambio_medio - tema.cuartil_menos_duele.cambio_medio);
tema.cumple = tema.diferencia < 0;
// Control: con una crítica de otro tema (tiempo), la diferencia entre esos mismos cuartiles.
const efT = gs.map((g) => efecto(g, "tiempo"));
tema.control_tema_tiempo = r3(media(alto.map((i) => efT[i])) - media(bajo.map((i) => efT[i])));
res.N8 = N8; res.prueba_tema = tema;
T.push("## N8 · presión social", "", `Cada uno de los 1,000 Mins ve una crítica «por el precio» (postura ${P.stance}). Se compara su interés con y sin la crítica, y se sube su presión social en +0.3.`, "",
	`- Cambio medio del efecto con presión +0.3: **${N8.cambio_medio_por_presion_mas_0_3}** IC 95 % ${JSON.stringify(N8.ic95)}; casos al revés: ${N8.al_reves}; sin cambio: ${N8.sin_cambio}.`,
	`- Pendiente del efecto sobre la presión: ${N8.pendiente_efecto_vs_presion} IC 95 % ${JSON.stringify(N8.ic95_pendiente)}. Cumple: **${N8.cumple ? "sí" : "no"}**.`, "",
	"## Prueba de tema", "", `- Crítica «por el precio»: cambio medio de interés en el cuartil al que más le duele el dinero ${tema.cuartil_mas_duele.cambio_medio}, en el que menos ${tema.cuartil_menos_duele.cambio_medio}. Diferencia **${tema.diferencia}** (esperada negativa: ${tema.cumple ? "sí" : "no"}).`,
	`- Control con una crítica «por el tiempo» en los mismos cuartiles: diferencia ${tema.control_tema_tiempo}.`, "");
escribirJSON("mins/numeros-fase-5.json", res);
escribir("mins/tablas-fase-5.md", ["> **Plan B híbrido (GH):** la puerta de la fase 3 pasó con plan B híbrido. «gh» = rondas con Snap (plantilla P1) e intención híbrida; «gb» = versión provisional anterior; «formula» = control sin red.", "", ...T].join("\n"));
console.log(JSON.stringify({ N8: N8.cumple, tema: tema.diferencia, schema: Object.fromEntries(Object.entries(res).filter(([k]) => k.includes("|")).map(([k, v]) => [k, v.schema.invalidos])) }));
