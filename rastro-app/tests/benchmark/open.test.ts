import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test, expect } from "vitest";
import {
	openRetrieval,
	prepareOpen,
	scoreOpen,
	verifyOpen,
} from "../../src/benchmark/open.ts";
import { auditPlan } from "../../src/reading/live-audit.ts";

const actual = auditPlan(90);
const quotes = ["Origen | con barra", "Guardar y compartir", "¿Detalles?"];
function sample(valid: number[]) {
	const blocks = actual.text.split("\n\n");
	for (const [arm, index] of [
		["A", 8],
		["B", 9],
	] as const) {
		const lines = blocks[index]?.split("\n").slice(0, 3) ?? [];
		for (let thread = 0; thread < 7; thread++) {
			for (const [step, text] of quotes.entries()) {
				const id = `${arm}${thread}`;
				lines.push(
					[
						`${id}-${step}`,
						id,
						step ? `${id}-${step - 1}` : "-",
						step + 1,
						`p${thread}${step}`,
						valid.includes(thread) && step === 2 ? "foto" : "org",
						step === 2 ? "ask" : "comment",
						1,
						JSON.stringify(text),
					].join(" | "),
				);
			}
		}
		blocks[index] = lines.join("\n");
	}
	return blocks.join("\n\n");
}
function answer(thread?: number) {
	function refs(arm: string) {
		return thread === undefined
			? []
			: quotes.map((quote, i) => ({ id: `${arm}${thread}-${i}`, quote }));
	}
	return {
		A: refs("A"),
		B: refs("B"),
		lectura: "Lectura",
		alternativa: "Alternativa",
		prueba: "Prueba",
		limite: "Límite",
	};
}

test("conserva pregunta, formato, encabezados y material del registro real", () => {
	const prepared = openRetrieval(actual.text);
	const before = actual.text.split("\n\n"),
		after = prepared.text.split("\n\n");
	expect(after.slice(3, 8)).toEqual(before.slice(3, 8));
	expect(after.slice(10)).toEqual(before.slice(10));
	expect(after[2]).toContain("selección parcial");
	for (const i of [8, 9]) {
		expect(after[i]?.split("\n").slice(0, 3)).toEqual(
			before[i]?.split("\n").slice(0, 3),
		);
	}
	for (const row of [...prepared.A, ...prepared.B])
		expect(actual.text).toContain(row.line);
});

test("la expansión incluye padres e hijos, desempata por posición, sin usar el cruce como filtro", () => {
	const result = openRetrieval(sample([5]));
	expect(result.A).toHaveLength(12);
	expect(result.B).toHaveLength(12);
	expect(result.meta.A.ids).toEqual(
		[0, 1, 2, 3].flatMap((t) => answer(t).A.map((x) => x.id)),
	);
	expect(result.meta.A.ids).toEqual(
		openRetrieval(sample([0, 1, 2, 3])).meta.A.ids,
	);
	expect(result.A[0]?.quote).toBe(quotes[0]);
	expect(() =>
		openRetrieval(sample([]).replace("A0-0 | 2", "ausente | 2")),
	).toThrow(/Padre/);
});

test("acepta una pareja alternativa y distingue omisión, abstención justificada y respuesta inválida", () => {
	const rows = openRetrieval(sample([0, 1]));
	const check = (value: unknown) => verifyOpen(rows, JSON.stringify(value));
	expect(check(answer(1))).toMatchObject({
		eligiblePairs: 2,
		valid: true,
		verifiedPair: true,
		exact: 6,
		total: 6,
	});
	expect(check(answer())).toMatchObject({
		outcome: "missed_pair",
		valid: false,
	});
	expect(check(answer(5))).toMatchObject({
		available: 0,
		exact: 0,
		valid: false,
	});
	expect(check({ ...answer(1), A: answer(0).A })).toMatchObject({
		exact: 6,
		verifiedPair: false,
	});
	const malformed = answer(0);
	malformed.A[0] = { id: "A0-0", quote: "Cita truncada" };
	expect(check(malformed)).toMatchObject({
		exact: 5,
		total: 6,
		verifiedPair: false,
	});
	expect(verifyOpen(rows, "no JSON")).toMatchObject({
		valid: false,
		abstained: false,
	});
	const incomplete = { A: rows.A.slice(1, 3), B: rows.B };
	expect(verifyOpen(incomplete, JSON.stringify(answer()))).toMatchObject({
		eligiblePairs: 0,
		valid: true,
		abstained: true,
		accuracy: null,
		outcome: "supported_abstention",
	});
});

test("prepara sin respuestas y al cerrar mide la cobertura de referencia y cualquier otra pareja", () => {
	const dir = mkdtempSync(join(tmpdir(), "rastro-open-"));
	const put = (name: string, text: string) =>
		writeFileSync(join(dir, name), text);
	try {
		put("audit.txt", sample([0, 5]));
		const meta = prepareOpen(dir);
		expect(() => prepareOpen(dir)).toThrow();
		put("audit-response.txt", JSON.stringify(answer(5)));
		put("retrieval-response.txt", JSON.stringify(answer(0)));
		const result = scoreOpen(dir);
		expect(result.promptSha256).toBe(meta.promptSha256);
		expect(result.referenceCoverage).toMatchObject({
			available: 0,
			total: 6,
			verifiedReference: true,
		});
		expect(result.reference.eligiblePairs).toBe(2);
		expect(result.retrieval).toMatchObject({
			eligiblePairs: 1,
			verifiedPair: true,
			valid: true,
		});
		expect(
			JSON.parse(readFileSync(join(dir, "retrieval-result.json"), "utf8")),
		).toEqual(result);
		put("retrieval.txt", "alterado");
		expect(() => scoreOpen(dir)).toThrow(/selección/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
