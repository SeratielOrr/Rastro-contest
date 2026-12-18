// C02 · Congela la prueba de referencia de la ciudad.
// Uso: node --expose-gc scripts/city-baseline.mjs write | verify
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { runCampaign } from "../src/campaign/run.ts";
import { summarize } from "../src/metrics/funnel.ts";
import { eventHash, fingerprint } from "../src/runs/compare.ts";
import { manual } from "../src/server/data.ts";
import { RULES_VERSION } from "../src/world/index.ts";

const out = new URL("../../ciudad/referencia/linea-base.json", import.meta.url);
const keys = [
	"impressions",
	"unique_exposed",
	"first_social",
	"never_public",
	"distinct_public_authors",
	"public_messages",
	"intents",
	"read_headline",
];
function cuts(data, days) {
	const result = {};
	for (const arm of ["A", "B"]) {
		result[arm] = [];
		for (let d = 1; d <= days; d++) {
			const viewed = data[arm].events.filter((e) => e.round <= d);
			const m = summarize(viewed, data.people.length);
			result[arm].push({
				day: d,
				events: viewed.length,
				hash: eventHash(viewed),
				...Object.fromEntries(keys.map((k) => [k, m[k]])),
			});
		}
	}
	return result;
}
function measure(fn) {
	globalThis.gc?.();
	const before = process.memoryUsage().heapUsed;
	const t = performance.now();
	const data = fn();
	const ms = performance.now() - t;
	const heap = process.memoryUsage().heapUsed - before;
	const bytes = Buffer.byteLength(JSON.stringify(data));
	return { data, ms, heap, bytes };
}

export function baseline({ timing = true } = {}) {
	const config = JSON.parse(
		readFileSync(
			new URL("../evidence/campaign/configuration.json", import.meta.url),
			"utf8",
		),
	);
	const bol = measure(() => runCampaign(config));
	const mesa = measure(() => manual());
	const aaConfig = {
		...config,
		headlines: { A: config.headlines.B, B: config.headlines.B },
		signals: { A: config.signals.B, B: config.signals.B },
	};
	const aa = runCampaign(aaConfig);
	const entry = (m, days) => ({
		run: m.data.run,
		population: m.data.people.length,
		hashes: {
			A: eventHash(m.data.A.events),
			B: eventHash(m.data.B.events),
		},
		events: { A: m.data.A.events.length, B: m.data.B.events.length },
		cuts: cuts(m.data, days),
		...(timing
			? {
					measured: {
						ms_build: Math.round(m.ms),
						heap_delta_mb: +(m.heap / 1e6).toFixed(1),
						response_bytes: m.bytes,
					},
				}
			: {}),
	});
	return {
		version: "ciudad-referencia-1",
		rules: RULES_VERSION,
		node: process.version,
		configuration: {
			sha256: fingerprint(config),
			file: "rastro-app/evidence/campaign/configuration.json",
		},
		bolsillo: entry(bol, config.days),
		mesa: entry(mesa, 4),
		aa: {
			run: aa.run,
			equal: eventHash(aa.A.events) === eventHash(aa.B.events),
			hash: eventHash(aa.A.events),
			events: aa.A.events.length,
		},
	};
}

// Partes que deben repetirse exactamente. Tiempos y memoria son orientativos.
export function stable(b) {
	const strip = ({ measured: _m, ...rest }) => rest;
	return {
		version: b.version,
		rules: b.rules,
		configuration: b.configuration,
		bolsillo: strip(b.bolsillo),
		mesa: strip(b.mesa),
		aa: b.aa,
	};
}

if (import.meta.main) {
	const op = process.argv[2];
	const b = baseline();
	if (op === "write") {
		let commit = "desconocido";
		try {
			commit = execFileSync("git", ["rev-parse", "--short", "HEAD"])
				.toString()
				.trim();
		} catch {}
		mkdirSync(new URL(".", out), { recursive: true });
		writeFileSync(
			out,
			`${JSON.stringify({ ...b, commit, date: new Date().toISOString().slice(0, 10) }, null, 1)}\n`,
		);
		console.log("Línea base escrita", b.bolsillo.hashes, b.bolsillo.measured);
	} else if (op === "verify") {
		const saved = JSON.parse(readFileSync(out, "utf8"));
		if (JSON.stringify(stable(b)) !== JSON.stringify(stable(saved))) {
			console.error("La línea base cambió. Una decisión del motor difiere.");
			process.exit(1);
		}
		console.log("Línea base idéntica", b.bolsillo.hashes);
	} else throw Error("Usa write o verify");
}
