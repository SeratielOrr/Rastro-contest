// Concurso (T19) · Registro previo en uso: MINS_CONTEST_REG (por defecto protocolo-contest.json, reglas 1.1).
// Las corridas 1.1c están en protocolo-contest-1.1c.json; cada registro nombra sus corridas y su carpeta de salida.
import { leerJSON } from "../../scripts/comun.mjs";
export const REG = process.env.MINS_CONTEST_REG ?? "mins/corridas-contest/protocolo-contest.json";
export const PC = leerJSON(REG);
