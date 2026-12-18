// T10 · /start: el recorrido para alguien nuevo. node --test tests/start.mjs
// Pruebas puras (costos, errores, reanudar) y en Chrome headless (CDP):
//  - Replay desde un servidor nuevo hasta el informe dibujado en ≤ 60 s (criterio A2.5), solo con teclado.
//  - Quick con el proveedor en modo de prueba (sin red): una frase y un precio, lectura, gente, modelo.
//  - Recargar en cada paso reanuda; atrás y adelante; 390 px; llave rechazada; proyecto demasiado grande;
//  - sin español visible en "en" (detector de T06).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { detectorSource } from "./i18n-scan.mjs";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { pinLanguage } from "./shell-helpers.mjs";
import { FIXTURE_KEY, fixtureTransport, REJECTED_KEY, startStartServer } from "./start-helpers.mjs";
import { runLabel } from "../web/shell.js";
import { canAdvance, costLine, duration, freshState, learnTiming, MODES, mixTotal, PROBLEMS, problem, reportReady, resumeStep, STEPS, sentenceProject, tr } from "../web/views/start.js";

// Sin puertos fijos: Chrome en un puerto libre y perfil propio (launchChrome de T06), y el servidor también.
const freePort = () =>
	new Promise((ok, fail) => {
		const s = createServer();
		s.once("error", fail);
		s.listen(0, "127.0.0.1", () => {
			const { port } = s.address();
			s.close(() => ok(port));
		});
	});
// Chrome sin puerto fijo y con perfil propio. El launcher de T06 (c/t06 69481490) acepta port 0 y lee el
// puerto real de DevToolsActivePort; el anterior necesita un número, así que se le da uno libre. En los dos
// casos se usa chrome.port (o el pedido) y Chrome se cierra con close() si existe.
const T06_LAUNCHER = /DevToolsActivePort/.test(readFileSync(new URL("./shell-cdp.mjs", import.meta.url), "utf8"));
async function chromeFree(opts = {}) {
	const port = T06_LAUNCHER ? 0 : await freePort();
	const c = await launchChrome({ ...opts, port });
	c.port ||= port;
	return c;
}
const closeChrome = (c) => (typeof c?.close === "function" ? c.close() : c?.proc.kill());
const T = { timeout: 240000 };

