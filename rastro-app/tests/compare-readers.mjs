import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { compareReaders, reviewBundle } from "../scripts/compare-readers.mjs";

const hash = (x) => createHash("sha256").update(x).digest("hex");
const bytes = (x) => Buffer.from(JSON.stringify(x));
const reference = {
	prompt: "Expediente sintético á",
	model: {
		run: "test",
		posts: [
			{
				arm: "A",
				id: "a1",
				day: 1,
				segment: "fest",
				text: "Lectura de prueba A",
			},
			{
				arm: "B",
				id: "b2",
				day: 2,
				segment: "org",
				text: "Lectura de prueba B",
			},
		],
	},
};
const answer = {
	run: "test",
	reading: "Texto del lector",
	counterexample: "Otra lectura",
	humanTest: "Prueba",
	limits: "Simulado",
	citations: reference.model.posts.map(({ text, ...post }) => ({
		...post,
		quote: text,
	})),
};
function fixture(body = answer, metadata = {}) {
	const prompt = Buffer.from(reference.prompt),
		response = bytes(body);
	const receipt = bytes({
		name: "campaign",
		client: "test",
		provider: "local",
		model: "lector-ficticio",
		finish: "stop",
		exit: 0,
		sha256_stdin: hash(prompt),
		sha256_stdout_text: hash(response),
		...metadata,
	});
	return { prompt, response, receipt };
}
test("el archivo de referencia reproduce la campaña. No hay candidatos implícitos", {
	timeout: 90000,
}, () => {
	const { readers, promptSha256 } = compareReaders();
	assert.equal(readers.savant.valid, true, readers.savant.errors.join(" "));
	assert.equal(readers.savant.promptSha256, promptSha256);
	assert.equal(readers.savant.exact, 6);
	assert.equal(readers.savant.total, 6);
	for (const r of [readers.lector1, readers.lector2]) {
		assert.equal(r.status, "pending");
		assert.equal(r.valid, null);
		assert.equal(r.estimatedUSD, null);
		assert.equal(r.exact, null);
	}
});
test("se preservan resumen, uso y ceros explícitos sin inferir datos ausentes", () => {
	const blank = reviewBundle(reference, fixture());
	assert.equal(blank.status, "valid");
	assert.equal(blank.summary, answer.reading);
	assert.equal(blank.estimatedUSD, null);
	assert.equal(blank.durationSeconds, null);
	assert.equal(blank.tokens.input, null);
	const r = reviewBundle(
		reference,
		fixture(answer, {
			estimatedUSD: 0,
			durationSeconds: 0.2,
			tokens: { input: 48, output: 15, reasoning: 0, cache: { read: 0 } },
		}),
	);
	assert.equal(r.estimatedUSD, 0);
	assert.equal(r.durationSeconds, 0.2);
	assert.deepEqual(r.tokens, {
		input: 48,
		output: 15,
		reasoning: 0,
		cache: { read: 0, write: null },
	});
	assert.equal(r.exact, 2);
});
test("prompt alterno aun con recibo coherente, respuesta alterada y ejecución interrumpida se rechazan", () => {
	const p = Buffer.from(`${reference.prompt} `);
	const changed = fixture(answer, { sha256_stdin: hash(p) });
	for (const files of [
		{ ...changed, prompt: p },
		{ ...fixture(), response: bytes({}) },
		fixture(answer, { finish: "length" }),
		fixture(answer, { exit: 1 }),
		{ ...fixture(), receipt: Buffer.from("bad") },
	])
		assert.equal(reviewBundle(reference, files).status, "invalid");
});
test("una cita fabricada o duplicada no puntúa incluso con hashes correctos", () => {
	for (const q of [
		{ ...answer.citations[0], quote: "Otra frase" },
		answer.citations[1],
		null,
	]) {
		const r = reviewBundle(
			reference,
			fixture({ ...answer, citations: [q, answer.citations[1]] }),
		);
		assert.equal(r.valid, false);
		assert.equal(r.exact, 1);
		assert.equal(r.total, 2);
	}
});
