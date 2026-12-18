// Único punto de red de la fase 3 (Snap por /v1/systemone). Caché por huella en mins/raw/<huella>.json.
// Uso: node mins/scripts/llamar-snap.mjs ensayo|masiva [--seco]
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ } from "./comun.mjs";
import { P3, rutaRaw } from "./estado.mjs";
import { trabajosGH, trabajosCiclo, trabajosCicloBolsillo, trabajosEnsayo, trabajosMasivos } from "./trabajos-snap.mjs";
import { llaves, Cupo, llamar } from "../../experimento/scripts/api.mjs";

const etapa = process.argv[2];
const seco = process.argv.includes("--seco");
const limite = Date.parse(P3.limite_red);
const hecho = (t) => existsSync(rutaRaw(t.huella)) && JSON.parse(readFileSync(rutaRaw(t.huella), "utf8")).estado_final === "ok";
const trabajos = etapa === "ensayo" ? trabajosEnsayo() : etapa === "masiva" ? trabajosMasivos() : etapa === "ciclo" ? trabajosCiclo() : etapa === "ciclo-bolsillo" ? trabajosCicloBolsillo() : etapa === "gh" ? trabajosGH() : null;
if (!trabajos) { console.log("uso: llamar-snap.mjs ensayo|masiva [--seco]"); process.exit(2); }
if (etapa === "masiva" || etapa.startsWith("ciclo")) {
	const ens = join(RAIZ, "mins/ensayo-fase-3.json");
	if (!existsSync(ens) || JSON.parse(readFileSync(ens, "utf8")).pasa !== true) { console.log("El ensayo no ha pasado; no se corre la masiva."); process.exit(3); }
}
const pend = trabajos.filter((t) => !hecho(t));
const porForma = {};
for (const t of pend) porForma[t.forma] = (porForma[t.forma] ?? 0) + 1;
console.log(`snap ${etapa}: ${trabajos.length} trabajos, ${pend.length} pendientes`, JSON.stringify(porForma));
if (seco || !pend.length) process.exit(0);
if (pend.length > P3.tope_llamadas_snap) { console.log("excede el tope de llamadas"); process.exit(5); }
mkdirSync(join(RAIZ, "mins/raw/_fallidas"), { recursive: true });
const cuentas = P3.cuentas.snap;
if (cuentas.some((c) => c.etiqueta === P3.cuentas.prohibida)) throw Error("Cuenta prohibida");
const claves = llaves(cuentas.map((c) => c.etiqueta));
const cola = [...pend];
let hechos = 0, llamadas = 0, malos = 0;
async function obrero(cupo) {
	for (;;) {
		if (Date.now() >= limite) return;
		const t = cola.shift(); if (!t) return;
		const intentos = await llamar({ url: P3.modelos.snap.url, llave: claves[cupo.etiqueta], cupo, cuerpoDe: () => t.cuerpo, timeoutS: P3.modelos.snap.timeout_s, evaluar: () => ({ reintentar: false }), maxReintentos: P3.reintentos });
		llamadas += intentos.length;
		const ult = intentos.at(-1);
		const answers = ult.respuesta?.answers ?? null;
		const reg = { protocolo: P3.protocolo, huella: t.huella, forma: t.forma, mensaje: t.mensaje, corrida: t.corrida, min: t.min, prueba: t.prueba ?? null, lado: t.lado ?? null,
			cuenta_etiqueta: cupo.etiqueta, modelo_devuelto: ult.respuesta?.model ?? null, sha256_cuerpo: null, cuerpo: t.cuerpo,
			intentos: intentos.map(({ respuesta, ...x }) => ({ ...x, usage: respuesta?.usage ?? null })), estado_final: ult.error ? "fallo_llamada" : answers ? "ok" : "invalido", error: ult.error, answers, usage: ult.respuesta?.usage ?? null };
		if (existsSync(rutaRaw(t.huella))) renameSync(rutaRaw(t.huella), join(RAIZ, "mins/raw/_fallidas", `${t.huella}.${Date.now()}.json`));
		writeFileSync(rutaRaw(t.huella), JSON.stringify(reg) + "\n");
		hechos++; if (reg.estado_final !== "ok") malos++;
		if (hechos % 200 === 0 || reg.estado_final !== "ok") console.log(`${hechos}/${pend.length} ${t.forma} ${t.mensaje} ${reg.estado_final} ${reg.error ?? ""}`);
	}
}
const obreros = [];
for (const c of cuentas) { const cupo = new Cupo(c.etiqueta, c.simultaneas, P3.cuentas.solicitudes_por_minuto); for (let i = 0; i < c.simultaneas; i++) obreros.push(obrero(cupo)); }
await Promise.all(obreros);
console.log(JSON.stringify({ hechos, llamadas, malos, sin_hacer: cola.length }));
process.exit(malos || cola.length ? 4 : 0);
