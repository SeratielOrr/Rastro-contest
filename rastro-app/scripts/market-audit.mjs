import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runCampaign } from "../src/campaign/run.ts";
import { campaignPlan } from "../src/campaign/standard.ts";
import { market } from "../web/target.js";

const load = (file) =>
	JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

function count(data, arm) {
	const { events, metrics, traces } = data[arm];
	const ids = (action, stage) =>
		new Set(
			events
				.filter((e) => e.action === action && (!stage || e.stage === stage))
				.map((e) => e.person),
		);
	const price = ids("read", "price");
	const intent = ids("intent");
	const reached = ids("expose");
	const seen = new Set();
	const segments = market(data, { arm, dimension: "segment" }).map((row) => {
		let qualifiedWithoutPrice = 0,
			qualifiedWithIntent = 0;
		for (const m of row.members) {
			const id = m.person.id;
			assert.ok(!seen.has(id), "Min contado en dos segmentos");
			seen.add(id);
			assert.equal(m.exposed, reached.has(id));
			assert.equal(m.intent, intent.has(id));
			if (m.exposed)
				assert.equal(traces[id].budgetBlocked !== null, price.has(id));
			if (m.intent)
				assert.ok(
					price.has(id) && m.canPay,
					"Intención sin lectura del precio o presupuesto",
				);
			if (!m.qualified) continue;
			assert.ok(
				m.exposed &&
					m.read &&
					m.canPay &&
					(m.support || m.intent) &&
					!m.criticism,
			);
			if (!price.has(id)) qualifiedWithoutPrice++;
			if (intent.has(id)) qualifiedWithIntent++;
		}
		assert.equal(row.reach, row.members.filter((m) => m.exposed).length);
		assert.equal(row.qualified, row.members.filter((m) => m.qualified).length);
		assert.equal(row.intent, row.members.filter((m) => m.intent).length);
		assert.ok(qualifiedWithoutPrice + qualifiedWithIntent <= row.qualified);
		return {
			name: row.label,
			reach: row.reach,
			qualified: row.qualified,
			qualifiedWithoutPrice,
			qualifiedWithIntent,
			intent: row.intent,
		};
	});
	assert.equal(seen.size, data.campaign.population);
	const total = {
		reach: 0,
		qualified: 0,
		qualifiedWithoutPrice: 0,
		qualifiedWithIntent: 0,
		intent: 0,
	};
	for (const segment of segments)
		for (const key of Object.keys(total)) total[key] += segment[key];
	assert.equal(total.reach, metrics.unique_exposed);
	assert.equal(total.intent, metrics.intents);
	assert.equal(price.size, metrics.read_price);
	return { total, segments };
}

function measure(input) {
	const { campaign } = campaignPlan(input);
	const data = runCampaign(campaign);
	return {
		run: data.run,
		population: campaign.population,
		seed: campaign.seed,
		budgetMXN: campaign.budgetMXN,
		A: count(data, "A"),
		B: count(data, "B"),
	};
}

export function auditMarket() {
	const archived = measure(load("../evidence/campaign/configuration.json"));
	const { campaign } = campaignPlan(load("../spec/campaign/example.json"));
	const baseline = measure(campaign);
	const changed = structuredClone(campaign);
	// El modo manual conserva el intercambio al validar. El resto de las
	// características, los pesos, la semilla y los titulares quedan fijos.
	changed.mode = "manual";
	const [a, b] = changed.segments;
	assert.equal(a.count, b.count);
	const swappedFields = ["openness", "interests", "fit"];
	for (const field of swappedFields)
		[a[field], b[field]] = [b[field], a[field]];
	assert.deepEqual(campaignPlan(changed).campaign, changed);
	const swapped = measure(changed);
	// Referencias de regresión observadas en Bolsillo, fuera de la selección.
	assert.equal(archived.run, "c419-5e5ee60de5053065");
	assert.deepEqual(archived.A.total, {
		reach: 6789,
		qualified: 20,
		qualifiedWithoutPrice: 8,
		qualifiedWithIntent: 12,
		intent: 13,
	});
	assert.deepEqual(archived.B.total, {
		reach: 6583,
		qualified: 662,
		qualifiedWithoutPrice: 484,
		qualifiedWithIntent: 123,
		intent: 124,
	});
	assert.equal(baseline.population, 1000);
	const firstTwo = (result) =>
		result.B.segments.slice(0, 2).map((s) => [s.name, s.qualified, s.reach]);
	assert.deepEqual(firstTwo(baseline), [
		[a.name, 48, 266],
		[b.name, 25, 270],
	]);
	assert.deepEqual(firstTwo(swapped), [
		[b.name, 60, 288],
		[a.name, 21, 257],
	]);
	return {
		archived,
		control: { swappedFields, groups: [a.name, b.name], baseline, swapped },
		limits:
			"Personas únicas al cierre. Una respuesta favorable puede preceder a la lectura del precio. El control intercambia tres supuestos a la vez y no identifica sus efectos individuales ni predice demanda real.",
	};
}

if (import.meta.main) console.log(JSON.stringify(auditMarket()));
