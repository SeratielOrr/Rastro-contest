import { test, expect } from "vitest";
import { fixture } from "../../src/contracts/verify.ts";
import { median, summarize } from "../../src/metrics/funnel.ts";

for (const arm of ["A", "B"] as const) {
	test(`oráculo integral de la mesa ${arm}`, () => {
		const oracle = fixture("mesa/esperado");
		const { drift_path, ...target } = oracle[arm];
		expect(drift_path).toBeInstanceOf(Array);
		const metrics = summarize(fixture(`mesa/eventos-${arm}`), 6);
		expect(metrics).toMatchObject({
			...oracle.both,
			...target,
			missing_first: 0,
		});
		expect(metrics.funnel[0]).toMatchObject({
			readers: 4,
			left: 1,
			abandonment: 0.25,
		});
		expect(metrics.initial_intent_rate).toBe(0);
		expect(metrics.price_conditional_intent).toBeNull();
	});
}
test("sin exposición ni observaciones, las tasas no tienen base", () => {
	expect(summarize([], 10)).toMatchObject({
		attention: null,
		reach: 0,
		initial_intent_rate: null,
		depth_median: null,
	});
	expect(median([3, 2, 6, 4])).toBe(3.5);
});
test("desconoce decisiones de una bitácora truncada", () => {
	expect(
		summarize(fixture("mesa/eventos-A").slice(0, 4), 6).missing_first,
	).toBe(4);
});
test("rechaza la intención de compra si faltan las etapas", () => {
	const events = fixture("mesa/eventos-A").slice(0, 6);
	events[5].action = "intent";
	expect(() => summarize(events, 6)).toThrow(/Intención/);
});
