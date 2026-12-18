// Mins 1.0 (item 242) · Informe por sector legible (Markdown) desde exacto.json y las decisiones de los 10,000. Sin red.
// La «voz» de cada Min se arma SOLO con su ficha y sus respuestas (oficio, ingreso, tope, lugar, colonia, hábitos, hueco, cambio):
// no se inventan testimonios ni frases. Uso: MINS_REGLAS=1.0 node mins/scripts/informe-md-10.mjs [--mensaje m2_anuncioA]
import { readFileSync, existsSync } from "node:fs";
import { CORRIDAS, escribir, sha256 } from "./comun.mjs";
import { filasMins, dirInforme } from "./informe-sector-10.mjs";
import { leerTrabajo } from "./trabajo.mjs";
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const MID = arg("--mensaje", "m2_anuncioA"), DIR = dirInforme(MID);
const X = JSON.parse(readFileSync(`${DIR}/exacto.json`, "utf8")), F = filasMins(MID), T = leerTrabajo();
const DIF = existsSync(`${CORRIDAS}/diez-mil/${MID}/difusion-resumen.json`) ? JSON.parse(readFileSync(`${CORRIDAS}/diez-mil/${MID}/difusion-resumen.json`, "utf8")) : null;
export const HUECO = { precio: "el precio", ingreso_irregular: "un ingreso irregular, sin sobrante para ahorrar", desconfianza_fraude: "miedo a fraude o a dar datos", promesa_exagerada: "una promesa exagerada («ahorro garantizado»)", sin_tarjeta_efectivo: "vivir con efectivo, sin tarjeta ni banca", no_lo_necesita: "no lo necesita", sin_tiempo: "falta de tiempo para registrar gastos", complicado: "que es complicado", ninguno: "ningún problema importante" };
export const CAMBIO = { mas_barato: "más barato o gratis", prueba_sin_tarjeta: "probarlo gratis sin tarjeta ni datos", pago_efectivo: "pagar en efectivo en una tienda o farmacia", recomendacion: "que lo recomiende alguien de confianza", promesa_honesta: "una promesa más honesta y concreta", version_negocio: "una versión para su negocio", mas_simple: "más simple y rápido", ninguno_no: "nada (no lo probaría)", ya_probaria: "nada (ya lo probaría)" };
const LUG = { cdmx: "la CDMX", ciudad_grande: "una ciudad grande", ciudad_chica: "una ciudad chica", rural: "una localidad rural" };
const p = (x) => (x === null || x === undefined ? "—" : Math.round(100 * x) + " %"), mx = (x) => Math.round(x).toLocaleString("en-US");
export function voz(f) {
	const t = T.get(f.min_id), partes = [];
	partes.push(`${f.edad} años, ${LUG[t.lugar]} (${t.estado_nombre})`);
	if (t.oficio) partes.push(`${t.oficio_nombre.toLowerCase()}, ${f.posicion}; gana ${mx(f.ingresoMXN)} MXN al mes y en su oficio casi nadie pasa de ${mx(t.oficio_tope)}`);
	else partes.push(`${f.posicion}; ingreso del hogar que le toca ${mx(f.ingresoMXN)} MXN`);
	partes.push(`colonia ${t.colonia}${t.habitos.dejo_comprar_en_linea ? ", dejó de comprar en línea por miedo" : ""}`);
	return `${partes.join("; ")}. Hueco: ${HUECO[f.hueco]}. Pide: ${CAMBIO[f.cambio]}. Intención ${f.intent.toFixed(2)}.`;
}
const ejemplos = (G, k = 2) => [...G].sort((a, b) => (sha256("voz|" + a.min_id) < sha256("voz|" + b.min_id) ? -1 : 1)).slice(0, k);
const tabla = (titulo, por, n = 99, minN = 30) => {
	const L = [`### ${titulo}`, "", "| Segmento | Mins | Adopción | Le alcanza | Critica | Hueco principal | Cambio que más pide | Llega por la red |", "|---|---:|---:|---:|---:|---|---|---:|"];
	for (const [k, s] of Object.entries(por).filter(([, s]) => s.n >= minN).slice(0, n)) L.push(`| ${k} | ${s.n} | ${p(s.adopcion)} | ${p(s.le_alcanza)} | ${p(s.critica)} | ${HUECO[s.hueco_principal]} | ${CAMBIO[s.cambio_principal]} | ${p(s.llego_por_red)} |`);
	return L.join("\n") + "\n";
};
const tot = X.total, L = [];
L.push(`# Informe por sector · Bolsillo, anuncio A (${MID})`, "", `**No es la realidad:** es lo que deciden ${X.n.toLocaleString("en-US")} Mins de 1.0 (forma oficial GH-P34 con la capa de trabajo, seguridad y conexiones). Adopción = intención media de probarlo (0 a 1), ponderada por edad con el Censo. Generado por \`node mins/scripts/informe-md-10.mjs\` desde \`exacto.json\`.`, "");
L.push("## En una mirada", "", `- **Adopción esperada:** ${p(tot.adopcion)}. Le alcanza el dinero al ${p(tot.le_alcanza)}; critica en público el ${p(tot.critica)} y comparte o apoya el ${p(tot.comparte_o_apoya)}.`,
	`- **Huecos de la idea** (parte de los Mins): ${Object.entries(tot.huecos).filter(([k]) => k !== "ninguno").sort((a, b) => b[1] - a[1]).map(([k, v]) => `${HUECO[k]} ${p(v)}`).join("; ")}.`,
	`- **Qué piden cambiar:** ${Object.entries(tot.cambios).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${CAMBIO[k]} ${p(v)}`).join("; ")}.`,
	DIF ? `- **Hasta dónde llega:** ${DIF.vio_anuncio.toLocaleString("en-US")} Mins ven el anuncio y a ${DIF.llego_por_red.toLocaleString("en-US")} más les llega por un contacto (${Object.entries(DIF.por_capa).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}). Con solo las capas de 0.9 (hogar y barrio) llegaría a ${DIF.llego_por_red_solo_capas_09.toLocaleString("en-US")}.` : "", "");
const por = X.por;
L.push("## Por sector (SCIAN)", "", tabla("Sector de actividad del Min", por.sector, 25));
L.push("## Por oficio (SINCO 2019)", "", tabla("División de oficio", por.division), tabla("Oficios con 40 Mins o más", por.oficio, 25, 40));
L.push("## Por dinero y posición", "", tabla("Quintil de ingreso (Q1 el más bajo)", Object.fromEntries(Object.entries(por.quintil).sort())), tabla("Posición en el trabajo", por.posicion));
L.push("## Por lugar, seguridad y hogar", "", tabla("Lugar", por.lugar), tabla("Seguridad de la colonia", por.colonia), tabla("Compra en línea", por.compra_linea), tabla("Tipo de hogar", por.hogar));
if (por.zona) L.push("## Por zona, medios y casos raros (1.1)", "", tabla("Zona (estrato socioeconómico del INEGI)", Object.fromEntries(Object.entries(por.zona).sort())), tabla("Medio principal", por.medio), tabla("Confianza en el Ministerio Público", por.confia_mp), tabla("Casos raros", por.caso_raro, 99, 5));
L.push("## Voces sacadas de la ficha (sin inventar)", "", "Cada línea se arma con la ficha del Min y sus respuestas; no hay texto libre de un modelo.", "");
for (const [k] of Object.entries(por.sector).filter(([k, s]) => s.n >= 150 && !k.startsWith("(")).slice(0, 8)) for (const f of ejemplos(F.filter((x) => x.sector === k), 1)) L.push(`- **${k}** · ${f.min_id}: ${voz(f)}`);
for (const q of ["Q1", "Q5"]) for (const f of ejemplos(F.filter((x) => x.quintil === q), 1)) L.push(`- **Ingreso ${q}** · ${f.min_id}: ${voz(f)}`);
for (const c of ["insegura"]) for (const f of ejemplos(F.filter((x) => x.colonia === c && x.compra_linea.startsWith("dejó")), 1)) L.push(`- **Colonia insegura y sin compras en línea** · ${f.min_id}: ${voz(f)}`);
L.push("");
escribir(`${DIR}/INFORME-SECTOR.md`, L.join("\n") + "\n");
console.log(`informe-md: ${L.length} líneas`);