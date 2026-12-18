import { expect, test } from "vitest";
import { auditPlan, verifyAudit } from "../../src/reading/live-audit.ts";

const prepared = auditPlan(1000, 2027);
function cite(arm: "A" | "B", id: string) {
	const row = prepared[arm].find((r) => r.id === id);
	if (!row) throw Error(`Falta publicación ${id}`);
	return { id, quote: row.quote };
}
const fake = {
	A: [cite("A", "a362"), cite("A", "a1951")],
	B: [cite("B", "b362"), cite("B", "b1944")],
	lectura: "Texto de prueba",
	alternativa: "Otra hipótesis",
	prueba: "Entrevista",
	limite: "Plantillas",
};
const check = (answer: unknown) =>
	verifyAudit(prepared, JSON.stringify(answer));
test("las dos cadenas públicas se cotejan contra las salidas del motor", () => {
	for (const arm of ["A", "B"] as const) {
		expect(prepared[arm]).toHaveLength(prepared.meta[arm].messages);
		expect(prepared[arm].reduce((n, x) => n + x.deliveries, 0)).toBe(
			prepared.meta[arm].social,
		);
		for (const row of prepared[arm])
			expect(prepared.text).toContain(JSON.stringify(row.quote));
	}
	expect(check(fake)).toMatchObject({
		valid: true,
		verifiedPair: true,
		matched: true,
		eligiblePairs: 1,
		exact: 4,
		accuracy: 1,
		errors: [],
	});
});
test("cita falsa, ID de otro mundo, raíz omitida y final sin cruce", () => {
	const altered = structuredClone(fake);
	altered.A[0] = { id: "a362", quote: "Cita fabricada" };
	expect(check(altered)).toMatchObject({
		valid: false,
		verifiedPair: false,
		exact: 3,
		accuracy: 0.75,
	});
	expect(check({ ...fake, A: fake.B })).toMatchObject({
		valid: false,
		verifiedPair: false,
		exact: 2,
	});
	expect(check({ ...fake, B: fake.B.slice(1) })).toMatchObject({
		valid: false,
		verifiedPair: false,
		exact: 3,
	});
	expect(check({ ...fake, A: fake.A.slice(0, 1) })).toMatchObject({
		valid: false,
		matched: false,
	});
	expect(check({ ...fake, limite: null })).toMatchObject({
		valid: false,
		verifiedPair: true,
	});
});
test("una abstención exige que no exista pareja, sin atribuir exactitud a listas vacías", () => {
	const blank = { ...fake, A: [], B: [] };
	expect(check(blank)).toMatchObject({
		valid: false,
		abstained: true,
		accuracy: null,
	});
	const alternate = auditPlan(300, 419);
	expect(verifyAudit(alternate, JSON.stringify(blank))).toMatchObject({
		valid: true,
		abstained: true,
		verifiedPair: false,
		eligiblePairs: 0,
		accuracy: null,
	});
	expect(verifyAudit(alternate, "texto sin JSON").valid).toBe(false);
});
test("un archivo de configuración externo solo aporta los titulares al escenario Nimbo", () => {
	const headlines = { A: "Guarda en casa", B: "Comparte al volver" };
	const custom = auditPlan(300, 419, { headlines, other: "DATO_AJENO" });
	expect(custom.meta.headlines).toEqual(headlines);
	expect(custom.text).not.toContain("DATO_AJENO");
	expect(() =>
		auditPlan(300, 419, { headlines: { A: "uno", B: "x@example.invalid" } }),
	).toThrow();
	expect(() => auditPlan(10001)).toThrow();
});
