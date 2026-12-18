import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server/http.ts";

// T05 · contrato del run bundle: esquema, determinismo, paginado, id desconocido y tarjeta de Min.
const app = new URL("../", import.meta.url);
const RUN = "bolsillo-a-1.0";
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
type Check = ((v: unknown) => boolean) & { errors?: unknown[] | null };
interface Bundle {
	schemaValidator(def?: string): Check | undefined;
	verify(id: string): { id: string; files: number; problems: string[] };
	build(dir: string, opts: { id: string; created?: string }): unknown;
	diff(
		a: string,
		b: string,
	): {
		same: boolean;
		changes: { what: string }[];
		files: { path: string }[];
	};
}
let bundle: Bundle;
let temp: string;
let server: ReturnType<typeof createApp>;
let origin: string;

async function get(path: string) {
	const req = request(`${origin}${path}`, {
		headers: { host: new URL(origin).host },
	});
	req.end();
	const [res] = (await once(req, "response")) as [
		import("node:http").IncomingMessage,
	];
	const chunks: Buffer[] = [];
	for await (const c of res) chunks.push(c as Buffer);
	const body = Buffer.concat(chunks);
	return {
		status: res.statusCode,
		headers: res.headers,
		body,
		json: () => JSON.parse(body.toString("utf8")),
	};
}

beforeAll(async () => {
	temp = await mkdtemp(join(tmpdir(), "rastro-bundle-"));
	bundle = (await import(
		/* @vite-ignore */ new URL("../scripts/bundle.mjs", import.meta.url).href
	)) as Bundle;
	server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("no port");
	origin = `http://127.0.0.1:${address.port}`;
}, 30000);
afterAll(async () => {
	server?.close();
	await rm(temp, { recursive: true, force: true });
});

function inRuns<T>(dir: string, fn: () => T): T {
	process.env.RASTRO_RUNS_DIR = dir;
	try {
		return fn();
	} finally {
		delete process.env.RASTRO_RUNS_DIR;
	}
}

const valid = (def: string | undefined, value: unknown) => {
	const check = bundle.schemaValidator(def);
	const ok = check?.(value);
	expect(check?.errors ?? null, def).toBeNull();
	return ok;
};

