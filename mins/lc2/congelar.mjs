// LC-2 (T02) · Escribe mins/lc2/CONGELADO.json con el sha256 de cada archivo congelado. Su commit es el commit de congelado.
import { join } from "node:path";
import { LC2, escribirJSON, huellasCongeladas, leerProtocolo } from "./comun-lc2.mjs";
const P = leerProtocolo();
if (P.estado !== "frozen") throw Error("el protocolo no está en estado frozen");
escribirJSON(join(LC2, P.protocolo === "lc2-v1.1" ? "CONGELADO.json" : `CONGELADO-${P.protocolo}.json`), { protocolo: P.protocolo, nota: "The commit that adds this file is the freeze commit. correr.mjs refuses confirm calls if any listed file differs.", archivos: huellasCongeladas() });
console.log("CONGELADO.json escrito para " + P.protocolo);
