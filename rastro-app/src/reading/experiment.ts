import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { corpus, prompt, question, retrieve } from "./corpus.ts";
import { evaluate } from "./score.ts";

const digest = (text: string) =>
	createHash("sha256").update(text, "utf8").digest("hex");
const json = (data: unknown) => `${JSON.stringify(data, null, 2)}\n`;
const conditions = ["full", "short"] as const;

export function plan(k = 12, seed = 419) {
	if (!Number.isInteger(k) || k < 8 || k > 15)
		throw Error("k debe ser entero de 8 a 15");
	if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
		throw Error("Se requiere una semilla uint32");
	const { fragments: full, chains } = corpus(seed);
	const { short, ranked } = retrieve(full, k);
	function pack(rows: typeof full) {
		const text = prompt(rows);
		const info = {
			chars: text.length,
			bytes: Buffer.byteLength(text),
			fragments: rows.length,
			promptSha256: digest(text),
		};
		return { text, info, rows };
	}
	const inputs = { full: pack(full), short: pack(short) };
	const key = {
		version: "nimbo-lectura-1",
		seed,
		k,
		question,
		method:
			"BM25, k1=1.2, b=0.75, una consulta literal sin repetir términos, un registro por documento. Empates por posición. Presentación en orden de archivo.",
		full: inputs.full.info,
		short: inputs.short.info,
		ranking: ranked.map(({ index, score }) => ({
			id: full[index]?.id,
			index,
			score: Number(score.toFixed(8)),
		})),
		chains,
	};
	return { inputs, key };
}

export function prepare(dir: string, k = 12, seed = 419) {
	const { inputs, key } = plan(k, seed);
	mkdirSync(dir, { recursive: true });
	for (const name of conditions)
		writeFileSync(join(dir, `${name}.txt`), inputs[name].text, { flag: "wx" });
	writeFileSync(join(dir, "key.json"), json(key), { flag: "wx" });
	return key;
}

export function score(dir: string) {
	const read = (file: string) => readFileSync(join(dir, file), "utf8");
	const saved = read("key.json");
	const config = JSON.parse(saved);
	const { inputs, key } = plan(config.k, config.seed);
	if (saved !== json(key))
		throw Error("La clave no coincide con el expediente regenerado");
	function run(name: (typeof conditions)[number]) {
		const input = inputs[name];
		if (read(`${name}.txt`) !== input.text)
			throw Error(`Cambió el archivo ${name}.txt`);
		const response = read(`${name}-response.txt`);
		return {
			...input.info,
			responseSha256: digest(response),
			...evaluate(response, key.chains, input.rows),
		};
	}
	const result = {
		version: key.version,
		seed: key.seed,
		k: key.k,
		question,
		method: key.method,
		keySha256: digest(saved),
		limitations: [
			"Un caso construido, dos hilos públicos de mesa419 y cuatro actas de seguimiento inventadas. Los otros paneles reutilizan guiones. No mide la conducta de personas reales ni el efecto causal de un titular.",
			"BM25 de una sola pasada, sin expansión por padres ni búsqueda iterativa. Una cadena que carece de fuentes disponibles no puede acreditarse. La diferencia incluye el efecto de la selección de documentos.",
			"El verificador exige el dictamen y las cinco citas literales por cadena. Una cita exacta en el lugar incorrecto es un falso positivo. Una abstención no lo es. El formato también puede afectar el resultado.",
			"Los hashes identifican archivos locales, no prueban qué recibió el proveedor. Tamaños en caracteres y bytes UTF-8, sin conteo de tokens ni medición de costo.",
		],
		full: run("full"),
		short: run("short"),
	};
	writeFileSync(join(dir, "result.json"), json(result));
	return result;
}

if (import.meta.main) {
	const [op, dir, k, seed] = process.argv.slice(2);
	if (!dir || !["prepare", "score"].includes(op ?? ""))
		throw Error(
			"Uso: node src/reading/experiment.ts prepare <directorio nuevo> [k] [semilla] | score <directorio>",
		);
	if (op === "prepare") {
		const p = prepare(dir, Number(k ?? 12), Number(seed ?? 419));
		console.log(
			json({ full: p.full, short: p.short, keySha256: digest(json(p)) }),
		);
	} else {
		const result = score(dir);
		for (const name of conditions) {
			const x = result[name];
			console.log(
				name,
				x.completeChains,
				"/",
				x.totalChains,
				"cadenas,",
				x.correct,
				"/",
				x.total,
				"citas,",
				x.errors.length,
				"errores de formato",
			);
		}
	}
}
