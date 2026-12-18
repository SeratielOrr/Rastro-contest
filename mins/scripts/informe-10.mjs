// Mins 1.0 (item 242) · Arma mins/1.0/INFORME-1.0.md y mins/1.0/informe.html desde los archivos de resultados. Sin red.
// Uso: MINS_REGLAS=1.0 node mins/scripts/informe-10.mjs [--mensaje m2_anuncioA]
import { existsSync, readFileSync } from "node:fs";
import { CORRIDAS, escribir } from "./comun.mjs";
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const MID = arg("--mensaje", "m2_anuncioA"), DIR = `mins/1.0/informe-sector/${MID}`;
const J = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null), T = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const PR = J("mins/protocolo.json"), G = PR.reglas_10.resultado_10a, IP = PR.informe_10;
const X = J(`${DIR}/exacto.json`), DIF = J(`${CORRIDAS}/diez-mil/${MID}/difusion-resumen.json`), CMP = J(`${DIR}/comparacion-largo-corto.json`);
const ESC = T("mins/1.0/ESCALA.md");
const TAB = T("mins/1.0/tablas-reglas-1.0.md"), SEC = T(`${DIR}/INFORME-SECTOR.md`);
const p = (x) => (x === null || x === undefined ? "—" : Math.round(100 * x) + " %"), n0 = (x) => (x === null || x === undefined ? "—" : Math.round(x).toLocaleString("en-US"));
const f3 = (x) => (x === null || x === undefined ? "—" : Number(x).toFixed(3));
const pruebas = [...TAB.matchAll(/^\| (.+?) \| (sí|\*\*no\*\*) \| (.+?) \|$/gm)].map((m) => ({ nombre: m[1], pasa: m[2] === "sí", detalle: m[3] }));
const seccion = (md, titulo) => { const i = md.indexOf("## " + titulo); if (i < 0) return ""; const j = md.indexOf("\n## ", i + 4); return md.slice(i, j < 0 ? undefined : j).split("\n").slice(1).join("\n").trim(); };
const C = CMP?.condiciones ?? {}, ok = (c) => C[c]?.estado === "ok";
const L = [];
L.push("# Mins 1.0 y 1.1 · Informe para Alan", "",
	`Item 242 · rama \`mins-1-0\` · ${new Date().toISOString().slice(0, 10)}. **1.0 es una propuesta**: la forma oficial sigue siendo GH-P34 (b = 2) con reglas 0.8, y 0.9 también es propuesta. Nada de esto describe a personas reales: son ${n0(X?.n ?? 10000)} Mins sintéticos calibrados con el INEGI.`, "");
L.push("## En una mirada", "",
	"| Objetivo | ¿Se logró? | Cómo se probó |", "|---|---|---|",
	`| 1. Oficio, rango y tope de ingreso, posición, sector | **sí** (con una brecha de posición frente a la ENOE) | \`medir-10\`: 0 de 6,274 Mins sobre el tope de su oficio; sectores ±3 puntos de la ENOE |`,
	`| 2. Inseguridad por estado y lugar, y su efecto | **sí** | colonia insegura ±4 puntos de la ENVIPE por lugar; dejar de comprar en línea 21 % → 33 % con colonia insegura (ENVIPE 21 → 31) |`,
	`| 3. Conexiones del DENUE | **sí, a escala** | 1,600 centros, 44 escuelas, tiendas, farmacias y consultorios; contactos por Min 5.2 → 12.5 |`,
	`| 4. Críticas que siguen la ficha, sin testimonios inventados | **sí** | crítica = hueco y cambio elegidos por Snap de listas cerradas; la «voz» se arma solo con la ficha |`,
	`| 5. Informe por sector y lectura larga contra corta | ${ok("L") ? "**sí**" : "**parcial**"} | ${ok("L") ? `Savant leyó las ${n0(C.L.filas)} filas en una petición (${n0(C.L.tokens_entrada)} tokens) y se calificó contra el informe exacto` : "ver §5"} |`,
	`| 6. No romper la puerta | **sí, en las dos muestras** | variante 10a fijada antes de correr; M4c ${G.original.M4c} (umbral ${G.original.umbral}) y ${G.replica.M4c} (umbral ${G.replica.umbral}); N1 12/12; N5 100 %; N6 0 |`,
	`| 7. Agregado de Alan (1.1): zonas, seguridad por zona, canales y casos raros | ${PR.reglas_11?.resultado_11a?.pasa ? "**sí**, y pasa la puerta en las dos muestras" : "en curso"} | zona INEGI por hogar (ENIGH), seguridad y confianza por zona (ENVIPE), medios por zona y edad (ENDUTIH); casos raros dentro del IC95 de la ENIGH; ver §9 |`,
	`| 8. Agregado de Alan: escala a 100,000 y 1,000,000 | ${ESC ? "**sí**, medido" : "en curso"} | §10: llamadas, tokens, tiempo, costo, memoria y disco desde la corrida real de 10,000 y una prueba sin red a 100,000; recomendación híbrida |`, "");

