// P1 · 07 · Mean φ between the six fear habits in a run's trabajo.jsonl vs ENVIPE 2026 (06-miedos). No network.
// Usage: node mins/mejoras/07-reglas-1.1c/medir-phi.mjs <path to corridas-X> [<more>...]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url));
const ENV = JSON.parse(readFileSync(join(AQUI, "../06-miedos/envipe2026_correlacion_habitos.json"), "utf8"));
const KS = ["dejo_salir_noche", "dejo_efectivo", "dejo_tarjeta", "dejo_centros_comerciales", "dejo_comprar_en_linea", "dejo_banca_electronica"];
const pares = []; for (let i = 0; i < KS.length; i++) for (let j = i + 1; j < KS.length; j++) pares.push([KS[i], KS[j]]);
const r3 = (x) => Math.round(1000 * x) / 1000;
const phi = (rows, a, b) => { let n = 0, sa = 0, sb = 0, sab = 0; for (const r of rows) { n++; sa += r[a]; sb += r[b]; sab += r[a] * r[b]; } const pa = sa / n, pb = sb / n; return (sab / n - pa * pb) / Math.sqrt(pa * (1 - pa) * pb * (1 - pb)); };
const out = { envipe_phi_media: r3(pares.reduce((s, [a, b]) => s + ENV.phi[a + "|" + b].phi, 0) / pares.length) };
for (const d of process.argv.slice(2)) {
	const rows = readFileSync(join(d, "bolsillo-10000/trabajo.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => { const t = JSON.parse(l); return Object.fromEntries(KS.map((k) => [k, t.habitos[k] ? 1 : 0])); });
	const v = pares.map(([a, b]) => phi(rows, a, b));
	out[d.replace(/\\/g, "/").split("/").filter(Boolean).at(-1)] = { phi_media: r3(v.reduce((s, x) => s + x, 0) / v.length), mae_vs_envipe: r3(v.reduce((s, x, i) => s + Math.abs(x - ENV.phi[pares[i].join("|")].phi), 0) / v.length), prevalencia: Object.fromEntries(KS.map((k) => [k, Math.round(1000 * rows.filter((r) => r[k]).length / rows.length) / 10])) };
}
console.log(JSON.stringify(out, null, 1));