describe("run bundle", () => {
	it("the shipped bundle verifies and its manifest matches the schema", async () => {
		const r = bundle.verify(RUN);
		expect(r.problems).toEqual([]);
		const m = JSON.parse(
			await readFile(new URL(`runs/${RUN}/bundle.json`, app), "utf8"),
		);
		expect(valid(undefined, m)).toBe(true);
		expect(m.size).toBe(10000);
		expect(
			Object.values(m.health_checks).map(
				(c) => (c as { status: string }).status,
			),
		).toEqual(["pass", "pass", "pass"]);
	});

	it("verify catches a changed byte and an extra file", async () => {
		const { cp, writeFile, appendFile } = await import("node:fs/promises");
		const dir = join(temp, "tamper");
		await cp(new URL(`runs/${RUN}/`, app), join(dir, RUN), { recursive: true });
		await appendFile(join(dir, RUN, "proposal.json"), " ");
		await writeFile(join(dir, RUN, "extra.json"), "{}");
		const r = inRuns(dir, () => bundle.verify(RUN));
		expect(r.problems.join("\n")).toMatch(/proposal\.json: .*bytes/);
		expect(r.problems.join("\n")).toMatch(/sha256 differs/);
		expect(r.problems.join("\n")).toMatch(/unlisted file extra\.json/);
	});

	it("a fresh build gives the same bytes as the shipped build (A2.3)", async () => {
		const shipped = JSON.parse(
			await readFile(new URL(`runs/${RUN}/bundle.json`, app), "utf8"),
		);
		const mins = new URL("../mins/corridas-1.0", app).pathname.replace(
			/^\/([A-Za-z]:)/,
			"$1",
		);
		// Un build de 10,000 Mins; el otro es el bundle del repo, construido antes con el mismo comando.
		inRuns(temp, () =>
			bundle.build(mins, { id: RUN, created: shipped.created }),
		);
		const fresh = await readFile(join(temp, RUN, "bundle.json"));
		expect(sha(fresh)).toBe(
			sha(await readFile(new URL(`runs/${RUN}/bundle.json`, app))),
		);
		for (const f of shipped.files)
			expect(sha(await readFile(join(temp, RUN, f.path))), f.path).toBe(
				f.sha256,
			);
		expect(inRuns(temp, () => bundle.verify(RUN)).problems).toEqual([]);
	}, 120000);

	it("diff lists what changed between two runs", async () => {
		const { cp, writeFile } = await import("node:fs/promises");
		const dir = join(temp, "diff");
		await cp(new URL(`runs/${RUN}/`, app), join(dir, "a"), { recursive: true });
		await cp(new URL(`runs/${RUN}/`, app), join(dir, "b"), { recursive: true });
		expect(inRuns(dir, () => bundle.diff("a", "b")).same).toBe(true);
		const m = JSON.parse(await readFile(join(dir, "b", "bundle.json"), "utf8"));
		m.rules.version = "1.1";
		m.files[0].sha256 = "0".repeat(64);
		await writeFile(join(dir, "b", "bundle.json"), JSON.stringify(m));
		const d = inRuns(dir, () => bundle.diff("a", "b"));
		expect(d.same).toBe(false);
		expect(d.changes.map((c) => c.what)).toEqual(["rules"]);
		expect(d.files.map((f) => f.path)).toEqual([m.files[0].path]);
	});

	it("decisions rows follow the dictionary and the fixed segments match exact.json", async () => {
		const dict = JSON.parse(
			await readFile(new URL("src/bundle/dictionary.json", app), "utf8"),
		);
		const keys = dict.decisions
			.filter((f: { optional?: boolean }) => !f.optional)
			.map((f: { key: string }) => f.key);
		const page = (await get(`/api/runs/${RUN}/decisions?limit=5`)).json();
		for (const row of page.rows) expect(Object.keys(row)).toEqual(keys);
		const exact = (await get(`/api/runs/${RUN}/exact`)).json();
		for (const s of exact.segmentos) {
			const p = (
				await get(`/api/runs/${RUN}/decisions?segment=${s.seg}&limit=1`)
			).json();
			expect(p.total, s.seg).toBe(s.n);
		}
		for (const [dim, map] of Object.entries(dict.labels) as [
			string,
			Record<string, { en: string; es: string }>,
		][])
			for (const [k, v] of Object.entries(map))
				expect(v.en && v.es, `${dim}.${k}`).toBeTruthy();
	}, 60000);
});

