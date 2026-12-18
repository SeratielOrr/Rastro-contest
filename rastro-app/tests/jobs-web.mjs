// T13 · Simulate panel: pure helpers (no browser). node --test tests/jobs-web.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateLine, healthRows, jobRequest, MODES, panelHTML, progressLine } from "../web/views/simulate-panel.js";

const est = { mode: "quick", mode_label: "Quick: 300 Mins", mins: 300, calls: { to_make: 1000, cached: 0, health: 100, total: 1000 }, hit_rate: 0, minutes_estimate: 3, cost: { usd: null, usd_if_savant_input_price: 0.11 } };

test("labels every mode, estimates before the start, and shows progress, cap and health", () => {
	assert.deepEqual(MODES.map((m) => m.id), ["replay", "formula", "quick", "full"]);
	assert.match(MODES[1].help, /No model: intention from rules only/);
	assert.match(estimateLine(est), /1,000 new model calls .* 100 are health checks\)\. About 3 min; cost unknown/);
	assert.equal(estimateLine({ mode: "replay" }), "Replay: a bundled run, no model, no calls.");
	// Estimación fallida: el mensaje del servidor, nunca «NaN% hit rate».
	assert.equal(estimateLine({ mode: "quick", mode_label: "Missing mins/corridas-1.1c data", calls: {} }), "Missing mins/corridas-1.1c data");
	assert.ok(!estimateLine({ mode: "quick", mode_label: "HTTP 400", calls: {} }).includes("NaN"));
	const job = { id: "job-x", state: "running", stage: "calls", calls: { done: 250, total: 1000, cap: 1000 }, elapsed_s: 40, estimate_s: 130 };
	assert.equal(progressLine(job), "Running · Asking the decider · calls 250 of 1,000 (cap 1,000) · 40 s elapsed, about 3 min left");
	assert.equal(progressLine({ ...job, state: "stopped_cap" }).split(" · ")[0], "Stopped at the call cap");
	const h = healthRows({ price_never_lowers: { status: "fail", detail: "drops for 3" }, money_lock: { status: "pass" } });
	assert.equal(h[0].name, "A 10% lower price never lowers intention (each Min)");
	const html = panelHTML({ mode: "quick", estimate: est, job: { ...job, state: "stopped_cap", health: { price_never_lowers: { status: "fail", detail: "<x>" } } } });
	assert.match(html, /id="sim-resume" type="button">/);
	assert.match(html, /id="sim-cancel" type="button" hidden/);
	assert.match(html, /sim-h-fail/);
	assert.ok(!html.includes("<x>"));
	assert.match(panelHTML({ mode: "quick", job: { ...job, report_url: "/report?run=a" } }), /id="sim-start" type="button" disabled/);
	const noted = panelHTML({ mode: "quick", job: { ...job, state: "done", notes: ["A few Mins answer a little lower <re-ask>."], health: { price_mean_not_lower: { status: "pass" } } } });
	assert.match(noted, /sim-note-health">A few Mins answer a little lower &lt;re-ask&gt;\.</);
	assert.match(noted, /does not lower mean intention \(new\)/);
	assert.ok(!/[áéíóñ¿¡]/.test(panelHTML({ mode: "full", estimate: est })), "user-facing text is English");
});

test("every non-replay request sends the chosen size (formula used to run 10,000 Mins)", () => {
	assert.equal(jobRequest({ mode: "formula", size: 300 }).size, 300);
	assert.equal(jobRequest({ mode: "quick", size: 300 }).size, 300);
	assert.equal(jobRequest({ mode: "full", size: 10000 }).size, 10000);
	assert.equal(jobRequest({ mode: "formula", size: 300, cap: 50 }).cap, undefined, "formula has no call cap");
	assert.equal(jobRequest({ mode: "quick", size: 300, cap: 50 }).cap, 50);
	assert.equal(jobRequest({ mode: "replay", size: 300 }).size, undefined);
	assert.equal(jobRequest({ mode: "replay" }).replay, "bolsillo-a-1.1c");
	assert.deepEqual(jobRequest({ mode: "formula", size: 300 }).proposal, { example: "bolsillo" });
});
