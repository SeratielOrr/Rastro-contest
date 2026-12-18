// Mins (item 242, agregado de Alan: escala) · Arma mins/1.0/ESCALA.md con números medidos: llamadas, tokens y ritmo de la corrida
// de 10,000 (escala-medida.json), la prueba sin red del mundo a 10,000 y 100,000 (escala-prueba.json) y la lectura larga.
// Las cifras de 100,000 y 1,000,000 multiplican lo medido por Min; los límites y precios llevan su fuente. Sin red.
// Uso: node mins/scripts/escala-informe.mjs
import { readFileSync, writeFileSync } from "node:fs";
const J = (f) => JSON.parse(readFileSync(f, "utf8"));
const M = J("mins/1.0/escala-medida.json"), P = J("mins/1.0/escala-prueba.json");
const E = M.por_etapa, R = M.ritmo, N0 = 10000;
const snapEt = ["10k-P3", "10k-P4", "10k-critica"];
const tokMin = snapEt.reduce((s, e) => s + E[e].tokens_entrada_media, 0);
const latMed = Math.max(...snapEt.map((e) => E[e].latencia_mediana_ms)) / 1000;
const ritmoMed = snapEt.reduce((s, e) => s + R[e].por_minuto_activo, 0);
const kbMin = snapEt.reduce((s, e) => s + E[e].kb_por_archivo, 0);
const L = E["informe-L"], tokFila = L.tokens_entrada / N0;
const PRECIO = { snap_entrada: 0.04, savant_entrada: 0.10, savant_salida: 0.50 };
const LIM = { snap_simultaneas: 100, snap_por_minuto: 1200, savant_simultaneas: 10, savant_por_minuto: 250, savant_contexto: 4e6 };
const n = (x) => Math.round(x).toLocaleString("en-US"), d = (x, k = 1) => x.toFixed(k), usd = (x) => "$" + (x < 10 ? x.toFixed(2) : n(x));
const hrs = (min) => (min < 90 ? n(min) + " min" : d(min / 60) + " h");
const w10 = P.find((x) => x.escala === 1), w100 = P.find((x) => x.escala === 10);
const filas = [10000, 100000, 1000000].map((N) => {
	const llam = 3 * N, tok = tokMin * N;
	const techo = Math.min(LIM.snap_por_minuto, (LIM.snap_simultaneas * 60) / latMed);
	const partes = Math.ceil((tokFila * N) / (LIM.savant_contexto * 0.95));
	return { N, llam, tok, min_medido: llam / ritmoMed, min_limite: llam / techo, usd_snap: (tok / 1e6) * PRECIO.snap_entrada,
		tok_L: tokFila * N, partes, usd_L: ((tokFila * N) / 1e6) * PRECIO.savant_entrada + ((partes * L.tokens_salida) / 1e6) * PRECIO.savant_salida,
		disco_cache_gb: (kbMin * N) / 2 ** 20, mundo_s: N === 1e4 ? w10.seg_mundo : (w100.seg_mundo / 1e5) * N, rss_mb: N <= 1e5 ? (N === 1e4 ? w10.rss_mb : w100.rss_mb) : (w100.rss_mb / 1e5) * N };
});
const md = [
	"## 10. Escala: 10,000, 100,000 y 1,000,000 de Mins (agregado de Alan)", "",
	"> «veamos qué implicaría aumentar más Mins, como 100,000 o 1,000,000».", "",
	`**De dónde salen los números.** Lo medido sale de la caché de las corridas de 10,000 con 1.0 y 1.1 (\`escala-medir.mjs\`: ${n(snapEt.reduce((s, e) => s + E[e].llamadas, 0))} llamadas a Snap, ${n(snapEt.reduce((s, e) => s + E[e].ok, 0))} \`ok\`; las fichas de 1.1 traen dos líneas más) y de una prueba corta sin red ni modelo que arma el mundo y su red a 10,000 y a 100,000 (\`escala-prueba.mjs\`). Para 100,000 y 1,000,000 se multiplica lo medido por Min; nada más se supone. Precios después de la promoción (terminó el 13-dic): Snap 1.3, 0.04 USD por millón de tokens de entrada y salida gratis ([subq.ai/subq-snap-1-3](https://subq.ai/subq-snap-1-3)); Savant 1.4, 0.10 de entrada y 0.50 de salida por millón ([subq.ai/pricing](https://subq.ai/pricing)). Límites ([docs.subq.ai/using-the-api/rate-limits](https://docs.subq.ai/using-the-api/rate-limits)): Snap 100 a la vez y 1,200 por minuto por organización; Savant 10 a la vez y 250 por minuto por cuenta, 4 M de contexto.`, "",
	"### Lo medido por Min (corrida de 10,000)", "",
	"| Medida | Valor |", "|---|---:|",
	`| Llamadas a Snap por Min (reacción P4, intención P3, crítica) | 3 |`,
	`| Tokens de entrada por Min (P3 + P4 + crítica) | ${n(tokMin)} (${snapEt.map((e) => n(E[e].tokens_entrada_media)).join(" + ")}) |`,
	`| Tokens de salida de Snap | 0 (Snap devuelve probabilidades) |`,
	`| Latencia mediana por llamada / p90 | ${d(latMed, 2)} s / ${d(Math.max(...snapEt.map((e) => E[e].latencia_p90_ms)) / 1000, 2)} s |`,
	`| Ritmo real con 20 a la vez (2 cuentas × 10) | ${n(ritmoMed)} llamadas por minuto |`,
	`| Disco de caché por Min | ${d(kbMin)} KB |`,
	`| Lectura larga L: tokens por fila de Min | ${d(tokFila)} (${n(L.tokens_entrada)} por 10,000; ${d(L.latencia_mediana_ms / 1000, 0)} s) |`,
	`| Mundo y red sin modelo: 10,000 / 100,000 | ${d(w10.seg_mundo)} s, ${n(w10.rss_mb)} MB / ${d(w100.seg_mundo)} s, ${n(w100.rss_mb)} MB, ${n(w100.aristas)} aristas |`,
	`| Difusión, informe exacto y capa de trabajo a 10,000 | 1.3 s, 0.5 s y 1.5 s |`, "",
	"### Por tamaño", "",
	"| | 10,000 | 100,000 | 1,000,000 |", "|---|---:|---:|---:|",
	`| Llamadas a Snap | ${filas.map((f) => n(f.llam)).join(" | ")} |`,
	`| Tokens de entrada a Snap | ${filas.map((f) => d(f.tok / 1e6) + " M").join(" | ")} |`,
	`| Tiempo al ritmo medido (${n(ritmoMed)}/min) | ${filas.map((f) => hrs(f.min_medido)).join(" | ")} |`,
	`| Tiempo al límite de Snap (1,200/min por organización, 100 a la vez) | ${filas.map((f) => hrs(f.min_limite)).join(" | ")} |`,
	`| Costo Snap después de la promoción | ${filas.map((f) => usd(f.usd_snap)).join(" | ")} |`,
	`| Lectura larga: tokens de las filas | ${filas.map((f) => d(f.tok_L / 1e6, 2) + " M").join(" | ")} |`,
	`| ¿Cabe en 4 M de contexto? | ${filas.map((f) => (f.partes === 1 ? "sí, una lectura" : `no: ${f.partes} partes o resumir por capas`)).join(" | ")} |`,
	`| Costo Savant (lectura larga) | ${filas.map((f) => usd(f.usd_L)).join(" | ")} |`,
	`| Disco de caché de llamadas | ${filas.map((f) => d(f.disco_cache_gb, 2) + " GB").join(" | ")} |`,
	`| Mundo y red sin modelo (tiempo) | ${filas.map((f, i) => d(f.mundo_s) + " s" + (i === 2 ? " (10 mundos de 100,000, ×10 de lo medido)" : " (medido)")).join(" | ")} |`,
	`| Memoria del mundo | ${filas.map((f, i) => n(f.rss_mb) + " MB" + (i === 2 ? " (×10 de lo medido, si se carga entero)" : " (medido)")).join(" | ")} |`, "",
	"### Qué escala sin modelo y qué no", "",
	`- **Sin modelo y casi lineal:** mundo y red (${d(w10.seg_mundo)} s a 10,000, ${d(w100.seg_mundo)} s a 100,000; 10× la gente cuesta ${d(w100.seg_mundo / w10.seg_mundo)}× el tiempo), genotipo, hogares, capas de trabajo y zona, fórmula, difusión por la red e informe exacto por sector. Son segundos o minutos aun a 1,000,000.`,
	"- **Límite duro medido:** el generador de rastro-app (`makeWorld`) rechaza más de 100,000 personas («population inválida»). Para 1,000,000 hay que armar 10 mundos de 100,000 con semillas distintas o cambiar rastro-app (fuera de este encargo). Con 10 mundos se pierden las aristas entre mundos.",
	"- **Memoria:** los scripts cargan todo en memoria (`leerJSONL`). A 100,000 cabe (534 MB el mundo); a 1,000,000 habría que leer por partes.",
	"- **Con modelo:** Snap es lo que manda en tiempo, no en dinero: 3 llamadas por Min. A 1,000,000 son 3 millones de llamadas, unas 42 horas aun al límite de 1,200 por minuto, y unas 100 horas al ritmo que medimos con 20 a la vez.",
	`- **Lectura larga:** 10,000 filas usaron ${d(L.tokens_entrada / 1e6, 2)} M de 4 M. 100,000 ya no caben (${d(filas[1].tok_L / 1e6, 1)} M) y 1,000,000 menos (${d(filas[2].tok_L / 1e6)} M). Hay que leer por capas: una lectura por sector o por lugar con todas sus filas, y una lectura final de los resúmenes. Eso le quita a Savant justo lo que se midió como su ventaja (ver todo junto).`, "",
	"### Qué recomiendo: híbrido", "",
	"- **Todos los Mins sin modelo:** el mundo, la red, la fórmula y la difusión corren sobre los 100,000 o 1,000,000.",
	"- **Snap para una muestra estratificada con pesos:** por ejemplo 10,000 a 20,000 Mins, con más peso a los segmentos chicos (zona alta, casos raros, cada sector). Con 10,000 el error de muestreo de la adopción total ya es de ±0.9 puntos (IC95), cuatro veces menor que el error por segmento de la propia lectura larga (MAE 0.036).",
	"- **Savant lee la muestra completa en una sola petición**, que es lo que cabe en 4 M y donde ganó a los controles cortos. La adopción por segmento se calcula exacta, no se le pide al modelo.",
	"- **Todos con modelo** solo tiene sentido si se quiere la crítica de cada Min (por ejemplo para alimentar la red con lo que dice cada uno). Cuesta poco en dinero, pero mucho en tiempo y no mejora las cifras por segmento, que ya son estables con 10,000.", "",
];
writeFileSync("mins/1.0/ESCALA.md", md.join("\n") + "\n");
console.log(`escala-informe: ${md.length} líneas; L 100k = ${d(filas[1].tok_L / 1e6, 1)} M tokens, Snap 1M = ${usd(filas[2].usd_snap)}`);