import { readFileSync, writeFileSync } from "node:fs";
import { corpus, product } from "../src/reading/corpus.ts";
export function mix() {
	const city = readFileSync(
		new URL("../evidence/city/audit.txt", import.meta.url),
		"utf8",
	);
	const publications = city
		.split("\n")
		.filter((t) => /^[ab]\d+ \| /.test(t))
		.map((line) => {
			const fields = line.split(" | ");
			return {
				source: fields[0],
				text: JSON.parse(fields.slice(8).join(" | ")),
			};
		});
	const notes = corpus(419)
		.fragments.filter((r) => !r.text.includes("borrador retirado"))
		.map((r) => ({ source: r.id, text: r.quote }));
	if (publications.length !== 1105 || notes.length !== 710)
		throw new Error("Cambió el archivo de referencia");
	const rows = [...publications, ...notes];
	let state = 419;
	for (let i = rows.length - 1; i > 0; i--) {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		const j = Math.floor((state / 4294967296) * (i + 1));
		[rows[i], rows[j]] = [rows[j], rows[i]];
	}
	const ids = rows.map((_, i) => "n" + String(i + 1).padStart(4, "0"));
	return {
		index: Object.fromEntries(rows.map(({ source }, i) => [ids[i], source])),
		input: {
			promise: product.facts
				.slice(0, 2)
				.map((f) => f.text)
				.join(" "),
			notes: rows.map(({ text }, i) => ({ id: ids[i], text })),
		},
	};
}
if (import.meta.main) {
	const { input } = mix();
	const file = process.argv[2];
	if (!file) throw Error("Pass a new destination file");
	if (process.argv[3] === "--compact") {
		const seen = new Set();
		input.notes = input.notes.filter(({ text }) => {
			if (seen.has(text)) return false;
			seen.add(text);
			return true;
		});
	}
	writeFileSync(file, JSON.stringify(input, null, 2) + "\n", { flag: "wx" });
	console.log(
		input.notes.length,
		"notes,",
		new Set(input.notes.map((n) => n.text)).size,
		"unique strings",
	);
}
