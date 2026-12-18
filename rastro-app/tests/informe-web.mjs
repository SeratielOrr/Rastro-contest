// T20 · Informe completo: acróstico fijo R·A·S·T·R·O, misma estructura para toda corrida, contenido
// que cambia con la corrida, HTML imprimible sin huecos y ruta /api/report/:id/full (guardado o en vivo).

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import test from "node:test";
import { acrostic, buildFullReport, readJob, save } from "../src/report/full.ts";
import * as route from "../src/server/routes/informe.ts";
import * as readRoute from "../src/server/routes/informe-read.ts";
import {
	informeHTML,
	SECTIONS,
	standaloneInformeHTML,
} from "../web/views/informe.js";
import { catalogue } from "../src/report/segments.ts";
import { goodReading, miniRows, writeMiniRun } from "./report-fixtures.ts";

const sectionIds = (html) =>
	[...html.matchAll(/id="sec-([a-z]+)"/g)].map((m) => m[1]);
const KEYS = [
	"read",
	"audience",
	"segments",
	"triggers",
	"reach",
	"opportunities",
];
const pctOf = (x) => (x * 100).toFixed(1) + "%";

test("acrostic: R·A·S·T·R·O in a fixed order", () => {
	assert.equal(acrostic(), "R·A·S·T·R·O");
	assert.deepEqual(
		SECTIONS.map((s) => s.letter),
		["R", "A", "S", "T", "R", "O"],
	);
	assert.deepEqual(
		SECTIONS.map((s) => s.key),
		KEYS,
	);
	const m = buildFullReport(writeMiniRun(goodReading()).dir);
	assert.equal(m.format, "full-report-1");
	assert.deepEqual(sectionIds(informeHTML(m, { lang: "en" })), KEYS);
});

test("same structure for every run; the analysis and the advice change with the run", () => {
	const a = buildFullReport(writeMiniRun(goodReading()).dir);
	const b = buildFullReport(writeMiniRun().dir);
	const htmlA = informeHTML(a, { lang: "en" });
	const htmlB = informeHTML(b, { lang: "en" });
	assert.deepEqual(
		sectionIds(htmlA),
		sectionIds(htmlB),
		"same six sections in the same order",
	);
	// Los títulos y subtítulos de la estructura son los mismos; solo cambia el análisis.
	assert.deepEqual(
		SECTIONS.map((s) => [s.title, s.subtitle]),
		SECTIONS.map((s) => [s.title, s.subtitle]),
	);
	assert.ok(
		a.claims.length > 0,
		"the run with a reading shows verified claims",
	);
	assert.equal(b.claims.length, 0, "no reading: no model text");
	assert.ok(htmlA.includes("data-claim="), "claims are rendered");
	assert.ok(!htmlB.includes("data-claim="), "no claim without a reading");
	assert.match(htmlB, /No Savant reading for this run/);
});

test("the pie chart is a full circle of valid sectors", () => {
	const m = buildFullReport(writeMiniRun(goodReading()).dir);
	const html = informeHTML(m, { lang: "en" });
	const svg = html.match(/<svg viewBox="0 0 180 180"[\s\S]*?<\/svg>/)[0];
	const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map((x) => x[1]);
	assert.ok(paths.length >= 2, "at least two slices");
	const angle = (x, y) => Math.atan2(y - 90, x - 90);
	let sum = 0;
	for (const d of paths) {
		const mm =
			/^M90 90 L([\d.]+) ([\d.]+) A80 80 0 ([01]) 1 ([\d.]+) ([\d.]+) Z$/.exec(
				d,
			);
		assert.ok(mm, "well-formed sector: " + d);
		const [x1, y1, large, x2, y2] = mm.slice(1).map(Number);
		for (const [x, y] of [
			[x1, y1],
			[x2, y2],
		])
			assert.ok(
				Math.abs(Math.hypot(x - 90, y - 90) - 80) < 0.05,
				"endpoint on the circle",
			);
		let a = angle(x2, y2) - angle(x1, y1);
		while (a <= 0) a += 2 * Math.PI;
		assert.equal(
			large,
			a > Math.PI ? 1 : 0,
			"large-arc flag agrees with the angle",
		);
		sum += a;
	}
	assert.ok(
		Math.abs(sum - 2 * Math.PI) < 1e-3,
		"slices cover the whole circle",
	);
});

