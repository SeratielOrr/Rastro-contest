import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { request } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server/http.ts";
import { siblingOf, storyFor } from "../src/runs/story.ts";

// Item 240 · Historia sobre una corrida: cadena real, determinista, y ruta /api/runs/<id>/story.
const runs = fileURLToPath(new URL("../runs/", import.meta.url));
const sha = (value: unknown) =>
	createHash("sha256").update(JSON.stringify(value)).digest("hex");
const lines = (path: string) =>
	readFileSync(path, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((line) => JSON.parse(line) as Record<string, unknown>);

describe("Historia de una corrida", () => {
	it("sigue una cadena real y corta de la red de difusión", () => {
		const story = storyFor(runs, "bolsillo-a");
		expect(story).not.toBeNull();
		if (!story) return;
		expect(story.hasB).toBe(true);
		expect(story.chain.A.length).toBeGreaterThanOrEqual(4);
		const people = new Set(story.people.map((p) => p.id));
		for (const min of story.chain.A) expect(people.has(min)).toBe(true);
		for (const e of story.A.events) expect(people.has(e.person)).toBe(true);
		// La cadena usa entregas que existen en diffusion.jsonl, en el mismo orden de días.
		const edges = lines(join(runs, "bolsillo-a", "diffusion.jsonl")).filter(
			(e) => e.from,
		);
		for (let i = 0; i + 1 < story.chain.A.length; i++) {
			const from = story.chain.A[i];
			const to = story.chain.A[i + 1];
			expect(
				edges.some((e) => e.from === from && e.to === to),
				`${from} → ${to}`,
			).toBe(true);
		}
		// Los días crecen con los saltos: sin saltos atrás.
		const hops = story.A.events.filter((e) => e.action === "expose").map((e) => e.round);
		expect(hops).toEqual([...hops].sort((a, b) => a - b));
		expect(story.days).toBe(Math.max(...story.A.events.map((e) => e.round)));
	});

	it("es determinista: dos lecturas dan el mismo sha256 fijo", () => {
		const story = storyFor(runs, "bolsillo-a");
		expect(sha(story)).toBe(
			"5616c86e868bb91ba8a7f4480adf52c3f36b3e71907795b64a77e35f6008044a",
		);
		expect(sha(storyFor(runs, "bolsillo-a"))).toBe(sha(story));
	});

	it("los dos anuncios del experimento son las dos variantes", () => {
		const story = storyFor(runs, "bolsillo-a");
		expect(siblingOf(runs, "bolsillo-a")).toBe("bolsillo-b");
		expect(siblingOf(runs, "bolsillo-a-1.1c")).toBe("bolsillo-b-1.1c");
		expect(siblingOf(runs, "bolsillo-a-1.0")).toBeNull();
		expect(story?.headlines.A).not.toBe(story?.headlines.B);
		expect(story?.exact.n).toBe(10000);
	});

	it("sin segunda variante, B es A y la interfaz la oculta", () => {
		const story = storyFor(runs, "bolsillo-a-1.0");
		expect(story?.hasB).toBe(false);
		expect(story?.headlines.B).toBe(story?.headlines.A);
		expect(story?.B.events.length).toBe(story?.A.events.length);
	});

	it("una corrida desconocida no inventa datos", () => {
		expect(storyFor(runs, "no-such-run")).toBeNull();
	});

	it("cada persona de la historia usa una familia de sprites que existe", () => {
		// H11: the kawaii families replaced _generico; a story person must not point at a deleted folder.
		const dir = fileURLToPath(new URL("../../Rastro-Parque-Central/recursos/sprites/", import.meta.url));
		const families = new Set(
			readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name),
		);
		for (const id of ["bolsillo-a", "bolsillo-a-1.0"]) {
			const story = storyFor(runs, id);
			expect(story).not.toBeNull();
			for (const person of story?.people ?? [])
				expect(families.has(String(person.sprite)), `${id} ${String(person.id)}: ${String(person.sprite)}`).toBe(true);
		}
	});

	it("sin cadena muestra el anuncio directo y la reacción de cada Min que lo vio", () => {
		const { dir, id, ids } = writeRun();
		const story = storyFor(dir, id);
		expect(story).not.toBeNull();
		if (!story) return;
		expect(story.chain.A).toEqual([]);
		expect(story.A.chainless).toEqual({ shown: 3, total: 3 });
		// Nadie queda fuera: los Mins que vieron el anuncio están en la historia.
		expect(story.people.map((p) => p.id).sort()).toEqual([...ids].sort());
		// El anuncio directo y la reacción de cada uno, en el día 1 (ronda 0 + 1).
		const exposes = story.A.events.filter((e) => e.action === "expose");
		expect(exposes.map((e) => e.person).sort()).toEqual([...ids].sort());
		for (const e of exposes) expect(e.reason).toBe("direct");
		const reactions = story.A.events.filter((e) => e.reason === "reaction");
		expect(reactions).toHaveLength(ids.length);
		expect(reactions.map((e) => e.action)).toEqual(["read", "criticize", "share"]);
		for (const r of reactions)
			expect(exposes.find((e) => e.id === r.parent)?.person).toBe(r.person);
		// No hay cadena que detener: ninguna reacción se marca como final.
		expect(story.A.events.some((e) => e.stop)).toBe(false);
		expect(story.days).toBe(1);
	});

it("sin cadena y con 10,000 Mins la muestra se limita como la cadena", () => {
		const people = 10000;
		const { dir, id, ids } = writeRun("gran-sin-cadena", people);
		const story = storyFor(dir, id);
		expect(story).not.toBeNull();
		if (!story) return;
		// La misma cota que la cadena (MAX_CHAIN) y desempate por id: 10 Mins de 10,000.
		expect(story.A.chainless).toEqual({ shown: 10, total: people });
		expect(story.people.map((p) => p.id)).toEqual(ids.slice(0, 10));
		expect(story.A.events.filter((e) => e.action === "expose")).toHaveLength(10);
		expect(story.A.events.filter((e) => e.reason === "reaction")).toHaveLength(10);
		expect(story.days).toBe(1);
	});
	it("con reenvíos sigue usando la cadena, no el modo sin cadena", () => {
		const { dir, id } = writeRun("con-cadena", 3, true);
		const story = storyFor(dir, id);
		expect(story?.chain.A.length).toBeGreaterThan(0);
		expect(story?.A.chainless).toBeUndefined();
	});
});

