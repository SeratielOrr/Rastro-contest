import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fixture, mesaRun } from "../../src/contracts/verify.ts";
import { summarize } from "../../src/metrics/funnel.ts";
import { scenario } from "../../src/runs/compare.ts";
import { isRequest } from "../../src/server/data.ts";
import { createApp } from "../../src/server/http.ts";

const spec = scenario();
const config = {
	headlines: spec.headlines,
	population: 300,
	seed: 419,
	bridges: true,
};
const assets = [
	["web/app.js", "/app.js", "text/javascript"],
	["web/map.js", "/map.js?v=1", "text/javascript"],
	["web/main.css", "/main.css", "text/css"],
	["web/evidence.json", "/evidence.json", "application/json"],
	["web/art/bg1.png", "/art/bg1.png", "image/png"],
	[
		"../Rastro-Parque-Central/recursos/sprites/brote/idle.svg",
		"/sprites/brote/idle.svg",
		"image/svg+xml",
	],
	[
		"../Rastro-Parque-Central/recursos/fuentes/plex.woff2",
		"/fonts/plex.woff2",
		"font/woff2",
	],
] as const;
let temp: string;
let server: ReturnType<typeof createApp>;
let origin: string;

beforeAll(async () => {
	temp = await mkdtemp(join(tmpdir(), "rastro-http-"));
	const root = join(temp, "rastro-app");
	for (const [path] of assets) {
		const file = join(root, path);
		await mkdir(join(file, ".."), { recursive: true });
		await writeFile(file, path);
	}
	await writeFile(join(root, "private.js"), "privado");
	server = createApp(root);
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string")
		throw new Error("Puerto ausente");
	origin = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
	if (server?.listening) {
		const closed = once(server, "close");
		server.close();
		await closed;
	}
	if (temp) await rm(temp, { recursive: true, force: true });
});

function post(value: unknown) {
	return fetch(`${origin}/api/run`, {
		method: "POST",
		headers: {
			Origin: origin,
			"Content-Type": "application/json; charset=utf-8",
		},
		body: JSON.stringify(value),
	});
}

// Conservar sin normalizar la ruta enviada y permitir pruebas de Host y de fragmentos.
function raw(path: string, host?: string, chunks?: string[]) {
	return new Promise<number | undefined>((resolve, reject) => {
		const req = request(
			origin,
			{
				path,
				method: chunks ? "POST" : "GET",
				headers: {
					host: host ?? new URL(origin).host,
					"Content-Type": "application/json",
				},
			},
			(res) => {
				res.resume();
				resolve(res.statusCode);
			},
		);
		req.on("error", reject);
		for (const chunk of chunks ?? []) req.write(chunk);
		req.end();
	});
}

