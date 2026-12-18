import assert from "node:assert/strict";
import test from "node:test";
import {
	columns,
	completeDraft,
	csvFor,
	csvSegments,
	dailyPlan,
	distribute,
	fresh,
} from "../web/campaign-form.js";
import { market, targetSummary } from "../web/target.js";
import { campaignPlan } from "../src/campaign/standard.ts";

const row = {
	id: "fest",
	name: 'Taller "Sol", norte',
	description: 'Grupo de "prueba", en línea',
	weight: 100,
	fit: 70,
	minAge: 18,
	maxAge: 70,
	interests: ["edición", "lectura"],
	openness: 50,
	income: 12500,
	margin: 4,
};
const starter = () =>
	completeDraft({
		...fresh("2026-12-14"),
		brief: "Una clase de fotografía. Practica en casa.",
	});
test("el arranque desde el resumen respeta la primera oración, los textos existentes y Unicode", () => {
	const c = starter();
	assert.equal(c.promise, "Una clase de fotografía.");
	assert.equal(c.headlines.A, c.promise);
	assert.notEqual(c.headlines.A, c.headlines.B);
	assert.equal(campaignPlan(c).campaign.population, 1000);
	assert.throws(() => completeDraft(fresh("2026-12-14")));
	const custom = completeDraft({
		...fresh(c.start),
		brief: "🌿".repeat(200),
		headlines: { A: "A", B: "B" },
	});
	assert.equal([...custom.name].length, 36);
	assert.equal([...custom.promise].length, 145);
	assert.deepEqual(custom.headlines, { A: "A", B: "B" });
});
test("CSV con BOM, comillas dobles, coma interna y solo una fila conserva la cohorte", () => {
	const csv = csvFor([row]);
	assert.ok(csv.includes('""Sol""'));
	const segments = csvSegments(csv);
	assert.deepEqual(segments[0], row);
	assert.deepEqual(
		segments.map((s) => s.weight),
		[100, 0, 0],
	);
	const c = campaignPlan({ ...starter(), mode: "manual", segments }).campaign;
	assert.deepEqual(
		c.segments.map((s) => s.direct),
		[600, 0, 0],
	);
	const semicolon = `${columns.join(";")}\n"Uno; dos";Texto;100;40;18;35;arte|cine;50;10000;0`;
	assert.equal(csvSegments(semicolon)[0].name, "Uno; dos");
});
test("CSV rechaza cabeceras y filas incompletas, exceso de filas, decimales y comillas rotas", () => {
	const header = columns.join(",");
	const line = "Sol,Grupo,100,70,18,60,arte,50,18000,5";
	for (const raw of [
		"",
		header,
		`mal\n${line}`,
		csvFor([row, row, row, row]),
		...[
			line.slice(0, -2),
			line.replace("Grupo", ""),
			line.replace("70", "70.5"),
			line.replace("Sol", '"Sol'),
			line.replace("Sol", '"Sol"x'),
		].map((s) => `${header}\n${s}`),
	])
		assert.throws(() => csvSegments(raw));
	for (const wrong of [
		{ fit: 101 },
		{ minAge: 80 },
		{ weight: 99 },
		{ interests: ["arte", "arte"] },
	]) {
		assert.throws(() =>
			campaignPlan({
				...starter(),
				mode: "manual",
				segments: csvSegments(csvFor([{ ...row, ...wrong }])),
			}),
		);
	}
});
test("reparto local por mayor resto con empates, exclusiones y pesos nulos", () => {
	assert.deepEqual(distribute([1, 1, 1], [true, true, true]), [34, 33, 33]);
	assert.deepEqual(distribute([1, 95, 2], [true, false, true]), [33, 0, 67]);
	assert.deepEqual(distribute([0, 0, 0], [false, true, true]), [0, 50, 50]);
	assert.deepEqual(distribute([99, 0, 0], [false, false, true]), [0, 0, 100]);
	assert.throws(() => distribute([1, 1, 1], [false, false, false]));
});
test("calendario reparte sobrantes y espacia cupos escasos hasta el último día", () => {
	const plan = (days, ...values) =>
		dailyPlan({ days, segments: values.map((direct) => ({ direct })) });
	assert.deepEqual(plan(3, 5, 3), [3, 3, 2]);
	assert.deepEqual(plan(6, 2, 1), [1, 0, 1, 0, 0, 1]);
	assert.deepEqual(plan(4, 1), [1, 0, 0, 0]);
	assert.deepEqual(plan(1, 10), [10]);
	for (let days = 1; days <= 30; days++)
		for (const total of [0, 1, 2, 11, 90, 10000]) {
			const counts = plan(days, total);
			assert.equal(
				counts.reduce((a, b) => a + b, 0),
				total,
			);
			assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
		}
});
function panel() {
	return {
		campaign: { days: 3, priceMXN: 100, segments: [] },
		people: [],
		A: { events: [] },
		B: { events: [] },
	};
}
function member(d, home, available = 100) {
	const id = `person-${d.people.length}`;
	if (!d.campaign.segments.some((x) => x.id === home))
		d.campaign.segments.push({ id: home, name: home });
	d.people.push({
		id,
		home,
		min: {
			age: 25,
			availableMXN: available,
			interests: ["arte", "cine"],
			wealth: "Medio",
			mindset: "Evaluación",
		},
	});
	return (round, ...actions) => {
		for (const action of actions)
			d.A.events.push({
				person: id,
				round,
				action,
				stage: action === "read" ? "headline" : null,
			});
	};
}
test("el corte excluye acciones futuras, silencio y crítica. La elegibilidad requiere lectura, exposición y recursos", () => {
	const d = panel();
	const changing = member(d, "x");
	changing(1, "expose", "read");
	changing(2, "recommend");
	changing(3, "criticize");
	member(d, "x", 99)(1, "expose", "read", "like");
	member(d, "x")(1, "expose", "read", "intent", "dislike");
	member(d, "x")(1, "expose", "read");
	member(d, "x")(1, "expose", "read", "intent");
	member(d, "y")(1, "expose", "read", "defend");
	const at = (day) => market(d, { day, segment: "x" })[0];
	assert.equal(at(1).qualified, 1);
	assert.equal(at(2).qualified, 2);
	assert.equal(at(3).qualified, 1);
	assert.equal(at(3).support, 2);
	assert.equal(at(3).criticism, 2);
	assert.equal(at(3).affordable, 4);
	assert.equal(at(3).reach, 5);
	assert.equal(market(d, { segment: "y" })[0].qualified, 1);
	for (const filter of [
		{ day: 4 },
		{ day: 0 },
		{ day: 1.5 },
		{ arm: "X" },
		{ dimension: "invalid" },
	])
		assert.throws(() => market(d, filter));
});
test("alcance mínimo de 30 y tres casos, empates ordenados por etiqueta, ceros y privacidad del resumen", () => {
	const d = panel();
	for (const [key, n, q] of [
		["Zulu", 30, 3],
		["Alfa", 30, 3],
		["Pocos", 29, 29],
		["Dos", 50, 2],
	]) {
		for (let i = 0; i < n; i++)
			member(d, key)(1, "expose", "read", ...(i < q ? ["like"] : []));
	}
	const rows = market(d);
	assert.deepEqual(
		rows.map((r) => [r.label, r.eligible]),
		[
			["Alfa", true],
			["Zulu", true],
			["Pocos", false],
			["Dos", false],
		],
	);
	assert.equal(rows[0].rate, 10);
	assert.equal(rows[0].rank, 5);
	const summary = targetSummary(d);
	assert.equal(summary.A.segment[0].qualified, 3);
	assert.equal(summary.A.segment[2].rank, 49.15);
	assert.deepEqual(
		summary.A.interest.map((r) => r.population),
		[139, 139],
	);
	assert.equal(summary.A.age[0].label, "25–34");
	assert.ok(
		summary.B.segment.every(
			(r) =>
				r.reach === 0 &&
				r.rate === null &&
				r.rank === 0 &&
				!r.eligible &&
				r.qualified === 0 &&
				r.affordable === 0,
		),
	);
	assert.ok(!JSON.stringify(summary).includes("person-"));
	assert.ok(!JSON.stringify(summary).includes('"members"'));
});

test("la regla favorable no confunde la lectura de otra etapa con la del titular", () => {
	const d = panel();
	const person = member(d, "x");
	person(1, "expose", "read", "defend");
	d.A.events[1].stage = "value";
	member(d, "x")(1, "like");
	member(d, "x")(1, "expose", "read", "like", "recommend");
	const r = market(d)[0];
	assert.equal(r.population, 3);
	assert.equal(r.reach, 2);
	assert.equal(r.attention, 1);
	assert.equal(r.support, 2);
	assert.equal(r.qualified, 1);
	assert.equal(r.rate, 50);
});