L.push("## 1. Oficio, dinero y posición", "",
	"**Qué se hizo.** Cada Min ocupado tiene un oficio del SINCO 2019 (subgrupo de 3 dígitos), su posición (asalariado, empleador, por su cuenta, sin pago, desocupado o no activo) y un sector SCIAN. Para cada oficio y posición se guarda el rango de ingreso de la ENOE 3T-2026 (p10, mediana, p90) y su **tope (p99)**.",
	"", "- El ingreso del Min **no se toca** (sigue siendo el de 0.9: ENIGH 2024 × INPC, salario mínimo y cola del WID).",
	"- El oficio se sortea con el peso de la ENOE (posición × lugar × escolaridad) multiplicado por qué tan creíble es el ingreso del Min en ese oficio. Si gana más que el tope del oficio, ese oficio queda fuera: «un barrendero no llega a millonario».",
	"- Catálogos: SINCO 2019 (9 divisiones, 52 grupos, 163 subgrupos, 490 grupos unitarios) y SCIAN 2023 (20 sectores, 1,086 clases). Hay Mins en 137 de los 163 subgrupos y en los 20 sectores.",
	"", "**Datos.** ENOE 3T-2026, microdatos (60.2 M de ocupados; posición 68.4 / 6.2 / 22.2 / 3.2 %, igual al boletín 703/26). Tablas en `datos/mexico/tablas/`, script `datos/mexico/scripts/enoe2026_oficios.py`, calibración `mins/datos-pais/mx-inegi-2024/calibracion-1.0.json`.", "",
	"**Cómo se probó** (`MINS_REGLAS=1.0 node mins/scripts/medir-10.mjs`, sin red):", "",
	"| Prueba | ¿Pasa? | Detalle |", "|---|---|---|", ...pruebas.map((t) => `| ${t.nombre} | ${t.pasa ? "sí" : "**no**"} | ${t.detalle} |`), "",
	"Los oficios más comunes y sus rangos están en `mins/1.0/tablas-reglas-1.0.md`.", "");
L.push("## 2. Inseguridad y su efecto", "",
	"**Qué se hizo.** Cada hogar tiene estado (Censo 2020, adultos por estado y lugar) y cada Min siente su colonia segura o insegura (ENVIPE 2026 por estado × lugar). Además, cada Min tiene los hábitos que dejó por miedo: comprar en línea, salir de noche, llevar efectivo o tarjeta, banca en el celular, centros comerciales. También tiene su confianza en vecinos y compañeros y si fue víctima en 2025. Todo esto sale de la ENVIPE por lugar × edad × actividad × colonia.", "",
	"**Datos.** ENVIPE 2026, microdatos. Nacional: el 74.0 % siente inseguro su estado, el 35.9 % su colonia; el 24.6 % dejó de comprar en línea y el 44.7 % de salir de noche; el 66.7 % confía en sus vecinos. Con colonia insegura, dejar de comprar en línea sube 9.6 puntos y la confianza en los vecinos baja 16.0. La comprobación con la ENVIPE 2025 da 75.6 %, igual que el boletín 33/25.", "",
	"**Efecto en la decisión.** Entra por la ficha, en la línea SEGURIDAD que lee Snap. Ninguna fórmula nueva.",
	X ? `En Bolsillo, la adopción es ${p(X.por.colonia?.segura?.adopcion)} con colonia segura y ${p(X.por.colonia?.insegura?.adopcion)} con colonia insegura. Entre quienes dejaron de comprar en línea es ${p(X.por.compra_linea?.["dejó de comprar en línea"]?.adopcion)}, y entre quienes compran sin miedo, ${p(X.por.compra_linea?.["compra en línea sin miedo"]?.adopcion)}. El hueco «miedo a fraude» pesa ${p(X.por.colonia?.insegura?.huecos?.desconfianza_fraude)} con colonia insegura frente a ${p(X.por.colonia?.segura?.huecos?.desconfianza_fraude)} con colonia segura.` : "", "");
L.push("## 3. Conexiones del mundo real (DENUE)", "",
	"**Qué se hizo.** Se agregaron cinco capas de red a las de 0.9 (hogar y barrio):",
	"- **Trabajo y jefe:** centros de trabajo sintéticos del tamaño que da el DENUE por sector y estrato de personal. El empleador es dueño de su centro y conoce a sus empleados.",
	"- **Escuela:** maestros (SINCO 23x) agrupados en escuelas, con las familias con menores y los estudiantes de su lugar.",
	"- **Comercio y salud:** cada hogar tiene una tienda, una farmacia y un consultorio. Los comerciantes Min reciben un tipo de negocio según el DENUE (abarrotes 683,607; farmacias 80,406; otro comercio).", "",
	"**Datos.** DENUE (25-nov-2026, 6,148,247 establecimientos, 25 descargas por sector; `denue_conexiones.py`).", "",
	`**Cómo se probó.** Todo asalariado está en un centro, todo hogar con menores tiene escuela y todo hogar tiene tienda. Los contactos por Min pasan de 5.2 a 12.5. La capa es determinista.${DIF ? ` En Bolsillo, ${n0(DIF.vio_anuncio)} Mins ven el anuncio y a ${n0(DIF.llego_por_red)} más les llega por un contacto (${Object.entries(DIF.por_capa).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}). Con solo las capas de 0.9 llegaría a ${n0(DIF.llego_por_red_solo_capas_09)}.` : ""}`, "",
	"**Límite.** Cada Min vale por unos 8,700 adultos, así que la red está **a escala**: un centro junta de 2 a 12 Mins y una escuela 4 maestros. Las cercanías de cada capa (trabajo 0.7, jefe 0.8, escuela 0.5, comercio 0.4) son supuestos, no datos.", "");
