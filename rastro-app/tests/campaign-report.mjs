import test from "node:test";
import assert from "node:assert/strict";
import {
	placeTable,
	reweight,
	reweightTable,
	compareRuns,
	compareTable,
	roleTable,
	rolesCompareTable,
	roleName,
	COUNTRY_MIX_2024,
	campaignSummary,
	campaignPanel,
	campaignPrompt,
	campaignTemplate,
	checkCampaign,
} from "../web/campaign-report.js";
const c = {
	days: 3,
	population: 10,
	budgetMXN: 200,
	priceMXN: 38,
	segments: [
		{ id: "s", name: "Uno", count: 1 },
		{ id: "b", name: "Dos", count: 9 },
		{ id: "c", name: "Fuera", count: 0 },
	],
	headlines: { A: "<img src=x>", B: "B" },
	weights: { reach: 50, attention: 25, engagement: 20, intent: 5 },
	signals: {
		A: { clarity: 70, proof: 30, pressure: 20 },
		B: { clarity: 80, proof: 40, pressure: 10 },
	},
};
function e(action, round, person = "p", community = "s", extras = {}) {
	return { action, round, person, community, ...extras };
}
const events = [
	e("expose", 3),
	e("expose", 1),
	e("expose", 1, "q", "b"),
	e("expose", 2, "r", "b"),
	e("read", 1, "p", "s", { stage: "headline" }),
	e("read", 1, "q", "b", { stage: "value" }),
	e("like", 1),
	e("dislike", 2),
	e("shift", 1, "q", "b"),
	e("intent", 3),
	e("criticize", 2, "p", "s", { id: "a2", text: "<img src=x>" }),
	e("defend", 3, "p", "s", { id: "a3", text: "Otra opinión." }),
];
const alt = [
	e("expose", 1),
	e("comment", 1, "p", "s", { id: "b1", text: "¿Cuándo?" }),
];
function summary(A = events, B = alt, campaign = c) {
	return campaignSummary({
		run: "R-419",
		campaign,
		A: { events: A },
		B: { events: B },
	});
}
test("daily counts deduplicate, allow opposed reactions and use actual segment populations", () => {
	const m = summary();
	assert.deepEqual(m.all.A[0], {
		day: 1,
		reach: 2,
		attention: 1,
		engagement: 1,
		intent: 0,
		posts: 0,
		score: 14.5,
		support: 1,
		criticism: 0,
		silent: 1,
	});
	assert.deepEqual(m.all.A[2], {
		day: 3,
		reach: 3,
		attention: 1,
		engagement: 1,
		intent: 1,
		posts: 2,
		score: 20,
		support: 1,
		criticism: 1,
		silent: 2,
	});
	assert.equal(m.segments.length, 2);
	assert.equal(m.segments[0].A[2].score, 100);
	assert.equal(m.segments[1].A[2].silent, 2);
	assert.deepEqual(m.all.A, summary(events, events).all.B);
	assert.deepEqual(m.all.A, summary(alt, events).all.B);
});
test("costs appear only for final global results and links are escaped", () => {
	const m = summary();
	const html = campaignPanel(m, 3);
	assert.ok(html.includes("$66.67") && html.includes("$200.00"));
	assert.ok(
		html.includes('data-cr-post="a2"') && html.includes('data-cr-side="B"'),
	);
	assert.ok(!html.includes("<img") && !html.includes("Infinity"));
	assert.ok(!campaignPanel(m, 3, 1).includes("cr-cost"));
	assert.ok(!campaignPanel(m, 1).includes("cr-cost"));
	assert.ok(
		!campaignPanel(summary([], [], { ...c, budgetMXN: 0 }), 3).includes(
			"cr-cost",
		),
	);
	assert.ok(
		!campaignPanel(summary([], [], { ...c, days: 1 }), 1).match(/NaN|Infinity/),
	);
});
test("entire public file, exact quotes and required counterevidence", () => {
	const m = summary(),
		prompt = campaignPrompt(m);
	assert.ok(prompt.includes(JSON.stringify(m)));
	assert.equal(m.posts.length, 3);
	const answer = {
		...campaignTemplate(m),
		reading: "Lectura",
		counterexample: "Otra hipótesis",
		humanTest: "Sesión",
		limits: "Simulación",
		citations: m.posts.map(({ arm, id, day, segment, text }) => ({
			arm,
			id,
			day,
			segment,
			quote: text,
		})),
	};
	const check = (response) => checkCampaign(m, JSON.stringify(response));
	assert.deepEqual(check(answer), answer);
	assert.throws(() => checkCampaign(m, '{"run":"R-419","run":"R-419"}'));
	for (const patch of [
		{ arm: "B" },
		{ id: "z" },
		{ quote: "<img" },
		{ day: 3 },
		{ segment: "b" },
		{ extra: 5 },
	]) {
		assert.throws(() =>
			check({
				...answer,
				citations: [{ ...answer.citations[0], ...patch }, answer.citations[2]],
			}),
		);
	}
	for (const patch of [
		{ run: "r" },
		{ counterexample: " " },
		{ citations: [answer.citations[0]] },
		{ citations: [...answer.citations, answer.citations[0]] },
	])
		assert.throws(() => check({ ...answer, ...patch }));
	assert.equal(
		checkCampaign(summary([], []), JSON.stringify({ ...answer, citations: [] }))
			.citations.length,
		0,
	);
});

