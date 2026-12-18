// T13 · Trabajos de simulación: inicio, progreso, tope, cancelar, reanudar, servidor reiniciado, chequeo de precio sembrado.
// Sin red: decisor de prueba (mins/runner/calls.mjs → fixtureAnswer) con caché propia en una carpeta temporal.
import { createHash } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createJobManager, type Job, type JobManager } from "../src/jobs/manager.ts";
import { jobRoutes } from "../src/server/routes/jobs.ts";

const tmp = mkdtempSync(join(tmpdir(), "t13-jobs-"));
const runsDir = join(tmp, "runs");
const stateDir = join(tmp, "state");
const PROPOSAL = "rastro-app/src/intake/evidence/r10/idea/proposal.json";
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const opts = { stateDir, runsDir, allowFixture: true, pollMs: 200, env: { ...process.env, MINS_REGLAS: "" } };

async function until(m: JobManager, id: string, ok: (j: Job) => boolean, ms = 240_000) {
	const t0 = Date.now();
	for (;;) {
		const j = m.get(id);
		if (ok(j)) return j;
		if (Date.now() - t0 > ms) throw new Error(`timeout: ${JSON.stringify(j)}`);
		await new Promise((r) => setTimeout(r, 250));
	}
}
const fin = (j: Job) => !["running", "estimating"].includes(j.state);

