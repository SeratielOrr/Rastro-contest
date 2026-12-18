import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { placeIds, placesData } from "../../src/campaign/places.ts";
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
type Result = ReturnType<typeof runCampaign>;
type Mins = Result["people"][number]["min"][];
const minsOf = (d: Result) => d.people.map((p) => p.min) as Mins;
const pct = (n: number, d: number) => (100 * n) / d;
const mean = (v: number[]) => v.reduce((n, x) => n + x, 0) / (v.length || 1);
const report = (name: string, value: unknown) =>
	console.log(`[roles] ${name}: ${JSON.stringify(value)}`);

const BASE_RUN = "c419-b5680095b01b1b24";
const BASE_A =
	"1ede76e804199abbf879ccca6cb7d5534df1b14f94de0965c7e2652fd7efb386";
const BASE_B =
	"90e9b3e9c9e90441a74b4a35697a47d221258f67667bb34cb0f6887bd034822f";

const big = plan({ places: country, roles: "mexico" }, 2000);
const mexico = runCampaign(big);
const neutral = runCampaign({ ...big, roles: "neutral" });

describe("Roles en el hogar", () => {
	test.each([
		["sin roles", {}],
		["roles mexico", { roles: "mexico" }],
		["roles neutral", { roles: "neutral" }],
		["roles comparar", { roles: "comparar" }],
	])("a) sin places no cambia nada: %s", (_name, extra) => {
		const data = runCampaign(plan(extra));
		expect(data.run).toBe(BASE_RUN);
		expect(eventHash(data.A.events)).toBe(BASE_A);
		expect(eventHash(data.B.events)).toBe(BASE_B);
		for (const key of ["byPlace", "byRole", "rolesCompare", "offlineSkipped"])
			expect(data).not.toHaveProperty(key);
		expect(data.people[0]?.min).not.toHaveProperty("roles");
	});

	test("b) arreglos de los Mins en pareja = dato del pais (+-5 pp)", () => {
		const pair = minsOf(mexico).filter((m) => m.roles?.couple);
		expect(pair.length).toBeGreaterThan(700);
		const data = placesData();
		const expected = { dual: 0, single: 0, none: 0 };
		for (const id of placeIds) {
			const t = data.por_lugar[id].parejas.todas;
			const w = data.mezcla_pais[id];
			expected.dual += 100 * w * t.los_dos.p;
			expected.single += 100 * w * (t.solo_el.p + t.solo_ella.p);
			expected.none += 100 * w * t.ninguno.p;
		}
		const share = (f: (a: string) => boolean) =>
			pct(pair.filter((m) => f(m.roles?.arrangement ?? "")).length, pair.length);
		const got = {
			dual: share((a) => a === "los_dos" || a === "uno_y_medio"),
			single: share((a) => a === "solo_uno"),
			none: share((a) => a === "ninguno"),
		};
		report("b) arreglos (%) observado vs dato", { got, expected });
		for (const k of ["dual", "single", "none"] as const)
			expect(Math.abs(got[k] - expected[k])).toBeLessThan(5);
	});

	test("c) quien solo cuida: >90 % mujeres en mexico, 50 +-7 en neutral", () => {
		const women = (d: Result) => {
			const carers = minsOf(d).filter(
				(m) => m.roles?.arrangement === "solo_uno" && m.roles.role === "cuida",
			);
			return {
				n: carers.length,
				pct: pct(carers.filter((m) => m.roles?.sex === "mujer").length, carers.length),
			};
		};
		const a = women(mexico),
			b = women(neutral);
		report("c) % mujeres entre quienes solo cuidan", { mexico: a, neutral: b });
		expect(a.n).toBeGreaterThan(100);
		expect(a.pct).toBeGreaterThan(90);
		expect(Math.abs(b.pct - 50)).toBeLessThan(7);
	});

	test("d) quien trabaja y cuida tiene menos tiempo y energia que quien provee", () => {
		const mins = minsOf(mexico);
		const of = (role: string) =>
			mins.filter((m) => m.roles?.role === role).map((m) => m.roles);
		const doble = of("trabaja_y_cuida"),
			provee = of("provee");
		const t = (v: typeof doble) => mean(v.map((r) => r?.tiempo ?? 0));
		const e = (v: typeof doble) => mean(v.map((r) => r?.energia ?? 0));
		// El efecto llega a state.tiempo y state.energia de la persona (availability()).
		const state = (role: string) =>
			mean(
				mexico.people
					.filter((p) => p.min.roles?.role === role)
					.map((p) => p.state.tiempo + p.state.energia),
			);
		report("d) tiempo/energia (efecto) y estado medio", {
			trabaja_y_cuida: { tiempo: t(doble), energia: e(doble), estado: state("trabaja_y_cuida") },
			provee: { tiempo: t(provee), energia: e(provee), estado: state("provee") },
		});
		expect(doble.length).toBeGreaterThan(50);
		expect(t(doble)).toBeLessThan(t(provee));
		expect(e(doble)).toBeLessThanOrEqual(e(provee));
		expect(state("trabaja_y_cuida")).toBeLessThan(state("provee"));
	});

	test("e) bloqueo por precio: la brecha por sexo solo existe en mexico", () => {
		const price = big.priceMXN;
		const rate = (d: Result, sex?: string) => {
			const mins = minsOf(d).filter((m) => !sex || m.roles?.sex === sex);
			return pct(mins.filter((m) => price > m.availableMXN).length, mins.length);
		};
		const out = {
			mexico: { todos: rate(mexico), mujeres: rate(mexico, "mujer"), hombres: rate(mexico, "hombre") },
			neutral: { todos: rate(neutral), mujeres: rate(neutral, "mujer"), hombres: rate(neutral, "hombre") },
		};
		report("e) % bloqueados por precio", out);
		const gap = (x: typeof out.mexico) => x.mujeres - x.hombres;
		// El sexo no se correlaciona con el ingreso base: el total solo cambia por
		// ruido; lo que cambia es QUIEN queda bloqueada.
		expect(out.mexico.todos).toBeGreaterThanOrEqual(out.neutral.todos - 2);
		expect(gap(out.mexico)).toBeGreaterThan(gap(out.neutral) + 5);
		expect(Math.abs(gap(out.neutral))).toBeLessThan(6);
	});

	test("byRole cuenta a toda la poblacion", () => {
		for (const arm of ["A", "B"] as const) {
			const total = Object.values(mexico.byRole?.[arm] ?? {}).reduce(
				(n, r) => n + r.population,
				0,
			);
			expect(total).toBe(2000);
		}
	});

	test("f) comparar trae ambos modos y coincide con correrlos por separado", () => {
		const base = plan({ places: country }, 1000);
		const cmp = runCampaign({ ...base, roles: "comparar" });
		const alone = (roles: "mexico" | "neutral") => {
			const d = runCampaign({ ...base, roles });
			const unique = (arm: "A" | "B", action: string) =>
				new Set(d[arm].events.filter((e) => e.action === action).map((e) => e.person)).size;
			const arm = (a: "A" | "B") => ({
				population: minsOf(d).length,
				reach: unique(a, "expose"),
				reached: unique(a, "expose"),
				intent: unique(a, "intent"),
				priceBlocked: minsOf(d).filter((m) => base.priceMXN > m.availableMXN).length,
			});
			return { d, summary: { A: arm("A"), B: arm("B") } };
		};
		const m = alone("mexico"),
			n = alone("neutral");
		expect(cmp.rolesCompare).toEqual({ mexico: m.summary, neutral: n.summary });
		report("f) rolesCompare", cmp.rolesCompare);
		expect(eventHash(cmp.A.events)).toBe(eventHash(m.d.A.events));
		expect(eventHash(cmp.B.events)).toBe(eventHash(m.d.B.events));
		expect(eventHash(m.d.A.events)).not.toBe(eventHash(n.d.A.events));
		expect(runCampaign({ ...base, roles: "mexico" })).not.toHaveProperty("rolesCompare");
	});

	test("sin roles y con places se usa mexico", () => {
		const base = plan({ places: country }, 1000);
		const implicit = runCampaign(base),
			explicit = runCampaign({ ...base, roles: "mexico" });
		expect(eventHash(implicit.A.events)).toBe(eventHash(explicit.A.events));
		expect(minsOf(implicit).every((m) => m.roles?.mode === "mexico")).toBe(true);
	});

	test("g) determinismo", () => {
		const base = plan({ places: country, roles: "comparar" });
		const a = runCampaign(base),
			b = runCampaign(base);
		expect(a.run).toBe(b.run);
		expect(eventHash(a.A.events)).toBe(eventHash(b.A.events));
		expect(a.rolesCompare).toEqual(b.rolesCompare);
		expect(a.byRole).toEqual(b.byRole);
		expect(minsOf(a).map((m) => m.roles)).toEqual(minsOf(b).map((m) => m.roles));
	});
});

test("El reporte muestra byRole y rolesCompare reales de la simulacion", async () => {
	// @ts-expect-error: módulo web en JS sin tipos
	const { roleTable, rolesCompareTable } = await import("../../web/campaign-report.js");
	const data = runCampaign(plan({ places: country, roles: "comparar" }));
	const model = { byRole: data.byRole, rolesCompare: data.rolesCompare };
	const roles = roleTable(model);
	expect(roles).toContain("Resultados por papel en el hogar");
	expect(roles).toContain("Trabaja y cuida");
	expect(roles).not.toMatch(/Trabaja y cuida y trabaja poco|undefined|NaN/);
	const cmp = rolesCompareTable(model);
	expect(cmp).toContain("Roles: como en M");
	expect(cmp).toContain("Toda la poblaci");
	expect(cmp).not.toMatch(/undefined|NaN/);
});
