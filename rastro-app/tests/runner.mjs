import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
	mkdtempSync,
	readFileSync,
	readdirSync,
	unlinkSync,
	rmdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { extract, main } from "../scripts/savant.mjs";

test("offline prompts reproduce the seven recorded input hashes without sending", {
	timeout: 60000,
}, async () => {
	const temp = mkdtempSync(join(tmpdir(), "rastro-preview-"));
	const dir = join(temp, "case");
	const hashes = {
		blind: "9f2b70993a5f3ccc55402cfeeb9792f38101313aa25da9cb082dfe81796b0473",
		compact: "2fa37c3113b952ee03339c067cb4b9aa2587cfdbed45efb173565270b3cc8914",
		audit: "c1a7f940600f90432d9878f219f5ad04813fc2da263ccd3667a797d9d28654bb",
		retrieval:
			"c6f6fcf9ae992d2ca942d31fb0960d1ba92ce975adda093c7e9b44877e1c0c24",
		full: "00a29bc6ada9b001c02c21a82e72cd3f8467ae3cdd494d162f619c44ef3f0c7a",
		short: "476bf4602e31ecc6e7001a202ac7fada768094697e7a7e53707ced1aef73b0d6",
		expanded:
			"e98defe766d3e0343584030f75ce90d095c2e513e2ac8b23228dc1103052f22a",
	};
	try {
		await assert.rejects(main(["all", dir, "--send=false"]));
		await main(["all", dir]);
		const manifest = JSON.parse(
			readFileSync(join(dir, "manifest.json"), "utf8"),
		);
		assert.equal(manifest.sendRequested, false);
		assert.equal(manifest.prompts.length, 7);
		for (const p of manifest.prompts) {
			const file = readFileSync(join(dir, `${p.name}.txt`));
			assert.equal(
				createHash("sha256").update(file).digest("hex"),
				hashes[p.name],
			);
			assert.equal(p.sha256_stdin, hashes[p.name]);
			assert.equal(p.bytes, file.length);
		}
		assert.equal(
			readdirSync(dir).some((f) => f.endsWith("receipt.json")),
			false,
		);
		await assert.rejects(main(["mesa", dir]), { code: "EEXIST" });
	} finally {
		for (const f of readdirSync(dir)) unlinkSync(join(dir, f));
		rmdirSync(dir);
		rmdirSync(temp);
	}
});

test("only the single completed text event and safe numeric counters survive", () => {
	const raw = [
		{ type: "step_start", sessionID: "private-value" },
		{ type: "text", part: { text: "{}" } },
		{
			type: "step_finish",
			part: {
				reason: "stop",
				cost: 0.1,
				tokens: { input: 123, extra: "private-value" },
			},
		},
	]
		.map((e) => JSON.stringify(e))
		.join("\n");
	const result = extract(raw);
	assert.equal(result.text, "{}");
	assert.equal(result.info.tokens.input, 123);
	assert.equal(JSON.stringify(result.info).includes("private-value"), false);
	assert.throws(() => extract(raw.replace("stop", "length")));
	assert.throws(() => extract(raw.replace("text", "tool_use")));
	assert.throws(() => extract(`${raw}\n{}`));
});