test("tabla por lugar: solo con byPlace, en orden fijo y con el recorte por internet", () => {
	assert.equal(placeTable({}), "");
	const fila = (population, online, reached, intent, priceBlocked) => ({ population, online, reached, intent, priceBlocked, priceBlockedReached: 0 });
	const html = placeTable({
		byPlace: { A: { rural: fila(200, 130, 100, 4, 80), cdmx: fila(100, 90, 70, 6, 20) }, B: { rural: fila(200, 130, 110, 5, 80), cdmx: fila(100, 90, 75, 7, 20) } },
		offlineSkipped: { total: 35, bySegment: { fest: 35 } },
	});
	assert.ok(html.indexOf("Ciudad de México") < html.indexOf("Rural"));
	assert.match(html, /40\.0%/); // rural: 80 de 200 sin alcance para el precio
	assert.match(html, /65\.0% con internet/);
	assert.match(html, /35 entregas directas no se hicieron/);
	assert.doesNotMatch(html, /Ciudad chica/);
});

const fila = (population, reached, intent, priceBlocked) => ({ population, online: population, reached, intent, priceBlocked, priceBlockedReached: 0 });
const lugares = (rows) => Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, fila(...v)]));

test("reweight: tasas por lugar × mezcla del país", () => {
	const A = lugares({ cdmx: [100, 80, 10, 20], ciudad_grande: [100, 60, 20, 30], ciudad_chica: [100, 40, 30, 40], rural: [100, 20, 40, 50] });
	const r = reweight({ A, B: A });
	const w = COUNTRY_MIX_2024;
	const esperado = (0.8 * w.cdmx + 0.6 * w.ciudad_grande + 0.4 * w.ciudad_chica + 0.2 * w.rural) / 100;
	assert.ok(Math.abs(r.A.reached.country - 100 * esperado) < 1e-9);
	assert.equal(r.A.reached.mine, 50);
	assert.ok(r.A.reached.diff !== null && r.A.reached.diff > 0);
	assert.deepEqual(r.missing, []);
	assert.equal(r.sameMix, false);
	// misma mezcla que el país: no hay nada que reponderar
	const pais = lugares({ cdmx: [819, 1, 1, 1], ciudad_grande: [4284, 1, 1, 1], ciudad_chica: [2915, 1, 1, 1], rural: [1982, 1, 1, 1] });
	assert.equal(reweight({ A: pais, B: pais }).sameMix, true);
	assert.equal(reweightTable({ byPlace: { A: pais, B: pais } }), "");
	assert.equal(reweight(undefined), null);
	assert.equal(reweightTable({}), "");
});
test("reweight: sin Mins en un lugar el total del país es «sin datos» y se avisa", () => {
	const A = lugares({ rural: [200, 100, 20, 80] });
	const r = reweight({ A, B: A });
	assert.deepEqual(r.missing, ["cdmx", "ciudad_grande", "ciudad_chica"]);
	assert.equal(r.A.intent.country, null);
	assert.equal(r.A.intent.mine, 10);
	assert.equal(r.A.intent.diff, null);
	const html = reweightTable({ byPlace: { A, B: A } });
	assert.match(html, /Con tu mezcla/);
	assert.match(html, /Si la población fuera como el país/);
	assert.match(html, /sin datos/);
	assert.match(html, /No se puede estimar el total del país/);
	assert.match(html, /Ciudad de México/);
	assert.doesNotMatch(html, /NaN|Infinity|undefined/);
	// con una mezcla completa, sin aviso
	const B = lugares({ cdmx: [50, 5, 1, 1], ciudad_grande: [50, 5, 1, 1], ciudad_chica: [100, 5, 1, 1], rural: [200, 20, 2, 2] });
	assert.doesNotMatch(reweightTable({ byPlace: { A: B, B } }), /No se puede estimar/);
});
test("reweight: brazos A y B por separado cuando difieren", () => {
	const A = lugares({ cdmx: [100, 50, 10, 0], ciudad_grande: [100, 50, 10, 0], ciudad_chica: [100, 50, 10, 0], rural: [400, 100, 10, 0] });
	const B = lugares({ cdmx: [100, 60, 20, 0], ciudad_grande: [100, 60, 20, 0], ciudad_chica: [100, 60, 20, 0], rural: [400, 160, 20, 0] });
	const html = reweightTable({ byPlace: { A, B } });
	assert.match(html, /Intención · A/);
	assert.match(html, /Intención · B/);
	assert.match(html, /Alcance · B/);
});

