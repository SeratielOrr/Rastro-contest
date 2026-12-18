// P2 · Pruebas de un visitante nuevo (ronda 1). Cada prueba es un hallazgo de docs/contest/ux/FINDINGS.md:
// falla hoy (contest 47a97dc9) y pasa cuando el dueño aplica el arreglo. node --test tests/ux-rooms.mjs
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { startServer } from "./shell-helpers.mjs";

const PORT = Number(process.env.UX_CDP_PORT ?? 9491);
const T = { timeout: 180000 };
let server;
let chrome;
let p;
const open = async (path) => {
	await p.goto(`${server.base}${path}`);
	await p.waitFor("document.body.dataset.ready==='1'", 90000);
	await sleep(300);
};
const main = () => p.eval("document.getElementById('sh-main')?.innerText ?? document.body.innerText");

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

describe("UX-B1 · the Project room opens from the bar", () => {
	it("/project mounts inside the shell: no room error, the intake form is there (owner T09)", T, async () => {
		await open("/project?lang=en&run=bolsillo-a&legend=0");
		assert.equal(await p.eval("document.body.dataset.error ?? null"), null, await main());
		assert.ok(await p.eval("!!document.querySelector('#sh-main textarea, #sh-main input[type=file]')"), "no place to drop a project");
		assert.match(await main(), /Your project/);
	});
});

describe("UX-C1 · a slow first report says it is loading", () => {
	it("/report on a run not read yet shows a loading line before the tables (owner T08 / T06)", T, async () => {
		// Server is fresh: bolsillo-b has no cache yet, the first /api/report takes seconds.
		await p.goto(`${server.base}/report?lang=en&run=bolsillo-b&legend=0`);
		const shown = await p.eval(
			"(()=>{const m=document.getElementById('sh-main');return {busy:m?.getAttribute('aria-busy'),text:(m?.innerText??'').trim(),ready:document.body.dataset.ready??null}})()",
		);
		if (shown.ready === "1") return; // already rendered: nothing to wait for
		assert.ok(shown.busy === "true" || /loading|reading|computing/i.test(shown.text), `blank room while loading: ${JSON.stringify(shown)}`);
	});
});

describe("UX-C2 · Spanish mode is Spanish in the Report room", () => {
	it("/report?lang=es has no English labels outside source data (owner T08)", T, async () => {
		await open("/report?lang=es&run=bolsillo-a&legend=0");
		const text = await main();
		const leaks = ["Values are age-weighted", "OVERALL ADOPTION", "repeatable: pass", "price never lowers", "money lock", "small n", "fixture proposal"].filter((w) =>
			text.toLowerCase().includes(w.toLowerCase()),
		);
		assert.deepEqual(leaks, []);
	});
});

describe("UX-C3 · one vocabulary (docs/contest/ux/GLOSSARY.md)", () => {
	it("the Story lens calls the proof room by the bar's name, 'Savant proof' (owner T06, en.json)", T, async () => {
		await p.goto(`${server.base}/story?lang=en&legend=0`);
		await p.waitFor("document.body.dataset.shell==='1' && document.querySelector('#detail')?.children.length", 90000);
		await sleep(500);
		assert.doesNotMatch(await p.eval("document.body.innerText"), /Proof of Savant/);
	});
	it("the Report room does not show build jargon such as 'fixture' to a visitor (owner T08)", T, async () => {
		await open("/report?lang=en&run=bolsillo-a&legend=0");
		assert.doesNotMatch(await main(), /\bfixture\b/i);
	});
});