L.push("## 4. Críticas que siguen la ficha", "",
	"**Qué se hizo.** Por cada Min, Snap lee su ficha P4 (con TRABAJO, SEGURIDAD y CONEXIONES) y elige su hueco principal y el cambio que pide de **listas cerradas**, a quién le cree y qué tan probable es que lo recomiende. No se pide texto libre, así que no hay testimonios inventados.",
	"La «voz» del informe se arma con la ficha y esas respuestas (oficio, ingreso, tope, lugar, colonia, hábito, hueco, cambio). Script: `mins/scripts/informe-md-10.mjs`.", "",
	"**Cómo se probó.** Las críticas cambian con la ficha:",
	X ? `- Agricultura: el hueco «precio» lo dice ${p(X.por.sector?.["Agricultura, ganadería, forestal, pesca y caza"]?.huecos?.precio)}, frente a ${p(X.total.huecos.precio)} en general.\n- Quintil más bajo frente al más alto: «precio» ${p(X.por.quintil?.Q1?.huecos?.precio)} frente a ${p(X.por.quintil?.Q5?.huecos?.precio)}.\n- Colonia insegura: «miedo a fraude» ${p(X.por.colonia?.insegura?.huecos?.desconfianza_fraude)}.` : "", "");
L.push(`## 5. Informe por sector y lectura larga contra corta (#BuiltWithSavant)`, "");
L.push(`### Ejemplo real: Bolsillo, anuncio A («¡Controla tus gastos ahora! Ahorro garantizado.», 149 MXN)`, "",
	"Completo en `" + DIR + "/INFORME-SECTOR.md`. Sale de `exacto.json`, que se calcula con un script desde las decisiones de los Mins, sin modelo.", "",
	seccion(SEC, "En una mirada"), "", seccion(SEC, "Por sector (SCIAN)"), "", seccion(SEC, "Por dinero y posición"), "", "#### Voces sacadas de la ficha (sin inventar)", "", seccion(SEC, "Voces sacadas de la ficha (sin inventar)"), "");
L.push("### ¿Qué gana Savant al leer todo de una vez?", "",
	`**Protocolo** (fijado antes en \`protocolo.json → informe_10\`). Savant (subq-savant-1.4, cuenta SubQ 3) recibe la misma tarea y el mismo esquema JSON en tres condiciones:`,
	`- **L:** las ${n0(C.L?.filas ?? 10000)} filas en una sola petición.`,
	"- **C1:** 400 filas al azar.",
	"- **C2:** un resumen de 4,000 caracteres, como una recuperación corta.",
	"",
	"La tarea: estimar la adopción, el hueco y el cambio de 40 segmentos fijos, más los huecos generales, el alcance por la red y citas de min_id. Se califica contra el informe exacto.", "");
