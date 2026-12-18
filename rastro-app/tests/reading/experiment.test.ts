import {
	mkdtempSync,
	readFileSync,
	writeFileSync,
	unlinkSync,
	rmdirSync,
	existsSync,
} from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { plan, prepare, score } from "../../src/reading/experiment.ts";
import { evaluate } from "../../src/reading/score.ts";
import { question, type Fragment } from "../../src/reading/corpus.ts";

const { inputs, key } = plan();
function fake(rows: Fragment[]) {
	const result: Record<"A" | "B", Record<string, unknown>> = { A: {}, B: {} };
	for (const c of key.chains)
		result[c.arm] = {
			verdict: c.verdict,
			...Object.fromEntries(
				c.links.map(({ role, id, quote }) => [
					role,
					rows.some((x) => x.id === id) ? { id, quote } : null,
				]),
			),
		};
	return result;
}
const check = (answer: unknown, rows = inputs.full.rows) =>
	evaluate(JSON.stringify(answer), key.chains, rows);

test("la consulta y las instrucciones son iguales, la selección BM25 mantiene el orden", () => {
	const { full, short } = inputs;
	expect(full.info.chars).toBeGreaterThan(170000);
	expect(full.info.chars).toBeLessThan(220000);
	expect(short.rows).toEqual(
		full.rows.filter((row) => key.ranking.some((doc) => doc.id === row.id)),
	);
	expect(short.rows).toHaveLength(12);
	expect(
		short.text.replace(short.rows.map((x) => x.text).join("\n\n"), ""),
	).toBe(full.text.replace(full.rows.map((x) => x.text).join("\n\n"), ""));
	expect(full.text.split(question)).toHaveLength(3);
	expect(full.text).not.toContain("expectedVerdict");
	expect(plan().key).toEqual(key);
	expect(plan(8, 911).key.full.promptSha256).not.toEqual(key.full.promptSha256);
	expect(() => plan(0)).toThrow();
	expect(() => plan(16)).toThrow();
	expect(() => plan(8, -1)).toThrow();
});

test("el oráculo solo acredita fuentes presentes en el texto mostrado", () => {
	const answer = fake(inputs.full.rows);
	expect(check(answer)).toMatchObject({
		completeChains: 2,
		correct: 10,
		falsePositives: 0,
		errors: [],
	});
	expect(check(answer, inputs.short.rows)).toMatchObject({
		availableChains: 0,
		available: 3,
		completeChains: 0,
		correct: 3,
		falsePositives: 7,
	});
	expect(check(fake(inputs.short.rows), inputs.short.rows)).toMatchObject({
		correct: 3,
		falsePositives: 0,
		errors: [],
	});
});

test("un fragmento retirado o del otro titular no cuenta aunque se cite literalmente", () => {
	const answer = fake(inputs.full.rows);
	const draft = inputs.full.rows.find(
		(row) => row.parent === "ae18" && row.text.includes("borrador retirado"),
	);
	if (!draft) throw Error("Falta control negativo");
	answer.A.objeción = { id: draft.id, quote: draft.quote };
	answer.B.comentario = answer.A.comentario;
	const result = check(answer);
	expect(result).toMatchObject({
		completeChains: 0,
		correct: 8,
		falsePositives: 2,
	});
	expect(
		result.chains
			.flatMap((c) => c.links)
			.filter((l) => l.falsePositive)
			.every((l) => l.exact),
	).toBe(true);
});

test("dictamen invertido, texto abreviado, abstención y JSON inválido", () => {
	const answer = fake(inputs.full.rows);
	answer.A.verdict = "conserva";
	expect(check(answer)).toMatchObject({
		completeChains: 1,
		correct: 10,
		falsePositives: 0,
	});
	answer.B.difusión = { id: "be13", quote: "Se suben al volver la red" };
	answer.A.objeción = null;
	expect(check(answer)).toMatchObject({
		completeChains: 0,
		correct: 8,
		falsePositives: 1,
	});
	expect(evaluate("truncado", key.chains, inputs.full.rows).errors).toContain(
		"JSON inválido",
	);
});

test("prepara y verifica archivos reproducibles y detecta cambios sin reemplazar los textos", () => {
	const dir = mkdtempSync(join(import.meta.dirname, "lectura-"));
	const path = (name: string) => join(dir, name);
	try {
		prepare(dir);
		expect(() => prepare(dir)).toThrow();
		for (const name of ["full", "short"] as const) {
			writeFileSync(
				path(`${name}-response.txt`),
				JSON.stringify(fake(inputs[name].rows)),
			);
		}
		const result = score(dir);
		expect(JSON.parse(readFileSync(path("result.json"), "utf8"))).toEqual(
			result,
		);
		expect(result.full.correct).toBe(10);
		expect(result.short.correct).toBe(3);
		writeFileSync(path("short.txt"), "incompleto");
		expect(() => score(dir)).toThrow(/Cambió/);
		writeFileSync(path("key.json"), "{}");
		expect(() => score(dir)).toThrow(/clave/);
	} finally {
		for (const name of [
			"full.txt",
			"short.txt",
			"full-response.txt",
			"short-response.txt",
			"key.json",
			"result.json",
		]) {
			if (existsSync(path(name))) unlinkSync(path(name));
		}
		rmdirSync(dir);
	}
});