describe("/api/runs", () => {
	it("lists runs and serves the manifest", async () => {
		const list = await get("/api/runs");
		expect(list.status).toBe(200);
		expect(valid("runList", list.json())).toBe(true);
		expect(list.json().runs.map((r: { id: string }) => r.id)).toContain(RUN);
		const m = await get(`/api/runs/${RUN}`);
		expect(valid(undefined, m.json())).toBe(true);
	});

	it("pages decisions and never returns the whole file by default", async () => {
		const first = await get(`/api/runs/${RUN}/decisions`);
		const p = first.json();
		expect(valid("decisionsPage", p)).toBe(true);
		expect(p.total).toBe(10000);
		expect(p.rows).toHaveLength(100);
		const second = (
			await get(`/api/runs/${RUN}/decisions?min=${p.next}`)
		).json();
		expect(second.rows[0].min_id > p.rows.at(-1).min_id).toBe(true);
		const rural = (
			await get(`/api/runs/${RUN}/decisions?segment=place:rural&limit=1000`)
		).json();
		expect(valid("decisionsPage", rural)).toBe(true);
		expect(
			rural.rows.every((r: { place: string }) => r.place === "rural"),
		).toBe(true);
		let seen = rural.rows.length;
		let next = rural.next;
		while (next) {
			const page = (
				await get(
					`/api/runs/${RUN}/decisions?segment=place:rural&limit=1000&min=${next}`,
				)
			).json();
			seen += page.rows.length;
			next = page.next;
		}
		expect(seen).toBe(rural.total);
		for (const bad of [
			"limit=0",
			"limit=5000",
			"limit=x",
			"min=abc",
			"segment=nope",
		]) {
			const r = await get(`/api/runs/${RUN}/decisions?${bad}`);
			expect(r.status, bad).toBe(400);
			expect(valid("error", r.json())).toBe(true);
		}
	});

	it("a Min card round trip matches its row and its deliveries", async () => {
		const page = (
			await get(`/api/runs/${RUN}/decisions?segment=S01&limit=50`)
		).json();
		const row = page.rows.find(
			(r: { heard_from: string | null }) => r.heard_from,
		);
		const card = (await get(`/api/runs/${RUN}/min/${row.min_id}`)).json();
		expect(valid("minCard", card)).toBe(true);
		expect(card.min).toEqual(row);
		expect(card.segments).toContain("S01");
		expect(card.received).toEqual({
			round: row.round,
			from: row.heard_from,
			to: row.min_id,
			layer: row.layer,
		});
		const sender = (await get(`/api/runs/${RUN}/min/${row.heard_from}`)).json();
		expect(sender.sent.some((e: { to: string }) => e.to === row.min_id)).toBe(
			true,
		);
	});

	it("serves exact, readings and receipts with the manifest sha256", async () => {
		const m = (await get(`/api/runs/${RUN}`)).json();
		const exact = await get(`/api/runs/${RUN}/exact`);
		expect(exact.headers.etag).toBe(
			`"${m.files.find((f: { path: string }) => f.path === "exact.json").sha256}"`,
		);
		expect(sha(exact.body)).toBe(exact.headers.etag?.slice(1, -1));
		const reading = await get(`/api/runs/${RUN}/readings/salida-L`);
		expect(reading.status).toBe(200);
		expect(reading.json().segmentos).toHaveLength(40);
		const rec = (await get(`/api/runs/${RUN}/receipts`)).json();
		expect(valid("receiptList", rec)).toBe(true);
		expect(rec.receipts.map((r: { read: string }) => r.read)).toEqual([
			"salida-C1",
			"salida-C2",
			"salida-L",
		]);
	});

	it("serves a project file of a bundled run at its line (the report's project citation)", async () => {
		const r = await get(
			"/api/runs/bolsillo-a-1.1c/project?file=landing.md&line=9",
		);
		expect(r.status).toBe(200);
		const j = r.json();
		expect(j.file).toBe("landing.md");
		expect(j.line).toBe(9);
		expect(j.text.split(/\r?\n/)[8]).toContain("Controla tus gastos");
		const bad = await get(
			"/api/runs/bolsillo-a-1.1c/project?file=..%2Fbundle.json",
		);
		expect(bad.status).toBe(400);
		const missing = await get("/api/runs/bolsillo-a-1.1c/project?file=nope.md");
		expect(missing.status).toBe(404);
	});

	it("unknown ids give a clear 404 in English", async () => {
		const cases: [string, RegExp][] = [
			["/api/runs/nope", /^Unknown run: nope$/],
			["/api/runs/..%2f..%2fpackage", /^Unknown run/],
			["/api/runs/nope/decisions", /^Unknown run: nope$/],
			[
				`/api/runs/${RUN}/min/MIN-0419-99999`,
				/^Unknown Min in run bolsillo-a-1.0: MIN-0419-99999$/,
			],
			[
				`/api/runs/${RUN}/readings/nope`,
				/^Run bolsillo-a-1.0 has no readings\/nope\.json$/,
			],
			[`/api/runs/${RUN}/other`, /^Unknown route/],
		];
		for (const [path, msg] of cases) {
			const r = await get(path);
			expect(r.status, path).toBe(404);
			expect(valid("error", r.json())).toBe(true);
			expect(r.json().error, path).toMatch(msg);
		}
		const post = request(`${origin}/api/runs`, {
			method: "POST",
			headers: { host: new URL(origin).host },
		});
		post.end();
		const [res] = (await once(post, "response")) as [
			import("node:http").IncomingMessage,
		];
		res.resume();
		expect(res.statusCode).toBe(405);
	});
});
