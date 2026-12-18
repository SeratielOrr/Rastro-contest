// T08 · Corrida mini de prueba (formato run-bundle-1 de T05) y lecturas adversarias. Determinista, sin red.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { catalogue, CHANGES, DIMS, GAPS, METRICS, type Row } from "../src/report/segments.ts";

const id = (n: number) => `MIN-0419-${String(n).padStart(5, "0")}`;
const AGRO = "Agricultura, ganadería, forestal, pesca y caza";
const SHOP = "Comercio al por menor";

// 240 Mins: 80 en el campo (precio, intención baja), 80 en comercio (promesa exagerada, intención alta), 80 sin trabajo pagado.
export function miniRows(): Row[] {
	const rows: Row[] = [];
	for (let n = 1; n <= 240; n++) {
		const g = n <= 80 ? 0 : n <= 160 ? 1 : 2;
		const k = n % 10;
		const rich = n % 5 === 0;
		rows.push({
			min_id: id(n),
			intent: g === 0 ? 0.1 + (k % 3) * 0.02 : g === 1 ? 0.6 + (k % 3) * 0.05 : 0.3,
			can_afford: g !== 0 || k < 6,
			reaction: k === 1 ? "comment_critique" : k === 2 ? "share" : "read_silent",
			gap: g === 0 ? (k < 7 ? "precio" : "sin_tiempo") : g === 1 ? (k < 7 ? "promesa_exagerada" : "desconfianza_fraude") : k < 5 ? "sin_tiempo" : "precio",
			change: g === 0 ? (k < 7 ? "mas_barato" : "mas_simple") : g === 1 ? (k < 7 ? "promesa_honesta" : "prueba_sin_tarjeta") : "mas_simple",
			recommend: g === 1 ? 0.6 : 0.3,
			age_weight: 1 + (n % 3) * 0.1,
			round: null,
			heard_from: null,
			layer: null,
			sector: g === 0 ? AGRO : g === 1 ? SHOP : null,
			division: g === 2 ? null : "Profesionistas y técnicos",
			position: g === 2 ? "no_activo" : "asalariado",
			income_quintile: rich ? "Q5" : `Q${1 + (n % 4)}`,
			place: n % 8 === 0 ? "rural" : "ciudad_grande",
			household_type: n % 2 ? "nuclear" : "unipersonal",
			minors: n % 4 === 1 ? 1 : 0,
			colony: n % 3 ? "segura" : "insegura",
			stopped_buying_online: n % 7 === 0,
		});
	}
	// Difusión: cada décimo vio el anuncio; una cadena real 1 → 2 → 3 (3 adopta) y 11 → 12 (12 no adopta).
	const at = (n: number) => rows[n - 1] as Row;
	for (const r of rows) if (Number(r.min_id.slice(-5)) % 10 === 1) r.round = 0;
	Object.assign(at(2), { round: 1, heard_from: id(1), layer: "hogar" });
	Object.assign(at(3), { round: 2, heard_from: id(2), layer: "trabajo" });
	Object.assign(at(12), { round: 1, heard_from: id(11), layer: "grupo" });
	at(3).intent = 0.9;
	at(12).intent = 0.05;
	return rows;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;
function summarise(G: Row[]) {
	const W = G.reduce((n, f) => n + f.age_weight, 0);
	const wm = (fn: (r: Row) => number) => G.reduce((n, f) => n + f.age_weight * fn(f), 0) / W;
	const huecos = Object.fromEntries([...GAPS, "ninguno"].map((h) => [h, r3(wm((f) => (f.gap === h ? 1 : 0)))]));
	const cambios = Object.fromEntries([...CHANGES, "ninguno_no", "ya_probaria"].map((c) => [c, r3(wm((f) => (f.change === c ? 1 : 0)))]));
	const top = (o: Record<string, number>, sin: string[]) => (Object.entries(o).filter(([k]) => !sin.includes(k)).sort((a, b) => b[1] - a[1])[0] as [string, number])[0];
	const out: Record<string, unknown> = { n: G.length, hueco_principal: top(huecos, ["ninguno"]), huecos, cambio_principal: top(cambios, ["ninguno_no", "ya_probaria"]), cambios };
	for (const m of METRICS) out[m.exact] = r3(wm(m.value));
	return out;
}
export function exactOf(rows: Row[]) {
	const por: Record<string, Record<string, unknown>> = {};
	for (const d of DIMS) {
		const g: Record<string, Row[]> = {};
		for (const r of rows) {
			const v = d.value(r);
			if (v !== undefined) g[v] = [...(g[v] ?? []), r];
		}
		if (Object.keys(g).length) por[d.exact] = Object.fromEntries(Object.entries(g).map(([k, G]) => [k, summarise(G)]));
	}
	return { mensaje: "m2_anuncioA", n: rows.length, total: summarise(rows), por, segmentos: [] };
}

export const FIXTURES = fileURLToPath(new URL("../src/report/fixtures/", import.meta.url));

export function writeMiniRun(withReading?: unknown) {
	const dir = join(mkdtempSync(join(tmpdir(), "rastro-report-")), "mini");
	mkdirSync(join(dir, "readings"), { recursive: true });
	const rows = miniRows();
	const lines = (xs: unknown[]) => `${xs.map((x) => JSON.stringify(x)).join("\n")}\n`;
	writeFileSync(join(dir, "bundle.json"), JSON.stringify({ format: "run-bundle-1", id: "mini", title: "Mini fixture run", seed: 419, size: rows.length, mode: "replay", rules: { version: "fixture" }, health_checks: { money_lock: { status: "pass", detail: "fixture" } } }));
	writeFileSync(join(dir, "decisions.jsonl"), lines(rows));
	writeFileSync(join(dir, "diffusion.jsonl"), lines(rows.filter((r) => r.round !== null).map((r) => ({ round: r.round, from: r.heard_from, to: r.min_id, layer: r.layer }))));
	writeFileSync(join(dir, "exact.json"), JSON.stringify(exactOf(rows)));
	cpSync(join(FIXTURES, "bolsillo", "proposal.json"), join(dir, "proposal.json"));
	cpSync(join(FIXTURES, "bolsillo", "project"), join(dir, "project"), { recursive: true });
	if (withReading !== undefined) writeFileSync(join(dir, "readings", "sector-read.json"), JSON.stringify(withReading));
	return { dir, rows, cat: catalogue(rows) };
}

// Lectura honesta: todas sus afirmaciones deben verificarse.
export function goodReading() {
	return {
		format: "sector-claims-1",
		run: "mini",
		claims: [
			{ id: "C1", type: "compare", a: "SEC03", b: "SEC02", metric: "adoption", direction: "higher", say: "Shop workers are far more willing to try it than farm workers." },
			{ id: "C2", type: "gap", segment: "SEC02", objection: "precio", min_ids: [id(1), id(4)], say: "On the farm, the price is what stops them." },
			{ id: "C3", type: "change", segment: "SEC02", change: "mas_barato", min_ids: [id(5)], say: "Farm workers ask for a cheaper plan." },
			{ id: "C4", type: "chain", min_ids: [id(1), id(2), id(3)], say: "It went from an ad viewer, through the household, to a colleague who adopts." },
			{ id: "C5", type: "link", quote: { file: "anuncio-A.txt", line: 1, text: "Ahorro garantizado." }, objection: "promesa_exagerada", segments: ["SEC03"], min_ids: [id(81), id(82)], say: "The guarantee in the headline triggers the exaggerated-promise objection among shop workers." },
			{ id: "C6", type: "level", segment: "SEC03", metric: "adoption", relative: "above", say: "Shop workers adopt more than everyone else." },
			{ id: "C7", type: "advice", change: "mas_barato", segments: ["SEC02"], because: ["C2", "C3"], say: "Offer a cheaper plan to farm workers." },
			{ id: "C8", type: "advice", change: "promesa_honesta", segments: ["SEC03"], because: ["C5"], say: "Replace the guarantee with an honest promise for shop workers." },
		],
	};
}
export const miniId = id;