function resumen(seedReach, intentos, score, byPlace) {
	const dias = 2;
	const eventos = [];
	for (let i = 0; i < seedReach; i++) eventos.push(e("expose", 1, `p${i}`, "b"));
	for (let i = 0; i < intentos; i++) eventos.push(e("intent", 2, `p${i}`, "b"));
	return campaignSummary({
		run: "R-1",
		campaign: { ...c, days: dias, population: 10, segments: [{ id: "b", name: "Dos", count: 10 }] },
		A: { events: eventos },
		B: { events: score ? eventos.slice(0, Math.max(1, seedReach - 1)) : eventos },
		...(byPlace ? { byPlace } : {}),
	});
}
test("compareRuns: diferencias tu mezcla − país, con texto llano", () => {
	const A1 = lugares({ rural: [10, 4, 1, 8] });
	const A2 = lugares({ cdmx: [1, 1, 0, 0], ciudad_grande: [4, 3, 2, 1], ciudad_chica: [3, 2, 1, 1], rural: [2, 1, 0, 1] });
	const mine = resumen(8, 2, false, { A: A1, B: A1 });
	const country = resumen(6, 4, false, { A: A2, B: A2 });
	const cmp = compareRuns(mine, country);
	const row = (key, arm) => cmp.rows.find((r) => r.key === key && r.arm === arm);
	assert.equal(cmp.rows.length, 8);
	assert.equal(row("reach", "A").mine, 80);
	assert.equal(row("reach", "A").country, 60);
	assert.ok(Math.abs(row("reach", "A").diff - 20) < 1e-9);
	assert.ok(Math.abs(row("intent", "A").diff - -20) < 1e-9);
	assert.equal(row("priceBlocked", "A").mine, 80);
	assert.equal(row("priceBlocked", "A").country, 30);
	assert.equal(row("score", "A").unit, "puntos");
	assert.ok(Math.abs(row("score", "A").diff - (row("score", "A").mine - row("score", "A").country)) < 1e-9);
	assert.match(cmp.text[0], /La mezcla de lugares cambió la intención en −20\.0 puntos en A/);
	const html = compareTable(cmp);
	assert.match(html, /Tu mezcla − país/);
	assert.match(html, /\+20\.0 pp/);
	assert.doesNotMatch(html, /NaN|undefined|Infinity/);
	// sin byPlace no hay bloqueados por precio, pero no se rompe
	const sin = compareRuns(resumen(8, 2, false), resumen(6, 4, false));
	assert.equal(sin.rows.find((r) => r.key === "priceBlocked").diff, null);
	assert.match(compareTable(sin), /—/);
	// misma corrida: casi no cambia
	const igual = compareRuns(mine, mine);
	assert.match(igual.text[0], /casi no cambió/);
	assert.equal(igual.winner.mine, igual.winner.country);
});

