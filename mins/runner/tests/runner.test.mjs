// T13 · Pruebas del runner (node --test mins/runner/tests/runner.test.mjs). Sin red.
// La de equivalencia necesita la caché de bolsillo-a en mins/raw (30,000 respuestas); sin ella falla y dice por qué.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { fixtureAnswer } from "../calls.mjs";
import { meanChangeCheck, REASK_NOTE } from "../run.mjs";
import { bolsilloSpec, priceOf, SpecError, specFromProposal } from "../spec.mjs";

const REPO = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const tmp = mkdtempSync(join(tmpdir(), "t13-runner-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const run = (args, env = {}) => execFileSync(process.execPath, [join(REPO, "mins/runner/run.mjs"), ...args], { cwd: REPO, encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 1 << 24 });
const R10 = (p) => join(REPO, "rastro-app/src/intake/evidence/r10", p, "proposal.json");
const load = (p) => JSON.parse(readFileSync(p, "utf8"));

describe("spec", () => {
	it("reads the intake proposal: text, price, catalogues", () => {
		const s = specFromProposal(load(R10("idea")), { message: "A" });
		assert.equal(s.name, "Tandas");
		assert.equal(s.price.mxn, 29);
		assert.equal(s.mensaje.texto, load(R10("idea")).card.messages.A.text);
		assert.deepEqual(s.objections.map((o) => o.id).slice(-2), ["no-need", "none"]);
		assert.equal(s.prop.pide.dineroMXN, 29);
		assert.ok(!JSON.stringify(s).includes("149"));
	});
	it("converts a USD price at a declared rate, and a proposal with no amount asks for no money", () => {
		const p = specFromProposal(load(R10("plausible")));
		assert.equal(p.price.mxn, 162);
		assert.match(p.warnings.join(" "), /fixed rate of 18 per USD/);
		const s = specFromProposal(load(R10("seams")));
		assert.equal(s.price.asks_money, false);
		assert.equal(s.prop.pide.dineroMXN, 0);
		assert.throws(() => priceOf({ price: { amount: 5, currency: "JPY" } }), SpecError);
	});
	it("refuses invalid proposals", () => {
		assert.throws(() => specFromProposal({ version: "x" }), SpecError);
		const p = load(R10("idea"));
		assert.throws(() => specFromProposal({ ...p, reader: { ...p.reader, invalid: "schema" } }), /invalid/);
		assert.throws(() => specFromProposal({ ...p, objections: p.objections.slice(0, 2) }), /at least 3/);
		assert.equal(bolsilloSpec("B").id, "bolsillo-b");
	});
	it("the fixture decider plants a price violation only when asked", () => {
		const t = (etapa) => ({ huella: etapa, etapa, ids: ["MIN-0419-00001"], cuerpo: { questions: { intent: { type: "noul" } } } });
		assert.equal(fixtureAnswer(t("10k-P3")).intent.noul, fixtureAnswer(t("salud-precio")).intent.noul);
		assert.equal(fixtureAnswer(t("salud-precio"), { plant: "price" }).intent.noul, 0.001);
	});
});

describe("runner, no network", () => {
	const fx = (name, extra = []) => {
		const out = join(tmp, name), runs = join(tmp, "runs");
		const log = run(["--proposal", R10("idea"), "--mode", "quick", "--n", "40", "--fixture", "--raw", join(tmp, `raw-${name}`), "--out", out, "--runs-dir", runs, "--id", name, ...extra]);
		return { out, runs, last: JSON.parse(log.trim().split("\n").at(-1)) };
	};
	it("runs end to end with the fixture decider, writes a verified bundle, and rebuilds with the same sha256", () => {
		const a = fx("fx-a");
		assert.equal(a.last.decisions, 40);
		assert.deepEqual(a.last.health, { repeatable: "pass", price_never_lowers: "pass", price_mean_not_lower: "pass", money_lock: "pass", invalid_answers: "pass" });
		assert.equal(a.last.note, undefined);
		const b = JSON.parse(readFileSync(join(a.runs, "fx-a", "bundle.json"), "utf8"));
		assert.equal(b.mode, "quick");
		assert.ok(b.files.some((f) => f.path === "proposal.json"));
		const again = run(["--proposal", R10("idea"), "--mode", "quick", "--n", "40", "--fixture", "--raw", join(tmp, "raw-fx-a"), "--out", join(tmp, "fx-a2"), "--runs-dir", join(tmp, "runs2"), "--id", "fx-a"]);
		assert.equal(JSON.parse(again.trim().split("\n").at(-1)).calls_made, 0);
		for (const f of ["decisions.jsonl", "diffusion.jsonl", "exact.json", "index/segments.json"]) assert.equal(sha(join(tmp, "runs2", "fx-a", f)), sha(join(a.runs, "fx-a", f)), f);
	});
	it("a planted answer that lowers intention when the price drops turns the price check red", () => {
		const p = fx("fx-plant", ["--plant", "price"]);
		assert.equal(p.last.health.price_never_lowers, "fail");
		assert.equal(p.last.health.price_mean_not_lower, "fail");
		assert.equal(p.last.note, REASK_NOTE);
		const h = load(join(p.out, "salud.json"));
		assert.equal(h.checks.price_never_lowers.note, REASK_NOTE);
		const b = load(join(p.runs, "fx-plant", "bundle.json"));
		assert.deepEqual(Object.keys(b.health_checks), ["repeatable", "price_never_lowers", "money_lock"]);
		assert.equal(b.health_checks.price_never_lowers.status, "fail");
	});
	it("the aggregate price check fails only when the whole interval of the mean change is below 0", () => {
		const noise = Array.from({ length: 100 }, (_, i) => ((i * 37) % 21) / 1000 - 0.01);
		assert.equal(meanChangeCheck(noise, "x").ci[1] < 0, false);
		assert.ok(meanChangeCheck(noise.map((d) => d - 0.05), "x").ci[1] < 0);
		assert.deepEqual(meanChangeCheck(noise, "x"), meanChangeCheck(noise, "x"));
	});
	it("stops at the cap and resumes from the cache", () => {
		const out = join(tmp, "cap"), base = ["--proposal", R10("idea"), "--mode", "quick", "--n", "20", "--fixture", "--raw", join(tmp, "raw-cap"), "--out", out, "--runs-dir", join(tmp, "runs"), "--id", "cap"];
		assert.throws(() => run([...base, "--cap", "25"]), (e) => e.status === 3);
		assert.equal(load(join(out, "calls.json")).made, 25);
		assert.equal(load(join(out, "status.json")).state, "stopped_cap");
		const last = JSON.parse(run([...base, "--cap", "80"]).trim().split("\n").at(-1));
		assert.equal(last.calls_made, 80);
	});
	it("a proposal that asks for no money never triggers the money lock", () => {
		const out = join(tmp, "free");
		const log = run(["--proposal", R10("seams"), "--mode", "formula", "--n", "500", "--out", out, "--no-bundle"]);
		assert.equal(JSON.parse(log.trim().split("\n").at(-1)).decisions, 500);
		const s = load(join(out, "salud.json"));
		assert.equal(s.asks_money, false);
		assert.equal(s.checks.money_lock.status, "pass");
		assert.equal(s.checks.money_lock.counts.cannot_afford, 0);
		assert.equal(s.checks.price_never_lowers.status, "not_run");
		assert.equal(s.checks.price_mean_not_lower.status, "not_run");
	});
	it("formula mode makes no calls and says so", () => {
		const out = join(tmp, "formula");
		run(["--proposal", R10("idea"), "--mode", "formula", "--n", "200", "--out", out, "--no-bundle"]);
		assert.equal(load(join(out, "status.json")).mode_label, "Formula: no model, intention from rules only");
		assert.ok(!existsSync(join(out, "calls.json")));
	});
	it("the quick sample is stratified by place and income quintile, fixed by hash", () => {
		const m = load(join(tmp, "fx-a", "muestra.json"));
		assert.equal(m.ids.length, 40);
		assert.equal(Object.values(m.strata).reduce((n, s) => n + s.sample, 0), 40);
		assert.equal(Object.keys(m.strata).length, 20);
		for (const s of Object.values(m.strata)) assert.ok(Math.abs(s.sample - (40 * s.population) / 10000) < 1);
		assert.deepEqual(load(join(tmp, "fx-a2", "muestra.json")).ids, m.ids);
	});
});

describe("equivalence with the contest run bolsillo-a", () => {
	it("the Bolsillo proposal, ad A, contest rules 1.1, from cache: decisions and exact report have the same sha256", () => {
		const out = join(tmp, "eq");
		const dry = JSON.parse(run(["--proposal", "bolsillo", "--mode", "full", "--rules", "1.1", "--no-health", "--dry-run"]).slice(0));
		assert.equal(dry.calls.to_make, 0, "the bolsillo-a answers are not all in mins/raw (copy the cache first)");
		run(["--proposal", "bolsillo", "--mode", "full", "--rules", "1.1", "--no-health", "--no-bundle", "--out", out]);
		for (const f of ["decisiones.jsonl", "exacto.json", "difusion.jsonl", "difusion-resumen.json", "resumen.json"])
			assert.equal(sha(join(out, f)), sha(join(REPO, "mins/corridas-contest/bolsillo-a", f)), f);
	});
});