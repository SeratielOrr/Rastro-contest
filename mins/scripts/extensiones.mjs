// Carga y validación de extensiones (plan-familias §5 y guía). Las extensiones son datos: no se usa eval, Function ni import dinámico.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, campana, importar } from "./comun.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
export const FORMAS = ["ajuste", "multiplicador", "ponderada", "tabla_edad", "categoria"];
export const FORMAS_SORTEO = ["uniforme", "categoria"];
export const PATRONES_HOGAR = ["pareja", "solo", "companeros", "se_une_a"];
export const CAMPOS = new Set(["edad", "sexo", "rol", "salud", "ocupacion", "a_cargo", "u_ingreso", "u_margen", "u_tiempo", "u_energia", "curiosidad", "apertura", "escepticismo", "presion_social", "sensibilidad_precio", "afinidad",
	"genotipo.u_ingreso", "genotipo.a_cargo", "genotipo.edad", "hogar.rol", "hogar.tipo", "hogar.estrato", "hogar.grupo", "hogar.menores",
	"fenotipo.apoyo", "fenotipo.dinero", "fenotipo.tiempo", "fenotipo.energia", "fenotipo.disponibleMXN", "fenotipo.teme_riesgo", "fenotipo.respaldo", "fenotipo.recibido"]);
const DESTINOS = /^(fenotipo\.(disponibleMXN|tiempo|energia|teme_riesgo|dinero|vale\.\w+|duele\.\w+)|genotipo\.a_cargo)$/;
export function cargar(dir = join(RAIZ, "mins/extensiones")) {
	if (!existsSync(dir)) return [];
	return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => ({ archivo: f, ...JSON.parse(readFileSync(join(dir, f), "utf8")) }));
}
function camposFiltro(f, out = []) { if (!f) return out; for (const k of ["todos", "alguno"]) if (f[k]) for (const x of f[k]) camposFiltro(x, out); if (f.campo) out.push(f.campo); return out; }
export function validar(e) {
	const fallas = [], n = e.id ?? e.archivo;
	if (!["variable", "lente", "receta", "hogar"].includes(e.tipo)) fallas.push(`${n}: tipo desconocido «${e.tipo}»`);
	for (const c of camposFiltro(e.filtro)) if (!CAMPOS.has(c)) fallas.push(`${n}: campo inexistente «${c}»`);
	for (const c of e.cambios ?? []) for (const x of camposFiltro(c.filtro)) if (!CAMPOS.has(x)) fallas.push(`${n}: campo inexistente «${x}»`);
	if (e.tipo === "lente") return fallas;
	const sinInf = e.tipo !== "receta" && !(e.influye_en?.length), sinPr = !(e.pruebas?.length);
	if (sinInf || sinPr) fallas.push(`${n}: decorado (${[sinInf && "sin influye_en", sinPr && "sin pruebas"].filter(Boolean).join(", ")})`);
	for (const c of [e.sorteo?.clave, e.sorteo?.probabilidad?.clave].filter(Boolean)) if (!c.startsWith(`ext.${e.id}.`)) fallas.push(`${n}: clave de sorteo sin prefijo ext.${e.id}. («${c}»)`);
	if (e.sorteo && !FORMAS_SORTEO.includes(e.sorteo.forma)) fallas.push(`${n}: forma de sorteo desconocida «${e.sorteo.forma}»`);
	for (const i of e.influye_en ?? []) { if (!FORMAS.includes(i.forma)) fallas.push(`${n}: forma desconocida «${i.forma}»`); if (!DESTINOS.test(i.destino)) fallas.push(`${n}: campo inexistente «${i.destino}»`); }
	if (e.tipo === "hogar" && !PATRONES_HOGAR.includes(e.armado?.patron)) fallas.push(`${n}: patrón de hogar desconocido «${e.armado?.patron}»`);
	if (e.tipo === "receta") for (const c of e.cambios ?? []) if (c.fijar && !/^(hogar|salud|transferencias|grupos|red)\./.test(c.fijar)) fallas.push(`${n}: «fijar» fuera de los bloques permitidos («${c.fijar}»)`);
	return fallas;
}
// Variable con sorteo uniforme y probabilidad por tramo: valor del Min (0 si no la tiene).
export function valorVariable(e, g) {
	const s = e.sorteo, tramo = s.probabilidad?.tabla.find((t) => g[s.probabilidad.segun] <= t.hasta);
	if (s.probabilidad && worldDraw(campana.seed, g.person, s.probabilidad.clave) >= tramo.p) return 0;
	return s.rango[0] + (s.rango[1] - s.rango[0]) * worldDraw(campana.seed, g.person, s.clave);
}
// Aplica «ajuste» o «multiplicador» de una variable sobre un fenotipo ya calculado (orden de la guía: tiempo, energía y disponible antes de la familia).
export function aplicar(e, g, f, valor, etapa) {
	const ref = g.mediana_segmento * (g.margen_pct / 100);
	for (const i of e.influye_en) {
		const campo = i.destino.replace(/^fenotipo\./, ""), temprano = ["tiempo", "energia", "disponibleMXN"].includes(campo);
		if ((etapa === "antes") !== temprano) continue;
		const esc = i.escala === "ref" ? ref : 1;
		if (i.forma === "ajuste") f[campo] += i.peso * valor * esc;
		else if (i.forma === "multiplicador") f[campo] *= 0.5 + i.peso * valor;
	}
}
export function filtrar(f, x) {
	if (f.todos) return f.todos.every((y) => filtrar(y, x));
	if (f.alguno) return f.alguno.some((y) => filtrar(y, x));
	const v = x(f.campo);
	if ("es" in f) return v === f.es; if ("en" in f) return f.en.includes(v); if ("entre" in f) return v >= f.entre[0] && v <= f.entre[1];
	if ("mayor_o_igual" in f) return v >= f.mayor_o_igual; if ("menor_o_igual" in f) return v <= f.menor_o_igual;
	throw Error("operador de filtro desconocido");
}