L.push("| Medida | L (todo) | C1 (400 filas) | C2 (resumen) | Mejor |", "|---|---:|---:|---:|---|");
const fila = (et, k, fmt = f3, mejor = "min") => { const v = ["L", "C1", "C2"].map((c) => (ok(c) ? C[c][k] : null)); const val = v.filter((x) => x !== null && x !== undefined); const b = val.length ? (mejor === "min" ? Math.min(...val) : Math.max(...val)) : null; L.push(`| ${et} | ${v.map((x) => (x === b && val.length > 1 ? "**" + fmt(x) + "**" : fmt(x))).join(" | ")} | ${b === null ? "—" : ["L", "C1", "C2"].filter((c, i) => v[i] === b).join(", ")} |`); };
L.push(`| Contexto de entrada (tokens) | ${["L", "C1", "C2"].map((c) => n0(C[c]?.tokens_entrada)).join(" | ")} | — |`);
L.push(`| Caracteres de entrada | ${["L", "C1", "C2"].map((c) => n0(C[c]?.caracteres_entrada)).join(" | ")} | — |`);
fila("Error medio de adopción por segmento (MAE)", "MAE_adopcion"); fila("Orden de los segmentos (ρ de Spearman)", "rho_adopcion", f3, "max");
fila("Hueco principal correcto (de 40)", "hueco_correcto", p, "max"); fila("Cambio principal correcto (de 40)", "cambio_correcto", p, "max");
fila("Error en segmentos chicos (n < 150)", "MAE_chicos"); fila("Error en la parte de cada hueco general", "MAE_parte_huecos");
fila("Top 3 de alcance por la red acertados", "red_top3_acertados", (x) => (x ?? "—") + "", "max");
L.push(`| Citas de min_id válidas | ${["L", "C1", "C2"].map((c) => (ok(c) ? `${C[c].citas_en_su_entrada} de ${C[c].citas}` : "—")).join(" | ")} | — |`);
L.push(`| Citas cuyo hueco coincide con el del Min | ${["L", "C1", "C2"].map((c) => (ok(c) ? `${C[c].citas_hueco_coincide} de ${C[c].citas_con_hueco}` : "—")).join(" | ")} | — |`, "");
if (CMP?.linea_base && ok("L") && ok("C1") && ok("C2")) {
	const LB = CMP.linea_base, Lc = C.L, C1 = C.C1, C2 = C.C2;
	L.push("| Desviación de la adopción entre segmentos (real: " + f3(LB.desviacion_entre_segmentos) + ") | " + f3(Lc.desviacion_entre_segmentos) + " | " + f3(C1.desviacion_entre_segmentos) + " | " + f3(C2.desviacion_entre_segmentos) + " | — |", "",
		"**Qué se ganó con el contexto largo:**",
		"- **Usó " + n0(Lc.tokens_entrada) + " tokens de entrada en una sola petición** (" + (Lc.tokens_entrada / C1.tokens_entrada).toFixed(0) + " veces C1 y " + (Lc.tokens_entrada / C2.tokens_entrada).toFixed(0) + " veces C2), con las " + n0(Lc.filas) + " filas completas.",
		"- **Error de adopción por segmento:** L " + f3(Lc.MAE_adopcion) + ", frente a " + f3(C1.MAE_adopcion) + " con 400 filas (−" + Math.round(100 * (1 - Lc.MAE_adopcion / C1.MAE_adopcion)) + " %) y " + f3(C2.MAE_adopcion) + " con el resumen (−" + Math.round(100 * (1 - Lc.MAE_adopcion / C2.MAE_adopcion)) + " %).",
		"- **Hueco y cambio por segmento:** L acierta " + p(Lc.hueco_correcto) + " y " + p(Lc.cambio_correcto) + ", frente a " + p(C1.hueco_correcto) + " y " + p(C1.cambio_correcto) + " (C1) y " + p(C2.hueco_correcto) + " y " + p(C2.cambio_correcto) + " (C2).",
		"- **Rango:** L ve el rango real de los segmentos (desviación " + f3(Lc.desviacion_entre_segmentos) + " frente a " + f3(LB.desviacion_entre_segmentos) + " real); con 400 filas el ruido lo infla al doble (" + f3(C1.desviacion_entre_segmentos) + ").", "",
		"**Lo que no ganó:**",
		"- **El orden de los segmentos lo ve mejor C1** (ρ " + f3(C1.rho_adopcion) + " frente a " + f3(Lc.rho_adopcion) + "). L se acerca al promedio y pierde parte de las diferencias finas.",
		"- **Línea base dura:** decir la adopción general exacta (" + p(X.total.adopcion) + ") en los 40 segmentos da un error de " + f3(LB.MAE_adopcion) + ", menor que L (" + f3(Lc.MAE_adopcion) + "). Los segmentos se parecen mucho (desviación real " + f3(LB.desviacion_entre_segmentos) + "): en este anuncio casi todo el valor está en el nivel general, y ninguna lectura le gana a esa base en adopción.",
		"- **Ruido:** una sola petición por condición, a temperatura 1. En hueco y cambio, la ventaja de L sobre C1 es de " + Math.round(40 * (Lc.hueco_correcto - C1.hueco_correcto)) + " y " + Math.round(40 * (Lc.cambio_correcto - C1.cambio_correcto)) + " segmentos de 40.",
		"- Todos los segmentos tienen " + CMP.segmento_mas_chico + " Mins o más, así que la medida «segmentos chicos» (n < 150) quedó vacía.", "",
		"**Para el informe de Alan:** la lectura larga sirve para redactar (nivel, huecos, cambios y citas verificables), pero los números por segmento deben salir del cálculo exacto (`exacto.json`).", "");
}
L.push("## 6. La puerta (no se rompe)", "",
	"Variante 10a, fijada en `protocolo.json → reglas_10` antes de correr. 1.0 no cambia genotipo, hogares, fenotipo ni grupos de 0.9 (mismo sha256); solo agrega tres líneas a las fichas P3 y P4. Las 1.0 viven en `mins/reglas-1.0.json` y los datos de país en `calibracion-1.0.json`.", "",
	"| GH-P34 (b = 2) | N1 (12 del plan) | N4 | M4c (umbral) | K | \\|A\\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |", "|---|---:|---:|---|---:|---:|---:|---:|---|---|---|",
	`| 0.9 original (antes) | 12 | 1.959 | 0.790 (0.730) | 1 | 76 | 100 % | 0 | 0.756 (0.645) | [0.063, 0.161] | sí |`,
	`| **1.0 original** | 12 | ${G.original.N4} | **${G.original.M4c}** (${G.original.umbral}) | ${G.original.K} | ${G.original.A} | 100 % | ${G.original.N6} | ${G.original.CA} (${G.original.CA_indice}) | [${G.original.CA_menos_indice_ic95.join(", ")}] | **sí** |`,
	`| 0.9 réplica (antes) | 12 | 1.900 | 0.688 (0.656) | 1 | 76 | 100 % | 0 | 0.786 (0.590) | [0.127, 0.257] | sí |`,
	`| **1.0 réplica** | 12 | ${G.replica.N4} | **${G.replica.M4c}** (${G.replica.umbral}) | ${G.replica.K} | ${G.replica.A} | 100 % | ${G.replica.N6} | ${G.replica.CA} (${G.replica.CA_indice}) | [${G.replica.CA_menos_indice_ic95.join(", ")}] | **sí** |`, "",
	"Con 1.0, en el anuncio A la reacción cambia en 3 de 100 Mins y la lectura de Snap se mueve 0.028 en promedio. F1 (fuera de las 12 del plan) sigue sin pasar, igual que en 0.8 y 0.9. Detalle: `mins/1.0/REPORTE-reglas-1.0.md`.", "");