describe("pure helpers", () => {
	it("six steps and three doors with the agreed names", () => {
		assert.deepEqual(
			STEPS.map((s) => s.title),
			["Drop your project", "Check what Savant understood", "Choose your people", "Connect your model", "Simulate", "Read the report"],
		);
		assert.deepEqual(
			Object.values(MODES).map((m) => [m.label, m.size]),
			[
				["See an example", 10000],
				["Try your own idea, quick", 300],
				["Run the full city", 10000],
			],
		);
	});
	it("every costly action states time, calls, cost and what happens without a key", () => {
		const q = costLine({ action: "simulate", mode: "quick" });
		assert.equal(q.calls, 601);
		assert.match(q.text, /about 601 model calls \(300 people × 2, plus 1 sector read\)/);
		assert.match(q.text, /without a key: replay the example run instead/);
		const f = costLine({ action: "simulate", mode: "full", hasKey: true });
		assert.equal(f.calls, 20001);
		assert.match(f.text, /^About 1 hour/);
		const r = costLine({ action: "read", tokens: 229000, model: "subq-savant-1.4" });
		assert.match(r.text, /1 call to subq-savant-1\.4 with about 229,000 input tokens/);
		assert.match(r.text, /without a key: fill the form by hand or replay the example/);
		assert.match(costLine({ action: "replay" }).text, /0 model calls · free · works without a key/);
		assert.match(costLine({ action: "load" }).text, /Nothing leaves this computer/);
		assert.match(costLine({ action: "test" }).text, /1 tiny call/);
	});
	it("after the first run the measured minutes replace the default", () => {
		let store = {};
		store = learnTiming(store, "quick", 5 * 60000);
		const c = costLine({ action: "simulate", mode: "quick", measured: store });
		assert.match(c.text, /^About 5 minutes \(measured on this computer\)/);
		store = learnTiming(store, "quick", 7 * 60000);
		assert.equal(store.quick, 6 * 60000);
		assert.equal(duration(20000), "under a minute");
		assert.equal(duration(70 * 60000), "about 1 hour 10 minutes");
	});
	it("server errors map to plain-English states with a next action", () => {
		assert.equal(problem({ status: 413, message: "The project is larger than 24 MB." }), "too-big");
		assert.equal(problem({ message: "Too many files (2500); the limit is 2000." }), "too-big");
		assert.equal(problem({ message: "The endpoint rejected the key." }), "key-rejected");
		assert.equal(problem({ status: 502, message: "AUTH: HTTP 401" }), "key-rejected");
		assert.equal(problem({ status: 400, message: "No key for the reader. Add one in Model settings, or use the manual form or Replay." }), "no-key");
		assert.equal(problem({ status: 409, message: "The project (~5,000,000 tokens) is larger than the reader's context." }), "context-small");
		assert.equal(problem({ message: "Job interrupted" }), "interrupted");
		for (const k of ["no-key", "key-rejected", "too-big", "interrupted", "context-small"]) {
			assert.ok(PROBLEMS[k].title && PROBLEMS[k].body && PROBLEMS[k].action, k);
			assert.ok(!/bundle|ledger|gate/i.test(Object.values(PROBLEMS[k]).join(" ")), `jargon in ${k}`);
		}
	});
	it("reload resumes at the furthest step reached, never beyond", () => {
		const s = { ...freshState("x"), mode: "quick", step: 3, reached: 3 };
		assert.equal(resumeStep(s, null), 3);
		assert.equal(resumeStep(s, "2"), 2);
		assert.equal(resumeStep(s, "6"), 3);
		assert.equal(resumeStep(s, "nonsense"), 3);
		assert.equal(resumeStep(null, "4"), 1);
	});
	it("a step only lets you go on when it has what the next one needs", () => {
		const s = freshState("x");
		assert.equal(canAdvance(s, 1), false);
		s.mode = "quick";
		assert.equal(canAdvance(s, 1), false);
		s.project = { id: "p" };
		assert.equal(canAdvance(s, 1), true);
		assert.equal(canAdvance(s, 2), false);
		s.people.where = "mix";
		s.people.mix = { a: 50, b: 40 };
		assert.equal(mixTotal(s.people.mix), 90);
		assert.equal(canAdvance(s, 3), false);
		s.people.mix.b = 50;
		assert.equal(canAdvance(s, 3), true);
	});
	it("a failed job never shows Report ready, even after an earlier run", () => {
		assert.equal(reportReady({ run: "sim-p-quick", job: { status: "failed" } }), false);
		assert.equal(reportReady({ run: "sim-p-quick", job: { status: "running" } }), false);
		assert.equal(reportReady({ run: null, job: { status: "done" } }), false);
		assert.equal(reportReady({ run: "sim-p-quick", job: { status: "done" } }), true);
	});
	it("T10-1 · run names in the bar are plain words", () => {
		const runs = [
			{ id: "bolsillo-a", title: "Bolsillo · ad A · 10,000 Mins · rules 1.1 (contest)", rules: "1.1", size: 10000, messages: ["m2_anuncioA"] },
			{ id: "bolsillo-a-1.0", title: "Bolsillo · m2_anuncioA · 10,000 Mins · rules 1.0", rules: "1.0", size: 10000, messages: ["m2_anuncioA"] },
			{ id: "mine", size: 300 },
		];
		assert.equal(runLabel(runs[0], runs, "en"), "Bolsillo · ad A · 10,000 people");
		assert.equal(runLabel(runs[1], runs, "en"), "Bolsillo · ad A · 10,000 people · earlier version");
		assert.equal(runLabel(runs[0], runs, "es"), "Bolsillo · anuncio A · 10,000 personas");
		assert.equal(runLabel(runs[2], runs, "en"), "mine · 300 people");
		// 1.1c es la corrida del concurso: 1.1 y 1.0 quedan como «earlier version» junto a ella.
		const withC = [...runs, { id: "bolsillo-a-1.1c", title: "Bolsillo · ad A · 10,000 Mins · rules 1.1c (contest)", rules: "1.1c", size: 10000, messages: ["m2_anuncioA"] }];
		assert.equal(runLabel(withC[3], withC, "en"), "Bolsillo · ad A · 10,000 people");
		assert.equal(runLabel(runs[0], withC, "en"), "Bolsillo · ad A · 10,000 people · earlier version");
	});
	it("one sentence and a price make a project; Spanish only with lang=es", () => {
		assert.equal(sentenceProject("  A box of vegetables. ", "199 MXN"), "# My idea\n\nA box of vegetables.\n\n## Price\n\n199 MXN\n");
		assert.equal(sentenceProject("", "1"), "");
		assert.equal(tr("en", "Step {n} of {m}", { n: 2, m: 6 }), "Step 2 of 6");
		assert.equal(tr("es", "Step {n} of {m}", { n: 2, m: 6 }), "Paso 2 de 6");
	});
});

