import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { checkEvidence } from "./check-evidence.mjs";
import { checkNotes } from "./check-notes.mjs";
import { sensitivity } from "./sensitivity.mjs";
const json = (name) =>
	JSON.parse(
		readFileSync(
			new URL("../evidence/" + name + ".json", import.meta.url),
			"utf8",
		),
	);
const receipts = Object.fromEntries(
	[
		"known/full",
		"known/short",
		"known/expanded",
		"city/audit",
		"city/retrieval",
	].map((name) => [name, json(name + "-receipt")]),
);
const data = {
	...checkEvidence(),
	receipts,
	selection: json("city/retrieval-meta"),
	notes: checkNotes(),
	sensitivity: sensitivity(),
};
const file = new URL("../web/evidence.json", import.meta.url);
if (process.argv.includes("--write"))
	writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
else
	assert.deepStrictEqual(
		JSON.parse(readFileSync(file, "utf8")),
		data,
		"Saved UI evidence differs from offline results.",
	);
for (const report of Object.values(data.notes))
	assert.equal(report.valid, true);
console.log(
	"7 receipts · audit",
	data.audit.exact,
	"of",
	data.audit.total,
	"· 24 publications",
	data.open.retrieval.outcome,
);
console.log(
	"714 records",
	data.mesa.full.correct,
	"· BM25",
	data.mesa.short.correct,
	"· BM25 + links",
	data.expanded.correct,
	"of 10",
);
console.log(
	"Notes",
	data.notes.blind.exact,
	"of",
	data.notes.blind.total,
	"· compact",
	data.notes.compact.exact,
	"of",
	data.notes.compact.total,
);
console.log(
	"Six sources available under reordering",
	data.sensitivity.completeInPermutations,
);
