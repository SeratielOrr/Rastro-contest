import { once } from "node:events";
import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { runCampaign } from "../../src/campaign/run.ts";
import type { campaignPlan } from "../../src/campaign/standard.ts";
import { eventHash } from "../../src/runs/compare.ts";
import { createApp } from "../../src/server/http.ts";

const server = createApp();
let origin: string;
const planPath = "/api/campaign/plan";
const runPath = "/api/campaign";
const input = {
	version: "camp-1",
	name: " Curso de idiomas ",
	brief: "  Aprende\r\ncon ejemplos.  ",
	promise: "Una actividad al día",
	headlines: { A: "Aprende francés", B: "Prueba 3 clases hoy" },
	priceMXN: 500,
	cta: "Probar",
	goal: "intent",
	mode: "auto",
	population: 90,
	coverage: 60,
	bridges: true,
	start: "2028-02-29",
	days: 7,
	seed: 419,
};
const segments = (weights: number[]) =>
	["fest", "foto", "org"].map((id, i) => ({
		id,
		weight: weights[i],
		name: `Grupo ${i + 1}`,
		description: "Compara ofertas.",
		fit: 65,
		// Ni los cupos ni los tamaños recibidos son una fuente de autoridad.
		count: 999,
		direct: 999,
	}));
const funds = { delivery: "budget", budgetMXN: 12.34, unitCostMXN: 0.57 };

beforeAll(async () => {
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string")
		throw Error("Sin puerto de pruebas");
	origin = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
	const closed = once(server, "close");
	server.close();
	await closed;
});

// El cliente HTTP usa únicamente la dirección de loopback. Así puede vigilarse
// fetch en el servidor sin confundirlo con la propia solicitud de la prueba.
function send(
	path: string,
	body: string | Buffer,
	headers: Record<string, string> = {},
) {
	return new Promise<{
		status: number | undefined;
		body: string;
		type: string | undefined;
	}>((resolve, reject) => {
		const req = request(
			origin + path,
			{
				method: "POST",
				headers: {
					Origin: origin,
					"Content-Type": "application/json; charset=utf-8",
					...headers,
				},
			},
			(res) => {
				let text = "";
				res.setEncoding("utf8");
				res.on("data", (part) => {
					text += part;
				});
				res.on("error", reject);
				res.on("end", () =>
					resolve({
						status: res.statusCode,
						body: text,
						type: res.headers["content-type"],
					}),
				);
			},
		);
		req.on("error", reject);
		req.end(body);
	});
}
async function valid(path: string, changes: Record<string, unknown> = {}) {
	const response = await send(path, JSON.stringify({ ...input, ...changes }));
	expect(response.status).toBe(200);
	expect(response.type).toContain("application/json");
	return JSON.parse(response.body);
}
const plan = (
	changes?: Record<string, unknown>,
): Promise<ReturnType<typeof campaignPlan>> => valid(planPath, changes);
const run = (
	changes?: Record<string, unknown>,
): Promise<ReturnType<typeof runCampaign>> => valid(runPath, changes);