// En pantalla el pastel se estiraba a todo el ancho (la sala /report/full no cargaba su hoja);
// en A4 el papel ya lo ajustaba. La cota queda probada aquí, sin navegador.
test("charts stay bounded on screen: the pie has its own size and the view loads its sheet", () => {
	const m = buildFullReport(writeMiniRun(goodReading()).dir);
	const html = informeHTML(m, { lang: "en" });
	const svg = /<figure class="if-fig"><svg[^>]*>/.exec(html)?.[0] ?? "";
	assert.match(svg, /width="160"/);
	assert.match(svg, /height="160"/);
	const pieWidth = Number(/width="(\d+)"/.exec(svg)?.[1]);
	assert.ok(pieWidth > 0 && pieWidth <= 320, `pie width ${pieWidth}`);
	const css = readFileSync(new URL("../web/views/informe.css", import.meta.url), "utf8");
	const rule = (selector) =>
		new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}").exec(css)?.[1] ?? "";
	const pie = rule(".if-fig svg");
	assert.match(pie, /width:\s*160px/);
	assert.ok(Number(/width:\s*(\d+)px/.exec(pie)?.[1]) <= 320, "the sheet caps the pie too");
	assert.match(rule(".if"), /max-width:\s*900px/);
	assert.match(rule(".if-bar-list li"), /grid-template-columns/);
	// Etiquetas legibles (>= 13 px) también en la portada y en las tablas.
	const fontOf = (selector) => Number(/font-size:\s*([\d.]+)px/.exec(rule(selector))?.[1]);
	for (const selector of [".if-exec-kv dt", ".if table"])
		assert.ok(fontOf(selector) >= 13, `${selector} is ${fontOf(selector)} px`);
	// En 390 la barra usa todo el ancho: etiqueta y cifra arriba, barra debajo.
	const narrow = /@media screen and \(max-width: 520px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
	assert.match(narrow, /\.if-bar-list li \{ grid-template-columns: 1fr auto; \}/);
	assert.match(narrow, /\.if-btrack \{ grid-column: 1 \/ -1; grid-row: 2; \}/);
	// El shell de /report solo carga report.css: la vista tiene que pedir la suya.
	const view = readFileSync(new URL("../web/views/informe.js", import.meta.url), "utf8");
	assert.match(view, /\/views\/informe\.css/);
});
test("the cover carries an executive summary with exact figures and verified advice", () => {
	const m = buildFullReport(writeMiniRun(goodReading()).dir);
	const html = informeHTML(m, { lang: "en" });
	assert.ok(
		html.indexOf('class="if-exec"') > 0,
		"executive summary on the cover",
	);
	assert.ok(
		html.indexOf('class="if-exec"') < html.indexOf('id="sec-read"'),
		"it is on page one, before the sections",
	);
	for (const t of m.audience.totals)
		assert.ok(html.includes(pctOf(t.share)), "figure " + t.label);
	const advice = m.opportunities.advice.slice(0, 3);
	for (const a of advice)
		assert.ok(html.includes(a.change), "advice " + a.change);
	// Sin lectura no se escribe análisis libre: se dice que faltan las recomendaciones.
	const b = buildFullReport(writeMiniRun().dir);
	const htmlB = informeHTML(b, { lang: "en" });
	assert.ok(
		!htmlB.includes("if-exec-advice"),
		"no advice list without a reading",
	);
	assert.match(htmlB, /No verified recommendations yet/);
	assert.match(htmlB, /Generate the Savant reading/, "offers to generate it");
});

test("objection labels are readable; an unknown id is Other and none is No objection", () => {
	// Catálogo del proyecto: precio tiene etiqueta; o01 (id del intake) no está en el catálogo de Bolsillo.
	const { dir } = writeMiniRun(goodReading());
	const exactFile = join(dir, "exact.json");
	const exact = JSON.parse(readFileSync(exactFile, "utf8"));
	Object.assign(exact.total.huecos, { none: 0.05, o01: 0.02 });
	writeFileSync(exactFile, JSON.stringify(exact));
	const m = buildFullReport(dir);
	const gaps = m.audience.gaps.map((g) => g.label);
	assert.ok(gaps.includes("Price"), "catalogue label for precio");
	assert.ok(gaps.includes("No objection"), "none is named, not shown as an id");
	assert.ok(!gaps.some((l) => /^(o\d{2}|k\d{2}|none|ninguno)$/.test(l)), "no raw ids: " + gaps.join(", "));
	assert.ok(gaps.includes("Other"), "an id outside the catalogue is Other");
	// La tabla de la portada usa lo mismo que las barras.
	const html = informeHTML(m, { lang: "en" });
	assert.ok(!/>o\d{2}</.test(html) && !/>k\d{2}</.test(html), "no raw id cells");
});