L.push("## 7. Qué no se logró y por qué", "",
	"1. **Posición frente a la ENOE.** Los Mins tienen 14.9 % por su cuenta (ENOE 22.2 %) y 9.2 % empleadores (ENOE 6.2 %). Viene de la ocupación de 0.9, que sale de la ENIGH. Cuadra con la ENIGH (13.8 y 8.9 %), pero no con la ENOE. Corregirlo cambia el genotipo y obliga a repetir la puerta.",
	"2. **La red es a escala, con cercanías supuestas.** Un Min vale por unos 8,700 adultos, así que los centros de trabajo y las escuelas son pequeños. Las cercanías por capa no tienen dato.",
	"3. **Los miedos se correlacionan por un supuesto** (factor común 0.6). Cada hábito por separado sí cuadra con la ENVIPE.",
	"4. **El salario mínimo de cada oficio no se usa como piso**, solo el tope p99. El ingreso de la ENOE es de la ocupación principal y subdeclara arriba; por eso se usa solo como rango relativo.",
	"5. **Difusión:** quien oye de Bolsillo por un contacto decide como si viera el anuncio. No hay dato de cuánto pesa una recomendación.",
	"6. **Todo se mide contra modelos, no contra personas.** CA compara con Savant, y el informe exacto es lo que deciden los Mins. Nada de esto prueba que la gente real adopte en esa proporción.",
	"7. **Pocos maestros y farmacéuticos:** 44 escuelas y 26 farmacias atendidas por Mins. Los segmentos chicos tienen mucho ruido.",
	"8. **Margen de la réplica:** +0.022 con 1.0, más chico que el +0.032 de 0.9 (con 1.1 sube a +0.027).",
	"9. **1.1: el efecto de vecindario sobre el sueldo no se aplica.** La zona está en la ficha, pero el ingreso de cada Min sigue siendo el de 0.9; con el mismo decil, en zona alta se gana el doble y eso no lo tienen los Mins.",
	"10. **1.1: tres pruebas de la capa quedan justo fuera de su tolerancia** (zona por decil 3.0 puntos frente a < 3; una celda de colonia insegura a 6.4 frente a 6; TikTok 18-29 en zona baja a 5.4 frente a 5).",
	"11. **1.1: la exposición a publicidad por canal es un supuesto.** El anuncio se supone digital y se ve según el uso del canal; no hay dato público de quién ve qué anuncio. Tampoco se usaron CONAPO, CONEVAL ni ENSU (no traen estrato o ingreso para unirlos).",
	"12. **Lectura larga:** ninguna de las tres lecturas le gana a decir la adopción general en todos los segmentos; sirve para huecos, cambios y citas, no para los números finos por segmento.", "");L.push("## 8. Cómo mejorarlo", "",
	"- Calibrar la posición con la ENOE y no con la ENIGH (una 1.1 que cambie el genotipo y vuelva a pasar la puerta).",
	"- Usar el salario mínimo profesional (CONASAMI) como piso por oficio.",
	"- Medir el peso de una recomendación con un piloto: cuántos prueban por un conocido frente a un anuncio.",
	"- Calibrar las cercanías de red con la ENAPROCE o la ENCO (con quién se habla de compras) y la correlación de los miedos con los microdatos de la ENVIPE (hábito × hábito).",
	"- Correr más Mins en oficios raros (maestros, médicos, farmacias) para segmentos chicos.",
	"- Validar con personas: una encuesta o un piloto con el mismo mensaje y precio, para medir el error real del informe por sector.",
	"- 1.1: llevar el efecto de vecindario al ingreso (ingreso según decil y zona de la ENIGH) y volver a pasar la puerta; unir el índice de marginación urbana del CONAPO por AGEB para tener zonas con nombre.",
	"- Medir la exposición por canal con un panel de audiencias o con el piloto, en vez del supuesto «uso del canal».",
	"- Lectura larga: repetir cada condición 5 veces para tener intervalos, y pedirle al modelo solo huecos, cambios y citas (los números, del cálculo exacto).", "");// Agregado de Alan: reglas 1.1
