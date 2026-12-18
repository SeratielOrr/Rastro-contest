// P2 · Lo que un visitante nuevo necesita en G4 y todavía no existe en contest 47a97dc9.
// Cada prueba falla hoy y pasa cuando la tarea dueña entrega. node --test tests/ux-g4.mjs
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { startServer } from "./shell-helpers.mjs";

const PORT = Number(process.env.UX_G4_CDP_PORT ?? 9492);
const T = { timeout: 180000 };
let server;
let chrome;
let p;
const ready = async (expr = "document.body.dataset.ready==='1'") => {
	await p.waitFor(expr, 90000);
	await sleep(400);
};

before(async () => {
	server = await startServer();
	chrome = await launchChrome({ port: PORT });
	p = await Page.open(PORT);
	await p.setViewport(1440, 900);
}, T);
after(async () => {
	p?.close();
	chrome?.proc.kill();
	await server?.close();
});

describe("UX-G1 · every room in the bar is built", () => {
	for (const [path, owner] of [
		["/start", "T10"],
		["/proof", "T12"],
	])
		it(`${path} is not the placeholder (owner ${owner})`, T, async () => {
			await p.goto(`${server.base}${path}?lang=en&legend=0`);
			await ready();
			assert.notEqual(await p.eval("document.getElementById('sh-main').dataset.view"), "_placeholder");
			assert.doesNotMatch(await p.eval("document.getElementById('sh-main').innerText"), /not built yet/);
		});
});

describe("UX-G2 · the City shows the run chosen in the bar", () => {
	for (const run of ["bolsillo-a", "bolsillo-b"])
		it(`/city?run=${run}: no 'does not match' notice (owner T11)`, T, async () => {
			await p.goto(`${server.base}/city?lang=en&legend=0&run=${run}`);
			await ready("document.body.dataset.shell==='1' && document.body.dataset.ready==='1'");
			await sleep(800);
			assert.doesNotMatch(await p.eval("document.body.innerText"), /does not match this local case/);
		});
	it("a segment link from the Report opens that segment in the City (owner T11 / T08)", T, async () => {
		await p.goto(`${server.base}/report?lang=en&run=bolsillo-a&legend=0`);
		await ready();
		const href = await p.eval("document.querySelector('tr[data-seg] a[href^=\"/city\"]')?.getAttribute('href')");
		assert.ok(href, "no segment link in the report");
		await p.goto(`${server.base}${href}&lang=en&legend=0`);
		await ready("document.body.dataset.shell==='1' && document.body.dataset.ready==='1'");
		await sleep(800);
		const url = await p.eval("location.search");
		assert.match(url, /segment/, `segment lost: ${url}`);
	});
});

describe("UX-G3 · Country data offers the contest rules", () => {
	it("/data lists rules 1.1c, the version the contest runs use (owner T07)", T, async () => {
		await p.goto(`${server.base}/data?lang=en`);
		await ready();
		const versions = await p.eval("[...document.querySelectorAll('#sh-main select option')].map(o=>o.value||o.textContent)");
		assert.ok(versions.some((v) => /1\.1c/.test(v)), `versions: ${versions.join(", ")}`);
	});
});