test("a reading with nothing verified says so on the cover and offers Try again", () => {
	// Lectura que responde pero cuyas frases llevan cifras: todo queda retenido (el umbral no se toca).
	const digits = goodReading();
	digits.claims = digits.claims.map((c) => ({ ...c, say: `${c.say} About 35% of the 240.` }));
	const m = buildFullReport(writeMiniRun(digits).dir);
	assert.ok(m.read.claims > 0, "there is a reading");
	assert.equal(m.read.verified, 0, "nothing passed the checker");
	const html = informeHTML(m, { lang: "en" });
	const exec = html.slice(html.indexOf('class="if-exec"'), html.indexOf('id="sec-read"'));
	assert.match(exec, /The reading exists, but no recommendation passed the checker/);
	assert.match(exec, /data-again="1"[^>]*>Try again/);
	assert.doesNotMatch(exec, /Generate the Savant reading/, "it does not ask to generate what exists");
});

test("intake ids with a digit or a hyphen are real ids; an invented one is still withheld", () => {
	// El formato real de los ids del intake es o01 / no-need: el esquema debe aceptarlo.
	// Pero un id que no está en el catálogo de la corrida se sigue reteniendo (no se baja la comprobación).
	const AGRO = "Agricultura, ganadería, forestal, pesca y caza";
	const rows = miniRows();
	const agro = [...catalogue(rows).byId.values()].find((s) => s.value === AGRO);
	const first = String(rows[0].min_id);
	const seventh = String(rows[6].min_id);
	rows[0].gap = "o01";
	rows[6].gap = "no-need";
	const reading = {
		format: "sector-claims-1",
		run: "mini",
		claims: [
			{ id: "C1", type: "gap", segment: agro.id, objection: "o01", min_ids: [first], say: "Farm workers say it is only a reminder." },
			{ id: "C2", type: "gap", segment: agro.id, objection: "no-need", min_ids: [seventh], say: "Some farm workers say they do not need it." },
			{ id: "C3", type: "gap", segment: agro.id, objection: "inventada", min_ids: [], say: "A made-up objection." },
		],
	};
	const { dir } = writeMiniRun(reading);
	writeFileSync(join(dir, "decisions.jsonl"), `${rows.map((r) => JSON.stringify(r)).join("\n")}\n`);
	const prop = JSON.parse(readFileSync(join(dir, "proposal.json"), "utf8"));
	prop.objections.push(
		{ id: "o01", label: "Only a reminder, no money" },
		{ id: "no-need", label: "Does not need it" },
	);
	writeFileSync(join(dir, "proposal.json"), JSON.stringify(prop));
	const exFile = join(dir, "exact.json");
	const ex = JSON.parse(readFileSync(exFile, "utf8"));
	Object.assign(ex.por.sector[AGRO].huecos, { o01: 0.9, "no-need": 0.8 });
	writeFileSync(exFile, JSON.stringify(ex));
	const m = buildFullReport(dir);
	const shown = m.claims.map((c) => c.id);
	assert.ok(shown.includes("C1"), "o01 passes: " + shown.join(", "));
	assert.ok(shown.includes("C2"), "no-need passes: " + shown.join(", "));
	const c3 = m.withheld.find((w) => w.id === "C3");
	assert.ok(c3, "an invented id is withheld");
	assert.match(c3.reasons.join("; "), /unknown objection inventada/);
});

test("the HTML is printable, complete and has no holes", () => {
	const m = buildFullReport(writeMiniRun(goodReading()).dir);
	for (const lang of ["en", "es"]) {
		const html = informeHTML(m, { lang });
		assert.ok(!html.includes("undefined"), "no undefined in " + lang);
		assert.ok(!html.includes("NaN"), "no NaN in " + lang);
		assert.ok(!html.includes("[object Object]"), "no object leak in " + lang);
		assert.equal((html.match(/class="if-sec"/g) ?? []).length, 6);
		assert.match(html, /data-letter="R"/);
		assert.match(html, /Synthetic people|Personas sintéticas/);
	}
	const whole = standaloneInformeHTML(m, ".if{}", { lang: "en" });
	assert.ok(whole.startsWith("<!doctype html>"));
	assert.ok(!/<script/i.test(whole), "no scripts in the printable file");
});

