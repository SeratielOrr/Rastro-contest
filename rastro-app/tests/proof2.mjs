// T12 · Sala /proof: cada número de la sala es igual al de su archivo de resultados; la sala se pinta con fixtures
// de nivel A, B y C (el C dice el resultado nulo sin esconderlo); estado sin resultados; ruta /api/proof; proof:check.
// node --test tests/proof2.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { buildProof, countNumbers, lc2Runs, makeResolver, OUT, pendingVersions, stringify, verify } from "../scripts/proof-pack.mjs";
import * as route from "../src/server/routes/proof.ts";
import { COND, FMT, itemHTML, proofHTML, SUBTITLE } from "../web/views/proof2.js";

const APP = new URL("../", import.meta.url);
const saved = () => JSON.parse(readFileSync(OUT, "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));

// Fixture de nivel: cambia solo los campos de resultado de la copia (no toca archivos) para ver cómo se pinta.
function tierFixture(base, tier) {
	const p = clone(base);
	const r = p.lc2[0];
	const pass = { A: ["K1", "K3"], B: ["K3"], C: [] }[tier];
	for (const t of ["K1", "K2", "K3"]) r.tasks[t].pass.v = pass.includes(t);
	r.tier.tier.v = tier;
	r.tier.passing.v = pass.length;
	r.tier.valid.v = tier !== "B";
	r.tier.sentence.v = { A: "Savant reads all of it at once and finds what sampling and retrieval miss, with the numbers.", B: "The narrow claim only.", C: "Lead with the Nimbo evidence; present the sector read as verified narrative; publish the null result." }[tier];
	return p;
}

// Lee todos los números pintados (span.pv) con su puntero y su formato.
function painted(html) {
	const out = [];
	for (const m of html.matchAll(/<span class="pv[^"]*" data-at="([^"]*)" data-f="(\w+)"(?: data-v="([^"]*)")?>([^<]*)<\/span>/g)) {
		const un = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");
		out.push({ at: un(m[1]), f: m[2], v: m[3] === undefined ? undefined : JSON.parse(un(m[3])), text: un(m[4]) });
	}
	return out;
}

test("proof.json is up to date with the result files (proof-pack rebuilds it byte for byte)", async () => {
	const fresh = stringify(await buildProof());
	assert.equal(readFileSync(OUT, "utf8").replace(/\r\n/g, "\n"), fresh, "run: node scripts/proof-pack.mjs");
});

test("every number in proof.json equals the value in its result file", () => {
	const proof = saved();
	const problems = verify(proof);
	assert.deepEqual(problems, []);
	assert.ok(countNumbers(proof) > 500, `only ${countNumbers(proof)} numbers`);
	// Y la prueba atrapa un número cambiado.
	const bad = clone(proof);
	bad.lc2[0].tasks.K1.conditions.L.measures.a.v = 0.99;
	bad.lc2[0].tasks.K3.conditions.R.cost.prompt.v += 1;
	assert.equal(verify(bad).length, 2);
});

test("every number painted in the room equals its file, with its stated format", () => {
	const proof = saved();
	const resolve = makeResolver(proof.sources);
	const html = proofHTML(proof, { expand: true });
	const all = painted(html);
	assert.ok(all.length > 400, `only ${all.length} numbers painted`);
	const kinds = { file: 0, sum: 0, count: 0, formula: 0, other: 0 };
	for (const p of all) {
		const [, kind, spec] = /^(sum|count|formula|rebuilt|git):?(.*)$/.exec(p.at) ?? [null, "file", p.at];
		let truth;
		if (kind === "file") truth = resolve(spec) ?? null;
		else if (kind === "sum") truth = resolve.sum(JSON.parse(spec));
		else if (kind === "count") truth = resolve.count(JSON.parse(spec));
		else truth = p.v; // costo (fórmula M8), filas reconstruidas y hora del commit: verify() los comprueba en proof.json
		kinds[kind in kinds ? kind : "other"]++;
		if (p.f === "none") {
			assert.equal(truth, null, `${p.at} shown as — but the file has ${truth}`);
			continue;
		}
		assert.deepEqual(p.v, truth, p.at);
		const shown = typeof p.v === "number" || ["raw", "hash", "time"].includes(p.f) ? FMT[p.f](p.v) : String(p.v);
		assert.equal(p.text, shown, `${p.at} painted as ${p.text}`);
	}
	assert.ok(kinds.file > 300 && kinds.sum > 20 && kinds.count > 10, JSON.stringify(kinds));
});

test("the room shows every condition for every task, the losses of L and nothing favourable highlighted alone", () => {
	const proof = saved();
	const html = proofHTML(proof);
	const r = proof.lc2[0];
	for (const t of ["K1", "K2", "K3"]) for (const c of COND) assert.ok(r.tasks[t].conditions[c], `${t} ${c} missing in proof.json`);
	for (const c of COND) assert.ok(html.includes(`<b>${c}</b>`), `condition ${c} not shown`);
	assert.match(html, /Where L loses/);
	assert.match(html, /overall-mean baseline \(no model\)/);
	assert.match(html, /Baselines that need no model/);
	assert.match(html, /A\/A reader control/);
	assert.match(html, /Shuffled-ledger control/);
	assert.match(html, /Pre-registration/);
	assert.match(html, /What this does not show/);
	assert.match(html, /We do not claim 1,000,000/);
	assert.match(html, /href="\/story\?savant">Nimbo case/);
	assert.match(html, /<h2 id="pr-n">Built-in example<\/h2>/);
	assert.match(html, /LC-2 has not run yet|result: Tier/);
	// Pasa y no pasa usan la misma clase de peso; no hay estilos de «ganador».
	assert.ok(!/winner|highlight|best/i.test(html.replace(/data-source-text[^>]*>[^<]*/g, "")));
	const css = readFileSync(new URL("web/views/proof2.css", APP), "utf8");
	const weight = (sel) => (new RegExp(`\\${sel} \\{([^}]*)\\}`).exec(css)?.[1] ?? "").match(/font-weight:[^;]+/)?.[0] ?? "";
	assert.equal(weight(".pf-yes"), weight(".pf-no"));
	assert.equal(weight(".pr-ok"), weight(".pr-bad"));
});

test("the headline line takes N from the receipt", () => {
	const proof = saved();
	const html = proofHTML(proof);
	const hd = proof.headline;
	assert.ok(hd?.tokens?.v > 100000);
	const m = /<p class="pr-headline">Savant read <span class="pv" data-at="([^"]+)"[^>]*>([\d,]+)<\/span> tokens in one request/.exec(html);
	assert.ok(m, "headline missing");
	assert.equal(m[2], hd.tokens.v.toLocaleString("en-US"));
	assert.match(m[1], /tokens_entrada|prompt_tokens/);
});

for (const tier of ["A", "B", "C"])
	test(`renders the Tier ${tier} fixture`, () => {
		const html = proofHTML(tierFixture(saved(), tier));
		assert.match(html, new RegExp(`result: Tier <span class="pv" [^>]*>${tier}</span>`));
		assert.ok(html.includes({ A: "finds what sampling and retrieval miss", B: "The narrow claim only.", C: "publish the null result" }[tier]));
		for (const c of COND) assert.ok(html.includes(`<b>${c}</b>`));
		if (tier === "B") assert.match(html, /not valid/);
		if (tier === "C") {
			// El resultado nulo está en el primer bloque visible, fuera de cualquier <details>.
			const verdict = /<section class="pr-verdict[^"]*"[\s\S]*?<\/section>/.exec(html)[0];
			assert.match(verdict, /passed none of the three tasks\. This is a null result and we publish it\./);
			const before = html.slice(0, html.indexOf("null result"));
			assert.equal((before.match(/<details/g) ?? []).length, (before.match(/<\/details>/g) ?? []).length, "null result inside a closed details");
			assert.ok(html.indexOf("null result") < html.indexOf("The conditions side by side"));
		}
	});

