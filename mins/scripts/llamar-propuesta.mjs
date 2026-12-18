// Único punto de red de la fase 2: Savant lee los anuncios A y B de Bolsillo una vez cada uno.
// Caché por huella en mins/raw/<huella>.json: lo que ya está no se vuelve a pedir. Uso: node mins/scripts/llamar-propuesta.mjs [--seco]
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, config } from "./comun.mjs";
import { trabajo } from "./propuesta.mjs";
import { llaves, Cupo, llamar } from "../../experimento/scripts/api.mjs";

const F2 = config.fase2;
if (F2.cuenta === F2.prohibida) throw Error("Cuenta prohibida");
mkdirSync(join(RAIZ, "mins/raw"), { recursive: true });
const pendientes = F2.anuncios.map(trabajo).filter((t) => !existsSync(t.ruta) || JSON.parse(readFileSync(t.ruta, "utf8")).estado_final === "fallo_llamada");
console.log(`propuesta: ${pendientes.length} llamadas pendientes (tope ${F2.tope_llamadas})`);
if (process.argv.includes("--seco") || !pendientes.length) process.exit(0);
if (Date.now() >= Date.parse(F2.limite)) { console.log("límite de la ventana alcanzado; no se llama"); process.exit(4); }
let usadas = 0;
const clave = llaves([F2.cuenta])[F2.cuenta];
const cupo = new Cupo(F2.cuenta, 1, 60);
for (const t of pendientes) {
	const intentos = await llamar({ url: F2.url, llave: clave, cupo, cuerpoDe: () => t.cuerpo, timeoutS: 240, evaluar: () => ({ reintentar: false }), maxReintentos: 2 });
	usadas += intentos.length;
	const ult = intentos.at(-1), ch = ult.respuesta?.choices?.[0];
	const registro = { fase: F2.protocolo, letra: t.letra, huella: t.huella, modelo_pedido: F2.modelo, modelo_devuelto: ult.respuesta?.model ?? null, cuenta_etiqueta: F2.cuenta,
		usuario: t.usuario, params: F2.params, intentos: intentos.map(({ respuesta, ...x }) => ({ ...x, usage: respuesta?.usage ?? null })),
		estado_final: ult.error ? "fallo_llamada" : ch?.finish_reason === "length" ? "truncado" : "ok", error: ult.error, texto: ch?.message?.content ?? null, finish_reason: ch?.finish_reason ?? null, usage: ult.respuesta?.usage ?? null };
	if (existsSync(t.ruta)) { mkdirSync(join(RAIZ, "mins/raw/_fallidas"), { recursive: true }); renameSync(t.ruta, join(RAIZ, "mins/raw/_fallidas", `${t.huella}.${Date.now()}.json`)); }
	writeFileSync(t.ruta, JSON.stringify(registro, null, 1) + "\n");
	console.log(`propuesta ${t.letra}: ${registro.estado_final} (${intentos.length} intento(s))`);
	if (usadas >= F2.tope_llamadas) { console.log("tope de llamadas alcanzado"); break; }
}
