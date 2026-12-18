// P4 · lc-explora: registro de llamadas reconstruido desde respuestas.jsonl de cada candidata (todos los intentos), sin red.
// llamadas.json lo escriben varios procesos a la vez y no es fiable; este archivo es la cuenta oficial: LLAMADAS.json.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { X, escribirJSON, leerJSON, leerJSONL } from "./comun-x.mjs";
const C = ["c1-calibracion", "c2-reglas", "c3-ab", "c4-hogar", "c5-repo", "c7-posicion"], out = { nota: "Savant subq-savant-1.4, accounts SubQ 3 and SubQ 2 only. Cost by the RUNS.md formula (0.10 uncached in + 0.01 cached in + 0.50 out per 1 M); the calls ran in the free window.", candidatas: {}, total: {} };
const T = out.total;
for (const c of C) {
	const p = join(X, c, "respuestas.jsonl"); if (!existsSync(p)) continue;
	const plan = existsSync(join(X, c, "plan.json")) ? leerJSON(join(X, c, "plan.json")) : { finales: [] }, larga = new Map(plan.finales.map((f) => [f.huella, f.est_tokens > 32000]));
	const o = { trabajos: 0, ok: 0, truncado: 0, fallo_llamada: 0, intentos_http: 0, http_429: 0, largas_ok: 0, tokens_entrada: 0, tokens_cache: 0, tokens_salida: 0 };
	for (const r of leerJSONL(p)) {
		o.trabajos++; o[r.estado_final] = (o[r.estado_final] ?? 0) + 1;
		for (const i of r.intentos ?? []) { if (i.http_status) o.intentos_http++; if (i.http_status === 429) o.http_429++; const u = i.usage ?? {}; o.tokens_entrada += u.prompt_tokens ?? 0; o.tokens_cache += u.prompt_tokens_details?.cached_tokens ?? 0; o.tokens_salida += u.completion_tokens ?? 0; }
		if (r.estado_final === "ok" && (larga.get(r.huella) || (r.usage?.prompt_tokens ?? 0) > 32000)) o.largas_ok++;
	}
	o.usd_formula = Math.round(((o.tokens_entrada - o.tokens_cache) * 0.1 + o.tokens_cache * 0.01 + o.tokens_salida * 0.5) / 1e4) / 100;
	out.candidatas[c] = o; for (const [k, v] of Object.entries(o)) T[k] = Math.round(((T[k] ?? 0) + v) * 100) / 100;
}
escribirJSON(join(X, "LLAMADAS.json"), out); console.log(JSON.stringify(out.total));