describe("Plan local camp-1", () => {
	test("normaliza el texto y deriva segmentos, señales, cuotas y pesos de evaluación", async () => {
		const { basis, campaign } = await plan();
		expect(basis).toBe("Aprendizaje");
		expect(campaign).toMatchObject({
			name: "Curso de idiomas",
			brief: "Aprende\ncon ejemplos.",
			ageFocus: [18, 90],
			weights: { reach: 10, attention: 20, engagement: 15, intent: 55 },
			signals: {
				A: { clarity: 80, proof: 35, pressure: 10 },
				B: { clarity: 80, proof: 85, pressure: 10 },
			},
		});
		expect(campaign.segments.map((s) => [s.count, s.direct])).toEqual([
			[50, 30],
			[27, 16],
			[13, 8],
		]);
		expect(await plan(campaign)).toEqual({ basis, campaign });
	});
	test("preserva el texto literal como datos JSON sin ejecutar etiquetas ni instrucciones", async () => {
		const title = "Curso <b>de prueba</b> & «A»";
		const { campaign } = await plan({
			headlines: { A: title, B: title },
			brief: "é".repeat(8000),
		});
		expect(campaign.headlines).toEqual({ A: title, B: title });
		expect(campaign.brief.length).toBe(8000);
	});
	test("excluye peso cero, recalcula las cuotas y respeta una puntuación manual independiente", async () => {
		const weights = { reach: 0, attention: 100, engagement: 0, intent: 0 };
		const { campaign } = await plan({
			segments: segments([1, 0, 1]),
			scoring: "manual",
			weights,
		});
		expect(campaign.weights).toEqual(weights);
		expect(campaign.segments.map((s) => s.weight)).toEqual([79, 0, 21]);
		expect(campaign.segments.map((s) => s.count)).toEqual([71, 0, 19]);
		const data = await run(campaign);
		expect(data.groups.map((g) => g.id)).toEqual(["fest", "org"]);
		expect(
			data.people.every((p) => p.home !== "foto" && !p.also.includes("foto")),
		).toBe(true);
		expect(data.A.metrics.initial).toBe(54);
	});
	test("resuelve empates por posición de fila y calcula el presupuesto en centavos", async () => {
		const data = await run({
			...funds,
			mode: "manual",
			scoring: "auto",
			segments: segments([50, 50, 0]),
		});
		expect(data.campaign.segments.map((s) => [s.count, s.direct])).toEqual([
			[45, 11],
			[45, 10],
			[0, 0],
		]);
		expect(data.A.metrics.initial).toBe(21);
		expect(data.B.metrics.initial).toBe(21);
		expect(data.campaign.priceMXN).toBe(500);
	});
	test.each([
		[0.29, 0.01, 29],
		[0.57, 0.57, 1],
		[100, 1, 90],
	])(
		"inversión %s y coste %s limitan contactos a %s",
		async (budgetMXN, unitCostMXN, n) => {
			const { campaign } = await plan({ ...funds, budgetMXN, unitCostMXN });
			expect(campaign.segments.reduce((sum, s) => sum + s.direct, 0)).toBe(n);
		},
	);
	test("el precio de la oferta y la inversión publicitaria se evalúan por separado", async () => {
		const rows = segments([100, 0, 0]).map((s) => ({
			...s,
			income: 0,
			margin: 0,
		}));
		const data = await run({
			mode: "manual",
			scoring: "auto",
			segments: rows,
			coverage: 100,
			budgetMXN: 50000,
		});
		expect(data.campaign.budgetMXN).toBe(0);
		expect(data.people.every((p) => p.min.availableMXN === 0)).toBe(true);
		expect(data.A.metrics.initial).toBe(90);
		expect(data.A.metrics.intents).toBe(0);
		expect(data.B.metrics.intents).toBe(0);
	});
});

describe("Límites comunes de plan y ejecución", () => {
	test.each([
		{ version: "camp-2" },
		{ name: " " },
		{ brief: "a".repeat(8001) },
		{ promise: "A\0B" },
		{ headlines: { A: "línea\notra", B: "B" } },
		{ cta: "\uD800" },
		{ start: "2027-02-29" },
		{ coverage: 9 },
		{ days: 31 },
		{ population: 91 },
		{ seed: -1 },
		{ priceMXN: 1.234 },
		{ ...funds, unitCostMXN: 0 },
		{ ...funds, budgetMXN: 0.01, unitCostMXN: 1e-10 },
		{ ...funds, budgetMXN: 0.56 },
		{ topics: ["Música", "musica"] },
		{ topics: ["música|deporte"] },
		{
			mode: "manual",
			scoring: "auto",
			segments: segments([40, 40, 20]).map((s) => ({
				...s,
				interests: ["música|deporte"],
			})),
		},
		{ ageFocus: [30, 20] },
		{ segments: segments([0, 0, 0]) },
		{ mode: "manual", scoring: "auto", segments: segments([25, 25, 25]) },
		{
			scoring: "manual",
			weights: { reach: 100, attention: 10, engagement: 0, intent: 0 },
		},
		{
			signalMode: "manual",
			signals: { A: { clarity: 110, proof: 0, pressure: 0 }, B: {} },
		},
		{ provider: "externo" },
		{ credits: 100 },
		{ apiKey: "valor-de-prueba" },
		{ mode: "live" },
	])("rechaza configuración fuera del contrato %#", async (changes) => {
		for (const path of [planPath, runPath]) {
			const response = await send(
				path,
				JSON.stringify({ ...input, ...changes }),
			);
			expect(response.status).toBe(400);
			expect(Object.keys(JSON.parse(response.body))).toEqual(["error"]);
			expect(response.body).not.toContain("valor-de-prueba");
		}
	});
	test.each([planPath, runPath])(
		"%s valida tipo, tamaño, JSON, UTF-8, método y origen",
		async (path) => {
			expect((await send(path, "{")).status).toBe(400);
			expect((await send(path, Buffer.from([0xff]))).status).toBe(400);
			expect((await send(path, " ".repeat(65537))).status).toBe(413);
			expect(
				(await send(path, "{}", { "Content-Type": "text/plain" })).status,
			).toBe(415);
			expect(
				(await send(path, "{}", { Origin: "https://externo.invalid" })).status,
			).toBe(403);
			const get = await fetch(origin + path);
			expect(get.status).toBe(405);
			expect(get.headers.get("allow")).toBe("POST");
			await get.text();
		},
	);
	test("A/A local reproduce eventos, trazas y cupo sin llamadas fetch ni saldo entre ejecuciones", async () => {
		const guard = vi
			.spyOn(globalThis, "fetch")
			.mockRejectedValue(Error("Se intentó una llamada externa"));
		try {
			const { campaign } = await plan({
				...funds,
				headlines: { A: "Prueba", B: "Prueba" },
			});
			const first = await run(campaign),
				second = await run(campaign);
			expect(guard).not.toHaveBeenCalled();
			expect(first.mode).toBe("campaign");
			expect(first.A.metrics.initial).toBe(21);
			expect(first.A.metrics).toEqual(first.B.metrics);
			expect(first.A.traces).toEqual(first.B.traces);
			expect(eventHash(first.A.events)).toBe(eventHash(first.B.events));
			expect(second).toEqual(first);
		} finally {
			guard.mockRestore();
		}
	});
});