test("missing results: «LC-2 has not run yet»", () => {
	const html = proofHTML({ ...route.EMPTY, scale: saved().scale });
	assert.match(html, /LC-2 has not run yet/);
	assert.match(html, /We do not claim 1,000,000/);
	assert.match(html, /Nimbo case/);
	assert.ok(!/result: Tier/.test(html));
	assert.match(proofHTML(route.EMPTY), /LC-2 has not run yet/);
});

test("open any item: key, every condition's answer and the rows behind it", () => {
	const proof = saved();
	const r = proof.lc2[0];
	const k1 = itemHTML(r, "K1", 0, proof.labels);
	assert.match(k1, /<b>Key<\/b> \(computed by script\)/);
	for (const c of COND) assert.match(k1, new RegExp(`<th scope="row">${c.replace("+", "\\+")}</th>`));
	assert.ok(k1.includes(r.rows[r.items.K1[0].members[0]]), "member row not shown");
	const k2 = itemHTML(r, "K2", 0, proof.labels);
	assert.ok(r.items.K2[0].path.v.every((m) => k2.includes(m)));
	const k3 = itemHTML(r, "K3", 0, proof.labels);
	assert.ok(k3.includes(r.items.K3[0].a.text) && k3.includes(r.items.K3[0].b.text));
	// Las respuestas mostradas son las del archivo y las calificaciones coinciden con resultados.json (por repetición).
	const res = JSON.parse(readFileSync(new URL(`../${proof.sources["confirmar/res"]}`, APP), "utf8"));
	for (const c of COND) {
		const reps = r.items.K3.map((it) => it.answers[c].map((a) => a.found));
		const recall = reps[0].map((_, i) => Math.round((reps.reduce((s, x) => s + x[i], 0) / reps.length) * 1000) / 1000);
		assert.deepEqual(recall, res.tareas.K3[c].por_rep.map((x) => x.recall), `K3 ${c}`);
		const cite = r.items.K1.map((it) => it.answers[c].map((a) => a.scores.cite2));
		const a = cite[0].map((_, i) => Math.round((cite.reduce((s, x) => s + x[i], 0) / cite.length) * 1000) / 1000);
		assert.deepEqual(a, res.tareas.K1[c].por_rep.map((x) => x.a), `K1 ${c}`);
		const ex = r.items.K2.map((it) => it.answers[c].map((x) => x.exact));
		assert.deepEqual(ex[0].map((_, i) => Math.round((ex.reduce((s, x) => s + x[i], 0) / ex.length) * 1000) / 1000), res.tareas.K2[c].por_rep, `K2 ${c}`);
	}
});