test("papeles: nombres llanos y tabla por papel solo si viene byRole", () => {
	assert.equal(roleName("provee"), "Provee");
	assert.equal(roleName("cuida"), "Cuida");
	assert.equal(roleName("trabaja_y_cuida"), "Trabaja y cuida");
	assert.equal(roleName("ambos"), "Los dos trabajan");
	assert.equal(roleName("otro_papel"), "Otro papel");
	assert.equal(roleTable({}), "");
	assert.equal(roleTable({ byRole: {} }), "");
	assert.equal(roleTable({ byRole: { A: {} } }), "");
	const fila = (population, reached, intent, priceBlocked) => ({ population, reached, intent, priceBlocked });
	const html = roleTable({
		byRole: {
			A: { cuida: fila(100, 50, 5, 25), ambos: fila(200, 120, 30, 20), provee: fila(0, 0, 0, 0) },
			B: { cuida: fila(100, 60, 8, 25), ambos: fila(200, 100, 20, 20) },
		},
	});
	assert.match(html, /Resultados por papel en el hogar/);
	assert.match(html, /Cuida<span>100 personas/);
	assert.match(html, /50\.0%/);
	assert.match(html, /60\.0% en B/);
	assert.doesNotMatch(html, /Provee|NaN|undefined/);
	// el panel completo la incluye solo cuando el modelo la trae
	const m = summary();
	assert.doesNotMatch(campaignPanel(m, 3), /por papel en el hogar/);
	assert.match(campaignPanel({ ...m, byRole: { A: { cuida: fila(10, 5, 1, 1) } } }, 3), /por papel en el hogar/);
	assert.doesNotMatch(campaignPanel({ ...m, byRole: { A: { cuida: fila(10, 5, 1, 1) } } }, 3, 1), /por papel en el hogar/);
});
test("roles: como en México contra neutral, defensivo", () => {
	const fila = (population, reached, intent) => ({ population, reached, intent, priceBlocked: 0 });
	assert.equal(rolesCompareTable({}), "");
	assert.equal(rolesCompareTable({ rolesCompare: { mexico: {} } }), "");
	assert.equal(rolesCompareTable({ rolesCompare: { mexico: { byRole: { A: { cuida: fila(10, 5, 1) } } } } }), "");
	const lado = (k) => ({ byRole: { A: { cuida: fila(100, 50, 10 + k), trabaja_y_cuida: fila(100, 60, 20 + k) }, B: { cuida: fila(100, 55, 12 + k), trabaja_y_cuida: fila(100, 65, 22 + k) } } });
	const html = rolesCompareTable({ rolesCompare: { mexico: lado(5), neutral: lado(0) } });
	assert.match(html, /Roles: como en México contra neutral/);
	assert.match(html, /Trabaja y cuida/);
	assert.match(html, /15\.0%/);
	assert.match(html, /neutral 10\.0% · \+5\.0 pp/);
	assert.doesNotMatch(html, /NaN|undefined/);
	// totales {A,B} sin papeles
	const total = (i) => ({ A: fila(100, 50, i), B: fila(100, 50, i + 1) });
	const t = rolesCompareTable({ rolesCompare: { mexico: total(10), neutral: total(8) } });
	assert.match(t, /Toda la población/);
	assert.match(t, /\+2\.0 pp/);
});
