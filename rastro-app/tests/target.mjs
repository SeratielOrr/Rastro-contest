import assert from "node:assert/strict";
import test from "node:test";
import { market, targetSummary } from "../web/target.js";

function min(id, home = "fest", fields = {}) {
	return {
		id,
		home,
		min: {
			code: `MIN-0419-${id}`,
			age: 24,
			wealth: "Medio alto",
			mindset: "Cautela",
			interests: ["música", "lectura"],
			availableMXN: 125,
			...fields,
		},
	};
}

function actions(person, round, ...names) {
	return names.map((action) => ({
		person,
		round,
		action,
		stage: action === "read" ? "headline" : null,
	}));
}

function sample(people, a = [], b = []) {
	return {
		campaign: {
			days: 30,
			priceMXN: 125,
			segments: [
				{ id: "fest", name: "Festivales" },
				{ id: "foto", name: "Fotografía" },
				{ id: "org", name: "Organización" },
			],
		},
		people,
		A: { events: a },
		B: { events: b },
	};
}

test("separación de variantes, cortes diarios y reexposiciones", () => {
	const data = sample(
		[min("uno")],
		[
			...actions("uno", 2, "expose", "read", "like"),
			...actions("uno", 5, "expose", "like", "intent"),
			...actions("uno", 30, "criticize"),
		],
		actions("uno", 3, "expose", "read", "defend"),
	);
	const checkpoint = structuredClone(data);
	const row = (day, arm = "A") => market(data, { day, arm })[0];
	assert.equal(row(1).reach, 0);
	assert.equal(row(1).rate, null);
	assert.equal(row(1).members[0].read, false);
	assert.equal(row(2).qualified, 1);
	assert.equal(row(2, "B").reach, 0);
	assert.equal(row(5).reach, 1);
	assert.equal(row(5).support, 1);
	assert.equal(row(5).qualified, 1);
	assert.equal(row(29).criticism, 0);
	assert.equal(row(30).qualified, 0);
	assert.equal(row(30).rate, 0);
	assert.equal(row(30, "B").qualified, 1);
	assert.deepEqual(row(30), market(data)[0]);
	assert.equal(row(2).members[0].intent, false);
	assert.deepEqual(data, checkpoint);
});

test("solvencia, lectura, apoyo e intención tienen denominadores y condiciones independientes", () => {
	const data = sample(
		[
			min("saldo"),
			min("falta", "fest", { availableMXN: 124.99 }),
			min("sinContacto"),
			min("etapa"),
			min("intencion"),
			min("apoyo"),
			min("ambivalente"),
		],
		[
			...actions("saldo", 1, "expose", "read", "share"),
			...actions("falta", 1, "expose", "read", "recommend"),
			...actions("etapa", 1, "expose", "like"),
			{ person: "etapa", round: 1, action: "read", stage: "value" },
			...actions("intencion", 1, "expose", "read", "intent"),
			...actions("apoyo", 1, "expose", "read", "recommend"),
			...actions("ambivalente", 1, "expose", "read", "intent", "dislike"),
		],
	);
	const [{ members, ...row }] = market(data);
	assert.deepEqual(row, {
		label: "Festivales",
		population: 7,
		reach: 6,
		affordable: 5,
		attention: 5,
		support: 3,
		intent: 2,
		criticism: 1,
		qualified: 2,
		rate: 200 / 6,
		rank: 200 / 36,
		eligible: false,
	});
	assert.deepEqual(
		members.filter((m) => m.qualified).map((m) => m.person.min.code),
		["MIN-0419-intencion", "MIN-0419-apoyo"],
	);
	assert.equal(members.find((m) => m.person.id === "sinContacto").canPay, true);
	data.campaign.priceMXN = 124.99;
	assert.equal(market(data)[0].qualified, 3);
});

test("las edades límite pertenecen a un solo intervalo y se cruzan con mentalidad y nivel económico", () => {
	const ages = [18, 24, 25, 34, 35, 44, 45, 54, 55, 64, 65, 90];
	const data = sample(ages.map((age) => min(String(age), "org", { age })));
	const labels = ["18–24", "25–34", "35–44", "45–54", "55–64", "65–90"];
	for (const dimension of ["age", "profile"]) {
		const rows = market(data, { dimension });
		assert.equal(rows.length, labels.length);
		rows.forEach((r, i) => {
			const label =
				dimension === "age" ? labels[i] : `${labels[i]} · Cautela · Medio alto`;
			assert.equal(r.label, label);
			assert.deepEqual(
				r.members.map((m) => m.person.min.age),
				ages.slice(i * 2, i * 2 + 2),
			);
		});
	}
});

