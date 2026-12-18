// Etapa «sensibilidad»: para cada entrada «pruebas» de reglas-0.2.json cambia una sola variable en 2,000 Mins y cuenta
// en el sentido esperado, sin cambio y al revés. También escribe el triángulo y las ocupaciones por tramo de edad.
// Uso: node mins/scripts/sensibilidad.mjs
import { config, leerJSONL, escribirJSON, escribir, manifiesto, reglas, r3, media, tramoEdad, CORRIDAS, VERSION } from "./comun.mjs";
import { fenotipo, lectura } from "./fenotipo.mjs";

const caso = config.casos.find((c) => c.id === config.sensibilidad.caso);
const dir = `${CORRIDAS}/${caso.id}`;
const gs = leerJSONL(`${dir}/genotipos.jsonl`);
const fs = leerJSONL(`${dir}/fenotipos.jsonl`);
const muestra = gs.filter((_, i) => i % config.sensibilidad.cada === 0);
const tomar = (o, ruta) => ruta.split(".").reduce((c, k) => c?.[k], o);

function aplicar(g, campo, c, lado) {
	const h = structuredClone(g);
	const p = campo.split("."), padre = p.slice(0, -1).reduce((o, k) => o[k], h), k = p.at(-1);
	if (c.op === "fijar") padre[k] = lado === "antes" ? c.desde : c.hasta;
	else if (lado === "despues") {
		if (c.op === "sumar") padre[k] = padre[k] + c.valor;
		else if (c.op === "multiplicar") { if (k === "mediana_segmento") h.referencia_mediana = g.mediana_segmento; padre[k] = padre[k] * c.valor; }
		else throw Error(`cambio desconocido: ${c.op}`);
		if (c.max !== undefined) padre[k] = Math.min(c.max, padre[k]);
	}
	return h;
}
function medir(g, mide) {
	const f = fenotipo(g);
	const [capa, ...resto] = mide.split(".");
	if (capa === "fenotipo") return tomar(f, resto.join("."));
	if (capa === "lectura") {
		const prop = reglas.propuestas_prueba[resto[0]];
		if (!prop) throw Error(`propuesta desconocida: ${resto[0]}`);
		return Number(tomar(lectura(g, f, prop), resto.slice(1).join(".")));
	}
	throw Error(`medida desconocida: ${mide}`);
}
const tol = reglas.sensibilidad.tolerancia_sin_cambio;
const filas = [], diferidas = [];
for (const v of reglas.variables) for (const pr of v.pruebas ?? []) {
	if (pr.fase && pr.fase !== 1) { diferidas.push({ variable: v.id, prueba: pr.nombre, fase: pr.fase }); continue; }
	if (pr.tipo) { diferidas.push({ variable: v.id, prueba: pr.nombre, fase: "1b (prueba de hogar o global, en medir-1b.mjs)" }); continue; }
	let bien = 0, igual = 0, mal = 0, suma = 0;
	const signo = pr.signo === "+" ? 1 : -1;
	for (const g of muestra) {
		const a = medir(aplicar(g, v.campo, pr.cambio, "antes"), pr.mide), d = medir(aplicar(g, v.campo, pr.cambio, "despues"), pr.mide);
		if (!Number.isFinite(a) || !Number.isFinite(d)) throw Error(`medida no numérica en ${pr.nombre}`);
		const dx = d - a; suma += dx;
		if (Math.abs(dx) <= tol) igual++; else if (Math.sign(dx) === signo) bien++; else mal++;
	}
	filas.push({ variable: v.id, prueba: pr.nombre, mide: pr.mide, signo: pr.signo, cambio_medio: r3(suma / muestra.length), en_el_sentido_esperado: bien, sin_cambio: igual, al_reves: mal, n: muestra.length });
}

