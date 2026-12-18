import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createApp } from "../src/server/http.ts";
import { manual, simulate } from "../src/server/data.ts";
import { campaignPlan } from "../src/campaign/standard.ts";
import { runCampaign } from "../src/campaign/run.ts";
import { labConfig } from "../web/lab.js";
import { pendingReceipt } from "../web/evaluation.js";
import { findings } from "../web/notes.js";
import { evidenceSheet } from "../web/proof.js";
import { differences } from "../web/contrast.js";
import { pulse } from "../web/pulse.js";
import { threadFor, guidedTitle } from "../web/thread.js";
import { market } from "../web/target.js";
import { explain, grade, promptFor, validate } from "../web/notebook-core.js";

const web = (f) => readFileSync(new URL("../web/" + f, import.meta.url), "utf8");
const evidence = JSON.parse(web("evidence.json"));
const html = web("index.html");
const app = web("app.js");

// --- Contrato HTML ↔ JS (a falta de pruebas de navegador en el repo) ---------
test("cada data-act del HTML y de las plantillas de app.js tiene manejador", () => {
	const body = app.slice(app.indexOf("const actions = {"), app.indexOf("document.addEventListener(\"click\""));
	const handlers = new Set([...body.matchAll(/^\t(\w+)[:,(]/gm)].map((m) => m[1]));
	const used = new Set(
		[...(html + app + web("proof.js") + web("notes.js")).matchAll(/data-act="(\w+)"/g)].map((m) => m[1]),
	);
	// "report" lo registra campaign.js; "edit" también. Se admiten solo esos.
	const missing = [...used].filter((a) => !handlers.has(a));
	assert.deepEqual(missing, []);
});

test("los ids que app.js busca de forma fija existen en index.html", () => {
	const dynamic = new Set(["list", "query", "submitStatus", "create", "config", "dayRange", "otherThread", "campaignSegment"]);
	const ids = new Set([...app.matchAll(/\$\("#(\w+)"\)/g)].map((m) => m[1]));
	const missing = [...ids].filter((id) => !dynamic.has(id) && !html.includes('id="' + id + '"'));
	assert.deepEqual(missing, []);
});

test("los cuatro niveles de escala y los tres paneles están en el HTML", () => {
	for (const l of ["Súper macro", "Macro", "Micro", "Individual"]) assert.ok(html.includes(">" + l + "<"), l);
	for (const t of ["thread", "people", "data"]) assert.ok(html.includes('data-tab="' + t + '"'), t);
	for (const a of ["A", "B"]) assert.ok(html.includes('data-arm="' + a + '"'));
});

test("los atajos de teclado documentados en el código existen", () => {
	for (const k of ['" ": "play"', 'ArrowRight: "next"', 'ArrowLeft: "prev"', '"+": "plus"', '"-": "minus"', 'Escape: "back"'])
		assert.ok(app.includes(k), k);
	for (const k of ["ArrowLeft", "Home", "Escape"]) assert.ok(web("map.js").includes(k), k);
});

// --- Caso guiado: lo que ve la persona en cada ronda ---------------------------
test("caso guiado: Comparar no muestra diferencias de conducta hasta la ronda 4 (solo Lía)", () => {
	const d = manual();
	for (const r of [1, 2, 3]) assert.equal(differences(d.A.events, d.B.events, r).length, 0, "ronda " + r);
	const r4 = differences(d.A.events, d.B.events, 4);
	assert.deepEqual(r4.map((x) => x.person), ["p3"]);
	assert.equal(r4[0].left.action, "shift");
	assert.equal(r4[0].right.action, "observe");
});

test("caso guiado: 6 personas, 3 barrios, titulares A/B y ronda inicial con Lía en el hilo", () => {
	const d = manual();
	assert.equal(d.people.length, 6);
	assert.deepEqual(d.groups.map((g) => g.id), ["fest", "foto", "org"]);
	assert.equal(Object.keys(d.headlines).join(), "A,B");
	const rows = d.A.events.filter((e) => e.text && e.round <= 2);
	const t = threadFor(d.A.events.filter((e) => e.round <= 2), rows, "p3", "ae13");
	assert.equal(t.focus, "ae13");
	assert.equal(guidedTitle(d.people[2], d.A.events.filter((e) => e.round <= 2), "ae13"), "Lía comparte");
});

test("pulse con la ronda 0 devuelve ceros y no falla con eventos vacíos", () => {
	for (const e of [[], manual().A.events]) {
		const p = pulse(e, 0);
		assert.ok(Object.values(p).every((v) => v === 0));
	}
});

test("la ronda 2 del caso guiado reproduce los números que muestra la pestaña Datos", () => {
	// Valores observados en el navegador: 5 / 4 / 1 / 5 / 3 / 3 / 2 / 1 / 0
	const p = pulse(manual().A.events, 2);
	assert.deepEqual(
		[p.unique, p.initial, p.social, p.impressions, p.attended, p.silent, p.messages, p.threads, p.reviews],
		[5, 4, 1, 5, 3, 3, 2, 1, 0],
	);
});

// --- Simulación libre -----------------------------------------------------------
test("simulate: A/A produce cero diferencias; titulares distintos sí cambian conductas", () => {
	const same = simulate({ seed: 7, population: 90, bridges: true, headlines: { A: "Guarda tus fotos", B: "Guarda tus fotos" } });
	assert.equal(differences(same.A.events, same.B.events, 4).length, 0);
	const diff = simulate({ seed: 7, population: 90, bridges: true, headlines: { A: "Guarda", B: "Guarda ahora tus fotos del grupo sin conexión y compártelas con todos cuando regreses a casa" } });
	assert.ok(differences(diff.A.events, diff.B.events, 4).length > 0);
});

test("simulate: el nombre visible de cada persona es único en 300 y 1 000 habitantes", () => {
	for (const population of [300, 1000]) {
		const d = simulate({ seed: 1, population, bridges: true, headlines: { A: "a", B: "b" } });
		assert.equal(new Set(d.people.map((p) => p.alias)).size, population);
	}
});

// --- Laboratorio (lab.js) -------------------------------------------------------
const campaign = () => {
	const plan = campaignPlan(JSON.parse(readFileSync(new URL("../spec/campaign/example.json", import.meta.url), "utf8")));
	return runCampaign(plan.campaign);
};
test("laboratorio: labConfig valida y no muta la referencia", () => {
	const data = campaign();
	const c = data.campaign;
	const before = JSON.stringify(c);
	const next = labConfig(c, "priceMXN", c.priceMXN * 2);
	assert.equal(next.priceMXN, c.priceMXN * 2);
	assert.equal(JSON.stringify(c), before);
	assert.throws(() => labConfig(c, "priceMXN", c.priceMXN), /valor diferente/);
	assert.throws(() => labConfig(c, "priceMXN", -1), /Usa un valor/);
	assert.throws(() => labConfig(c, "priceMXN", 10.123), /dos decimales/);
	assert.throws(() => labConfig(c, "priceMXN", Number.NaN), /Usa un valor/);
	assert.throws(() => labConfig(c, "clarity", 50.5), /sin decimales/);
	assert.throws(() => labConfig(c, "clarity", 101), /Usa un valor/);
	assert.throws(() => labConfig(c, "inexistente", 1), /Selecciona un supuesto/);
	const cov = labConfig(c, "coverage", 25);
	assert.equal(cov.delivery, "coverage");
	assert.equal(cov.budgetMXN, 0);
	const fit = labConfig(c, "fit", 12);
	assert.equal(fit.mode, "manual");
	assert.ok(fit.segments.filter((s) => s.count).every((s) => s.fit === 12));
	const clarity = labConfig(c, "clarity", 12);
	assert.equal(clarity.signalMode, "manual");
	assert.equal(clarity.signals.A.clarity, 12);
	assert.equal(clarity.signals.B.clarity, 12);
});

test("laboratorio: el servidor repite la campaña con la configuración modificada", async () => {
	const data = campaign();
	const config = labConfig(data.campaign, "priceMXN", data.campaign.priceMXN * 10);
	const server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const origin = "http://127.0.0.1:" + server.address().port;
	try {
		const res = await fetch(origin + "/api/campaign", {
			method: "POST",
			headers: { Origin: origin, "Content-Type": "application/json" },
			body: JSON.stringify(config),
		});
		assert.equal(res.status, 200);
		const next = await res.json();
		assert.equal(next.mode, "campaign");
		assert.equal(next.seed, data.seed);
		assert.equal(next.campaign.priceMXN, config.priceMXN);
		const bad = await fetch(origin + "/api/campaign", {
			method: "POST",
			headers: { Origin: origin, "Content-Type": "application/json" },
			body: JSON.stringify({ x: 1 }),
		});
		assert.equal(bad.status, 400);
		assert.ok(typeof (await bad.json()).error === "string");
	} finally {
		server.close();
	}
});

// --- Mercado objetivo (market.js / target.js) -------------------------------------
test("mercado: filas coherentes (favorables ≤ alcance ≤ población) en las seis dimensiones y ambas variantes", () => {
	const data = campaign();
	for (const arm of ["A", "B"])
		for (const dimension of ["segment", "age", "interest", "mindset", "wealth", "profile"]) {
			const rows = market(data, { arm, dimension });
			assert.ok(rows.length > 0, dimension);
			for (const r of rows) {
				assert.ok(r.qualified <= r.reach && r.reach <= r.population, dimension + " " + r.label);
				assert.equal(r.members.length, r.population);
				if (dimension !== "interest") continue;
			}
			if (dimension === "segment") assert.equal(rows.reduce((n, r) => n + r.population, 0), data.people.length);
		}
	// Filtro por segmento y por día
	const seg = data.groups[0].id;
	const only = market(data, { dimension: "age", segment: seg });
	assert.equal(only.reduce((n, r) => n + r.population, 0), data.people.filter((p) => p.home === seg).length);
	const day1 = market(data, { day: 1 });
	const last = market(data);
	assert.ok(day1.reduce((n, r) => n + r.reach, 0) <= last.reduce((n, r) => n + r.reach, 0));
});

// --- Evaluación de modelos (evaluation.js) ------------------------------------------
test("evaluación: el recibo pendiente no inventa datos y conserva solo el nombre del modelo", () => {
	const r = pendingReceipt("  Modelo X v1 ", "abc");
	assert.equal(r.model, "Modelo X v1");
	assert.equal(r.sha256_stdin, "abc");
	for (const k of ["durationSeconds", "estimatedUSD", "sha256_stdout_text", "exit", "finish"]) assert.equal(r[k], null, k);
	assert.deepEqual(r.tokens, { input: null, output: null, reasoning: null, cache: { read: null, write: null } });
});

// --- Cuaderno (notes.js / notebook-core.js) --------------------------------------------
test("cuaderno: findings escapa HTML de citas, lectura y límites", () => {
	const q = (id) => ({ id, quote: "<b>x</b>", text: "<script>1</script>" });
	const out = findings({ support: [q("n1")], counter: [], exact: 1, total: 1, reading: "<img src=x onerror=1>", alternative: "<i>", humanTest: "<u>", limits: "<s>" });
	assert.ok(!/<(b|script|img|i|u|s)[ >]/.test(out.replace(/<(\/?)(div|small|p|details|summary|h3|svg|path|b)\b[^>]*>/g, "")));
	assert.ok(out.includes("&lt;b&gt;x&lt;/b&gt;"));
	assert.ok(out.includes("1 de 1 citas literales"));
});

test("cuaderno: el flujo preparar → responder → verificar acepta una cita literal y rechaza una inventada", () => {
	const input = { promise: "Guarda sin red", notes: [{ id: "n0001", text: "Nos dijeron que al reconectar se suben las fotos." }, { id: "n0002", text: "Aseguran que todos ven las fotos sin señal." }] };
	validate(input);
	assert.ok(promptFor(input).includes("INICIO DE DATOS JSON (2 notas)"));
	const ok = { verdict: "mixed", reading: "r", support: [{ id: "n0001", quote: "al reconectar se suben las fotos" }], counter: [{ id: "n0002", quote: "todos ven las fotos sin señal" }], alternative: "a", humanTest: "h", limits: "l" };
	const enc = (x) => new TextEncoder().encode(JSON.stringify(x));
	assert.equal(grade(input, enc(ok)).exact, 2);
	const bad = structuredClone(ok);
	bad.support[0].quote = "frase inventada que no existe";
	assert.equal(grade(input, enc(bad)).valid, false);
	assert.equal(grade(input, new TextEncoder().encode("```json\n{}\n```")).valid, false);
	assert.throws(() => validate({ promise: "x", notes: [] }));
});

// --- Prueba Savant (proof.js / evidence.json) ---------------------------------------------
test("Prueba Savant: la hoja contiene 6 enlaces de auditoría, 6 citas del caso guiado y los tres ensayos", () => {
	const out = evidenceSheet(evidence);
	assert.equal((out.match(/data-audit=/g) || []).length, 6);
	assert.equal((out.match(/data-citation=/g) || []).length, 6);
	for (const t of ["Segundo ensayo", "Tercer ensayo", "Descargar resultados y huellas", 'data-act="notes"', 'data-act="case"', 'data-act="guide"']) assert.ok(out.includes(t), t);
});

test("Prueba Savant: cada enlace de auditoría apunta a un evento que la simulación 419 de 10 000 reproduce con el mismo texto", () => {
	const a = evidence.audit;
	const d = simulate({ seed: a.seed, population: a.population, headlines: a.headlines, bridges: true });
	assert.equal(d.run, a.run);
	for (const c of a.chains)
		for (const l of c.links) {
			const e = d[c.arm].events.find((x) => x.id === l.id);
			assert.ok(e, l.id);
			assert.equal(e.text, l.quote);
			assert.equal(e.person, l.source.person);
			assert.equal(e.round, l.source.round);
		}
}, { timeout: 60000 });

test("Prueba Savant: las seis citas data-citation abren eventos que existen en el caso guiado", () => {
	const d = manual();
	const sel = ["", "p1", "p3", "p5"], foc = ["", "e10", "e13", "e18"];
	for (const a of ["A", "B"])
		for (let i = 1; i <= 3; i++) {
			const ev = d[a].events.find((e) => e.id === a.toLowerCase() + foc[i]);
			assert.ok(ev, a + i);
			assert.equal(ev.person, sel[i]);
			assert.equal(ev.round, i);
		}
});

// --- Servidor: lo que sirve para el tablero -----------------------------------------------
test("servidor: sirve cada recurso que index.html y los módulos importan y rechaza lo demás", async () => {
	const server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const origin = "http://127.0.0.1:" + server.address().port;
	const get = (p, init) => fetch(origin + p, { headers: { Origin: origin }, ...init });
	try {
		const hrefs = [...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map((m) => m[1]);
		for (const h of new Set(hrefs)) assert.equal((await get(h)).status, 200, h);
		for (const m of ["map.js", "thread.js", "pulse.js", "contrast.js", "evaluation.js", "proof.js", "lab.js", "market.js", "target.js", "notes.js", "notebook-core.js", "icons.js", "app.js"]) {
			const r = await get("/" + m);
			assert.equal(r.status, 200, m);
			assert.match(r.headers.get("content-type"), /javascript/);
		}
		for (const s of ["brote", "teo", "nube", "chispa", "jefe", "luna"])
			for (const pose of ["idle", "talk-a", "talk-b", "thinking", "surprise", "idle-up", "walk-a", "walk-c"])
				assert.equal((await get("/sprites/" + s + "/" + pose + ".svg")).status, 200, s + "/" + pose);
		assert.equal((await get("/art/bg1.png")).status, 200);
		assert.equal((await get("/art/bg2.png")).status, 200);
		assert.equal((await get("/art/bg3.png")).status, 200);
		const head = await get("/api/mesa", { method: "HEAD" });
		assert.equal(head.status, 200);
		assert.equal((await get("/api/campaign/plan")).status, 405);
		assert.equal((await get("/sprites/teo/inexistente.svg")).status, 404);
		const bad = await get("/api/run", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ seed: 1 }) });
		assert.equal(bad.status, 400);
		assert.match((await bad.json()).error, /titulares/);
		const csp = (await get("/")).headers.get("content-security-policy");
		assert.match(csp, /default-src 'self'/);
	} finally {
		server.close();
	}
});

