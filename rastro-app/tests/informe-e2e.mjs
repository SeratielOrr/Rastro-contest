// T20 · E2E del informe del usuario: un producto de prueba entra por /start (Chrome headless, CDP),
// simula con el proveedor de prueba (sin red), abre Full report de SU corrida y genera la lectura de
// Savant (llamada real, guardada en runs/_informe/<id>/). Al final escribe el HTML imprimible.
//   node tests/informe-e2e.mjs
// No está en test:web a propósito: hace una llamada real a Savant y tarda minutos.
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildFullReport } from "../src/report/full.ts";
import { standaloneInformeHTML } from "../web/views/informe.js";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { pinLanguage } from "./shell-helpers.mjs";
import {
	FIXTURE_KEY,
	fixtureTransport,
	startStartServer,
} from "./start-helpers.mjs";

const app = join(import.meta.dirname, "..");
const runsTmp = mkdtempSync(join(tmpdir(), "rastro-e2e-runs-"));
cpSync(join(app, "runs", "_country"), join(runsTmp, "_country"), {
	recursive: true,
});
process.env.RASTRO_RUNS_DIR = runsTmp;
process.env.RASTRO_JOBS_DECIDER = "fixture";
const fx = fixtureTransport();
// Una sesión nueva por corrida: /start reanuda el último paso guardado de un sid, y uno viejo ya está en el paso 6.
const sid = `e2e-${Date.now().toString(36)}`;
const srv = await startStartServer({ transport: fx.transport });
let chrome, p;
let failed = null;
const log = (...x) => console.log(...x);

async function genReading(run, again) {
	const q = again ? "?again=1" : "";
	const post = await fetch(
		`${srv.base}/api/report/${encodeURIComponent(run)}/read${q}`,
		{ method: "POST" },
	);
	if (!post.ok && post.status !== 202)
		throw new Error(`read: HTTP ${post.status} ${await post.text()}`);
	for (let i = 0; i < 240; i++) {
		await sleep(5000);
		const m = await (
			await fetch(`${srv.base}/api/report/${encodeURIComponent(run)}/full`)
		).json();
		if (m.read_job?.status === "failed")
			throw new Error("the Savant reading failed");
		if (m.read.claims > 0 && m.read_job?.status !== "running") return m;
	}
	throw new Error("the Savant reading did not finish in 20 minutes");
}

