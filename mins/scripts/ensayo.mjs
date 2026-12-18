// Evalúa el ensayo de 5 Mins de la fase 3 (criterios en protocolo.json → ensayo). Sin red: lee mins/raw/.
import { existsSync, readFileSync } from "node:fs";
import { escribirJSON } from "./comun.mjs";
import { P3, rutaRaw } from "./estado.mjs";
import { trabajosEnsayo } from "./trabajos-snap.mjs";
import { REACCIONES } from "./sorteo.mjs";
const T = trabajosEnsayo(), n = P3.ensayo.mins;
const reg = T.map((t) => (existsSync(rutaRaw(t.huella)) ? JSON.parse(readFileSync(rutaRaw(t.huella), "utf8")) : null));
const completo = (a) => a && REACCIONES.every((k) => typeof a.reaction?.probabilities?.[k] === "number") && typeof a.would_share?.noul === "number" && typeof a.sentiment?.score === "number" && typeof a.intent?.noul === "number";
const c1 = reg.slice(0, n).every((r) => r?.intentos.at(-1).http_status === 200 && completo(r.answers));
const iguales = T.slice(0, n).map((t, i) => JSON.stringify(reg[i]?.answers) === JSON.stringify(reg[i + n]?.answers));
const c2 = iguales.every(Boolean);
const largo = Math.max(...T.map((t) => t.cuerpo.state.length));
const c3 = largo < 6000;
const out = { protocolo: P3.protocolo, sha256_protocolo_congelado: null, criterios: { http_200_y_completas: c1, determinista: c2, iguales_por_min: iguales, estado_max_caracteres: largo, estado_corto: c3 },
	ejemplo: reg.slice(0, n).map((r) => ({ min: r?.min, intent: r?.answers?.intent?.noul, reaction: r?.answers?.reaction?.probabilities, segundos: r?.intentos.at(-1).segundos, usage: r?.usage })), pasa: c1 && c2 && c3 };
escribirJSON("mins/ensayo-fase-3.json", out);
console.log(JSON.stringify({ c1, c2, c3, largo, pasa: out.pasa }));
process.exit(out.pasa ? 0 : 3);
