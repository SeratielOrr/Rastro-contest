import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import {
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmdirSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, validate, promptFor, grade } from "../web/notebook-core.js";
import { prepare, verify } from "../scripts/notebook.mjs";
const bytes = (x) => new TextEncoder().encode(JSON.stringify(x));
const input = {
	promise: "Pago único",
	notes: [
		{ id: "a", text: "Sólo se paga una vez." },
		{ id: "b", text: "El cobro es mensual." },
	],
};
const response = {
	verdict: "mixed",
	reading: "Confusión de cobro",
	support: [{ id: "a", quote: "se paga una vez." }],
	counter: [{ id: "b", quote: "El cobro es mensual." }],
	alternative: "Puede ser otro plan.",
	humanTest: "Pedir el costo a 90 días",
	limits: "Solo dos notas",
};
test("the prompt includes every note without retrieval and supports large multilingual data", () => {
	const large = {
		promise: "終日",
		notes: Array.from({ length: 2000 }, (_, i) => ({
			id: String(i),
			text: 'Texto "{}" 測試 '.repeat(18),
		})),
	};
	const parsed = parse(bytes(large));
	validate(parsed);
	const prompt = promptFor(parsed);
	assert.ok(prompt.length > 400000);
	assert.ok(prompt.includes(JSON.stringify(large)));
});
test("strict duplicate keys, source identity, text, length, evidence pattern and schema", () => {
	assert.throws(() => parse(Buffer.from(String.raw`{"a":1,"\u0061":2}`)));
	assert.throws(() =>
		validate({ ...input, notes: [input.notes[0], input.notes[0]] }),
	);
	assert.equal(grade(input, bytes(response)).valid, true);
	for (const invalid of [
		{ verdict: "preserved" },
		{ extra: true },
		{ support: [{ id: "a", quote: "se paga una vez!" }] },
		{ counter: [{ id: "a", quote: "El cobro es mensual." }] },
		{ support: [{ id: "new", quote: "se paga una vez." }] },
		{ support: [...response.support, ...response.support] },
		{ counter: response.support },
		{ counter: [{ id: "b", quote: "cobro" }] },
		{ support: "x" },
		{ limits: " " },
	]) {
		const result = grade(input, bytes({ ...response, ...invalid }));
		assert.equal(result.valid, false);
		assert.equal(result.reading, null);
	}
	assert.equal(grade(input, Buffer.from("invalid")).valid, false);
});
test("CLI example, frozen inputs, numbered reports, source tamper detection", () => {
	const root = mkdtempSync(join(tmpdir(), "promise-check-"));
	const file = join(root, "notes.json"),
		dir = join(root, "out");
	const cli = (...args) =>
		execFileSync(process.execPath, [
			fileURLToPath(new URL("../scripts/notebook.mjs", import.meta.url)),
			...args,
		]);
	try {
		cli("example", file);
		validate(parse(readFileSync(file)));
		writeFileSync(file, bytes(input));
		cli("prepare", file, dir);
		assert.throws(() => prepare(file, dir));
		assert.equal(
			readFileSync(join(dir, "prompt.txt"), "utf8"),
			promptFor(input),
		);
		writeFileSync(join(dir, "response.json"), bytes(response));
		cli("verify", dir);
		assert.equal(parse(readFileSync(join(dir, "report.json"))).valid, true);
		assert.equal(verify(dir).suffix, "-2");
		writeFileSync(join(dir, "prompt.txt"), "tampered");
		assert.throws(() => verify(dir));
	} finally {
		for (const name of readdirSync(dir)) unlinkSync(join(dir, name));
		rmdirSync(dir);
		unlinkSync(file);
		rmdirSync(root);
	}
});
