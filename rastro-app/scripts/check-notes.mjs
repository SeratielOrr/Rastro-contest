import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { grade, parse, promptFor, validate } from "../web/notebook-core.js";
import { mix } from "./mix.mjs";

// These hashes pin the collected local receipts. They are not signatures.
const receipts = {
	blind: "2623575d79372264963915b6dfb4c95afef5a3d8c20e69166779d07de5e1ff8a",
	compact: "e0417079c99dd38d101a288b3170c63023fe3950d935765ec7b008de089fa6da",
};
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
function checkOne(name, input, index) {
	validate(input);
	const read = (suffix) =>
		readFileSync(
			new URL(`../evidence/notes/${name}${suffix}`, import.meta.url),
		);
	const raw = read("-receipt.json");
	const receiptSha256 = digest(raw);
	assert.equal(receiptSha256, receipts[name], `Changed receipt for ${name}`);
	const receipt = parse(raw);
	assert.equal(receipt.name, name);
	assert.equal(receipt.exit, 0);
	assert.equal(receipt.finish, "stop");
	assert.equal(receipt.provider, "subq");
	assert.equal(receipt.model, "subq-savant-1.4");
	assert.deepEqual(receipt.parts, ["step_start", "text", "step_finish"]);
	const prompt = read(".txt");
	const response = read("-response.txt");
	const promptSha256 = digest(prompt),
		responseSha256 = digest(response);
	assert.equal(
		promptSha256,
		receipt.sha256_stdin,
		`Prompt hash mismatch for ${name}`,
	);
	assert.equal(
		responseSha256,
		receipt.sha256_stdout_text,
		`Response hash mismatch for ${name}`,
	);
	assert.ok(
		prompt.equals(Buffer.from(promptFor(input))),
		`Prompt cannot be reproduced for ${name}`,
	);
	const result = grade(input, response, {
		version: "promise-notebook-1",
		name,
		receipt,
		receiptSha256,
		inputSha256: digest(`${JSON.stringify(input, null, 2)}\n`),
		promptSha256,
		promptBytes: prompt.length,
		responseSha256,
	});
	// Resolve the hidden source map only after grading the labeled notebook.
	const texts = new Map(input.notes.map((row) => [row.id, row.text]));
	const enrich = ({ id, quote }) => ({
		id,
		quote,
		text: texts.get(id),
		sourceId: index[id],
	});
	return {
		...result,
		support: result.support.map(enrich),
		counter: result.counter.map(enrich),
	};
}
export function checkNotes() {
	const { input, index } = mix();
	const seen = new Set();
	const notes = input.notes.filter(({ text }) => {
		if (seen.has(text)) return false;
		seen.add(text);
		return true;
	});
	return {
		blind: checkOne("blind", input, index),
		compact: checkOne("compact", { ...input, notes }, index),
	};
}
if (import.meta.main) {
	const reports = checkNotes();
	for (const report of Object.values(reports)) {
		const {
			name,
			notes,
			valid,
			verdict,
			exact,
			total,
			errors,
			promptSha256,
			responseSha256,
			receiptSha256,
		} = report;
		console.log(
			JSON.stringify(
				{
					name,
					notes,
					valid,
					verdict,
					exact,
					total,
					errors,
					promptSha256,
					responseSha256,
					receiptSha256,
				},
				null,
				2,
			),
		);
		if (!valid) process.exitCode = 1;
	}
}
