import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { reorder, sensitivity, structural } from "../scripts/sensitivity.mjs";

test("el barajado preserva todas las filas de cada mundo, la pregunta y los encabezados", () => {
	const file = new URL("../evidence/city/audit.txt", import.meta.url);
	const source = readFileSync(file, "utf8");
	const original = source.split("\n\n");
	const shuffled = reorder(source, () => 0).split("\n\n");
	assert.deepEqual(original.slice(0, 8), shuffled.slice(0, 8));
	assert.deepEqual(original.slice(10), shuffled.slice(10));
	for (const i of [8, 9]) {
		const a = original[i].split("\n"),
			b = shuffled[i].split("\n");
		assert.deepEqual(a.slice(0, 3), b.slice(0, 3));
		assert.notDeepEqual(a, b);
		assert.deepEqual(a.slice(3).sort(), b.slice(3).sort());
	}
});

test("la consulta conserva todas las parejas, deduplica padres y exige ancestros completos", () => {
	const root = {
		id: "s",
		person: "origin",
		round: 1,
		community: "uno",
		thread: "t",
		action: "comment",
		parent: null,
	};
	const end = {
		...root,
		id: "e",
		person: "final",
		round: 2,
		community: "dos",
		action: "ask",
		parent: "s",
	};
	const other = { ...end, id: "f", action: "criticize", person: "otra" };
	const A = [end, root, other],
		B = [root, other, end];
	const result = structural({ A, B });
	assert.equal(result.pairs.length, 2);
	assert.deepEqual(result.A, ["s", "e", "f"]);
	for (const change of [
		{ round: 3 },
		{ action: "reply" },
		{ community: "uno" },
		{ person: "otro" },
		{ thread: "otro" },
	]) {
		assert.equal(
			structural({ A, B: [root, { ...end, ...change }] }).pairs.length,
			0,
		);
	}
	assert.equal(structural({ A, B: [end] }).pairs.length, 0);
});

test("diez permutaciones diferentes y reproducibles del registro 419", () => {
	const result = sensitivity();
	assert.deepEqual(result, sensitivity());
	const hashes = [
		result.sourceSha256,
		...result.permutations.map((p) => p.sourceSha256),
	];
	assert.equal(new Set(hashes).size, 11);
	assert.equal(result.original.structural.records, 6);
	assert.equal(result.original.brief.records, 24);
	assert.deepEqual(result.completeInPermutations, {
		trials: 10,
		brief: 0,
		structural: 10,
	});
	for (const row of [result.original, ...result.permutations]) {
		assert.equal(row.brief.available, 0);
		assert.equal(row.structural.available, 6);
		assert.equal(row.structural.eligiblePairs, 1);
	}
});