// Corrida mínima sin cadena social: solo entregas directas del anuncio y las decisiones de cada Min.
function writeRun(id = "sin-cadena", people = 3, social = false) {
	const dir = mkdtempSync(join(tmpdir(), "rastro-story-"));
	const base = join(dir, id);
	mkdirSync(join(base, "index"), { recursive: true });
	const ids = Array.from({ length: people }, (_, i) => `MIN-0419-${String(i + 1).padStart(5, "0")}`);
	writeFileSync(
		join(base, "bundle.json"),
		JSON.stringify({
			format: "run-bundle-1",
			id,
			title: "Corrida sin cadena",
			created: "2026-12-15T00:00:00-06:00",
			size: people,
			seed: 7,
			mode: "quick",
			roles_mode: "neutral",
			rules: { version: "1.1" },
			country_pack: { id: "mx-inegi-2024" },
			messages: [{ id: "m-a", text: "Anuncio A: prueba" }],
		}),
	);
	const deliveries: { round: number; from: string | null; to: string; layer: string | null }[] = ids.map(
		(to) => ({ round: 0, from: null, to, layer: null }),
	);
	if (social) deliveries.push({ round: 1, from: ids[0] ?? "", to: ids[1] ?? "", layer: "familia" });
	writeFileSync(join(base, "diffusion.jsonl"), deliveries.map((d) => JSON.stringify(d)).join("\n"));
	writeFileSync(
		join(base, "decisions.jsonl"),
		ids.map((min_id, i) =>
			JSON.stringify({
				min_id,
				reaction: ["read_silent", "comment_critique", "share"][i % 3],
				intent: 0.5 - i / 10,
				place: "centro",
				gap: "precio",
				change: "mas_barato",
			}),
		).join("\n"),
	);
	writeFileSync(join(base, "exact.json"), JSON.stringify({ total: { n: people } }));
	writeFileSync(
		join(base, "index", "segments.json"),
		JSON.stringify({ dims: { place: { centro: ids } } }),
	);
	return { dir, id, ids };
}
describe("/api/runs/<id>/story", () => {
	let server: ReturnType<typeof createApp>;
	let origin = "";
	beforeAll(async () => {
		server = createApp();
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
	});
	afterAll(async () => {
		await new Promise((ok) => server.close(ok));
	});
	async function get(path: string) {
		const req = request(`${origin}${path}`, {
			headers: { host: new URL(origin).host },
		});
		req.end();
		const [res] = (await once(req, "response")) as [
			import("node:http").IncomingMessage,
		];
		const chunks: Buffer[] = [];
		for await (const chunk of res) chunks.push(chunk as Buffer);
		return {
			status: res.statusCode,
			body: JSON.parse(Buffer.concat(chunks).toString("utf8")),
		};
	}
	it("sirve la historia de la corrida y 404 para una desconocida", async () => {
		const ok = await get("/api/runs/bolsillo-a/story");
		expect(ok.status).toBe(200);
		expect(ok.body.mode).toBe("run");
		expect(ok.body.run).toBe("bolsillo-a");
		expect(ok.body.A.events.length).toBeGreaterThan(0);
		const missing = await get("/api/runs/no-such-run/story");
		expect(missing.status).toBe(404);
		expect(String(missing.body.error)).toContain("no-such-run");
	});
});