describe("browser", () => {
	let chrome;
	let p;
	let srv;
	const fx = fixtureTransport();
	const root = mkdtempSync(join(tmpdir(), "rastro-start-"));
	const ready = (n) => `document.querySelector('#sh-main')?.dataset.stepReady==='${n}'`;
	const open = async (path, n) => {
		await p.goto(`${srv.base}${path}`);
		await p.waitFor("document.body.dataset.ready==='1'", 60000);
		if (n) await p.waitFor(ready(n), 30000);
	};
	const step = () => p.eval("Number(document.querySelector('.st')?.dataset.step)");
	const text = (sel = ".st") => p.eval(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ''`);
	const clickAndWait = async (sel, n) => {
		await p.click(sel);
		await p.waitFor(ready(n), 30000);
	};
	before(async () => {
		pinLanguage("en");
		// Servidor nuevo, con una carpeta de proyecto propia para lo que escriba el recorrido.
		srv = await startStartServer({ transport: fx.transport });
		chrome = await chromeFree(T06_LAUNCHER ? {} : { profile: join(root, "chrome") });
		p = await Page.open(chrome.port);
		await p.setViewport(1280, 900);
	}, T);
	after(async () => {
		p?.close();
		closeChrome(chrome);
		await srv?.close();
		pinLanguage("es");
		await sleep(300);
		try {
			rmSync(root, { recursive: true, force: true });
		} catch {}
	});

	it("A2.5 · Replay from a fresh server to a rendered report in ≤ 60 s, keyboard only", T, async () => {
		const t0 = Date.now();
		await open("/start?lang=en", 1);
		const first = await text();
		assert.match(first, /synthetic people calibrated to public statistics/);
		assert.match(first, /not a forecast/);
		assert.match(first, /See an example[\s\S]*Try your own idea, quick[\s\S]*Run the full city/);
		assert.equal(await p.eval("!!document.querySelector('[data-framing] a[href*=\"not-proven\"]')"), true);
		// Teclado: Tab hasta la primera puerta y Enter.
		await p.eval("document.activeElement?.blur(); document.body.focus()");
		let found = false;
		for (let i = 0; i < 40 && !found; i++) {
			await p.key("Tab");
			found = await p.eval("document.activeElement?.classList.contains('st-door') && document.activeElement.dataset.mode==='replay'");
		}
		assert.ok(found, "the first door is reachable with Tab");
		await p.key("Enter");
		await p.waitFor(ready(2), 30000);
		assert.match(await text(), /Bolsillo/);
		// Siguiente con teclado en cada paso: el foco queda en el título; Tab hasta "Next".
		const tabTo = async (sel) => {
			for (let i = 0; i < 80; i++) {
				if (await p.eval(`document.activeElement?.matches(${JSON.stringify(sel)})`)) return true;
				await p.key("Tab");
			}
			return false;
		};
		for (const n of [3, 4, 5]) {
			assert.ok(await tabTo(".st-nextbtn"), `Next reachable at step ${n - 1}`);
			await p.key("Enter");
			await p.waitFor(ready(n), 30000);
		}
		assert.match(await text(), /Under a minute · 0 model calls · free · works without a key/);
		assert.ok(await tabTo("[data-replay]"));
		await p.key("Enter");
		await p.waitFor(ready(6), 30000);
		await p.waitFor("document.querySelector('#st-report')?.dataset.rendered==='1' && document.querySelector('#st-report .rp-foot')", 60000);
		const ms = Date.now() - t0;
		assert.ok(ms <= 60000, `report rendered in ${ms} ms`);
		const last = await text();
		assert.match(last, /not a forecast/);
		assert.match(last, /What is not proven/);
		assert.deepEqual(p.errors, []);
		console.log(`# replay to report: ${ms} ms`);
	});

	it("reload at each step resumes; back and forward work", T, async () => {
		const sid = await p.eval("new URLSearchParams(location.search).get('sid')");
		for (const n of [2, 3, 4, 5, 6]) {
			await open(`/start?lang=en&sid=${sid}&step=${n}`, n);
			assert.equal(await step(), n, `reload at step ${n}`);
		}
		// Sin step en la URL: vuelve al último paso abierto.
		await open(`/start?lang=en&sid=${sid}`, 6);
		await p.eval("history.back()");
		await p.waitFor(`Number(document.querySelector('.st')?.dataset.step) !== 6 || location.search.includes('step=5')`, 15000);
		await sleep(500);
		assert.ok([5, 6].includes(await step()));
		// Atrás con el botón de la sala y adelante con el historial.
		await open(`/start?lang=en&sid=${sid}&step=4`, 4);
		await clickAndWait(".st-back", 3);
		await p.eval("history.back()");
		await p.waitFor(`${ready(4)} && Number(document.querySelector('.st').dataset.step)===4`, 15000);
		await p.eval("history.forward()");
		await p.waitFor("Number(document.querySelector('.st').dataset.step)===3", 15000);
		// El selector de corridas de la barra muestra la corrida.
		await open(`/start?lang=en&sid=${sid}&step=6`, 6);
		await p.waitFor("document.querySelector('#sh-run')?.value==='bolsillo-a-1.1c'", 15000);
		// T10-1: nombres llanos en el selector; id y reglas en el title. La corrida por defecto es la de reglas 1.1c;
		// las de 1.1 y 1.0 siguen listadas y dicen «earlier version».
		const opts = await p.eval("[...document.querySelectorAll('#sh-run option')].map(o=>[o.value,o.textContent,o.title])");
		const a = opts.find((o) => o[0] === "bolsillo-a-1.1c");
		assert.equal(a[1], "Bolsillo · ad A · 10,000 people");
		assert.match(a[2], /bolsillo-a-1\.1c/);
		assert.match(a[2], /rules 1\.1c/);
		assert.equal(opts.find((o) => o[0] === "bolsillo-a")[1], "Bolsillo · ad A · 10,000 people · earlier version");
		assert.ok(opts.every((o) => !/Mins|rules|contest/.test(o[1])), JSON.stringify(opts));
	});

	it("GET /api/start is served, and the six-step state saves and comes back", T, async () => {
		const r = await p.eval(`(async()=>{const a=await fetch('/api/start');const b=await fetch('/api/start/t14-save-1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({step:3,sid:'t14-save-1',mode:'replay'})});const c=await fetch('/api/start/t14-save-1');const j=await c.json();const d=await fetch('/api/start/t14-nope');return{a:a.status,b:b.status,c:c.status,step:j.step,mode:j.mode,missing:d.status}})()`);
		assert.deepEqual(r, { a: 200, b: 200, c: 200, step: 3, mode: "replay", missing: 404 });
	});

	it("Quick mode with the provider in fixture mode (no network): one sentence and a price to a report", T, async () => {
		const before = fx.calls.length;
		await open("/start?lang=en&sid=quick-1", 1);
		await clickAndWait('.st-door[data-mode="quick"]', 1);
		assert.match(await text(), /A few seconds · 0 model calls · free · works without a key/);
		// Sin llave: llenarlo a mano sigue funcionando, y se dice.
		await p.click("#st-idea");
		await p.type("A weekly box of local vegetables, delivered by bike.");
		await p.click("#st-price");
		await p.type("199 MXN a week");
		await clickAndWait(".st-sentence button[type=submit]", 2);
		assert.match(await text(), /No key yet/);
		assert.match(await text(), /1 call to subq-savant-1\.4 with about \d+ input tokens/);
		// Llave de prueba por la API de T09 y lectura con el lector de prueba.
		await p.eval(`fetch('/api/model',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'reader',key:${JSON.stringify(FIXTURE_KEY)}})}).then(r=>r.ok)`);
		await p.eval(`fetch('/api/model',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'decider',key:${JSON.stringify(FIXTURE_KEY)}})}).then(r=>r.ok)`);
		await open(`/start?lang=en&sid=quick-1&step=2`, 2);
		await p.click('[data-read="live"]');
		await p.waitFor("document.querySelector('[data-verified]')", 30000);
		assert.match(await text(), /Live read · subq-savant-1\.4 · whole project in one request · \d+ quotes verified, 0 dropped/);
		await clickAndWait(".st-nextbtn", 3);
		await p.waitFor("document.querySelector('[data-checks]') && document.querySelector('#st-who .cd-preview')", 30000);
		const checks = await p.eval("document.querySelector('[data-checks]').dataset.checks");
		assert.match(checks, /^\d+\/\d+$/);
		assert.match(await text(), /\d+ of \d+ calibration checks pass/);
		// La app queda neutral (T18 es solo un experimento documentado): ninguna opción "como en México".
		assert.equal(await p.eval("document.querySelector('[data-roles]')?.dataset.roles"), "neutral");
		assert.doesNotMatch(await text(), /as in Mexico/i);
		assert.equal(await p.eval("document.querySelectorAll('input[name=roles]').length"), 0);
		// Mezcla propia: Siguiente se apaga si no suma 100.
		await p.click('input[name=where][value=mix]');
		await p.waitFor("document.querySelector('[data-mix-total]')", 10000);
		await p.eval("(()=>{const i=document.querySelector('[data-mix]');i.value=String(Number(i.value)+5);i.dispatchEvent(new Event('change',{bubbles:true}))})()");
		await sleep(200);
		assert.equal(await p.eval("document.querySelector('.st-nextbtn').disabled"), true);
		await p.click('input[name=where][value=country]');
		await p.waitFor("!document.querySelector('.st-nextbtn').disabled", 10000);
		await p.click('input[name=size][value="10000"]');
		await sleep(200);
		await p.click('input[name=size][value="300"]');
		await sleep(200);
		await clickAndWait(".st-nextbtn", 4);
		await p.waitFor("document.querySelector('#st-model .pj-models')", 15000);
		await p.eval("document.querySelector('#st-model fieldset[data-role=reader] [data-act=test]').click()");
		await p.waitFor("/Connected/.test(document.querySelector('#st-model fieldset[data-role=reader] .pj-status')?.textContent)", 15000);
		await clickAndWait(".st-nextbtn", 5);
		const s5 = await text();
		assert.match(s5, /about 601 model calls \(300 people × 2, plus 1 sector read\)/);
		// Hasta que T13 publique el simulador, el paso 5 lleva a la corrida de ejemplo, marcada como tal.
		const hasSim = await p.eval("!!document.querySelector('#st-sim')");
		if (!hasSim) {
			assert.match(s5, /not installed on this server yet/);
			await p.click("[data-replay]");
		}
		await p.waitFor(ready(6), 60000);
		await p.waitFor("document.querySelector('#st-report')?.dataset.rendered==='1'", 60000);
		const s6 = await text();
		if (!hasSim) assert.match(s6, /Example run, not your project/);
		assert.match(s6, /Change the message and run again/);
		// Sin red: todas las llamadas del recorrido fueron al proveedor de prueba.
		const mine = fx.calls.slice(before);
		assert.ok(mine.includes("/v1/chat/completions") && mine.includes("/v1/models"), mine.join(","));
		// Recargar en 4 y 3 reanuda ese paso con lo elegido.
		await open(`/start?lang=en&sid=quick-1&step=3`, 3);
		assert.equal(await p.eval("document.querySelector('input[name=size][value=\"300\"]').checked"), true);
		assert.deepEqual(p.errors, []);
	});

	it("error states: rejected key and a project that is too big", T, async () => {
		await open("/start?lang=en&sid=err-1", 1);
		await clickAndWait('.st-door[data-mode="quick"]', 1);
		// Demasiado grande: 2,001 archivos pequeños.
		const r = await p.eval(`(async()=>{const files=Array.from({length:2001},(_, i)=>({name:'f'+i+'.md',text:'x'}));
			const res=await fetch('/api/intake/load',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({files})});return res.status})()`);
		assert.equal(r, 413);
		// Por la sala: se llama a la misma carga con la función de la vista.
		await p.eval(`(()=>{document.querySelector('.st-whole').open=true;document.querySelector('#st-text').value='x'.repeat(10)})()`);
		await p.eval(`(()=>{const dt=new DataTransfer();for(let i=0;i<2001;i++)dt.items.add(new File(['x'],'f'+i+'.md'));document.querySelector('#st-files').files=dt.files})()`);
		await p.click("#st-load");
		await p.waitFor("document.querySelector('[data-problem=\"too-big\"]')", 30000);
		assert.match(await text("[data-problem]"), /The project is too big[\s\S]*→ Load the text files only/);
		// Llave rechazada en el paso 4.
		await p.click("#st-idea");
		await p.type("A tiny idea for testing the key.");
		await clickAndWait(".st-sentence button[type=submit]", 2);
		await p.click('[data-read="manual"]');
		await p.waitFor("document.querySelector('[data-verified]')", 15000);
		await clickAndWait(".st-nextbtn", 3);
		await clickAndWait(".st-nextbtn", 4);
		await p.waitFor("document.querySelector('#st-model .pj-models')", 15000);
		await p.eval(`(()=>{const f=document.querySelector('#st-model fieldset[data-role=reader]');f.querySelector('[name=key]').value=${JSON.stringify(REJECTED_KEY)};f.querySelector('[data-act=save]').click()})()`);
		await p.waitFor("/Saved/.test(document.querySelector('#st-model fieldset[data-role=reader] .pj-status')?.textContent)", 15000);
		await p.eval("document.querySelector('#st-model fieldset[data-role=reader] [data-act=test]').click()");
		await p.waitFor("document.querySelector('[data-problem=\"key-rejected\"]')", 15000);
		assert.match(await text("[data-problem=\"key-rejected\"]"), /The key was rejected[\s\S]*→ Type the key again/);
		// La llave nunca aparece en la página ni en el estado guardado.
		assert.equal(await p.eval(`document.documentElement.outerHTML.includes(${JSON.stringify(REJECTED_KEY)}) || JSON.stringify(localStorage).includes(${JSON.stringify(REJECTED_KEY)})`), false);
		await p.eval(`fetch('/api/model/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"role":"reader"}'})`);
	});

	it("390 px wide: every step fits, the current step is named, no horizontal scroll", T, async () => {
		await p.setViewport(390, 844, true);
		try {
			const sid = "phone-1";
			await open(`/start?lang=en&sid=${sid}`, 1);
			await clickAndWait('.st-door[data-mode="replay"]', 2);
			for (const n of [2, 3, 4, 5]) {
				const over = await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth");
				assert.ok(over <= 1, `step ${n} overflows by ${over}px`);
				assert.match(await text(".st-where"), new RegExp(`Step ${n} of 6`));
				await clickAndWait(n === 5 ? "[data-replay]" : ".st-nextbtn", n + 1);
			}
			await p.waitFor("document.querySelector('#st-report')?.dataset.rendered==='1'", 60000);
			const over = await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth");
			assert.ok(over <= 1, `report overflows by ${over}px`);
		} finally {
			await p.setViewport(1280, 900);
		}
	});

	it("no Spanish visible in en on any step (T06's detector)", T, async () => {
		const allow = (await import("./i18n-allow.json", { with: { type: "json" } })).default;
		const leaks = [];
		const scan = async (where) => {
			await p.eval(`window.__i18nAllow=${JSON.stringify(allow)};window.__i18nKeys=new Set();1`);
			for (const f of await p.eval(detectorSource())) leaks.push(`${where} · ${f.why} · ${String(f.text).slice(0, 100)}`);
		};
		await open("/start?lang=en&sid=scan-new", 1);
		await scan("step 1 (doors)");
		for (const [sid, n] of [["quick-1", 1], ["quick-1", 2], ["quick-1", 3], ["quick-1", 4], ["quick-1", 5], ["quick-1", 6], ["err-1", 1]]) {
			await open(`/start?lang=en&sid=${sid}&step=${n}`, n);
			if (n === 3) await p.waitFor("document.querySelector('#st-who .cd-preview')", 30000);
			if (n === 6) await p.waitFor("document.querySelector('#st-report')?.dataset.rendered==='1'", 60000);
			await sleep(400);
			await scan(`${sid} step ${n}`);
		}
		assert.deepEqual(leaks, []);
	});
});
// A2.5 tal cual: "npm start" (node src/server.ts) recién lanzado, sin puente ni llave, hasta el informe dibujado.
describe("A2.5 on the real server", () => {
	it("from spawning node src/server.ts to a rendered report in Replay mode in ≤ 60 s", T, async () => {
		const port = await freePort();
		const profile = mkdtempSync(join(tmpdir(), "rastro-start-a25-"));
		const t0 = Date.now();
		const proc = spawn(process.execPath, ["src/server.ts", "--port", String(port)], {
			cwd: new URL("../", import.meta.url),
			env: { ...process.env, RASTRO_LANG: "en" },
			stdio: ["ignore", "pipe", "pipe"],
		});
		let chrome;
		let p;
		try {
			await new Promise((ok, fail) => {
				const timer = setTimeout(() => fail(new Error("server did not start")), 30000);
				proc.stdout.on("data", (d) => {
					if (/http:\/\/127\.0\.0\.1/.test(String(d))) {
						clearTimeout(timer);
						ok();
					}
				});
				proc.on("exit", (c) => fail(new Error(`server exited ${c}`)));
			});
			chrome = await chromeFree(T06_LAUNCHER ? {} : { profile: join(profile, "chrome") });
			p = await Page.open(chrome.port);
			await p.setViewport(1280, 900);
			const base = `http://127.0.0.1:${port}`;
			const ready = (n) => `document.querySelector('#sh-main')?.dataset.stepReady==='${n}'`;
			await p.goto(`${base}/start`);
			await p.waitFor(ready(1), 30000);
			await p.click('.st-door[data-mode="replay"]');
			for (const n of [2, 3, 4, 5]) {
				await p.waitFor(ready(n), 30000);
				await p.click(n === 5 ? "[data-replay]" : ".st-nextbtn");
			}
			await p.waitFor(ready(6), 30000);
			await p.waitFor("document.querySelector('#st-report')?.dataset.rendered==='1' && document.querySelector('#st-report .rp-foot')", 60000);
			const ms = Date.now() - t0;
			console.log(`# npm start to rendered report (Replay): ${ms} ms`);
			assert.ok(ms <= 60000, `${ms} ms`);
			assert.deepEqual(p.errors, []);
		} finally {
			p?.close();
			closeChrome(chrome);
			proc.kill();
			await sleep(300);
			try {
				rmSync(profile, { recursive: true, force: true });
			} catch {}
		}
	});
});