describe("Rastro local", () => {
	it("conserva las personas, eventos, hilos y métricas de la mesa", async () => {
		const response = await fetch(`${origin}/api/mesa`);
		expect(response.status).toBe(200);
		expect(response.headers.get("cache-control")).toBe("no-store");
		const data = await response.json();
		expect(Object.keys(data)).toEqual([
			"mode",
			"run",
			"seed",
			"headlines",
			"facts",
			"people",
			"groups",
			"A",
			"B",
		]);
		expect(data).toMatchObject({
			mode: "mesa",
			run: mesaRun,
			seed: 419,
			headlines: spec.headlines,
			facts: spec.facts,
		});
		expect(data.groups).toEqual(
			spec.communities.map(({ id, name }) => ({ id, name })),
		);
		expect(data.people).toMatchObject(fixture("mesa/personas"));
		expect(
			data.people.map((p: { alias: string; sprite: string }) => [
				p.alias,
				p.sprite,
			]),
		).toEqual([
			["Teo", "teo"],
			["Ada", "brote"],
			["Lía", "nube"],
			["Nico", "chispa"],
			["Rui", "jefe"],
			["Mara", "luna"],
		]);
		for (const arm of ["A", "B"]) {
			const events = fixture(`mesa/eventos-${arm}`);
			expect(data[arm]).toEqual({
				events,
				threads: [fixture(`mesa/hilo-${arm}`)],
				metrics: summarize(events, 6),
			});
		}
	});
	it("la demo es idéntica a Nimbo 419 enviado por POST", async () => {
		const demo = await (await fetch(`${origin}/api/demo`)).json();
		expect(demo.mode).toBe("run");
		expect(demo.run).toMatch(/^n419-[0-9a-f]{16}$/);
		expect(demo.people[0].id).toBe("p001");
		expect(
			new Set(demo.people.map((p: { alias: string }) => p.alias)).size,
		).toBe(300);
		expect(demo.A.metrics.initial).toBe(180);
		expect(await (await post(config)).json()).toEqual(demo);
	}, 15000);
	it("admite A/A, una población de 90 y puentes desactivados", async () => {
		const headlines = { A: "Álbum de prueba", B: "Álbum de prueba" };
		const data = await (
			await post({ headlines, seed: 0, population: 90, bridges: false })
		).json();
		expect(data.run).toMatch(/^n0-[0-9a-f]{16}$/);
		expect(data.headlines).toEqual(headlines);
		expect(data.people).toHaveLength(90);
		expect(data.A.metrics.initial).toBe(54);
		expect(data.A.metrics.cross_first).toBe(0);
		expect(data.A.metrics).toEqual(data.B.metrics);
	});
	it("acepta solo los perfiles locales previstos y semillas válidas", () => {
		for (const population of [90, 300, 1000, 10000]) {
			expect(isRequest({ ...config, population, seed: 2147483647 })).toBe(true);
		}
	});
	it.each([
		{ seed: -1 },
		{ seed: 2147483648 },
		{ seed: 0.5 },
		{ seed: "419" },
		{ population: 301 },
		{ population: 10001 },
		{ bridges: 1 },
		{ headlines: { A: "", B: "B" } },
		{ headlines: { A: " ", B: "B" } },
		{ headlines: { A: "A", B: "b".repeat(181) } },
		{ headlines: { A: "A" } },
		{ headlines: { ...spec.headlines, C: "C" } },
		{ id: "otro" },
		{ limits: { max_calls: 1 } },
		{ mode: "live" },
		{ run: "../un-id" },
	])("rechaza configuraciones inválidas o adicionales %#", async (change) => {
		expect((await post({ ...config, ...change })).status).toBe(400);
	});
	it("limita el cuerpo incluso en transferencias fragmentadas", async () => {
		expect((await post("x".repeat(8192))).status).toBe(413);
		expect(
			await raw("/api/run", undefined, ["x".repeat(4096), "y".repeat(4097)]),
		).toBe(413);
		expect(await raw("/api/run", undefined, ["{"])).toBe(400);
		expect(
			(await fetch(`${origin}/api/run`, { method: "POST", body: "{}" })).status,
		).toBe(415);
	});
	it("rechaza otros orígenes, hosts y métodos", async () => {
		expect(await raw("/api/mesa", "externo.invalid")).toBe(403);
		expect(
			(
				await fetch(`${origin}/api/mesa`, {
					headers: { Origin: "https://externo.invalid" },
				})
			).status,
		).toBe(403);
		expect((await fetch(`${origin}/api/run`)).status).toBe(405);
		expect((await fetch(`${origin}/api/demo`, { method: "POST" })).status).toBe(
			405,
		);
	});
	it.each(assets)("entrega el recurso %s", async (file, path, type) => {
		const response = await fetch(origin + path);
		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toContain(type);
		expect(await response.text()).toBe(file);
	});
	it("la raíz abre /start y conserva la query", async () => {
		const r = await fetch(origin + "/?run=x", { redirect: "manual" });
		expect(r.status).toBe(302);
		expect(r.headers.get("location")).toBe("/start?run=x");
	});
	it.each([
		"/private.js",
		"/../private.js",
		"/%2e%2e/private.js",
		"/..%5cprivate.js",
		"//private.js",
		"/sprites/",
		"/fonts/",
		"/package.json",
		"/api/mesa/otro",
		"/web/",
		"/.env",
	])("no publica %s", async (path) => {
		expect(await raw(path)).toBe(404);
	});
});
