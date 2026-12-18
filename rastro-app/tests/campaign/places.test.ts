import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { drawPlace } from "../../src/campaign/places.ts";
import { runCampaign } from "../../src/campaign/run.ts";
import { campaignPlan } from "../../src/campaign/standard.ts";
import { eventHash } from "../../src/runs/compare.ts";

const example = JSON.parse(
	readFileSync(
		new URL("../../spec/campaign/example.json", import.meta.url),
		"utf8",
	),
);
const country = { cdmx: 8, ciudad_grande: 43, ciudad_chica: 29, rural: 20 };
const only = (place: keyof typeof country) => ({
	cdmx: 0,
	ciudad_grande: 0,
	ciudad_chica: 0,
	rural: 0,
	[place]: 100,
});

// campaignPlan solo admite 90, 300, 1000 o 10 000 habitantes. Para 2 000 se
// duplican los cupos de un plan de 1 000.
function plan(extra: Record<string, unknown> = {}, population = 1000) {
	const { campaign } = campaignPlan({ ...example, ...extra });
	if (population === 1000) return campaign;
	const k = population / 1000;
	return {
		...campaign,
		population,
		segments: campaign.segments.map((s) => ({
			...s,
			count: s.count * k,
			direct: s.direct * k,
		})),
	};
}
const median = (v: number[]) => {
	const s = [...v].sort((a, b) => a - b);
	return s[Math.floor(s.length / 2)] ?? 0;
};
const pct = (n: number, d: number) => (100 * n) / d;

test("Sin places el run es el mismo que antes de agregar lugares", () => {
	const data = runCampaign(plan());
	// Valores calculados antes de agregar places.ts.
	expect(data.run).toBe("c419-b5680095b01b1b24");
	expect(eventHash(data.A.events)).toBe(
		"1ede76e804199abbf879ccca6cb7d5534df1b14f94de0965c7e2652fd7efb386",
	);
	expect(eventHash(data.B.events)).toBe(
		"90e9b3e9c9e90441a74b4a35697a47d221258f67667bb34cb0f6887bd034822f",
	);
	expect(data).not.toHaveProperty("byPlace");
	expect(data).not.toHaveProperty("offlineSkipped");
	expect(data.people[0]?.min).not.toHaveProperty("place");
});

test("Con la mezcla del pais la poblacion se reparte como la mezcla (+-3 pp)", () => {
	const data = runCampaign(plan({ places: country }, 2000));
	expect(data.people).toHaveLength(2000);
	const mins = data.people.map((p) => p.min);
	for (const [place, share] of Object.entries(country)) {
		const own = mins.filter((m) => m.place === place);
		expect(Math.abs(pct(own.length, mins.length) - share)).toBeLessThan(3);
	}
	const income = (place: string) =>
		median(mins.filter((m) => m.place === place).map((m) => m.incomeMXN));
	const online = (place: string) => {
		const own = mins.filter((m) => m.place === place);
		return pct(own.filter((m) => m.online).length, own.length);
	};
	expect(income("cdmx")).toBeGreaterThan(income("rural"));
	expect(online("rural")).toBeLessThan(online("cdmx"));
});

test("Solo rural contra solo CDMX: el precio bloquea mas y alcanza e intenta menos", () => {
	const rural = runCampaign(plan({ places: only("rural") }, 2000));
	const cdmx = runCampaign(plan({ places: only("cdmx") }, 2000));
	const blocked = (d: typeof rural) =>
		pct(
			d.people.filter((p) => 149 > p.min.availableMXN).length,
			d.people.length,
		);
	const count = (d: typeof rural, action: string) =>
		new Set(d.A.events.filter((e) => e.action === action).map((e) => e.person))
			.size;
	expect(blocked(rural)).toBeGreaterThan(blocked(cdmx));
	expect(rural.A.metrics.unique_exposed).toBeLessThanOrEqual(
		cdmx.A.metrics.unique_exposed,
	);
	expect(count(rural, "intent")).toBeLessThanOrEqual(count(cdmx, "intent"));
	// Quien no usa internet nunca recibe la entrega directa digital.
	for (const d of [rural, cdmx]) {
		const offline = new Set(
			d.people.filter((p) => !p.min.online).map((p) => p.id),
		);
		for (const e of d.A.events)
			if (e.action === "expose" && e.reason === "direct")
				expect(offline.has(e.person)).toBe(false);
	}
});

test("Determinismo: dos corridas iguales dan el mismo hash", () => {
	const a = runCampaign(plan({ places: country }));
	const b = runCampaign(plan({ places: country }));
	expect(a.run).toBe(b.run);
	expect(eventHash(a.A.events)).toBe(eventHash(b.A.events));
	expect(eventHash(a.B.events)).toBe(eventHash(b.B.events));
	expect(a.byPlace).toEqual(b.byPlace);
	expect(drawPlace(419, "p1", country)).toBe(drawPlace(419, "p1", country));
});

test("Un segmento con menos Mins en linea que su cupo recorta la entrega directa", () => {
	const data = runCampaign(
		plan({
			places: only("rural"),
			coverage: 100,
			budgetMXN: undefined,
			delivery: "coverage",
		}),
	);
	const skipped = data.offlineSkipped?.total ?? 0;
	expect(skipped).toBeGreaterThan(0);
	expect(data.A.metrics.initial).toBe(
		data.campaign.segments.reduce((n, s) => n + s.direct, 0) - skipped,
	);
});
