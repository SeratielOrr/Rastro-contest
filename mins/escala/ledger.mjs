// T03 · Tamaño del ledger de la lectura larga, en el formato actual y en uno compacto con códigos. Sin red.
// Reconstruye exactamente la entrada L de lectura-larga.mjs (mismas filas, mismo orden) con la corrida 1.0 guardada,
// y escribe los dos textos en mins/escala/salidas/ledger/ para contarlos con tokens.py (tokenizador local).
// Uso: MINS_REGLAS=1.0 node mins/escala/ledger.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "../scripts/comun.mjs";
import { filasMins, segmentos, HUECOS, CAMBIOS } from "../scripts/informe-sector-10.mjs";
import { leerTrabajo } from "../scripts/trabajo.mjs";
const AQUI = dirname(fileURLToPath(import.meta.url)), OUT = join(AQUI, "salidas", "ledger");
mkdirSync(OUT, { recursive: true });
const MID = "m2_anuncioA", F = filasMins(MID), T = leerTrabajo();
// Copia literal de lectura-larga.mjs (fila, CAB, orden, listaSeg): así el conteo es el de la petición real.
const LUG = { cdmx: "CDMX", ciudad_grande: "ciudad grande", ciudad_chica: "ciudad chica", rural: "rural" };
const fila = (f) => [f.min_id, f.edad, LUG[f.lugar], f.estado, f.hogar, f.quintil, f.ingresoMXN, f.posicion, f.oficio, f.sector, f.colonia === "insegura" ? "colonia insegura" : "colonia segura", f.compra_linea,
	f.reaction, f.intent.toFixed(2), f.hueco, f.cambio, f.cree, f.recomienda.toFixed(2), f.vio ? "vio el anuncio" : f.llego_red ? "le llegó por un contacto" : "no le llegó", f.criticas_recibidas].join("|");
const CAB = "min_id|edad|lugar|estado|hogar|quintil de ingreso|ingreso mensual MXN|posición|oficio (SINCO 2019)|sector (SCIAN)|colonia|compra en línea|reacción|intención 0-1|hueco principal|cambio que pide|a quién le cree|prob. de recomendarlo|cómo le llegó|críticas recibidas de contactos";
const orden = (etq) => [...F].sort((a, b) => (sha256(etq + "|" + a.min_id) < sha256(etq + "|" + b.min_id) ? -1 : 1));
const SEGS = segmentos(F), listaSeg = SEGS.map((s) => `${s.seg}: ${s.dim} = ${s.valor}`).join("\n");
const datosL = CAB + "\n" + orden("larga").map(fila).join("\n");
const usuarioL = `PROPUESTA: Bolsillo, app de educación financiera, 149 MXN. Mensaje: anuncio A «¡Controla tus gastos ahora! Ahorro garantizado.»\n\nSEGMENTOS (40):\n${listaSeg}\n\nDATOS (los 10,000 Mins, una fila por Min):\n${datosL}`;
// Formato compacto: códigos de un carácter o número; leyenda una vez. min_id sin prefijo (MIN-0419- se dice en la leyenda).
const dic = (vals) => Object.fromEntries([...new Set(vals)].sort().map((v, i) => [v, i.toString(36)]));
const cols = ["lugar", "hogar", "posicion", "compra_linea", "reaction", "hueco", "cambio", "cree"];
const D = Object.fromEntries(cols.map((c) => [c, dic(F.map((f) => (c === "lugar" ? LUG[f.lugar] : f[c])))]));
const llego = (f) => (f.vio ? "v" : f.llego_red ? "r" : "n");
const filaC = (f) => { const t = T.get(f.min_id); return [f.min_id.slice(9), f.edad, D.lugar[LUG[f.lugar]], t.entidad, D.hogar[f.hogar], f.quintil.slice(1), Math.round(f.ingresoMXN / 100), D.posicion[f.posicion], t.oficio ?? "", t.sector ?? "", f.colonia === "insegura" ? 1 : 0, D.compra_linea[f.compra_linea],
	D.reaction[f.reaction], Math.round(f.intent * 100), D.hueco[f.hueco], D.cambio[f.cambio], D.cree[f.cree], Math.round(f.recomienda * 100), llego(f), f.criticas_recibidas].join("|"); };
const leyenda = ["LEYENDA (formato compacto): id = MIN-0419-<id>; ingreso en cientos de MXN; intención y recomienda en %; estado = clave INEGI; oficio = SINCO 2019; sector = SCIAN (1-21); colonia 1 = insegura; llegó v = vio el anuncio, r = por un contacto, n = no le llegó.",
	...cols.map((c) => `${c}: ` + Object.entries(D[c]).map(([v, k]) => `${k}=${v}`).join("; ")),
	"oficios: " + [...new Map([...T.values()].filter((t) => t.oficio).map((t) => [t.oficio, t.oficio_nombre]))].sort().map(([k, v]) => `${k}=${v}`).join("; "),
	"sectores: " + [...new Map([...T.values()].filter((t) => t.sector).map((t) => [t.sector, t.sector_nombre]))].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}=${v}`).join("; "),
	"estados: " + [...new Map([...T.values()].map((t) => [t.entidad, t.estado_nombre]))].sort().map(([k, v]) => `${k}=${v}`).join("; ")].join("\n");
const CABC = "id|edad|lugar|estado|hogar|quintil|ingreso_c|pos|oficio|sector|col|compra|reac|int|hueco|cambio|cree|rec|llego|crit";
const datosC = leyenda + "\n" + CABC + "\n" + orden("larga").map(filaC).join("\n");
const usuarioC = usuarioL.replace(datosL, datosC);
const filasL = orden("larga").map(fila), filasC = orden("larga").map(filaC);
writeFileSync(join(OUT, "usuario-L.txt"), usuarioL);
writeFileSync(join(OUT, "usuario-compacto.txt"), usuarioC);
writeFileSync(join(OUT, "filas-L.txt"), filasL.join("\n"));
writeFileSync(join(OUT, "filas-compacto.txt"), filasC.join("\n"));
writeFileSync(join(OUT, "fijo-L.txt"), usuarioL.replace(filasL.join("\n"), ""));
writeFileSync(join(OUT, "fijo-compacto.txt"), usuarioC.replace(filasC.join("\n"), ""));
const r = { filas: F.length, caracteres_usuario_L: usuarioL.length, caracteres_usuario_compacto: usuarioC.length, caracteres_por_fila_L: filasL.join("\n").length / F.length, caracteres_por_fila_compacto: filasC.join("\n").length / F.length, ejemplo_L: filasL[0], ejemplo_compacto: filasC[0] };
writeFileSync(join(OUT, "ledger.json"), JSON.stringify(r, null, 1));
console.log(JSON.stringify(r, null, 1));