try {
	pinLanguage("en");
	chrome = await launchChrome({});
	p = await Page.open(chrome.port);
	await p.setViewport(1280, 900);
	const ready = (n) =>
		`document.querySelector('#sh-main')?.dataset.stepReady==='${n}'`;
	const open = async (path, n) => {
		await p.goto(`${srv.base}${path}`);
		await p.waitFor("document.body.dataset.ready==='1'", 60000);
		await p.waitFor(ready(n), 60000);
	};
	await open(`/start?lang=en&sid=${sid}`, 1);
	await p.click('.st-door[data-mode="quick"]');
	// La puerta vuelve a dibujar el paso 1 con el formulario: se espera el campo, no el paso (que ya estaba).
	await p.waitFor("document.querySelector('#st-idea')", 30000);
	await p.click("#st-idea");
	await p.type("A monthly box of plant cuttings for offices.");
	await p.click("#st-price");
	await p.type("249 MXN a month");
	await p.click(".st-sentence button[type=submit]");
	await p.waitFor(ready(2), 60000);
	await p.eval(
		`fetch('/api/model',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'reader',key:${JSON.stringify(FIXTURE_KEY)}})})`,
	);
	await p.eval(
		`fetch('/api/model',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'decider',key:${JSON.stringify(FIXTURE_KEY)}})})`,
	);
	await open(`/start?lang=en&sid=${sid}&step=2`, 2);
	await p.click('[data-read="live"]');
	await p.waitFor("document.querySelector('[data-verified]')", 30000);
	await p.click(".st-nextbtn");
	await p.waitFor(ready(3), 30000);
	await p.waitFor("document.querySelector('#st-who .cd-preview')", 30000);
	await p.click(".st-nextbtn");
	await p.waitFor(ready(4), 30000);
	await p.waitFor("document.querySelector('#st-model .pj-models')", 15000);
	await p.eval(
		"document.querySelector('#st-model fieldset[data-role=reader] [data-act=test]').click()",
	);
	await p.waitFor(
		"/Connected/.test(document.querySelector('#st-model fieldset[data-role=reader] .pj-status')?.textContent)",
		15000,
	);
	await p.click(".st-nextbtn");
	await p.waitFor(ready(5), 30000);
	await p.click("#sim-start");
	await p.waitFor(ready(6), 180000);
	await p.waitFor(
		"document.querySelector('#st-report')?.dataset.rendered==='1'",
		60000,
	);
	const run = await p.eval(
		`(async()=>{const j=await (await fetch('/api/start/${sid}')).json(); return j.run})()`,
	);
	log("run de usuario:", run);
	if (!run) throw new Error("no run id in the /start state");
	// Lectura de Savant: la primera respuesta puede no verificar ninguna afirmación; se reintenta una vez.
	let m = await genReading(run, false);
	if (m.read.verified === 0) {
		log(`0 de ${m.read.claims} verificadas; se reintenta una vez`);
		m = await genReading(run, true);
	}
	log(
		`lectura: ${m.read.verified} de ${m.read.claims} verificadas, ${m.read.withheld} retenidas, ${m.read.tokens_in} tokens`,
	);
	// La misma página del informe, ya con la lectura, se abre en la app (prueba del flujo del usuario).
	await p.goto(
		`${srv.base}/report/full?run=${encodeURIComponent(run)}&lang=en&legend=0`,
	);
	await p.waitFor("document.body.dataset.ready==='1'", 60000);
	await p.waitFor("document.querySelector('#sec-read')", 60000);
	const gen = await p.eval("!!document.querySelector('.if-gen')");
	const claimsInPage = await p.eval(
		"document.querySelectorAll('.if-claim').length",
	);
	log("en la página:", { botonGenerar: gen, claims: claimsInPage });
	if (claimsInPage === 0)
		throw new Error(
			"the full report page shows no Savant claim for the user run",
		);
	// HTML imprimible del mismo informe (con su CSS) para las capturas.
	// La lectura vive en la carpeta temporal: se guarda con el informe para que se pueda reproducir sin llave.
	const readingSrc = join(runsTmp, "_informe", run);
	const readingDst = join(app, "runs", "_informe", run);
	mkdirSync(readingDst, { recursive: true });
	for (const f of [
		"sector-read.json",
		"sector-read.receipt.json",
		"sector-read.input.txt",
	])
		if (existsSync(join(readingSrc, f)))
			cpSync(join(readingSrc, f), join(readingDst, f));
	const model = buildFullReport(join(runsTmp, run));
	const css = readFileSync(join(app, "web", "views", "informe.css"), "utf8");
	mkdirSync(join(app, "runs", "_informe"), { recursive: true });
	const htmlOut = join(app, "runs", "_informe", `${run}.html`);
	writeFileSync(htmlOut, standaloneInformeHTML(model, css, { lang: "en" }));
	log("html:", htmlOut);
	log(`RESULT ok run=${run}`);
} catch (e) {
	failed = e;
	log("RESULT fail:", e?.message ?? e);
	try {
		log(
			"page text:",
			String(await p.eval("document.body.innerText.slice(0, 900)")).replace(
				/\n+/g,
				" | ",
			),
		);
	} catch {}
	try {
		log("page errors:", JSON.stringify(p.errors ?? []));
	} catch {}
} finally {
	p?.close();
	try {
		chrome?.close();
	} catch {}
	await srv.close();
	pinLanguage("es");
	await sleep(300);
	try {
		rmSync(runsTmp, { recursive: true, force: true });
	} catch {}
	process.exit(failed ? 1 : 0);
}
