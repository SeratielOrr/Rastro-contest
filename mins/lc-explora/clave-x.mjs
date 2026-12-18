// P4 · escribe clave.json de una candidata desde su candidata.mjs (sin red). Uso: node mins/lc-explora/clave-x.mjs --c <carpeta>
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { X, arg, escribirJSON } from "./comun-x.mjs";
const ID = arg("--c", null), mod = await import(pathToFileURL(join(X, ID, "candidata.mjs")).href);
const { clave, brazos } = mod.construir();
escribirJSON(join(X, ID, "clave.json"), clave);
console.log(JSON.stringify({ id: ID, brazos: brazos.map((b) => ({ id: b.C.id, items: b.C.items.length, chars: b.C.items.reduce((n, x) => n + x.t.length + 1, 0), est_tokens: Math.round(b.C.items.reduce((n, x) => n + x.t.length + 1, 0) / b.C.razon), conds: b.conds })) }, null, 1));
