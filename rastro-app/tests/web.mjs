import { threadFor, guidedTitle } from "../web/thread.js";
import assert from "node:assert/strict";
import test from "node:test";
import { manual, simulate } from "../src/server/data.ts";
import { summarize } from "../src/metrics/funnel.ts";
import { pulse } from "../web/pulse.js";
import { differences } from "../web/contrast.js";
import { evidenceSheet } from "../web/proof.js";
import { readFileSync } from "node:fs";
const summaryMap = {
	unique: "unique_exposed",
	initial: "initial",
	social: "first_social",
	impressions: "impressions",
	attended: "attended_first",
	silent: "never_public",
	authors: "distinct_public_authors",
	messages: "public_messages",
	value: "initial_value_reads",
	reviews: "shifts",
};
for (const d of [manual(), simulate()]) {
	for (const arm of ["A", "B"]) {
		test(`${d.mode} ${arm} · HUD reproduces the engine after each round`, () => {
			for (const r of [1, 2, 3, 4]) {
				const viewed = d[arm].events.filter((e) => e.round <= r);
				const m = summarize(viewed, d.people.length);
				const actual = pulse(d[arm].events, r);
				assert.deepEqual(actual, pulse(viewed, r));
				for (const [k, key] of Object.entries(summaryMap))
					assert.equal(actual[k], m[key], `${k} in ${r}`);
			}
		});
	}
	test(`${d.mode} · A/A and reversal`, () => {
		for (const r of [1, 2, 3, 4]) {
			const { A, B } = d;
			assert.deepEqual(differences(A.events, A.events, r), []);
			const changes = differences(A.events, B.events, r);
			const reverse = differences(B.events, A.events, r);
			assert.deepEqual(
				reverse,
				changes.map((x) => ({ ...x, left: x.right, right: x.left })),
			);
			assert.equal(new Set(changes.map((x) => x.person)).size, changes.length);
			assert.equal(
				changes.every((x) => x.firstRound <= r),
				true,
			);
			if (r === 4)
				assert.ok(
					changes.some((x) => x.person === (d.mode === "mesa" ? "p3" : "p071")),
				);
		}
	});
}
test("Every source links to the correct arm. Report text is escaped.", () => {
	const data = JSON.parse(
		readFileSync(new URL("../web/evidence.json", import.meta.url)),
	);
	data.audit.analysis.lectura = "<img onerror=bad />";
	const html = evidenceSheet(data);
	assert.ok(!html.includes("<img onerror="));
	for (const c of data.audit.chains)
		for (const link of c.links) {
			assert.ok(html.includes(`data-audit="${c.arm}/${link.id}"`));
		}
	assert.equal((html.match(/data-citation=/g) || []).length, 6);
});

test("A silent bystander never inherits the next person's thread", () => {
	const d = manual();
	const all = d.A.events;
	const rows = all.filter((e) => e.text);
	assert.deepEqual(threadFor(all, rows, "p2", "ae10"), {
		focus: null,
		thread: [],
	});
	assert.equal(threadFor(all, rows, "p3", "ae18").focus, "ae18");
	assert.equal(threadFor(all, rows, "p1", "ae10").thread.length, 3);
});
test("Interaction labels follow the selected source and latest private action", () => {
	const d = manual();
	const teo = d.people[0],
		lia = d.people[2];
	assert.equal(guidedTitle(teo, d.A.events, "ae10"), "Teo comenta");
	assert.equal(guidedTitle(lia, d.A.events, "ae18"), "Lía cambia de postura");
	assert.equal(guidedTitle(lia, d.B.events, "be18"), "Lía observa");
});
