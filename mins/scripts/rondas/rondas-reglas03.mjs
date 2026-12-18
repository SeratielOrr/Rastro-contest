// Fase 5 con reglas 0.3 (ajuste de familias). Red de tres capas, interruptor de capas, N9 (eco por estrato), N10 (familia),
// caso mesa-familia y rondas con GH (plan B híbrido) o con la fórmula. Uso: MINS_REGLAS=0.3 [MINS_PLANTILLA=P1] node mins/scripts/rondas/rondas-reglas03.mjs [--red]
import { CORRIDAS, escribir, escribirJSON, escribirJSONL, config, r3, reglas as RG } from "../comun.mjs";
import { correr } from "../red.mjs";
import { mensaje } from "../estado.mjs";
import { red, mesaFamilia } from "./red.mjs";
import { simular, lecturaRonda, interesNuevo } from "./rondas.mjs";
import { importar } from "../comun.mjs";
const { influence } = await importar("rastro-app/src/engine/social.ts");
if (!RG.red) throw Error("usa MINS_REGLAS=0.3");
const F4 = config.fase4, GH = process.env.MINS_PLANTILLA === "P1", GH34 = process.env.MINS_RONDAS === "gh34";
const conRed = process.argv.includes("--red");
const corridas = {};
let CUPO = Number(process.env.MINS_CUPO ?? 1e9);
async function correrCaso(nombre, x, modo) {
	for (let v = 0; v < 20; v++) {
		const r = simular({ ...x, run: nombre.replace(/[^a-z0-9-]/g, "-").slice(0, 39), modo });
		if (!r.pendientes.length) return r;
		if (!conRed) return r;
		if (r.pendientes.length > CUPO) { console.log(`${nombre}: ${r.pendientes.length} pendientes superan el cupo restante (${CUPO}); se detiene`); return r; }
		const res = await correr(r.pendientes, { cuentas: { snap: [{ etiqueta: "SubQ 2", simultaneas: 10 }, { etiqueta: "SubQ 3", simultaneas: 10 }] }, urls: { snap: F4.snap.url }, prohibida: F4.prohibida, limite: Date.parse(F4.limite), tope: Number(process.env.MINS_TOPE ?? 3000), etiqueta: nombre });
		CUPO -= res.llamadas; console.log(`${nombre}: +${res.llamadas} llamadas, cupo restante ${CUPO}`);
		if (res.malos || res.sin_hacer) throw Error("fallos en la red");
	}
}
const NOM = { gh: "planB-hibrido", gh34: "GH-P34-b2", formula: "formula" };
const out = {};
for (const modo of GH34 ? ["gh34"] : GH ? ["gh"] : ["formula"]) for (const [caso, opciones] of [["bolsillo-1000", {}], ["bolsillo-1000@mundo", { capas: ["mundo"] }], ["mesa-familia", null]]) {
	if (modo === "gh34" && caso === "bolsillo-1000@mundo" && !process.env.MINS_MUNDO) continue;
	const x = opciones ? red("bolsillo-1000", opciones) : mesaFamilia();
	const r = await correrCaso(caso, x, modo);
	if (r.pendientes.length) { console.log(`${caso} ${modo}: ${r.pendientes.length} pendientes`); out[`${caso}|${modo}`] = { pendientes: r.pendientes.length }; continue; }
	escribirJSONL(`${CORRIDAS}/${caso}/${RG.rondas.mensaje}/rondas-${NOM[modo]}.jsonl`, r.eventos);
	const contactos = x.edges.length / x.gs.length;
	const porCapa = {}; for (const e of x.edges) porCapa[e.capa] = (porCapa[e.capa] ?? 0) + 1;
	out[`${caso}|${modo}`] = { eventos: r.eventos.length, parada: r.parada, resumen: r.resumen.map((s) => ({ ...s, cambio_medio: r3(s.cambio_medio) })), contactos_por_min: r3(contactos), aristas_por_capa: porCapa };
	console.log(`${caso} ${modo}: ${r.eventos.length} eventos, parada ${r.parada.regla}@${r.parada.ronda}, contactos ${r3(contactos)}`);
}
// N9 · eco por estrato, con la fórmula (h = 0.8 frente a h = 0)
if (!GH && !GH34) {
	const eco = {};
	for (const h of [0.8, 0]) {
		const x = red("bolsillo-1000", { homofilia: h }), est = new Map(x.gs.map((g) => [g.person, g.hogar03.estrato]));
		const r = simular({ ...x, run: `n9-${h}`.replace(".", ""), modo: "formula" });
		const origen = new Map(), por = {};
		for (const e of r.eventos) if (e.action === "criticize") origen.set(e.evento.id, est.get(e.person));
		for (const e of r.eventos) if (e.action === "expose" && e.causa === "social") { const o = origen.get(e.parent); if (o === undefined) continue; const p = (por[o] ??= { alcanzados: 0, mismo: 0 }); p.alcanzados++; if (est.get(e.person) === o) p.mismo++; }
		eco[h] = Object.fromEntries(Object.entries(por).map(([k, v]) => [k, { alcanzados: v.alcanzados, mismo_estrato: r3(v.mismo / v.alcanzados) }]));
		const tot = Object.values(por).reduce((a, v) => [a[0] + v.mismo, a[1] + v.alcanzados], [0, 0]); eco[h].total = r3(tot[0] / tot[1]);
	}
	out.N9 = eco;
	// N10 · familia: la misma crítica (tema precio, postura −0.6) vista de la familia (peso 1) o de un contacto del mundo (peso 0.5)
	const x = red("bolsillo-1000"), M = mensaje(RG.rondas.mensaje);
	const d = x.gs.map((g) => { const t = lecturaRonda(g, M, [{ reaction: "comment_critique", tema: "precio" }]).t, t0 = lecturaRonda(g, M, []).t, base = interesNuevo(g, t0, 0, 0, true);
		const S = (w) => influence([{ post: { event: { person: "x", stance: -0.6 } }, weight: w }, { post: { event: { person: "y", stance: 0 } }, weight: 0.6 }]);
		return interesNuevo(g, t, base, S(1.0), false) - interesNuevo(g, t, base, S(0.5), false); });
	const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
	let s = 236; const rng = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
	const bs = []; for (let k = 0; k < 2000; k++) bs.push(media(d.map(() => d[Math.floor(rng() * d.length)]))); bs.sort((a, b) => a - b);
	out.N10 = { nota: "En la bandeja, junto a la crítica hay una publicación neutra de un contacto de grupo (peso 0.6). Se compara la crítica con peso 1 (familia) contra peso 0.5 (contacto del mundo).", n: d.length, dif_media: r3(media(d)), ic95: [r3(bs[50]), r3(bs[1949])], al_reves: d.filter((v) => v > 1e-12).length, cumple: bs[1949] < 0 };
}
const ruta = `${CORRIDAS}/fase-5-reglas-${RG.version}.json`;
const prev = (await import("node:fs")).existsSync(ruta) ? JSON.parse((await import("node:fs")).readFileSync(ruta, "utf8")) : {};
escribirJSON(ruta, { ...prev, ...out });
console.log(JSON.stringify({ N9: out.N9?.[0.8]?.total, N9_h0: out.N9?.[0]?.total, N10: out.N10 }));