describe("Lugares y roles de camp-1", () => {
	const mix = { cdmx: 8, ciudad_grande: 43, ciudad_chica: 29, rural: 20 };
	test("la mezcla de lugares válida viaja en el plan y en el archivo", async () => {
		const { campaign } = await plan({ places: mix, roles: "comparar" });
		expect(campaign.places).toEqual(mix);
		expect(campaign.roles).toBe("comparar");
		const again = await plan(campaign as unknown as Record<string, unknown>);
		expect(again.campaign.places).toEqual(mix);
		const solo = await plan({
			places: { cdmx: 0, ciudad_grande: 0, ciudad_chica: 0, rural: 100 },
		});
		expect(solo.campaign.places?.rural).toBe(100);
	});
	test("sin lugares ni roles la campaña sigue siendo válida", async () => {
		const { campaign } = await plan();
		expect(campaign.places).toBeUndefined();
		expect(campaign.roles).toBeUndefined();
		expect("places" in campaign).toBe(false);
	});
	test.each([
		["no suma 100", { cdmx: 10, ciudad_grande: 43, ciudad_chica: 29, rural: 20 }],
		["negativo", { cdmx: -8, ciudad_grande: 58, ciudad_chica: 30, rural: 20 }],
		["decimal", { cdmx: 8.5, ciudad_grande: 42.5, ciudad_chica: 29, rural: 20 }],
		["clave desconocida", { ...mix, suburbio: 0 }],
		["falta una clave", { cdmx: 50, ciudad_grande: 50, ciudad_chica: 0 }],
		["todo en cero", { cdmx: 0, ciudad_grande: 0, ciudad_chica: 0, rural: 0 }],
		["no es un objeto", [8, 43, 29, 20]],
		["texto", "rural"],
	])("rechaza lugares: %s", async (_name, places) => {
		for (const path of [planPath, runPath]) {
			const response = await send(path, JSON.stringify({ ...input, places }));
			expect(response.status).toBe(400);
			expect(Object.keys(JSON.parse(response.body))).toEqual(["error"]);
		}
	});
	test("el mensaje de lugares que no suman 100 está en español", async () => {
		const response = await send(
			planPath,
			JSON.stringify({ ...input, places: { ...mix, cdmx: 10 } }),
		);
		expect(JSON.parse(response.body).error).toBe(
			"Los porcentajes de los lugares deben sumar 100 %.",
		);
	});
	test.each(["mexico", "neutral", "comparar"])("acepta roles %s", async (roles) => {
		expect((await plan({ roles })).campaign.roles).toBe(roles);
	});
	test.each(["otro", "", 1, null, false])("rechaza roles %j", async (roles) => {
		const response = await send(planPath, JSON.stringify({ ...input, roles }));
		expect(response.status).toBe(400);
	});
});
