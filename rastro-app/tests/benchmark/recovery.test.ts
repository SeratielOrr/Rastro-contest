import { expect, test } from "vitest";
import { coverage, expand, recover } from "../../src/benchmark/recovery.ts";
import { prompt, type Fragment } from "../../src/reading/corpus.ts";
import { plan } from "../../src/reading/experiment.ts";

test("los techos se calculan sobre el mismo archivo y los mismos 12 lugares", () => {
	const { inputs } = plan();
	const result = coverage();
	expect(result.fullPromptSha256).toBe(inputs.full.info.promptSha256);
	expect(result.full.ids).toEqual(inputs.full.rows.map((row) => row.id));
	expect(result.bm25.ids).toEqual(inputs.short.rows.map((row) => row.id));
	expect(result.full).toMatchObject({ available: 10, availableChains: 2 });
	expect(result.bm25).toMatchObject({
		fragments: 12,
		available: 3,
		availableChains: 0,
	});
	expect(result.expanded).toMatchObject({
		fragments: 12,
		available: 10,
		total: 10,
		availableChains: 2,
		totalChains: 2,
	});
	expect(new Set(result.expanded.ids).size).toBe(12);
	expect(JSON.stringify(result)).not.toMatch(
		/"verdict"|"quote"|"role"|"links"|"expectedId"/,
	);
});

test("la selección ignora las etiquetas privadas y conserva la consigna original", () => {
	const {
		inputs: { full, short },
	} = plan();
	const blind: Fragment[] = full.rows.map(({ id, parent, text }) => ({
		id,
		parent,
		text,
		get role(): never {
			throw Error("El selector consultó el rol");
		},
		get quote(): never {
			throw Error("El selector consultó la cita");
		},
	}));
	const rows = recover(blind);
	expect(rows.map((row) => row.id)).toEqual(coverage().expanded.ids);
	const instructions = (docs: Fragment[]) =>
		prompt(docs).replace(docs.map((row) => row.text).join("\n\n"), "");
	expect(instructions(rows)).toEqual(instructions(short.rows));
	expect(prompt(rows)).not.toMatch(/expectedVerdict|expectedQuote|expectedId/);
	expect(rows.some((row) => row.text.includes("borrador retirado"))).toBe(
		false,
	);
});

test("los folios se derivan del archivo aun cuando se baraja y se renumera", () => {
	const { inputs, key } = plan(12, 911);
	const selected = recover(inputs.full.rows);
	const ids = new Set(selected.map((row) => row.id));
	expect(ids.size).toBe(12);
	expect(selected).toEqual(inputs.full.rows.filter((row) => ids.has(row.id)));
	for (const chain of key.chains) {
		expect(chain.links.every((link) => ids.has(link.id))).toBe(true);
	}
});

test("expansión por distancia, desempate por ranking, sin ciclos ni coincidencias parciales", () => {
	const rows = [
		{ id: "u", parent: "exterior", text: "panel701" },
		{ id: "v", parent: "w", text: "panel70" },
		{ id: "w", parent: "x", text: "informe" },
		{ id: "x", parent: "y", text: "informe" },
		{ id: "y", parent: "v", text: "acta firme" },
		{ id: "z", parent: "v", text: "borrador retirado" },
	];
	const ranking = [0, 1, 5, 3, 4, 2].map((index) => ({ index }));
	const choose = (n: number) => [...expand(rows, ranking, "Panel70", n)];
	expect(choose(2)).toEqual(["v", "y"]);
	expect(choose(5)).toEqual(["v", "y", "w", "x", "u"]);
	expect([...expand(rows, ranking, "sin identificador", 3)]).toEqual([
		"u",
		"v",
		"x",
	]);
	expect(() => choose(0)).toThrow();
});