const G11 = PR.reglas_11?.resultado_11a, T11 = T("mins/1.0/tablas-reglas-1.1.md"), Z11 = J("mins/1.0/informe-sector-1.1/" + MID + "/exacto.json"), D11 = J("mins/corridas-1.1/diez-mil/" + MID + "/difusion-resumen.json"), CZ = J("mins/datos-pais/mx-inegi-2024/calibracion-1.1.json");
const P11 = [...T11.matchAll(/^\| (.+?) \| (sí|\*\*no\*\*) \| (.+?) \|$/gm)].map((m) => ({ nombre: m[1], pasa: m[2] === "sí", detalle: m[3] }));
const HU = { precio: "el precio", ingreso_irregular: "ingreso irregular", desconfianza_fraude: "miedo a fraude", promesa_exagerada: "promesa exagerada", sin_tarjeta_efectivo: "vive con efectivo", no_lo_necesita: "no lo necesita", sin_tiempo: "sin tiempo", complicado: "complicado" };
const CA_ = { mas_barato: "más barato", prueba_sin_tarjeta: "probar sin tarjeta", pago_efectivo: "pagar en efectivo", recomendacion: "recomendación de confianza", promesa_honesta: "promesa honesta", version_negocio: "versión negocio", mas_simple: "más simple" };
if (G11 && CZ) {
	const Z = ["1_bajo", "2_medio_bajo", "3_medio_alto", "4_alto"], S = CZ.servicios.nacional, SZ = CZ.seguridad_zona.ciudad_grande, RZ = CZ.resolucion_zona, CN = CZ.canales.nacional;
	const t = (et, f, fu) => "| " + et + " | " + Z.map(f).join(" | ") + " | " + fu + " |";
	L.push("## 9. Agregado de Alan (13-dic): zonas, seguridad por zona, canales y casos raros (reglas 1.1)", "",
		"> «la seguridad se divide en sectores… la frustración no es la misma en gente con dinero que en gente sin recursos. Tiene que haber agrupación por zonas marginadas… afecta en las variables y en los sueldos, oportunidades, medios de comunicación… pueden haber casos especiales… alguien muy rico en una zona pobre».", "",
		"**Cómo se hizo.** Reglas 1.1 = 1.0 más un bloque `zona` (`mins/reglas-1.1.json`, `calibracion-1.1.json`, `zona.mjs`). La **zona** es el estrato socioeconómico de la manzana del INEGI (1 baja o marginada … 4 alta), que traen la ENIGH 2024, la ENVIPE 2026 y la ENDUTIH 2024, así que se unen sin puente inventado.",
		"- Cada hogar recibe su zona con la probabilidad de su decil de ingreso en su lugar (ENIGH).",
		"- Los hogares del mismo barrio comparten 70 % del sorteo (supuesto): el 83 % de los vecinos comparten la zona más común de su cuadra.",
		"- Con la zona cambian la colonia insegura, la víctima en 2025 y los hábitos por miedo (razón zona/lugar de la ENVIPE). Se agregan la confianza en la policía y en el Ministerio Público, los servicios de la casa y los medios de cada Min.",
		"- Entra en la decisión por la ficha: dos líneas nuevas, ZONA y MEDIOS. Ningún peso nuevo.", "",
		"### Lo que dicen los datos (no la simulación)", "",
		"| | Zona baja | Media baja | Media alta | Alta | Fuente |", "|---|---:|---:|---:|---:|---|",
		t("Hogares", (z) => S[z].pct_hogares + " %", "ENIGH 2024"),
		t("Ingreso mediano por ocupado (MXN/mes)", (z) => n0(S[z].mediana_ing_por_ocupado), "ENIGH 2024"),
		t("… con el mismo decil (4 a 7 de su lugar)", (z) => n0(S[z].mediana_ing_por_ocupado_deciles_4a7), "ENIGH 2024"),
		t("Jefe de hogar con prepa o más", (z) => Math.round(S[z].jefe_prepa_o_mas) + " %", "ENIGH 2024"),
		t("Drenaje / internet en casa", (z) => Math.round(S[z].drenaje_red) + " / " + Math.round(S[z].internet_hogar) + " %", "ENIGH 2024"),
		t("Siente insegura su colonia", (z) => p(SZ[z].ins_colonia), "ENVIPE 2026, ciudad grande"),
		t("Fue víctima en 2025", (z) => p(SZ[z].victima), "ENVIPE 2026, ciudad grande"),
		t("Confía en vecinos / en el Ministerio Público", (z) => p(SZ[z].confia_vecinos) + " / " + p(SZ[z].confia_ministerio_publico), "ENVIPE 2026, ciudad grande"),
		t("Delitos con carpeta que se resolvieron", (z) => p(RZ[z].resuelto), "ENVIPE 2026, por delito"),
		t("No denunció por pérdida de tiempo o desconfianza", (z) => p(RZ[z].no_denuncio_tiempo_o_desconfianza), "ENVIPE 2026, por delito"),
		t("Usa internet / TikTok / Instagram (18+)", (z) => p(CN[z]["18+"].internet) + " / " + p(CN[z]["18+"].tiktok) + " / " + p(CN[z]["18+"].instagram), "ENDUTIH 2024"),
		t("TV / radio en casa (18+)", (z) => p(CN[z]["18+"].tv) + " / " + p(CN[z]["18+"].radio), "ENDUTIH 2024"), "",
		"**La idea de Alan contra el dato:**",
		"- **Se confirma:** en zona alta se siente menos insegura la colonia y se confía más en los vecinos. El sueldo, la escuela y los servicios suben mucho con la zona, aun con el mismo decil de ingreso (efecto de vecindario).",
		"- **No se confirma del todo:** en zona alta hay **más** víctimas declaradas, la resolución de los delitos es casi igual en todas las zonas y la confianza en el Ministerio Público **baja**. La frustración con la autoridad crece con el dinero.",
		"- **Canales:** la TV llega a casi todos, menos en zona baja. TikTok es de jóvenes (37 % de 18-29, 3 % de 60+), Instagram sube con la zona y la radio es de mayores.",
		"- **Casos raros:** el " + CZ.casos_raros.nacional.pct_hogares_decil10_y_zona_baja + " % de los hogares es del 10 % más rico y vive en zona baja (sobre todo rural), y el " + CZ.casos_raros.nacional.pct_hogares_decil1_y_zona_alta + " % es del 10 % más pobre y vive en zona alta. En los Mins salen del mismo sorteo, sin forzarlos, y la ficha lo dice («aunque su hogar está entre el 10 % de más dinero del país»).", "",
		"### Pruebas de la capa 1.1 (`medir-11`)", "", "| Prueba | ¿Pasa? | Detalle |", "|---|---|---|", ...P11.map((x) => "| " + x.nombre + " | " + (x.pasa ? "sí" : "**no**") + " | " + x.detalle + " |"), "",
		"Pasan " + P11.filter((x) => x.pasa).length + " de " + P11.length + ". Las que no pasan quedan cerca del límite y se informan tal cual: no se movió ninguna tolerancia.", "",
		"### La puerta con 1.1 (variante 11a, fijada antes de correr)", "",
		"| Muestra | N1 (12 del plan) | N4 | M4c (umbral) | K | \\|A\\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |", "|---|---:|---:|---|---:|---:|---:|---:|---|---|---|",
		"| Original | 12 | " + G11.original.N4 + " | " + G11.original.M4c + " (" + G11.original.umbral + ") | 1 | 76 | 100 % | 0 | " + G11.original.CA + " (" + G11.original.CA_indice + ") | [" + G11.original.CA_menos_indice_ic95.join(", ") + "] | **sí** |",
		"| Réplica | 12 | " + G11.replica.N4 + " | " + G11.replica.M4c + " (" + G11.replica.umbral + ") | 1 | 76 | 100 % | 0 | " + G11.replica.CA + " (" + G11.replica.CA_indice + ") | [" + G11.replica.CA_menos_indice_ic95.join(", ") + "] | **sí** |", "",
		"Frente a 1.0, " + G11.cambio_frente_a_10 + ". El margen de la réplica sube de +0.022 a +" + (G11.replica.M4c - G11.replica.umbral).toFixed(3) + ".", "");
	if (Z11) {
		const fila = (k, s) => "| " + k + " | " + n0(s.n) + " | " + p(s.adopcion) + " | " + p(s.le_alcanza) + " | " + (HU[s.hueco_principal] ?? s.hueco_principal) + " | " + (CA_[s.cambio_principal] ?? s.cambio_principal) + " | " + p(s.alcanzado) + " |";
		const pz = Z11.por;
		L.push("### Bolsillo con 1.1: por zona, medio y casos raros (" + n0(Z11.n) + " Mins)", "", "Adopción total " + p(Z11.total.adopcion) + " (con 1.0: " + p(X?.total?.adopcion) + ").", "",
			"| Segmento | Mins | Adopción | Le alcanza | Hueco principal | Cambio que más pide | Le llega el anuncio |", "|---|---:|---:|---:|---|---|---:|",
			...Object.entries(pz.zona ?? {}).sort().map(([k, s]) => fila("zona " + k, s)), ...Object.entries(pz.medio ?? {}).map(([k, s]) => fila(k, s)),
			...Object.entries(pz.confia_mp ?? {}).map(([k, s]) => fila(k, s)), ...Object.entries(pz.caso_raro ?? {}).filter(([k]) => k !== "ninguno").map(([k, s]) => fila(k.replace(/_/g, " "), s)), "");
	}
	if (D11?.por_canal) L.push("**El mismo anuncio por cada canal** (valor esperado: usuarios del canal × atención × intención):", "", "| Canal | Mins que lo usan | Lo verían | Lo adoptarían | Adopción entre quienes lo ven |", "|---|---:|---:|---:|---:|",
		...Object.entries(D11.por_canal).sort((a, b) => b[1].adoptarian - a[1].adoptarian).map(([c, v]) => "| " + c + " | " + n0(v.usuarios) + " | " + n0(v.lo_verian) + " | " + n0(v.adoptarian) + " | " + p(v.adopcion_entre_quienes_lo_ven) + " |"), "",
		"Con el anuncio solo en " + (D11.canales_anuncio ?? []).join(", ") + " (supuesto de 1.1), lo ven " + n0(D11.vio_anuncio) + " Mins y a " + n0(D11.llego_por_red) + " les llega por un contacto (con 1.0, sin canales: " + n0(DIF?.vio_anuncio) + " y " + n0(DIF?.llego_por_red) + ").", "");
	L.push("### Qué no se logró del agregado", "",
		"- **El sueldo no cambia con la zona.** El dato existe (mismo decil: " + n0(S["1_bajo"].mediana_ing_por_ocupado_deciles_4a7) + " MXN por ocupado en zona baja frente a " + n0(S["4_alto"].mediana_ing_por_ocupado_deciles_4a7) + " en alta), pero cambiar el ingreso toca la base de 0.9 y la puerta. La ficha lo dice; el ingreso no se toca.",
		"- **CONAPO y CONEVAL no se usaron.** El índice de marginación urbana y el rezago social por AGEB no vienen en las encuestas ni traen ingreso, así que habría que inventar el puente. El estrato del INEGI sí está en las tres.",
		"- **ENSU no se usó.** Es trimestral, solo urbana y sin estrato; la ENVIPE ya trae estrato y delitos.",
		"- **Exposición a publicidad por canal:** no hay dato público por persona (el IFT publica audiencias por empresa). El «cómo llega» usa el uso del canal y la atención de la fórmula; el anuncio va solo por redes (supuesto).",
		"- **Rapidez de resolución:** la ENVIPE da la duración del trámite y si se resolvió, no los días hasta resolver.",
		"- **Supuestos sin calibrar:** la agrupación por cuadra (70 %), las apps sin correlación entre sí y la razón zona/lugar aplicada a cada probabilidad de 1.0.", "");
}
if (ESC) L.push(ESC.trim(), "");
L.push("## Cómo reproducir", "", "```",
	"MINS_REGLAS=1.0 node mins/harness.mjs --reglas 1.0 --sin-red        (mundo, capa de trabajo y medir-10)",
	"MINS_REGLAS=1.0 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs   (puerta; y con MINS_MUESTRA=replica)",
	"MINS_REGLAS=1.0 MINS_PLANTILLA=P1 node mins/scripts/diez-mil.mjs --n 10000 [--red]",
	"MINS_REGLAS=1.0 node mins/scripts/difusion-10.mjs",
	"MINS_REGLAS=1.0 node mins/scripts/informe-sector-10.mjs",
	"MINS_REGLAS=1.0 node mins/scripts/informe-md-10.mjs",
	"MINS_REGLAS=1.0 node mins/scripts/lectura-larga.mjs [--red]",
	"node mins/scripts/escala-medir.mjs; node mins/scripts/escala-prueba.mjs 10; node mins/scripts/escala-informe.mjs   (escala, §10)",
	"MINS_REGLAS=1.0 node mins/scripts/informe-10.mjs", "```", "",
	"Sin red, todo se repite desde la caché `mins/raw` (no está en el repositorio). Preguntas y fuentes en `mins/1.0/PREGUNTAS.md`; bitácora en `mins/1.0/BITACORA.md`.", "");
