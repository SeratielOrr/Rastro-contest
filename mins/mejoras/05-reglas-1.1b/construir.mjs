// P1 · 05 · Reglas 1.1b (propuesta, OK de the coordinator 13-dic): 1.1 + (a) sorteo de zona con la CDF exacta de la cópula (P1-1)
// y (b) escolaridad por lugar × tramo de edad de la ENIGH 2024 (P1-2). Nada más cambia.
// Escribe, sin red y de forma determinista: reglas-1.1b.json y calibracion-escolaridad-edad.json en esta carpeta.
// Uso: node mins/mejoras/05-reglas-1.1b/construir.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const REL = "mins/mejoras/05-reglas-1.1b";
const sha = (b) => createHash("sha256").update(b).digest("hex");
// (b) Tabla de escolaridad por edad (sale del microdato con ../02-consistencia/enigh_escolaridad_edad.py)
const CSV = "mins/mejoras/02-consistencia/enigh2024_escolaridad_por_edad_lugar.csv";
const csvB = readFileSync(join(RAIZ, CSV)), filas = csvB.toString("utf8").trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
const TR = [["18-19", 19], ["20-21", 21], ["22-24", 24], ["25-29", 29], ["30-44", 44], ["45-59", 59], ["60+", 200]];
const ORDEN = ["sin_escolaridad", "primaria_incompleta", "primaria", "secundaria", "media_superior", "superior", "posgrado"];
const t = {}; for (const [l, tr, e, n, p] of filas) ((t[l] ??= {})[tr] ??= { n: 0, p: {} }), (t[l][tr].n += Number(n)), (t[l][tr].p[e] = Number(p));
const escolaridad_por_edad = {};
for (const l of ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]) escolaridad_por_edad[l] = TR.map(([id, hasta]) => { const c = t[l][id], s = ORDEN.reduce((a, e) => a + (c.p[e] ?? 0), 0);
	return { tramo: id, hasta, n_muestra: c.n, p: Object.fromEntries(ORDEN.map((e) => [e, Math.round(1e4 * (c.p[e] ?? 0) / s) / 1e4])) }; });
const cal = { formato: "calibracion-escolaridad-edad-1", id: "mx-inegi-2024-escolaridad-edad", pais: "MX",
	nota: "P(escolaridad | lugar, tramo de edad), adultos 18+, ENIGH 2024 nueva serie, microdatos poblacion + concentradohogar, factor de expansión; misma definición de nivel y de lugar que datos/mexico/scripts/enigh2024.py. Sin trabajadores domésticos ni huéspedes.",
	fuente: { microdatos: "https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/", sha256_zip: { "enigh2024_ns_poblacion_csv.zip": "37fbd07c29a5e9971c0d3f6bdb89af47cb89e53006924077703d48464604286d", "enigh2024_ns_concentradohogar_csv.zip": "f5a36e6703ff9d0fb62f6205232c5f48253f1f263b38a47503d1fd52625513a0" }, script: "mins/mejoras/02-consistencia/enigh_escolaridad_edad.py", tabla: CSV, sha256_tabla_lf: sha(Buffer.from(csvB.toString("utf8").replace(/\r\n/g, "\n"))) },
	orden: ORDEN, escolaridad_por_edad };
writeFileSync(join(AQUI, "calibracion-escolaridad-edad.json"), JSON.stringify(cal, null, 1) + "\n");
// Reglas: copia exacta de reglas-1.1.json con tres cambios declarados.
const R = JSON.parse(readFileSync(join(RAIZ, "mins/reglas-1.1.json"), "utf8"));
R.version = "1.1b";
R.nota = "Reglas 1.1b (P1, propuesta del concurso; OK de the coordinator 13-dic para pasar la puerta). = 1.1 con dos cambios: (a) zona.copula = «exacta» (sorteo de zona con la CDF exacta de c·U1 + (1−c)·U2; en 1.1 se usaba triUnif, exacta solo con c = 0.5: P1-1); (b) escolaridad.por_edad (P(escolaridad | lugar, tramo de edad) de la ENIGH 2024 en vez de P(escolaridad | lugar): P1-2). Mismo número al azar, mismas claves, mismos pesos. No reemplaza a 1.1 ni a la oficial 0.8. Base: " + R.nota;
R.escolaridad = { ...R.escolaridad, por_edad: { archivo: REL + "/calibracion-escolaridad-edad.json", nota: "1.1b: la tabla de la escolaridad depende del lugar y del tramo de edad; mismo número al azar (mezcla_suerte 0.5 con la suerte de ingreso) y mismos multiplicadores de ingreso." } };
R.zona = { ...R.zona, copula: "exacta", nota_copula: "1.1b: x = F(c·U_cuadra + (1−c)·U_hogar) con F la CDF exacta (trapezoidal) de esa suma, así x es uniforme y la parte de cada zona por decil queda exacta, como decía la nota de 1.1. mezcla_cuadra igual (0.7)." };
writeFileSync(join(AQUI, "reglas-1.1b.json"), JSON.stringify(R, null, 1) + "\n");
console.log("reglas-1.1b.json " + sha(readFileSync(join(AQUI, "reglas-1.1b.json"))) + "\ncalibracion-escolaridad-edad.json " + sha(readFileSync(join(AQUI, "calibracion-escolaridad-edad.json"))));