// Triángulo, ocupaciones y personas a cargo por tramo de edad (los 10,000).
const triangulo = {}, ocupaciones = {}, a_cargo = {};
for (const c of reglas.cortes_edad) {
	const idx = gs.map((g, i) => (tramoEdad(g.edad) === c.id ? i : -1)).filter((i) => i >= 0);
	const F = idx.map((i) => fs[i]);
	const disp = F.map((f) => f.disponibleMXN).sort((a, b) => a - b);
	triangulo[c.id] = { n: idx.length, tiempo: r3(media(F.map((f) => f.tiempo))), dinero: r3(media(F.map((f) => f.dinero))), energia: r3(media(F.map((f) => f.energia))), disponibleMXN_mediana: disp[Math.floor(disp.length / 2)] };
	ocupaciones[c.id] = {}; a_cargo[c.id] = {};
	for (const i of idx) { const g = gs[i]; ocupaciones[c.id][g.ocupacion] = (ocupaciones[c.id][g.ocupacion] ?? 0) + 1; a_cargo[c.id][g.a_cargo] = (a_cargo[c.id][g.a_cargo] ?? 0) + 1; }
}
const referencia = { "joven 18-29": { n: 1993, tiempo: 0.686, dinero: 0.273, energia: 0.867, disponibleMXN_mediana: 383 }, "adulto 30-59": { n: 5207, tiempo: 0.274, dinero: 0.454, energia: 0.611, disponibleMXN_mediana: 775 }, "mayor 60+": { n: 2800, tiempo: 0.724, dinero: 0.446, energia: 0.359, disponibleMXN_mediana: 750 } };
let difMax = 0;
for (const [b, t] of Object.entries(referencia)) for (const k of ["tiempo", "dinero", "energia"]) difMax = Math.max(difMax, Math.abs(triangulo[b][k] - t[k]));
const alReves = filas.reduce((n, f) => n + f.al_reves, 0);
const resumen = { caso: caso.id, n_sensibilidad: muestra.length, sensibilidad: filas, diferidas, al_reves_total: alReves, triangulo, triangulo_referencia: referencia, triangulo_dif_max: r3(difMax), triangulo_pasa: difMax <= 0.02, ocupaciones, a_cargo };
escribirJSON(`${dir}/sensibilidad.json`, resumen);

const L = ["# Tablas de la fase 1 · genotipo, fenotipo y sensibilidad", "", "Generado por `node mins/harness.mjs` (etapa sensibilidad). Sin modelos ni red. Caso: los 10,000 Mins de Bolsillo, semilla 419.", "",
	"## 1. El triángulo por edad (media de cada recurso, 0 a 1)", "", "| Edad | Mins | Tiempo | Dinero | Energía | Disponible (mediana, MXN) | Referencia del prototipo (t / d / e) |", "|---|---:|---:|---:|---:|---:|---|"];
for (const [b, t] of Object.entries(triangulo)) { const r = referencia[b]; L.push(`| ${b} | ${t.n} | ${t.tiempo} | ${t.dinero} | ${t.energia} | ${t.disponibleMXN_mediana} | ${r.tiempo} / ${r.dinero} / ${r.energia} |`); }
L.push("", `Diferencia máxima por celda contra \`prototipo-formulas.md\`, sección 1: **${r3(difMax)}** (meta ≤ 0.02).`, "", "## 2. Ocupaciones y personas a cargo por tramo de edad", "");
const ocs = ["estudia", "empleo", "independiente", "hogar", "sin_empleo", "retiro"];
L.push(`| Edad | ${ocs.join(" | ")} | a cargo 0 | 1 | 2 | 3 |`, `|---|${ocs.map(() => "---:").join("|")}|---:|---:|---:|---:|`);
for (const c of reglas.cortes_edad) L.push(`| ${c.id} | ${ocs.map((o) => ocupaciones[c.id][o] ?? 0).join(" | ")} | ${[0, 1, 2, 3].map((k) => a_cargo[c.id][k] ?? 0).join(" | ")} |`);
L.push("", `## 3. Sensibilidad: una sola variable cambia en ${muestra.length} Mins`, "", "| Variable | Prueba | Cambio medio | En el sentido esperado | Sin cambio | Al revés |", "|---|---|---:|---:|---:|---:|");
for (const f of filas) L.push(`| ${f.variable} | ${f.prueba} | ${f.cambio_medio} | ${f.en_el_sentido_esperado} | ${f.sin_cambio} | ${f.al_reves} |`);
L.push("", `Total al revés: **${alReves}**. «Sin cambio» son Mins en un tope (rasgo ya en 100, recurso recortado en 0 o 1, o redondeo a MXN enteros).`, "");
if (diferidas.length) { L.push("Pruebas diferidas a otra fase (no se pueden medir sin rondas):", ""); for (const d of diferidas) L.push(`- ${d.variable}: ${d.prueba} (fase ${d.fase})`); L.push(""); }
escribir(VERSION === "0.2" ? "mins/tablas-fase-1.md" : `mins/tablas-fase-1-reglas-${VERSION}.md`, L.join("\n"));
manifiesto(dir, ["genotipos.jsonl", "fenotipos.jsonl", "sensibilidad.json"], { caso: caso.id, mins: gs.length });
console.log(`sensibilidad: ${filas.length} pruebas, al revés ${alReves}; triángulo dif máx ${r3(difMax)}`);
if (alReves > 0 || (VERSION === "0.2" && difMax > 0.02)) process.exit(1);
