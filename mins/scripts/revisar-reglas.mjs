// Revisión de reglas: falla si una variable del registro no tiene «influye_en» o «pruebas» (la nombra como «decorado»),
// o si falta alguno de los 14 rasgos de rastro-app/src/world/traits.ts.
// Uso: node mins/scripts/revisar-reglas.mjs [ruta de reglas, por defecto la de config.json]
import { readFileSync } from "node:fs";
import { RUTA_REGLAS, importar, leerJSON } from "./comun.mjs";
import { cargar, validar } from "./extensiones.mjs";

const ruta = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null;
const reglas = ruta ? JSON.parse(readFileSync(ruta, "utf8")) : leerJSON(RUTA_REGLAS);
const dirExt = process.argv.includes("--extensiones") ? process.argv[process.argv.indexOf("--extensiones") + 1] : undefined;
const { TRAITS } = await importar("rastro-app/src/world/traits.ts");
const fallas = [];
const ids = new Set();
for (const v of reglas.variables) {
	if (ids.has(v.id)) fallas.push(`${v.id}: repetida`);
	ids.add(v.id);
	const sinInfluye = !Array.isArray(v.influye_en) || v.influye_en.length === 0;
	const sinPruebas = !Array.isArray(v.pruebas) || v.pruebas.length === 0;
	if (sinInfluye || sinPruebas) fallas.push(`${v.id}: decorado (${[sinInfluye && "sin influye_en", sinPruebas && "sin pruebas"].filter(Boolean).join(", ")})`);
	for (const p of v.pruebas ?? []) if (!p.mide || !["+", "-"].includes(p.signo) || (!p.cambio && !p.fase && !p.tipo)) fallas.push(`${v.id}: prueba incompleta «${p.nombre ?? "?"}»`);
}
for (const t of TRAITS) if (!ids.has(t)) fallas.push(`${t}: rasgo sin registro (decorado)`);
// Extensiones (solo con reglas que tienen bloque de hogar, es decir, 0.3 o posterior).
const exts = reglas.hogar ? cargar(dirExt) : [];
for (const e of exts) fallas.push(...validar(e));
const rasgos = reglas.variables.filter((v) => v.tipo === "rasgo").length;
if (fallas.length) { console.error(`revisar-reglas: FALLA (${fallas.length})`); for (const f of fallas) console.error(`  - ${f}`); process.exit(1); }
console.log(`revisar-reglas: ok · ${reglas.variables.length} variables, ${rasgos} rasgos de ${TRAITS.length}, todas con influye_en y pruebas; ${exts.length} extensiones válidas`);
