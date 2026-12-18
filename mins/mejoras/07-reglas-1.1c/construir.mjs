// P1 · 07 · Reglas 1.1c (propuesta; OK de the coordinator [internal message]): = 1.1b + trabajo.seguridad.mezcla_miedo 0.5 (P1-6). Nada más cambia.
// Con 0.5, triUnif es la CDF exacta de 0.5·U1 + 0.5·U2, así que no hace falta código nuevo. Uso: node mins/mejoras/07-reglas-1.1c/construir.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const R = JSON.parse(readFileSync(join(RAIZ, "mins/mejoras/05-reglas-1.1b/reglas-1.1b.json"), "utf8"));
if (R.trabajo.seguridad.mezcla_miedo !== 0.6) throw Error("base inesperada");
R.version = "1.1c";
R.nota = "Reglas 1.1c (P1, propuesta del concurso; OK de the coordinator 13-dic, [internal message]). = 1.1b con un cambio: trabajo.seguridad.mezcla_miedo 0.6 → 0.5 (P1-6: la correlación media entre hábitos por miedo de la ENVIPE 2026 es φ 0.33; con 0.6 los Mins dan 0.42, con 0.5 dan 0.30). No reemplaza a 1.1b, que sigue siendo la propuesta del concurso. Base: " + R.nota;
R.trabajo.seguridad = { ...R.trabajo.seguridad, mezcla_miedo: 0.5, nota_11c: "1.1c: 0.5 medido contra la ENVIPE 2026 (mins/mejoras/06-miedos); con 0.5 triUnif es exacta." };
writeFileSync(join(AQUI, "reglas-1.1c.json"), JSON.stringify(R, null, 1) + "\n");
console.log("reglas-1.1c.json " + createHash("sha256").update(readFileSync(join(AQUI, "reglas-1.1c.json"))).digest("hex"));