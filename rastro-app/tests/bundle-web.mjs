import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/server/http.ts";

// T05 · la suite web llega a /api/runs por el servidor real.
test("GET /api/runs lists the bundled runs and pages a run's decisions", async () => {
	const server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	try {
		const base = `http://127.0.0.1:${server.address().port}`;
		const list = await (await fetch(`${base}/api/runs`)).json();
		const run = list.runs.find((r) => r.id === "bolsillo-a-1.0");
		assert.ok(run, "bolsillo-a-1.0 is listed");
		assert.equal(run.size, 10000);
		const page = await (await fetch(`${base}/api/runs/${run.id}/decisions?limit=3`)).json();
		assert.equal(page.rows.length, 3);
		assert.equal(page.total, 10000);
		const missing = await fetch(`${base}/api/runs/nope`);
		assert.equal(missing.status, 404);
		assert.equal((await missing.json()).error, "Unknown run: nope");
	} finally {
		server.close();
	}
});