test("servidor: la mesa y la demo se piden sin cuerpo y devuelven la misma forma que consume app.js", async () => {
	const server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const origin = "http://127.0.0.1:" + server.address().port;
	try {
		for (const p of ["/api/mesa", "/api/demo"]) {
			const d = await (await fetch(origin + p, { headers: { Origin: origin } })).json();
			for (const k of ["mode", "run", "seed", "headlines", "facts", "people", "groups", "A", "B"]) assert.ok(k in d, p + " " + k);
			for (const a of ["A", "B"]) for (const k of ["events", "threads", "metrics"]) assert.ok(k in d[a], p + " " + a + "." + k);
			for (const person of d.people) for (const k of ["id", "alias", "sprite", "home", "traits", "context", "modifiers", "state"]) assert.ok(k in person, p + " " + person.id + "." + k);
		}
	} finally {
		server.close();
	}
}, { timeout: 30000 });

test("Nimbo 45: los errores del cuaderno se muestran en español; grade() conserva los suyos", () => {
	const data = { promise: "Nimbo guarda tus fotos sin señal.", notes: [{ id: "n0001", text: "Me dijeron que guarda fotos sin señal y las sube después." }] };
	const bad = { verdict: "mixed", reading: "r", support: [{ id: "n0001", quote: "esto no está en la nota" }], counter: [{ id: "zz", quote: "otra cosa más larga" }], alternative: "a", humanTest: "h", limits: "l" };
	const res = grade(data, new TextEncoder().encode(JSON.stringify(bad)));
	assert.equal(res.valid, false);
	assert.ok(res.errors.some((e) => /not an exact substring/.test(e)), "grade() no cambia: los recibos guardados lo usan");
	const es = res.errors.map(explain);
	assert.ok(es.includes("La cita 1 a favor no aparece tal cual en esa nota."), es.join(" | "));
	assert.ok(es.includes("La cita 1 en contra usa un identificador que no está en tus notas."), es.join(" | "));
	for (const e of es) assert.doesNotMatch(e, /\b(the|is|has|needs|must|Expected|Missing)\b/, `queda en inglés: ${e}`);
	assert.equal(explain(grade(data, new TextEncoder().encode("```json")).errors[0]), "Se esperaba un solo objeto JSON en UTF-8, sin bloques de Markdown.");
	assert.throws(() => validate({ promise: "", notes: [] }), (e) => explain(e.message) === "Escribe la promesa y al menos una nota.");
	assert.match(web("notes.js"), /map\(explain\)/);
	assert.match(web("notes.js"), /status\(explain\(e\.message\)\)/);
});
test("Nimbo 36: si el servidor no responde, el error de red se muestra en español", () => {
	const app = web("app.js");
	assert.match(app, /export const NETWORK_ERROR =\s*"No hay conexión con el servidor local/);
	assert.match(app, /throw new Error\(response \? "La respuesta del servidor no es válida\." : NETWORK_ERROR\)/);
});

test("docs/NIMBO.md documenta cada control de Nimbo y coincide con el código", () => {
	const doc = readFileSync(new URL("../docs/NIMBO.md", import.meta.url), "utf8");
	const html = web("index.html"), app = web("app.js");
	for (const b of ["Súper macro", "Macro", "Micro", "Individual"]) {
		assert.ok(html.includes(`>${b}</button>`), `index.html sin ${b}`);
		assert.ok(doc.includes(`**${b}**`), `NIMBO.md sin ${b}`);
	}
	for (const t of ["Hilo", "Personas", "Datos"]) assert.ok(doc.includes(`**${t}:**`), `pestaña ${t}`);
	for (const k of ["Alcance único", "Primer contacto directo", "Primer contacto social", "Impresiones", "Leyeron al recibir", "Sin acción pública", "Publicaciones", "Hilos", "Cambios de postura"]) {
		assert.ok(app.includes(`["${k}"`), `app.js sin contador ${k}`);
		assert.ok(doc.includes(`| ${k} |`), `NIMBO.md sin contador ${k}`);
	}
	for (const t of ["?demo", "?savant", "?cuaderno", "--port", "/api/mesa", "/api/demo", "/api/run", "Descargar eventos", "rastro-savant.json", "Esta publicación no existe en la otra variante", "0 personas cambiaron su conducta", "1× / 2× / 0.5×", "Ocultar / Ver detalle", "Explorar otro hilo", "Cita verificada", "Espacio", "Inicio", "dos dedos", "Caso guiado de 6", "403", "405", "390 px"])
		assert.ok(doc.includes(t), `NIMBO.md no menciona ${t}`);
	assert.ok(app.includes("Esta publicación no existe en la otra variante. Mostramos a la misma persona."));
	assert.match(app, /\(campaign\(\) \? 1600 : 3400\) \/ s\.speed/, "la guía dice 3.4 s por ronda");
	assert.match(web("../README.md"), /\[Guía de Nimbo\]\(docs\/NIMBO\.md\)/);
	// Las claves de eventos que documenta la guía existen en la simulación de ejemplo.
	const keys = new Set(simulate().A.events.flatMap((e) => Object.keys(e)));
	for (const k of ["id", "run", "arm", "seq", "round", "person", "community", "action", "stage", "thread", "parent", "text", "origin", "stance", "reason"]) assert.ok(keys.has(k), k);
});

test("mejoras proactivas: los grupos con nombre tienen rol y las pestañas del panel usan aria-pressed", () => {
	const html = web("index.html");
	// Un div con aria-label sin rol no se anuncia; se marca como grupo.
	for (const cls of ["toggle", "hud zoom", "hud timeline"])
		assert.match(html, new RegExp(`<div class="${cls}" role="group" aria-label="[^"]+"`), cls);
	// aria-selected solo vale en role=tab/option; los botones del panel indican su estado con aria-pressed.
	const app = web("app.js");
	assert.doesNotMatch(app, /"aria-selected"/);
	assert.match(app, /for \(const b of all\("\[data-tab\]"\)\)\s*b\.setAttribute\(\s*"aria-pressed"/);
	assert.match(web("style.css"), /\.tabs button\[aria-pressed="true"\]/);
	assert.doesNotMatch(web("style.css"), /\.tabs button\[aria-selected/);
});