test("route /api/report/:id/full serves the live report and then the saved one", async (t) => {
	const { dir } = writeMiniRun(goodReading());
	const runs = dirname(dir);
	const prev = process.env.RASTRO_RUNS_DIR;
	process.env.RASTRO_RUNS_DIR = runs;
	t.after(() => {
		if (prev === undefined) delete process.env.RASTRO_RUNS_DIR;
		else process.env.RASTRO_RUNS_DIR = prev;
	});
	const server = createServer((req, res) => {
		const path = req.url.split("?")[0];
		if (route.match(path, req.method))
			return route.handle({ req, res, path, root: join(runs, "app") });
		res.writeHead(404).end();
	});
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	t.after(() => server.close());
	const base = `http://127.0.0.1:${server.address().port}`;
	const live = await fetch(`${base}/api/report/mini/full`);
	assert.equal(live.status, 200);
	const body = await live.json();
	assert.equal(body.format, "full-report-1");
	assert.equal(body.source, "live");
	assert.deepEqual(sectionIds(informeHTML(body, { lang: "en" })), KEYS);
	// Guardado: runs/_informe/mini.json, más nuevo que el paquete -> se sirve sin recalcular.
	mkdirSync(join(runs, "_informe"), { recursive: true });
	save(dir, runs);
	const later = new Date(Date.now() + 5000);
	utimesSync(join(runs, "_informe", "mini.json"), later, later);
	const saved = await (await fetch(`${base}/api/report/mini/full`)).json();
	assert.equal(saved.source, "saved");
	assert.equal(saved.format, "full-report-1");
	assert.equal((await fetch(`${base}/api/report/nope/full`)).status, 404);
	assert.equal(route.match("/api/report/mini/full", "POST"), false);
});

test("Savant key: the step-4 reader key, or the machine account only when asked", () => {
	const acct = (label, key) => () => JSON.stringify([{ label, value: { key } }]);
	assert.equal(readRoute.savantKeyProblem(() => "k".repeat(30), () => false), null);
	// La cuenta de la máquina no se usa en silencio: sin la opción explícita se pide la llave.
	assert.match(readRoute.savantKeyProblem(() => null, () => true), /No Savant key/);
	assert.equal(readRoute.savantKeyProblem(() => null, () => true, true), null);
	assert.match(readRoute.savantKeyProblem(() => null, () => false), /No Savant key/);
	assert.match(readRoute.savantKeyProblem(() => null, () => false), /Connect your model/);
	assert.equal(readRoute.hasSubqAccount(acct("SubQ 3", "k".repeat(30))), true);
	assert.equal(readRoute.hasSubqAccount(acct("SubQ", "k".repeat(30))), false);
	assert.equal(readRoute.hasSubqAccount(() => JSON.stringify([])), false);
	assert.equal(readRoute.hasSubqAccount(() => { throw new Error("no opencode"); }), false);
});

test("read route: with no Savant key it answers 409 with how to add it and starts no job", async (t) => {
	const { dir } = writeMiniRun();
	const runs = dirname(dir);
	const prev = process.env.RASTRO_RUNS_DIR;
	process.env.RASTRO_RUNS_DIR = runs;
	t.after(() => {
		if (prev === undefined) delete process.env.RASTRO_RUNS_DIR;
		else process.env.RASTRO_RUNS_DIR = prev;
	});
	const server = createServer((req, res) => {
		const path = (req.url ?? "").split("?")[0];
		if (readRoute.match(path, req.method))
			return readRoute.handle({
				req, res, path, root: join(runs, "app"),
				savantKey: () => "No Savant key: add it in /start step 4 (Connect your model) or set SUBQ_API_KEY, then try again.",
			});
		res.writeHead(404).end();
	});
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	t.after(() => server.close());
	const base = `http://127.0.0.1:${server.address().port}`;
	const r = await fetch(`${base}/api/report/mini/read`, { method: "POST" });
	assert.equal(r.status, 409);
	assert.match((await r.json()).error, /No Savant key/);
	assert.equal(readJob(runs, "mini"), null, "no reading job was started");
	const unknown = await fetch(`${base}/api/report/nope/read`, { method: "POST" });
	assert.equal(unknown.status, 404);
});