test("los gustos se superponen sin duplicar Mins por acentos, grafía o mayúsculas entre segmentos", () => {
	const data = sample(
		[
			min("uno", "foto", { interests: ["Música", "lectura"] }),
			min("dos", "org", { interests: ["musica", "MÚSICA", "viajes"] }),
		],
		actions("dos", 1, "expose", "read", "like"),
	);
	const rows = market(data, { dimension: "interest" });
	assert.equal(rows.length, 3);
	const music = rows.find((r) => r.label === "Música");
	assert.deepEqual(
		music.members.map((m) => m.person.id),
		["uno", "dos"],
	);
	assert.equal(music.qualified, 1);
	assert.equal(
		rows.reduce((n, r) => n + r.population, 0),
		4,
	);
	const inside = market(data, { dimension: "interest", segment: "foto" });
	assert.deepEqual(
		inside.map((r) => r.label),
		["Música", "lectura"],
	);
	assert.ok(inside.every((r) => r.population === 1 && !r.reach));
	assert.deepEqual(market(data, { segment: "fest" }), []);
});

function cohorts(shapes) {
	const people = [];
	const events = [];
	for (const [home, size, favorable] of shapes) {
		for (let i = 0; i < size; i++) {
			const id = home + i;
			people.push(min(id, home));
			events.push(
				...actions(id, 1, "expose", "read", i < favorable ? "like" : "ask"),
			);
		}
	}
	return sample(people, events);
}

test("se exigen a la vez 30 alcanzados y 3 respuestas favorables", () => {
	const data = cohorts([
		["fest", 29, 29],
		["foto", 30, 2],
		["org", 30, 3],
	]);
	// Un Min sin exposición sube la población a 30 pero no la muestra.
	data.people.push(min("sinContacto"));
	const [candidate, small, few] = market(data);
	assert.deepEqual(
		[candidate.label, candidate.eligible, candidate.rate, candidate.rank],
		["Organización", true, 10, 5],
	);
	assert.equal(small.rate, 100);
	assert.equal(small.eligible, false);
	assert.equal(few.eligible, false);
	assert.ok(market(data, { arm: "B" }).every((r) => !r.eligible));
});

test("el índice ajustado puede invertir la tasa bruta y el empate se resuelve de forma estable", () => {
	const data = cohorts([
		["foto", 30, 6],
		["org", 90, 15],
		["fest", 30, 6],
	]);
	const rows = market(data);
	assert.ok(rows[0].rate < rows[1].rate);
	assert.ok(rows[0].rank > rows[1].rank);
	assert.deepEqual(
		rows.map((r) => r.label),
		["Organización", "Festivales", "Fotografía"],
	);
	const tie = market(
		cohorts([
			["fest", 30, 6],
			["org", 90, 12],
		]),
	);
	assert.equal(tie[0].rank, tie[1].rank);
	assert.equal(tie[0].reach, 90);
});

test("el resumen final conserva ambas variantes y las seis dimensiones sin exponer fichas", () => {
	const data = sample(
		[
			min("uno"),
			min("dos", "org", { wealth: "Bajo", mindset: "Evaluación" }),
			min("tres"),
		],
		actions("uno", 30, "expose", "read", "recommend"),
		actions("dos", 1, "expose", "read", "criticize"),
	);
	const result = targetSummary(data);
	assert.equal(result.A.wealth[0].label, "Medio alto");
	assert.equal(result.B.mindset[0].label, "Evaluación");
	assert.equal(result.A.segment[0].rank, 3.23);
	assert.equal(result.B.segment[1].rate, null);
	for (const arm of ["A", "B"]) {
		for (const dimension of [
			"age",
			"segment",
			"wealth",
			"mindset",
			"interest",
			"profile",
		]) {
			const rows = market(data, { arm, dimension, day: 30 });
			const summary = result[arm][dimension];
			assert.equal(summary.length, rows.length);
			rows.forEach((row, index) => {
				const { members, ...expected } = row;
				assert.equal(members.length, row.population);
				expected.rank = +row.rank.toFixed(2);
				expected.rate = row.rate === null ? null : +row.rate.toFixed(2);
				assert.deepEqual(summary[index], expected);
			});
		}
	}
	assert.doesNotMatch(JSON.stringify(result), /MIN-0419|availableMXN|members/);
});

test("rechaza variantes, fechas y dimensiones inválidas", () => {
	const data = sample([min("uno")]);
	for (const filter of [
		{ arm: "C" },
		{ day: 0 },
		{ day: 31 },
		{ day: 2.5 },
		{ day: "1" },
		{ dimension: "income" },
	])
		assert.throws(() => market(data, filter), /Filtro/);
});