test("route /api/proof serves proof.json and the empty pack when it is missing", async (t) => {
	const dir = mkdtempSync(join(tmpdir(), "proof-"));
	const prev = process.env.RASTRO_PROOF_FILE;
	t.after(() => {
		if (prev === undefined) delete process.env.RASTRO_PROOF_FILE;
		else process.env.RASTRO_PROOF_FILE = prev;
	});
	const server = createServer((req, res) => {
		const path = req.url.split("?")[0];
		if (route.match(path, req.method)) return route.handle({ req, res, path, root: new URL(".", APP).pathname });
		res.writeHead(404).end();
	});
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	t.after(() => server.close());
	const base = `http://127.0.0.1:${server.address().port}`;
	process.env.RASTRO_PROOF_FILE = OUT;
	const ok = await (await fetch(`${base}/api/proof`)).json();
	assert.equal(ok.lc2[0].tier.tier.v, saved().lc2[0].tier.tier.v);
	process.env.RASTRO_PROOF_FILE = join(dir, "none.json");
	const none = await (await fetch(`${base}/api/proof`)).json();
	assert.equal(none.missing, true);
	assert.equal(none.lc2.length, 0);
	const fixture = join(dir, "c.json");
	writeFileSync(fixture, JSON.stringify(tierFixture(saved(), "C")));
	process.env.RASTRO_PROOF_FILE = fixture;
	assert.equal((await (await fetch(`${base}/api/proof`)).json()).lc2[0].tier.tier.v, "C");
	assert.equal(route.match("/api/proof", "POST"), false);
	assert.equal(route.match("/api/proof/x", "GET"), false);
});

