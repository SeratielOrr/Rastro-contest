// T08 · Sala del informe: render con y sin lectura (criterio A1.3), aviso sintético (B7.4), citas que abren la ficha y
// la Ciudad, ruta /api/report y HTML autónomo. node --test tests/report-web.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { goodReading, writeMiniRun } from "./report-fixtures.ts";
import { room } from "../src/report/room.ts";
import * as route from "../src/server/routes/report.ts";
import { compareHTML, reportHTML, standaloneHTML } from "../web/views/report.js";

const css = readFileSync(new URL("../web/views/report.css", import.meta.url), "utf8");
const ctx = (run) => ({ run, lang: "en" });

test("report-without-reading: exact tables only and the sentence", () => {
	const { dir } = writeMiniRun();
	const r = room(dir);
	const html = reportHTML(r, ctx("mini"));
	assert.match(html, /No reading for this run/);
	assert.ok(!html.includes("rp-claim"));
	assert.ok(html.includes('data-dim="sector"') && html.includes("Retail trade") && html.includes("Comercio al por menor"));
	assert.match(html, /Synthetic people\. Not validated against real people\./);
	assert.match(html, /href="#not-proven"/);
});

test("with a reading: n of m verified, advice first, citations open the Min card, the City and the project line", () => {
	const bad = goodReading();
	bad.claims[0] = { ...bad.claims[0], direction: "lower" };
	const { dir } = writeMiniRun(bad);
	const html = reportHTML(room(dir), ctx("mini"));
	assert.match(html, /7 of 8 claims verified/);
	assert.ok(html.indexOf("What to change") < html.indexOf("Other verified findings"));
	assert.ok(html.indexOf("What to change") < html.indexOf("How it travelled"));
	assert.ok(!html.includes('data-claim="C1"'), "withheld claim is not shown");
	assert.match(html, /Withheld claims<\/summary>|Withheld claims: 1/);
	assert.ok(html.includes('href="/api/runs/mini/min/MIN-0419-00001"'));
	assert.ok(html.includes('href="/city?run=mini&amp;min=MIN-0419-00001"'));
	assert.ok(html.includes('href="/project?run=mini&amp;file=anuncio-A.txt&amp;line=1"'));
	assert.ok(html.includes("Why should I believe this?"));
	// Ningún número escrito por el modelo: los valores junto a C2 son los de exact.json.
	assert.ok(!/[0-9]/.test(goodReading().claims.map((c) => c.say).join(" ")));
	assert.match(html, /<p class="rp-facts">[0-9.]+% of 80 Mins name/);
});

test("A/B view and a self-contained HTML file", () => {
	const a = room(writeMiniRun(goodReading()).dir);
	const b = room(writeMiniRun().dir);
	const ab = compareHTML(a, b, ctx("mini"));
	assert.match(ab, /A\/B · mini vs mini/);
	assert.match(ab, /Synthetic people/);
	const file = standaloneHTML(a, css, ctx("mini"));
	assert.ok(file.startsWith("<!doctype html>"));
	assert.ok(!/<script|src=["']http|<link /i.test(file), "no scripts and no external resources");
	assert.match(file, /8 of 8 claims verified/);
});

test("route /api/report/:id serves the room and 404s an unknown run", async (t) => {
	const { dir } = writeMiniRun(goodReading());
	const root = join(dir, "..", "app");
	mkdirSync(join(root, "runs"), { recursive: true });
	const prev = process.env.RASTRO_RUNS_DIR;
	process.env.RASTRO_RUNS_DIR = dirname(dir);
	t.after(() => {
		if (prev === undefined) delete process.env.RASTRO_RUNS_DIR;
		else process.env.RASTRO_RUNS_DIR = prev;
	});
	const server = createServer((req, res) => {
		const path = req.url.split("?")[0];
		if (route.match(path, req.method)) return route.handle({ req, res, path, root });
		res.writeHead(404).end();
	});
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	t.after(() => server.close());
	const base = `http://127.0.0.1:${server.address().port}`;
	const ok = await fetch(`${base}/api/report/mini`);
	assert.equal(ok.status, 200);
	const body = await ok.json();
	assert.equal(body.reading_note, "8 of 8 claims verified");
	assert.equal(body.reading.claims_shown.length, 8);
	const claims = await (await fetch(`${base}/api/report/mini/claims`)).json();
	assert.equal(claims.reading.verified, 8);
	const none = await fetch(`${base}/api/report/nope`);
	assert.equal(none.status, 404);
	assert.deepEqual(await none.json(), { error: "Unknown run: nope" });
	assert.equal(route.match("/api/report/mini", "POST"), false);
	// Una lectura nueva invalida la caché.
	const r2 = goodReading();
	r2.claims = r2.claims.slice(1, 3);
	writeFileSync(join(dir, "readings", "sector-read.json"), JSON.stringify(r2));
	const later = new Date(Date.now() + 5000);
	(await import("node:fs")).utimesSync(join(dir, "readings", "sector-read.json"), later, later);
	assert.equal((await (await fetch(`${base}/api/report/mini`)).json()).reading_note, "2 of 2 claims verified");
});