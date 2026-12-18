// Ciclo de plantilla del bucle (fase 3): una plantilla alternativa del estado de Snap, solo para medir con pocas llamadas.
// Plantilla «P1»: ficha del 235 tal cual + RECURSOS + PARA ESTA PROPUESTA (sin la lista de 14 rasgos ni las inclinaciones).
// Uso: node mins/scripts/ciclo-plantilla.mjs <plantilla> <mensaje> [--seco]
import { existsSync, readFileSync } from "node:fs";
import { config, leerJSON, sha256, escribirJSON } from "./comun.mjs";
import { P3, genotipos, mensaje, rutaRaw } from "./estado.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { correr } from "./red.mjs";
import { bloqueContexto, bloqueFichas } from "../../experimento/scripts/protocolo.mjs";

const [plantilla, mid] = process.argv.slice(2);
const muestra = Object.fromEntries(leerJSON("experimento/muestra.json").mins.map((m) => [m.min_id, m]));
const n2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const nivel = (x) => (x < 0.34 ? "poco" : x < 0.67 ? "medio" : "mucho");
const OCUP = { estudia: "estudia", empleo: "empleo", independiente: "trabaja por su cuenta", hogar: "se dedica al hogar", sin_empleo: "sin empleo", retiro: "retirado" };
export const PLANTILLAS = {
	P1: (g, f, t) => [muestra[g.id].ficha.replace(/\nIngreso mensual[^\n]*/, ""), `Ocupación: ${OCUP[g.ocupacion]}. Personas a su cargo: ${g.a_cargo}.`,
		`RECURSOS: tiempo ${n2(f.tiempo)} (${nivel(f.tiempo)}), dinero ${n2(f.dinero)} (${nivel(f.dinero)}), energía ${n2(f.energia)} (${nivel(f.energia)}). Ingreso mensual ${f.ingresoMXN} MXN; disponible para gastos opcionales ${f.disponibleMXN} MXN.`,
		`PARA ESTA PROPUESTA: gana dinero ${n2(t.gana.dinero)}, tiempo ${n2(t.gana.tiempo)}, energía ${n2(t.gana.energia)}, estatus ${n2(t.gana.estatus)}; le cuesta dinero ${n2(t.cuesta.dinero)}, tiempo ${n2(t.cuesta.tiempo)}, energía ${n2(t.cuesta.energia)}, riesgo ${n2(t.cuesta.riesgo)}. Gancho: ${t.gancho}. Freno: ${t.freno}. Le alcanza: ${t.le_alcanza ? "sí" : "no"}.`].join("\n"),
};
export function trabajo(plantilla, g, M) {
	const f = fenotipo(g), t = tarjeta(g, f, M.prop);
	const cuerpo = { model: P3.modelos.snap.id, state: `${bloqueContexto(M.oferta, M.msg)}\n\n${bloqueFichas([{ ficha: PLANTILLAS[plantilla](g, f, t) }])}`, questions: M.preguntas };
	return { tipo: "snap", etapa: `plantilla_${plantilla}`, mensaje: M.id, ids: [g.id], min: g.id, cuerpo, huella: sha256(JSON.stringify([P3.protocolo, `plantilla_${plantilla}`, 1, cuerpo])) };
}
if (import.meta.main) {
	const M = mensaje(mid);
	const ts = genotipos.map((g) => trabajo(plantilla, g, M));
	console.log(`${plantilla} ${mid}: ${ts.length} trabajos`);
	if (!process.argv.includes("--seco")) await correr(ts, { cuentas: { snap: P3.cuentas.snap }, urls: { snap: P3.modelos.snap.url }, prohibida: P3.cuentas.prohibida, limite: Date.parse(P3.limite_red), tope: 800, etiqueta: plantilla });
	const res = ts.map((t) => { const r = existsSync(rutaRaw(t.huella)) ? JSON.parse(readFileSync(rutaRaw(t.huella), "utf8")) : null; return { min: t.min, intent: r?.answers?.intent?.noul ?? null, p: r?.answers?.reaction?.probabilities ?? null }; });
	escribirJSON(`mins/corridas/fase-3/plantilla-${plantilla}-${mid}.json`, res);
}
