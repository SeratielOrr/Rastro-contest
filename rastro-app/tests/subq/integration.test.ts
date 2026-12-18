import { test, expect } from "vitest";
import { fixture } from "../../src/contracts/verify.ts";
import { cascades } from "../../src/metrics/cascades.ts";
import { checkReading } from "../../src/critique/check.ts";
import { chooseVoices } from "../../src/scheduler/voices.ts";
import { scenario, runPair } from "../../src/runs/compare.ts";

const events = fixture("mesa/eventos-A");
const both = events.concat(fixture("mesa/eventos-B"));
const report = fixture("mesa/lectura");
const allowed = ["ae10", "ae13", "ae18", "be10", "be13", "be18"];
const facts = ["f1", "f2", "f3"];

test("los mensajes de la mesa forman una sola cadena con tres entregas", () => {
	expect(cascades(events)).toEqual({
		roots: 1,
		maxDepth: 3,
		socialImpressions: 3,
		trees: [
			{
				root: "ae10",
				messages: 3,
				depth: 3,
				impressions: 3,
				recipients: 2,
				crossRecipients: 2,
			},
		],
	});
	expect(cascades([])).toMatchObject({ roots: 0, maxDepth: 0 });
});
test("la difusión rechaza mundos mezclados, entregas cruzadas y padres aún no emitidos", () => {
	expect(() => cascades(both)).toThrow();
	const mutate = (patch: object) =>
		cascades(
			events.map((e: { id: string }) =>
				e.id === "ae11" ? { ...e, ...patch } : e,
			),
		);
	expect(() => mutate({ parent: "ae13" })).toThrow();
	expect(() => mutate({ parent: "ae05" })).toThrow();
	expect(() => mutate({ thread: "hb" })).toThrow();
	expect(() => mutate({ round: 1 })).toThrow();
	expect(() => mutate({ seq: NaN })).toThrow();
});
test("la lectura admite evidencia comprobable o una abstención limpia", () => {
	expect(() => checkReading(report, both, facts, allowed)).not.toThrow();
	expect(() =>
		checkReading(
			{ verdict: "insufficient", findings: [] },
			both,
			facts,
			allowed,
		),
	).not.toThrow();
	expect(() =>
		checkReading({ verdict: "evidence", findings: [] }, both, facts, allowed),
	).toThrow();
	expect(() =>
		checkReading({ ...report, verdict: "insufficient" }, both, facts, allowed),
	).toThrow();
	expect(() =>
		checkReading({ verdict: "otra", findings: [] }, both, facts, allowed),
	).toThrow();
});
test("una lectura corta no puede citar un evento oculto o privado", () => {
	expect(() =>
		checkReading(
			report,
			both,
			facts,
			allowed.filter((id) => id !== "ae13"),
		),
	).toThrow();
	const change = (patch: object) =>
		checkReading(
			{ ...report, findings: [{ ...report.findings[0], ...patch }] },
			both,
			facts,
			[...allowed, "ae20"],
		);
	expect(() => change({ counterevidence: ["ae20"] })).toThrow();
	expect(() => change({ counterevidence: ["be18"] })).toThrow();
	expect(() => change({ path: ["ae10", "ae18"] })).toThrow();
	expect(() => change({ fact_id: "f8" })).toThrow();
});
const candidates = [
	["a", "comment"],
	["a", "ask"],
	["b", "reply"],
	["b", "ignore"],
	["c", "comment"],
].map(([community, action], seq) => ({
	id: `v${seq}`,
	seq: seq + 1,
	round: 1,
	arm: "A",
	community: community ?? "",
	action: action ?? "",
}));
test("voces elegibles por comunidad, prioridad y rotación, sin depender del orden", () => {
	expect(chooseVoices([...candidates].reverse())).toEqual([
		"v1",
		"v2",
		"v4",
		"v0",
	]);
	expect(
		chooseVoices(
			candidates.map((x) => ({ ...x, round: 2 })),
			2,
		),
	).toEqual(["v2", "v4"]);
	expect(chooseVoices(candidates, 0)).toEqual([]);
	expect(() => chooseVoices(candidates, 13)).toThrow();
	expect(() => chooseVoices([...candidates, ...candidates], 0)).toThrow();
	expect(() =>
		chooseVoices(candidates.map((x, i) => ({ ...x, arm: i % 2 ? "A" : "B" }))),
	).toThrow();
});
test("una cola de diez mil mensajes produce como máximo doce IDs", () => {
	const many = Array.from({ length: 10000 }, (_, i) => ({
		id: `m${i}`,
		round: 5,
		arm: "A",
		community: `g${i % 3}`,
		action: "ask",
		seq: i + 1,
	}));
	expect(new Set(chooseVoices(many)).size).toBe(12);
});
test("el motor integra la selección y las rutas sin llamadas", () => {
	const pair = runPair(scenario(), 911);
	for (const log of [pair.A, pair.B]) {
		expect(log.diffusion.socialImpressions).toBe(
			log.metrics.impressions - log.metrics.initial,
		);
		expect(
			log.voices.every((v) => v.selected.length === Math.min(12, v.eligible)),
		).toBe(true);
		expect(log.voices.reduce((n, v) => n + v.eligible, 0)).toBe(
			log.metrics.public_messages,
		);
	}
});
