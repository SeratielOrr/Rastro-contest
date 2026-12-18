// Manifiestos de la corrida 0.3 (después de hogares y grupos). Sin fecha: dos corridas iguales dan el mismo archivo.
import { CORRIDAS, campana, config, manifiesto } from "./comun.mjs";
manifiesto(`${CORRIDAS}/mundo`, ["mundo.jsonl"], { semilla: campana.seed, campana: campana.version });
for (const c of config.casos) manifiesto(`${CORRIDAS}/${c.id}`, ["genotipos.jsonl", "fenotipos.jsonl", ...(c.id === "bolsillo-10000" ? ["hogares.jsonl", "grupos.jsonl"] : [])], { caso: c.id, semilla: campana.seed });
manifiesto(CORRIDAS, ["fase-1b.json"], { nota: "mediciones de la fase 1b" });
console.log("manifiestos 0.3 escritos");
