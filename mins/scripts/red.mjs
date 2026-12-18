// Ejecutor de llamadas para las fases 4 y 5 (Savant y Snap por la API de SubQ). Caché por huella en mins/raw/.
// Reutiliza experimento/scripts/api.mjs (llaves en memoria por etiqueta, reintentos, cupos). Nunca la cuenta «SubQ».
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ } from "./comun.mjs";
import { llaves, Cupo, llamar } from "../../experimento/scripts/api.mjs";

const ruta = (h) => join(RAIZ, "mins/raw", `${h}.json`);
export const hecho = (t) => existsSync(ruta(t.huella)) && JSON.parse(readFileSync(ruta(t.huella), "utf8")).estado_final === "ok";
// trabajos: [{tipo: "savant"|"snap", cuerpo, huella, ...}]; cuentas: { savant: [{etiqueta, simultaneas}], snap: [...] }
export async function correr(trabajos, { cuentas, urls, prohibida, limite, tope, etiqueta }) {
	const pend = trabajos.filter((t) => !hecho(t));
	if (!pend.length) return { hechos: 0, llamadas: 0, malos: 0, sin_hacer: 0 };
	if (pend.length > tope) throw Error(`${etiqueta}: ${pend.length} trabajos superan el tope de ${tope}`);
	const todas = [...(cuentas.savant ?? []), ...(cuentas.snap ?? [])].map((c) => c.etiqueta);
	if (todas.includes(prohibida)) throw Error("Cuenta prohibida");
	const claves = llaves([...new Set(todas)]);
	mkdirSync(join(RAIZ, "mins/raw/_fallidas"), { recursive: true });
	const cola = [...pend];
	let hechos = 0, llamadas = 0, malos = 0;
	async function obrero(tipo, cupo) {
		for (;;) {
			if (Date.now() >= limite) return;
			const k = cola.findIndex((t) => t.tipo === tipo); if (k < 0) return;
			const [t] = cola.splice(k, 1);
			const intentos = await llamar({ url: urls[tipo], llave: claves[cupo.etiqueta], cupo, cuerpoDe: () => t.cuerpo, timeoutS: t.timeoutS ?? (tipo === "snap" ? 120 : 600), evaluar: () => ({ reintentar: false }), maxReintentos: 2 });
			llamadas += intentos.length;
			const ult = intentos.at(-1), r = ult.respuesta;
			const reg = { huella: t.huella, tipo, etapa: t.etapa, mensaje: t.mensaje ?? null, ids: t.ids ?? null, cuenta_etiqueta: cupo.etiqueta, modelo_devuelto: r?.model ?? null, cuerpo: t.cuerpo,
				intentos: intentos.map(({ respuesta, ...x }) => ({ ...x, usage: respuesta?.usage ?? null })), error: ult.error, usage: r?.usage ?? null };
			if (tipo === "snap") Object.assign(reg, { answers: r?.answers ?? null, estado_final: ult.error ? "fallo_llamada" : r?.answers ? "ok" : "invalido" });
			else { const ch = r?.choices?.[0]; Object.assign(reg, { texto: ch?.message?.content ?? null, finish_reason: ch?.finish_reason ?? null, estado_final: ult.error ? "fallo_llamada" : ch?.finish_reason === "length" ? "truncado" : "ok" }); }
			if (existsSync(ruta(t.huella))) renameSync(ruta(t.huella), join(RAIZ, "mins/raw/_fallidas", `${t.huella}.${Date.now()}.json`));
			writeFileSync(ruta(t.huella), JSON.stringify(reg) + "\n");
			hechos++; if (reg.estado_final !== "ok") { malos++; console.log(`${etiqueta} ${t.etapa} ${reg.estado_final} ${reg.error ?? ""}`); }
		}
	}
	const obreros = [];
	for (const tipo of ["savant", "snap"]) for (const c of cuentas[tipo] ?? []) { const cupo = new Cupo(c.etiqueta, c.simultaneas, 250); for (let i = 0; i < c.simultaneas; i++) obreros.push(obrero(tipo, cupo)); }
	await Promise.all(obreros);
	const res = { hechos, llamadas, malos, sin_hacer: cola.length };
	console.log(`${etiqueta}: ${JSON.stringify(res)}`);
	return res;
}