const md = L.join("\n").replace(/\n{3,}/g, "\n\n");
escribir("mins/1.0/INFORME-1.0.md", md);
// HTML: Markdown sencillo → HTML, más dos gráficas.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\\\|/g, "|");
function html(md) {
	const o = [], ls = md.split("\n"); let i = 0;
	while (i < ls.length) {
		const l = ls[i];
		if (l.startsWith("```")) { const b = []; i++; while (i < ls.length && !ls[i].startsWith("```")) b.push(esc(ls[i++])); i++; o.push(`<pre>${b.join("\n")}</pre>`); continue; }
		if (/^#{1,4} /.test(l)) { const k = l.match(/^#+/)[0].length; o.push(`<h${k}>${inl(l.slice(k + 1))}</h${k}>`); i++; continue; }
		if (l.startsWith("|")) { const rows = []; while (i < ls.length && ls[i].startsWith("|")) rows.push(ls[i++]); const cel = (r) => r.replace(/\\\|/g, "¦").split("|").slice(1, -1).map((c) => c.trim().replace(/¦/g, "|"));
			o.push("<table><tr>" + cel(rows[0]).map((c) => `<th>${inl(c)}</th>`).join("") + "</tr>" + rows.slice(2).map((r) => "<tr>" + cel(r).map((c, j) => (j === 0 ? `<th>${inl(c)}</th>` : `<td>${inl(c)}</td>`)).join("") + "</tr>").join("") + "</table>"); continue; }
		if (/^(- |\d+\. )/.test(l)) { const ord = /^\d/.test(l), it = []; while (i < ls.length && /^(- |\d+\. )/.test(ls[i])) it.push(ls[i++].replace(/^(- |\d+\. )/, "")); o.push(`<${ord ? "ol" : "ul"}>${it.map((x) => `<li>${inl(x)}</li>`).join("")}</${ord ? "ol" : "ul"}>`); continue; }
		if (l.startsWith("> ")) { o.push(`<p class="nota">${inl(l.slice(2))}</p>`); i++; continue; }
		if (!l.trim()) { i++; continue; }
		const par = []; while (i < ls.length && ls[i].trim() && !/^(#|\||- |\d+\. |```|> )/.test(ls[i])) par.push(ls[i++]); o.push(`<p>${inl(par.join(" "))}</p>`);
	}
	return o.join("\n");
}
const barras = (titulo, datos, { max = null, fmt = (x) => x, color = "#2e86c1", nota = "" } = {}) => {
	if (!datos.length) return "";
	const M = max ?? Math.max(...datos.map((d) => d[1])), h = 26 * datos.length + 12;
	return `<figure><figcaption>${esc(titulo)}</figcaption><svg viewBox="0 0 640 ${h}" width="100%" role="img">${datos.map(([et, v, c], k) => `<text x="252" y="${26 * k + 26}" text-anchor="end" font-size="12">${esc(String(et).slice(0, 40))}</text><rect x="260" y="${26 * k + 13}" width="${(320 * v) / M}" height="18" fill="${c ?? color}" rx="3"/><text x="${266 + (320 * v) / M}" y="${26 * k + 26}" font-size="12">${fmt(v)}</text>`).join("")}</svg>${nota ? `<p class="nota">${esc(nota)}</p>` : ""}</figure>`;
};
const figSector = X ? barras("Bolsillo, anuncio A: adopción esperada por sector (Mins con 30 o más)", Object.entries(X.por.sector).filter(([k, s]) => s.n >= 30).sort((a, b) => b[1].adopcion - a[1].adopcion).map(([k, s]) => [k, s.adopcion, k.startsWith("(") ? "#95a5a6" : "#27ae60"]), { max: 0.5, fmt: (x) => Math.round(100 * x) + " %" }) : "";
const figQ = X ? barras("Adopción por quintil de ingreso", Object.entries(X.por.quintil).sort().map(([k, s]) => [k, s.adopcion]), { max: 0.5, fmt: (x) => Math.round(100 * x) + " %" }) : "";
const figLC = ["L", "C1", "C2"].some(ok) ? barras("Error medio de adopción por segmento (menos es mejor)", ["L", "C1", "C2"].filter(ok).map((c) => [{ L: "L: las 10,000 filas", C1: "C1: 400 filas", C2: "C2: resumen corto" }[c], C[c].MAE_adopcion, c === "L" ? "#27ae60" : "#95a5a6"]), { fmt: (x) => x.toFixed(3) })
	+ barras("Hueco principal correcto en los 40 segmentos", ["L", "C1", "C2"].filter(ok).map((c) => [{ L: "L: las 10,000 filas", C1: "C1: 400 filas", C2: "C2: resumen corto" }[c], C[c].hueco_correcto, c === "L" ? "#27ae60" : "#95a5a6"]), { max: 1, fmt: (x) => Math.round(100 * x) + " %" }) : "";
let cuerpo = html(md);
cuerpo = cuerpo.replace("<h3>¿Qué gana Savant al leer todo de una vez?</h3>", `<h3>¿Qué gana Savant al leer todo de una vez?</h3>\n${figLC}`).replace(/(<h3>Ejemplo real:[^<]*<\/h3>)/, `$1\n<div class="grid">${figSector}${figQ}</div>`);
const H = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mins 1.0: oficios, inseguridad, conexiones e informe por sector</title>
<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:1000px;margin:24px auto;padding:0 16px;color:#222;line-height:1.45}h1{font-size:1.6em;margin-bottom:4px}h2{margin-top:34px;border-bottom:2px solid #eee;padding-bottom:4px}h3{margin-top:22px}
table{border-collapse:collapse;width:100%;font-size:13px;margin:10px 0}th,td{border:1px solid #ddd;padding:4px 7px;text-align:left;vertical-align:top}th{background:#f6f8fa}pre{background:#f6f8fa;padding:10px;overflow-x:auto;font-size:12px}code{background:#f3f3f3;padding:0 3px;border-radius:3px}
figure{margin:14px 0}figcaption{font-weight:600;margin-bottom:4px}.nota{color:#555;font-size:13px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}@media(max-width:760px){.grid{grid-template-columns:1fr}}</style></head><body>
${cuerpo}
</body></html>
`;
escribir("mins/1.0/informe.html", H);
console.log(`informe-10: ${md.split("\n").length} líneas md, ${H.length} caracteres html; lectura larga: ${["L", "C1", "C2"].map((c) => c + "=" + (C[c]?.estado ?? "—")).join(" ")}`);