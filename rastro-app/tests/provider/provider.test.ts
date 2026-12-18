import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixture } from "../../src/contracts/verify.ts";
import {
	createProvider,
	type Ledger,
	MODEL,
	type Options,
	type Voice,
} from "../../src/provider/index.ts";

const voices: Voice[] = [
	{
		arm: "A",
		event_id: "ae13",
		accion: "share",
		postura: 0.3,
		necesidad: "Ver mis fotos",
		tono: "breve",
		texto_alcanzado: "sin conexión",
		mensaje_previo: null,
	},
];
const { product, facts, headlines } = fixture("mesa/experimento");
const ledger: Ledger = {
	product,
	facts,
	headlines,
	posts: fixture("mesa/eventos-A")
		.filter((p: { id: string }) => ["ae10", "ae13", "ae18"].includes(p.id))
		.map(
			({
				id,
				arm,
				seq,
				community,
				parent,
				text,
				action,
			}: Ledger["posts"][number]) => ({
				id,
				arm,
				seq,
				community,
				parent,
				text,
				action,
			}),
		),
};
const phrases = fixture("mesa/frases");
const answer = (output: unknown = phrases, finish = "stop") => ({
	model: MODEL,
	choices: [
		{
			finish_reason: finish,
			message: { role: "assistant", content: JSON.stringify(output) },
		},
	],
	usage: {
		prompt_tokens: 18,
		completion_tokens: 20,
		completion_tokens_details: { reasoning_tokens: 8 },
	},
});
const limits = {
	max_calls: 4,
	max_usd: 0.01,
	max_input_per_call: 5000,
	max_output_per_call: 1600,
};
type Live = Extract<Options, { mode: "live" }>;
const catalog = { data: [{ id: MODEL }] };
const setup = (items: unknown[], overrides: Partial<Live> = {}) => {
	const transport = vi.fn(async (_url: string, _init: RequestInit) => {
		const next = items.shift();
		if (next instanceof Error) throw next;
		return typeof next === "number"
			? new Response("privado", { status: next })
			: Response.json(next);
	});
	const options: Live = {
		mode: "live",
		transport,
		secret: "test-only",
		approved: true,
		model: MODEL,
		limits,
		nanoUsdPerToken: { input: 100, output: 500 },
		sleep: async () => {},
		...overrides,
	};
	return { provider: createProvider(options), transport };
};
beforeEach(() =>
	vi.stubGlobal(
		"fetch",
		vi.fn(() => {
			throw new Error("NO_NETWORK");
		}),
	),
);
afterEach(() => {
	expect(fetch).not.toHaveBeenCalled();
	vi.unstubAllGlobals();
});
it("usa la mesa y reproduce solo respuestas idénticas, sin red", async () => {
	const local = createProvider();
	const { output, receipt } = await local.phrase(voices);
	expect(output).toEqual(phrases);
	expect((await local.read(ledger)).output).toEqual(fixture("mesa/lectura"));
	const records = new Map([
		[receipt.requestHash, { output, responseHash: receipt.responseHash ?? "" }],
	]);
	const replay = createProvider({ mode: "replay", records });
	expect((await replay.phrase(voices)).output).toEqual(output);
	await expect(replay.read(ledger)).rejects.toThrow("REPLAY_MISSING");
	records.get(receipt.requestHash)?.output.messages.pop();
	await expect(replay.phrase(voices)).rejects.toThrow("REPLAY_HASH");
	expect(replay.report().calls).toBe(0);
});
it("bloquea antes de HTTP por clave, permiso, modelo, tarifa, cuota o capacidad", async () => {
	const cases: Partial<Live>[] = [
		{ approved: false },
		{ secret: "" },
		{ model: undefined },
		{ limits: undefined },
		{ nanoUsdPerToken: undefined },
		{ limits: { ...limits, max_usd: 0 } },
		{ limits: { ...limits, max_calls: 0 } },
		{ limits: { ...limits, max_usd: 0.0001 } },
		{ limits: { ...limits, max_input_per_call: 10 } },
		{ maxTokens: 1700 },
	];
	for (const c of cases) {
		const { provider, transport } = setup([], c);
		await expect(provider.phrase(voices)).rejects.toThrow();
		expect(transport).not.toHaveBeenCalled();
	}
});
it("restringe lotes antes de exponer datos", async () => {
	const { provider, transport } = setup([]);
	const v = voices[0] as Voice;
	for (const batch of [
		[],
		[v, v],
		[v, { ...v, event_id: "be12", arm: "B" as const }],
		[{ ...v, facts }],
	])
		await expect(provider.phrase(batch)).rejects.toThrow();
	expect(transport).not.toHaveBeenCalled();
});
it("exige catálogo y salida estricta sin enviar estado privado, razón ni herramientas", async () => {
	const { provider, transport } = setup([
		catalog,
		answer(),
		answer(fixture("mesa/lectura")),
	]);
	const { receipt } = await provider.phrase(voices);
	expect(receipt).toMatchObject({
		origin: "double",
		statuses: [200, 200],
		heldNanoUsd: 11800,
		usage: { input: 18, output: 20 },
	});
	await provider.read(ledger);
	expect(transport.mock.calls.map(([url]) => url.split("/v1/")[1])).toEqual([
		"models",
		"chat/completions",
		"chat/completions",
	]);
	for (const [i, name] of ["frases", "lectura"].entries()) {
		const body = JSON.parse(String(transport.mock.calls[i + 1]?.[1].body));
		expect(body).toMatchObject({
			model: MODEL,
			response_format: {
				type: "json_schema",
				json_schema: { name, strict: true },
			},
		});
		expect(body.response_format.json_schema.schema.$id).toBeUndefined();
		expect(body.tools).toBeUndefined();
		expect(JSON.stringify(body)).not.toContain("test-only");
	}
	expect(JSON.stringify(provider.report())).not.toMatch(
		/test-only|sin conexión|ae13|Bearer|envío/,
	);
});
it("bloquea modelos ausentes y desactiva la sesión tras 401", async () => {
	const { provider } = setup([{ data: [] }]);
	await expect(provider.phrase(voices)).rejects.toThrow("MODEL_UNAVAILABLE");
	const denied = setup([catalog, 401]);
	await expect(denied.provider.phrase(voices)).rejects.toThrow("AUTH");
	await expect(denied.provider.phrase(voices)).rejects.toThrow("LIVE_DISABLED");
	expect(denied.transport).toHaveBeenCalledTimes(2);
});
it("reintenta dos veces como máximo bajo la misma cuota", async () => {
	const busy = setup([catalog, 429, 429, 429, answer()], {
		limits: { ...limits, max_calls: 9 },
	});
	await expect(busy.provider.phrase(voices)).rejects.toThrow("RATE_LIMIT");
	expect(busy.transport).toHaveBeenCalledTimes(4);
	const ok = setup([catalog, 429, 429, answer()]);
	expect((await ok.provider.phrase(voices)).receipt.statuses).toEqual([
		200, 429, 429, 200,
	]);
	await expect(ok.provider.phrase(voices)).rejects.toThrow("BUDGET");
	expect(ok.transport).toHaveBeenCalledTimes(4);
});
it("registra el gasto de una respuesta truncada y rechaza salidas incorrectas", async () => {
	const truncated = setup([catalog, answer(null, "length")]);
	await expect(truncated.provider.phrase(voices)).rejects.toThrow("TRUNCATED");
	expect(truncated.provider.report().heldNanoUsd).toBe(11800);
	for (const obj of [
		{},
		{ messages: [] },
		{ messages: [...phrases.messages, ...phrases.messages] },
		{ messages: [{ event_id: "ae13", text: "x".repeat(241) }] },
	])
		await expect(
			setup([catalog, answer(obj)]).provider.phrase(voices),
		).rejects.toThrow();
	const reading = fixture("mesa/lectura");
	reading.findings[0].path[1] = "ae20";
	await expect(
		setup([catalog, answer(reading)]).provider.read(ledger),
	).rejects.toThrow("REFERENCE");
	const abstention = { verdict: "insufficient", findings: [], limits: [] };
	expect(
		(await setup([catalog, answer(abstention)]).provider.read(ledger)).output,
	).toEqual(abstention);
});
it("retiene reservas en 5xx, timeout y errores ambiguos sin filtrar datos ni reenviar", async () => {
	for (const issue of [503, new Error("test-only")]) {
		const { provider, transport } = setup([catalog, issue]);
		await expect(provider.phrase(voices)).rejects.toThrow(
			/HTTP_ERROR|TRANSPORT/,
		);
		expect(provider.report().heldNanoUsd).toBe(1_300_000);
		expect(transport).toHaveBeenCalledTimes(2);
	}
	const hanging = setup([], {
		timeoutMs: 10,
		transport: async (url) =>
			url.endsWith("models")
				? Response.json(catalog)
				: new Promise<Response>(() => {}),
	});
	await expect(hanging.provider.phrase(voices)).rejects.toThrow("TIMEOUT");
	expect(hanging.provider.report().heldNanoUsd).toBe(1_300_000);
});