describe("simulation jobs", () => {
	it("runs a Quick job end to end with no network, stops at the cap, resumes and renders a bundle", async () => {
		const m = createJobManager({ ...opts, autoResume: false });
		const req = { proposal: { file: PROPOSAL }, mode: "quick" as const, size: 40, decider: { fixture: {} } };
		const est = (await m.estimate(req)) as { calls: { to_make: number }; mode_label: string };
		expect(est.mode_label).toBe("Quick: 40 Mins");
		expect(est.calls.to_make).toBe(40 * 3 + 40);
		const j = m.start({ ...req, cap: 50 });
		expect(() => m.start(req)).toThrow(/already running/);
		const capped = await until(m, j.id, fin);
		expect(capped.state).toBe("stopped_cap");
		expect(capped.calls.done).toBe(50);
		const calls = JSON.parse(readFileSync(join(stateDir, j.id, "run", "calls.json"), "utf8"));
		expect(calls.made).toBe(50);
		m.resume(j.id, { cap: 1000 });
		const done = await until(m, j.id, fin);
		expect(done.state).toBe("done");
		expect(done.calls.done).toBe(160);
		expect(done.report_url).toBe(`/report?run=${done.bundle}`);
		expect(done.health?.price_never_lowers?.status).toBe("pass");
		expect(done.health?.money_lock?.status).toBe("pass");
		expect(done.health?.repeatable?.status).toBe("pass");
		const b = JSON.parse(readFileSync(join(runsDir, done.bundle as string, "bundle.json"), "utf8"));
		for (const f of b.files as { path: string; sha256: string }[]) expect(createHash("sha256").update(readFileSync(join(runsDir, done.bundle as string, f.path))).digest("hex")).toBe(f.sha256);
		const { room } = await import("../src/report/room.ts");
		const r = room(join(runsDir, done.bundle as string));
		expect(r.run.mode).toBe("quick");
		expect(r.tables.length).toBeGreaterThan(5);
		m.close();
	}, 300_000);

	it("refuses Quick and Full without a model key instead of falling back to machine accounts", async () => {
		const m = createJobManager({ ...opts, autoResume: false });
		expect(() =>
			m.start({ proposal: { file: PROPOSAL }, mode: "quick", size: 10 }),
		).toThrow(/need a model key/);
		await expect(
			m.estimate({ proposal: { file: PROPOSAL }, mode: "full", size: 10 }),
		).rejects.toThrow(/need a model key/);
		// Formula no pide llave.
		expect(() =>
			m.start({ proposal: { file: PROPOSAL }, mode: "formula", size: 5 }),
		).not.toThrow();
		m.close();
	}, 120_000);

	it("turns the price check red when a planted answer lowers intention as the price drops", async () => {
		const m = createJobManager({ ...opts, stateDir: join(tmp, "state-plant"), autoResume: false });
		const j = m.start({ proposal: { file: PROPOSAL }, mode: "quick", size: 30, decider: { fixture: { plant: "price" } } });
		const done = await until(m, j.id, fin);
		expect(done.state).toBe("done");
		expect(done.health?.price_never_lowers?.status).toBe("fail");
		expect(done.health?.price_mean_not_lower?.status).toBe("fail");
		expect(done.notes[0]).toMatch(/re-ask noise/);
		m.close();
	}, 300_000);

	it("cancels a running job, and a restarted server resumes an interrupted one from the cache", async () => {
		const sd = join(tmp, "state-cancel");
		const m = createJobManager({ ...opts, stateDir: sd, autoResume: false });
		const j = m.start({ proposal: { file: PROPOSAL }, mode: "quick", size: 30, decider: { fixture: { ms: 150 } } });
		await until(m, j.id, (x) => x.state === "running" && x.calls.done > 5);
		m.cancel(j.id);
		const c = await until(m, j.id, fin);
		expect(c.state).toBe("cancelled");
		expect(c.calls.done).toBeLessThan(120);
		// Un proceso matado a la mitad (servidor caído): job.json dice running con un pid que ya no existe.
		const k = m.resume(j.id);
		const before = c.calls.done;
		const mid = await until(m, k.id, (x) => x.state === "running" && x.calls.done > before + 3, 60_000);
		expect(mid.calls.done).toBeLessThan(120);
		process.kill(mid.pid as number);
		m.close();
		const m2 = createJobManager({ ...opts, stateDir: sd });
		const done = await until(m2, j.id, (x) => x.state === "done");
		expect(done.calls.done).toBe(120);
		expect(existsSync(join(runsDir, done.bundle as string, "bundle.json"))).toBe(true);
		m2.close();
	}, 300_000);

	it("serves the API with validation and one job at a time", async () => {
		const m = createJobManager({ ...opts, stateDir: join(tmp, "state-http"), autoResume: false });
		const h = jobRoutes(m);
		const srv = createServer((req, res) => {
			void h(req, res, (req.url ?? "").split("?")[0] ?? "").then((ok) => {
				if (!ok) res.writeHead(404).end();
			});
		});
		srv.listen(0, "127.0.0.1");
		await once(srv, "listening");
		const port = (srv.address() as { port: number }).port;
		const call = (method: string, path: string, body?: unknown) =>
			new Promise<{ status: number; json: Record<string, unknown> }>((ok, fail) => {
				const data = body === undefined ? undefined : JSON.stringify(body);
				const r = request({ host: "127.0.0.1", port, method, path, headers: data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {} }, (res) => {
					let t = "";
					res.on("data", (c) => (t += c));
					res.on("end", () => ok({ status: res.statusCode ?? 0, json: JSON.parse(t || "{}") }));
				});
				r.on("error", fail);
				r.end(data);
			});
		expect((await call("GET", "/api/jobs")).json).toEqual({ current: null, history: [] });
		expect((await call("POST", "/api/jobs", { proposal: { file: PROPOSAL }, mode: "huge" })).status).toBe(400);
		expect((await call("POST", "/api/jobs", { proposal: { project: "../x" }, mode: "quick" })).status).toBe(400);
		expect((await call("POST", "/api/jobs", { proposal: { file: PROPOSAL }, mode: "quick", decider: { account: "SubQ" } })).status).toBe(400);
		const f = await call("POST", "/api/jobs", { proposal: { file: PROPOSAL }, mode: "formula", size: 50 });
		expect(f.status).toBe(202);
		expect((await call("POST", "/api/jobs", { proposal: { file: PROPOSAL }, mode: "formula" })).status).toBe(409);
		const id = f.json.id as string;
		const done = await until(m, id, fin);
		expect(done.state).toBe("done");
		expect(done.mode_label).toBe("Formula: no model, intention from rules only");
		expect(done.calls.done).toBe(0);
		expect((await call("GET", `/api/jobs/${id}`)).json.state).toBe("done");
		expect((await call("GET", "/api/jobs/job-nope")).status).toBe(404);
		srv.close();
		m.close();
	}, 300_000);
});