test("proof:check passes on the saved files and fails on a changed proof.json", (t) => {
	const node = (args) => execFileSync(process.execPath, args, { cwd: new URL(".", APP), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
	assert.match(node(["scripts/proof-pack.mjs", "--check"]), /proof:check: ok/);
	const before = readFileSync(OUT, "utf8");
	t.after(() => writeFileSync(OUT, before));
	const p = JSON.parse(before);
	p.lc2[0].tasks.K2.conditions.L.measures.exact.v = 0.7;
	writeFileSync(OUT, `${JSON.stringify(p)}\n`);
	assert.throws(() => node(["scripts/proof-pack.mjs", "--check"]), /differs|≠/);
	assert.ok(existsSync(OUT));
});
test("subtitle under the room name says what it proves and that failed results are included", () => {
	assert.match(SUBTITLE, /short-context readers/);
	assert.match(SUBTITLE, /including the ones that did not pass/);
	for (const p of [saved(), route.EMPTY]) assert.ok(proofHTML(p).includes(`<h1>Savant proof</h1><p class="pr-subtitle">${SUBTITLE}</p>`));
	const view = readFileSync(new URL("web/views/proof2.js", APP), "utf8");
	assert.match(view, /\.sh-room\[data-room="proof"\]'\)\?\.setAttribute\("title", SUBTITLE\)/);
});

test("lc2-v2 graded: shown next to v1.1 (the valid result first, the invalid run still shown below); a registered run without results is pending", () => {
	const proof = saved();
	assert.deepEqual(proof.lc2.map((r) => r.protocol), ["lc2-v1.1", "lc2-v2"]);
	const html = proofHTML(proof);
	assert.ok(html.includes("lc2-v1.1 result: Tier") && html.includes("lc2-v2 result: Tier"));
	const iA = html.indexOf('data-tier="A"'), iB = html.indexOf('data-tier="B"');
	assert.ok(iA >= 0 && (iB < 0 || iA < iB), "Tier A must come first; a Tier B run stays visible below");
	const v2 = proof.lc2[1];
	if (v2.tier.tier.v === "A" && !v2.tasks.K1.pass.v) assert.match(html, /Did not pass: K1 \(<span class="pt"[^>]*>Rare segments<\/span>\)/);
	// Registrada pero sin resultados: una carpeta con solo manifiesto-previo.json.
	const lc2 = mkdtempSync(join(tmpdir(), "lc2-"));
	mkdirSync(join(lc2, "resultados", "confirmar-v3"), { recursive: true });
	writeFileSync(join(lc2, "resultados", "confirmar-v3", "manifiesto-previo.json"), JSON.stringify({ id: "confirmar-v3", protocolo: "lc2-v3" }));
	const { done, pending } = lc2Runs(join(lc2, "resultados"));
	assert.deepEqual(done, []);
	assert.deepEqual(pending, ["confirmar-v3"]);
	const list = pendingVersions([], pending, {}, lc2);
	assert.equal(list[0].protocol.v, "lc2-v3");
	assert.match(list[0].state, /registered and frozen before any call/);
	const shown = proofHTML({ ...proof, lc2_pending: list });
	assert.match(shown, /lc2-v3 · pending<\/b>/);
	assert.equal((shown.match(/<article class="pr-run"/g) ?? []).length, 2);
});

test("the headline is the R5 sector read: project, 10,000 people and who told whom, from its receipt", () => {
	const proof = saved();
	const hd = proof.headline;
	assert.equal(hd.contains, "project");
	assert.match(hd.tokens.at, /^rcp-.*:usage\.prompt_tokens$/);
	assert.match(proofHTML(proof), /Savant read <span class="pv"[^>]*>[\d,]+<\/span> tokens in one request: your project, <span class="pv"[^>]*>10,000<\/span> people and who told whom\./);
	const rc = proof.report_check.find((c) => c.run === hd.run);
	assert.ok(rc.verified.v <= rc.claims.v);
});

test("when v2 is graded both versions show, v1.1 first", () => {
	const proof = saved();
	const v2 = clone(proof.lc2[0]);
	v2.id = "confirmar-v2";
	v2.protocol = "lc2-v2";
	v2.prereg.protocol.v = "lc2-v2";
	const both = { ...proof, lc2: [proof.lc2[0], v2], lc2_pending: [] };
	const html = proofHTML(both);
	assert.match(html, /Versions, the valid result first and both kept:/);
	assert.equal((html.match(/<article class="pr-run"/g) ?? []).length, 2);
	assert.ok(html.indexOf('data-run="confirmar"') < html.indexOf('data-run="confirmar-v2"'));
});
