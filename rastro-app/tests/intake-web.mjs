import assert from "node:assert/strict";
import test from "node:test";
import { fitMessage, lineLink, modeLabel, verifiedLine } from "../web/views/project.js";

test("the project room states fit, mode and the verified count in plain words", () => {
	const load = { fits: true, tokens_estimate: 255310, reader: { model: "subq-savant-1.4", contextTokens: 4000000 }, plan: { left_out: [] } };
	assert.match(fitMessage(load), /fits in one request to subq-savant-1\.4/);
	const small = { ...load, fits: false, reader: { model: "x", contextTokens: 128000 }, plan: { left_out: ["prd.md", "faq.md lines 200-993"] } };
	assert.match(fitMessage(small), /larger than the reader's context \(128,000\).*prd\.md, faq\.md lines 200-993/);
	const p = { verification: { verified: 73, dropped: [{}, {}] }, reader: { mode: "live", model: "subq-savant-1.4", read: "full" } };
	assert.equal(verifiedLine(p), "73 quotes verified, 2 dropped");
	assert.equal(modeLabel(p), "Live read · subq-savant-1.4 · whole project in one request");
	assert.equal(modeLabel({ reader: { mode: "manual" } }), "Manual form · no model");
	assert.match(modeLabel({ reader: { mode: "replay", model: "m", read: "sampled" } }), /Replay.*sampled read/);
	assert.equal(lineLink({ file: "faq.md", line: 696 }), "faq.md:696");
	assert.equal(lineLink(null), "");
});