#!/usr/bin/env node
// I1: verify-all for the contest branch. One table: suite, exit, count, baseline, seconds, result.
// Counts may rise, never fall below the baseline. Exit 1 if any gating suite is red.
// Suites that do not exist yet (lc2:check, proof:check, bundle:verify, claims-check, test:web:en...) join
// automatically as soon as their npm script or file appears on the branch.
// Usage (repo root):
//   node scripts/contest/verify-all.mjs                 every suite (about 5 min, serial)
//   node scripts/contest/verify-all.mjs --sin-mins      app suites only
//   node scripts/contest/verify-all.mjs --list          list the suites it would run
//   node scripts/contest/verify-all.mjs --self-test     dummy failing suite must make it red and exit 1
//   node scripts/contest/verify-all.mjs --premerge c/t05 [--task T05] [--base contest]
//        files outside the brief, new dependencies in package.json, Spanish strings in new web/views files
//   node scripts/contest/verify-all.mjs --drift         per task branch: ahead/behind contest, minutes since last commit
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(import.meta.dirname, "..", ".."), APP = join(RAIZ, "rastro-app");
const argv = process.argv.slice(2), has = (k) => argv.includes(k), opt = (k, d) => (has(k) ? argv[argv.indexOf(k) + 1] : d);
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const git = (args) => {
	const r = spawnSync("git", args, { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 28 });
	if (r.status !== 0) throw Error(`git ${args.join(" ")}: ${r.stderr}`);
	return r.stdout;
};

// Baselines: G0 (docs/contest/reports/T01.md: vitest 361, web 66), raised by I1 after merges (docs/contest/STATUS.md). Raise only.
const BASE = { vitest: 390, web: 71, "auditoria-campana": 26, "auditoria-nimbo": 25, medir11: 7 };

const num = (re) => (o) => Number(o.match(re)?.[1] ?? Number.NaN);
const nodeTestPass = num(/^\S*\s*pass (\d+)\s*$/m);
const nodeTestFail = num(/^\S*\s*fail (\d+)\s*$/m);
const npmScripts = () => JSON.parse(readFileSync(join(APP, "package.json"), "utf8")).scripts ?? {};

function suites() {
	const S = npmScripts(), L = [];
	const app = (id, script, extra = {}) => S[script] && L.push({ id, cwd: APP, cmd: [npm, ["run", script]], ...extra });
	app("check", "check");
	L.push({ id: "test (vitest)", cwd: APP, cmd: [npm, ["test"]], count: num(/Tests\s+(\d+) passed/), min: BASE.vitest });
	app("test:web", "test:web", { count: nodeTestPass, min: BASE.web, zeroFail: true });
	app("test:web:en", "test:web:en", { count: nodeTestPass, zeroFail: true });
	app("test:shell", "test:shell", { count: nodeTestPass, min: 25, zeroFail: true, timeout: 1200000 });
	app("test:start", "test:start", { count: nodeTestPass, min: 15, zeroFail: true, timeout: 1200000 });
	app("city:verify", "city:verify");
	app("campaign:check", "campaign:check");
	app("evidence:check", "evidence:check");
	// Every shipped run bundle: each sha256 and the schema (bundle:verify takes the run id).
	const RUNS = join(APP, "runs");
	if (existsSync(RUNS)) for (const id of readdirSync(RUNS).filter((d) => existsSync(join(RUNS, d, "bundle.json"))).sort())
		L.push({ id: `bundle verify ${id}`, cwd: APP, cmd: ["node", ["scripts/bundle.mjs", "verify", id]] });
	// report-check on every bundle that ships a Savant sector read (exit 2 = malformed input; withheld claims exit 0).
	if (existsSync(RUNS)) for (const id of readdirSync(RUNS).filter((d) => existsSync(join(RUNS, d, "readings", "sector-read.json"))).sort())
		L.push({ id: `report-check ${id}`, cwd: APP, cmd: ["node", ["scripts/report-check.mjs", `runs/${id}`]] });
	for (const s of ["lc2:check", "proof:check", "country:check", "rights:check", "claims:check"]) app(s, s);
	L.push({ id: "auditoria-campana", cwd: APP, cmd: ["node", ["--test", "tests/auditoria-campana.mjs"]], count: nodeTestPass, min: BASE["auditoria-campana"], zeroFail: true });
	L.push({ id: "auditoria-nimbo", cwd: APP, cmd: ["node", ["--test", "tests/auditoria-nimbo.mjs"]], count: nodeTestPass, min: BASE["auditoria-nimbo"], zeroFail: true });
	for (const [id, f] of [["rights-check", "scripts/contest/rights-check.mjs"], ["claims-check", "scripts/contest/claims-check.mjs"], ["brand-scan", "scripts/contest/brand-scan.mjs"]])
		if (existsSync(join(RAIZ, f)) && !S[id.replace("-", ":")]) L.push({ id, cwd: RAIZ, cmd: ["node", [f]] });
	// The matcher itself: a brand line must be caught and "cursor: pointer" must not.
	if (existsSync(join(RAIZ, "scripts/contest/brand-scan.mjs"))) L.push({ id: "brand-scan self-test", cwd: RAIZ, cmd: ["node", ["scripts/contest/brand-scan.mjs", "--self-test"]] });
	if (!has("--sin-mins"))
		L.push(
			{ id: "mins revisar-reglas", cwd: RAIZ, cmd: ["node", ["mins/scripts/revisar-reglas.mjs"]] },
			// medir-11 exits 1 on mins-1-0 too (7 of 10, BITACORA): it must print exactly 7 "ok".
			{ id: "mins medir-11 (1.1)", cwd: RAIZ, cmd: ["node", ["mins/scripts/medir-11.mjs"]], env: { MINS_REGLAS: "1.1" }, okExit: [0, 1], count: (o) => (o.match(/^ok /gm) ?? []).length, min: BASE.medir11, max: BASE.medir11 },
			{ id: "mins harness 1.0 --sin-red", cwd: RAIZ, cmd: ["node", ["mins/harness.mjs", "--reglas", "1.0", "--sin-red"]], env: { MINS_REGLAS: "1.0" } },
			// These two share mins/corridas-0.5 (proposal T01-1): never in parallel.
			{ id: "0.6mx chequeo-lugar", cwd: RAIZ, cmd: ["node", ["mins/propuestas-mx/scripts/chequeo-lugar.mjs"]] },
			{ id: "0.6mx chequeo-roles", cwd: RAIZ, cmd: ["node", ["mins/propuestas-mx/scripts/chequeo-roles.mjs"]] },
			// compare-mins pins mins-1-0 3c323f86. Allowed on contest: the new-path folders of the briefs (§2.4) and
			// files whose only change is a registered runtime parameter (network limit, [internal message]).
			{ id: "compare-mins (+ allowed new paths)", cwd: RAIZ, cmd: ["node", ["scripts/contest/compare-mins.mjs"]], okExit: [0, 1], count: compareMinsUnexpected, min: 0, max: 0 },
		);
	// Rules 1.1b / 1.1c gate outputs: every file equals the sha256 list recorded by P1 (N5 across machines).
	for (const [ver, dir] of [["1.1b", "05-reglas-1.1b"], ["1.1c", "07-reglas-1.1c"]])
		if (existsSync(join(RAIZ, `mins/corridas-${ver}`))) L.push({ id: `${ver} gate outputs (sha256 list)`, cwd: RAIZ, cmd: ["node", ["-e", `const fs=require('fs'),c=require('crypto');const L=fs.readFileSync('mins/mejoras/${dir}/resultados/sha256-corridas-${ver}.txt','utf8').split(/\\r?\\n/).filter(Boolean).map(l=>l.trim().split(/\\s+/));let n=0;for(const [h,f] of L){const p='mins/corridas-${ver}/'+f;if(fs.existsSync(p)&&c.createHash('sha256').update(fs.readFileSync(p)).digest('hex').startsWith(h))n++;else console.log('DIFF '+f)}console.log('equal '+n+' of '+L.length);process.exit(n===L.length&&n>0?0:1)`]] });
	// P1-3 option B: calibration → table provenance, LF or CRLF-only match, from git blobs.
	L.push({ id: "source hashes (P1-3 B)", cwd: RAIZ, cmd: ["node", ["scripts/contest/source-hashes.mjs"]] });
	L.push({ id: "source hashes self-test", cwd: RAIZ, cmd: ["node", ["scripts/contest/source-hashes.mjs", "--self-test"]] });
	L.push({ id: "network limit (experimento/config.json)", cwd: RAIZ, cmd: ["node", ["--test", "scripts/contest/limite-red.test.mjs"]], count: nodeTestPass, min: 2, zeroFail: true });
	if (existsSync(join(RAIZ, "mins/runner/tests"))) L.push({ id: "runner tests (T13)", cwd: RAIZ, cmd: ["node", ["--test", "mins/runner/tests/runner.test.mjs"]], count: nodeTestPass, min: 12, zeroFail: true, timeout: 1200000 });
	if (!S["lc2:check"] && existsSync(join(RAIZ, "mins/lc2/test"))) L.push({ id: "lc2 tests", cwd: RAIZ, cmd: ["node", ["--test", "mins/lc2/test/"]], count: nodeTestPass, zeroFail: true });
	// P2's UX findings (tests/ux-rooms.mjs): informative until the owners fix UX-C2/C3 (T08, T06); then it joins test:web.
	L.push({ id: "info: ux-rooms (P2 findings)", cwd: APP, cmd: ["node", ["--test", "tests/ux-rooms.mjs"]], count: nodeTestPass, info: true, timeout: 900000 });
	// Informative, not gating: red because T01 rule 1 keeps datos/ = mins-1-0, until the datos/ owner merges both texts.
	L.push({ id: "info: audit ciudad documentacion (M-06)", cwd: RAIZ, cmd: ["node", ["--test", "docs/auditoria/pruebas-ciudad/documentacion.test.mjs"]], env: { CIUDAD_DIR: RAIZ }, count: nodeTestPass, info: true });
	return L;
}

// V1: the git-ignored caches (the 0.2 runs in mins/corridas, the per-rules runs) must be complete before any
// Mins suite runs. An incomplete cache used to fail halfway with ENOENT and leave tracked files modified; now it
// stops first with a clear message and the missing file count. Only files the suites read are listed.
const CACHE = [
	["mins/corridas", "corridas 0.2: medir_1b y harness 0.5", ["mundo/mundo.jsonl", "bolsillo-10000/fenotipos.jsonl", "bolsillo-1000/red.jsonl"]],
	["mins/corridas-1.0", "harness 1.0 y medir-11", ["bolsillo-10000/genotipos.jsonl", "bolsillo-10000/fenotipos.jsonl", "bolsillo-10000/hogares.jsonl", "bolsillo-10000/grupos.jsonl", "bolsillo-10000/conexiones.jsonl"]],
	["mins/corridas-1.1", "medir-11", ["bolsillo-10000/genotipos.jsonl", "bolsillo-10000/hogares.jsonl"]],
	["mins/corridas-0.5", "chequeo-lugar f, chequeo-roles l", ["bolsillo-10000/genotipos.jsonl"]],
	["mins/propuestas-mx/corridas-0.6mx", "chequeo-lugar, chequeo-roles", ["bolsillo-10000/genotipos.jsonl", "bolsillo-10000/fenotipos.jsonl", "bolsillo-10000/hogares.jsonl"]],
	["mins/corridas-1.1b", "salidas de la puerta 1.1b", ["mundo/mundo.jsonl"]],
	["mins/corridas-1.1c", "salidas de la puerta 1.1c", ["mundo/mundo.jsonl"]],
];
function cacheProblems() {
	const mal = [];
	if (has("--sin-mins")) return mal;
	for (const [dir, nombre, archivos] of CACHE) {
		const faltan = archivos.filter((f) => !existsSync(join(RAIZ, dir, f)));
		if (faltan.length) mal.push({ nombre: `${dir} (${nombre})`, faltan: faltan.map((f) => `${dir}/${f}`), total: archivos.length });
	}
	return mal;
}

const NEW_PATHS = ["mins/corridas-1.1b/", "mins/reglas-1.1b.json", "mins/tablas-fase-1-reglas-1.1b.md", "mins/tablas-fase-1b-reglas-1.1b.md", "mins/corridas-1.1c/", "mins/reglas-1.1c.json", "mins/tablas-fase-1-reglas-1.1c.md", "mins/tablas-fase-1b-reglas-1.1c.md", "mins/mejoras/", "mins/lc2/", "mins/escala/", "mins/corridas-contest/", "mins/runner/", "mins/lc-explora/", "mins/propuestas-mx/roles-1.1mx/"];
const PARAM_ONLY = { "mins/config.json": /^\s*"limite":/, "mins/protocolo.json": /^\s*"limite_red":/ };
// Rules 1.1b (Alan, 13-dic, «Sí, adoptar 1.1b»): zona.mjs and genotipo.mjs may differ from mins-1-0 only by the
// exact patches of mins/mejoras/05-reglas-1.1b/aplicar.mjs.
const PATCHED_11B = ["mins/scripts/zona.mjs", "mins/scripts/genotipo.mjs"];
// T03-1 (approved by the coordinator as a speed fix only): same outputs, byte for byte. Guarded by harness 1.0 manifests,
// the 1.1b/1.1c sha256 lists and "git status clean after runs"; I1 rebuilt 1.1, 1.1b, 1.1c: 0 tracked files changed.
// mins/protocolo.json may differ from mins-1-0 only by appended keys reglas_11b and reglas_11c (Alan's adoptions).
function protocolAppendOnly() {
	try {
		const base = JSON.parse(git(["show", "59429b71c26af45dd1ad4187f4990f7dadd9d125^2:mins/protocolo.json"]));
		const now = JSON.parse(readFileSync(join(RAIZ, "mins/protocolo.json"), "utf8"));
		const extra = Object.keys(now).filter((k) => !(k in base));
		return Object.keys(base).every((k) => JSON.stringify(base[k]) === JSON.stringify(now[k])) && extra.every((k) => ["reglas_11b", "reglas_11c"].includes(k));
	} catch { return false; }
}
const SPEED_ONLY = ["mins/scripts/hogares.mjs", "mins/scripts/medir-07.mjs", "mins/scripts/trabajo.mjs"];
async function patchedOk(path) {
	const { aplicar } = await import(new URL("../../mins/mejoras/05-reglas-1.1b/aplicar.mjs", import.meta.url));
	const base = git(["show", `59429b71c26af45dd1ad4187f4990f7dadd9d125^2:${path}`]);
	return aplicar(path, base) === readFileSync(join(RAIZ, path), "utf8");
}
const PATCH_RESULT = {};
for (const p of PATCHED_11B) if (existsSync(join(RAIZ, "mins/mejoras/05-reglas-1.1b/aplicar.mjs"))) PATCH_RESULT[p] = await patchedOk(p).catch(() => false);
export function unexpectedAfterAllow(out, diffOf, patched = PATCH_RESULT) {
	const bad = [...out.matchAll(/^UNEXPECTED (\S+) (.+)$/gm)].map((m) => ({ state: m[1], path: m[2].trim() }));
	return bad.filter(({ state, path }) => {
		if (state === "only-in-rev" && NEW_PATHS.some((p) => path.startsWith(p))) return false;
		if (state === "differs" && patched[path] === true) return false;
		if (state === "differs" && SPEED_ONLY.includes(path)) return false;
		if (state === "differs" && path === "mins/protocolo.json" && protocolAppendOnly()) return false;
		if (state === "differs" && PARAM_ONLY[path]) {
			const changed = diffOf(path).split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
			return !(changed.length > 0 && changed.every((l) => PARAM_ONLY[path].test(l.slice(1))));
		}
		return true;
	});
}
function compareMinsUnexpected(out) {
	const left = unexpectedAfterAllow(out, (p) => git(["diff", "59429b71c26af45dd1ad4187f4990f7dadd9d125^2", "HEAD", "--", p]));
	for (const b of left) process.stderr.write(`  unexpected: ${b.state} ${b.path}\n`);
	return left.length;
}

// Browser suites time out when other workers run their own headless-browser suites at the same time.
// Before a browser suite, wait (up to 20 min) until no other node --test browser run is alive. This waits for
// the machine; it changes no test, timeout or threshold. Windows only (uses Get-CimInstance).
const BROWSER_SUITES = new Set(["test:web", "test:shell", "test:start", "info: ux-rooms (P2 findings)", "auditoria-campana", "auditoria-nimbo"]);
function waitForIdleBrowser(id) {
	if (process.platform !== "win32" || !BROWSER_SUITES.has(id) || has("--no-wait")) return 0;
	const ps = "@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ? { $_.CommandLine -match 'shell\\.mjs|i18n-en|start\\.mjs|city-web|city-bundle|ux-|navegador|auditoria-' -and $_.ProcessId -ne $PID }).Count";
	const t0 = Date.now();
	while (Date.now() - t0 < 20 * 60000) {
		const n = Number(spawnSync("pwsh", ["-NoProfile", "-Command", ps], { encoding: "utf8" }).stdout.trim() || 0);
		if (!n) break;
		spawnSync("pwsh", ["-NoProfile", "-Command", "Start-Sleep 15"]);
	}
	return Math.round((Date.now() - t0) / 1000);
}

function run(s) {
	const waited = waitForIdleBrowser(s.id);
	if (waited > 5) process.stderr.write(`  waited ${waited} s for other browser suites before ${s.id}\n`);
	const t0 = Date.now();
	const r = spawnSync(s.cmd[0], s.cmd[1], { cwd: s.cwd, encoding: "utf8", shell: s.cmd[0] === npm, timeout: s.timeout ?? 900000, maxBuffer: 1 << 28, env: { ...process.env, ...s.env } });
	const out = ((r.stdout ?? "") + (r.stderr ?? "")).replace(/\x1b\[[0-9;]*m/g, "");
	const n = s.count ? s.count(out) : null;
	const fails = s.zeroFail ? nodeTestFail(out) : 0;
	const ok = (s.okExit ?? [0]).includes(r.status) && (n === null || (Number.isFinite(n) && n >= (s.min ?? 0) && (s.max === undefined || n <= s.max))) && !(fails > 0);
	const result = s.info ? (ok ? "ok (info)" : "red (info)") : ok ? "ok" : "FAIL";
	return { suite: s.id, exit: r.status ?? r.signal, count: n ?? "", baseline: s.min ?? "", seconds: Math.round((Date.now() - t0) / 1000), result, gating: !s.info, tail: ok ? "" : out.trim().split("\n").slice(-15).join("\n") };
}

function verify(list, cache = false) {
	if (cache) {
		const mal = cacheProblems();
		if (mal.length) {
			const n = mal.reduce((k, m) => k + m.faltan.length, 0);
			console.log(`${n === 1 ? "FALTA 1 ARCHIVO" : `FALTAN ${n} ARCHIVOS`} DE CACHÉ (no se ejecutó ninguna suite):`);
			for (const m of mal) console.log(`  ${m.nombre}: ${m.faltan.length} de ${m.total} · falta ${m.faltan.slice(0, 3).join(", ")}${m.faltan.length > 3 ? ", ..." : ""}`);
			console.log("Copia la caché completa desde un worktree con las corridas hechas (mins/corridas, mins/corridas-*) y vuelve a correr.");
			console.log("\nRED: caches");
			return false;
		}
	}
	const head = git(["rev-parse", "--short", "HEAD"]).trim(), rows = [];
	for (const s of list) {
		const r = run(s);
		rows.push(r);
		process.stderr.write(`${r.result.startsWith("ok") ? "ok  " : "FAIL"} ${s.id} (${r.seconds} s)\n`);
	}
	const st = git(["status", "--short"]).trim();
	rows.push({ suite: "git status clean after runs", exit: "", count: st ? st.split("\n").length : 0, baseline: 0, seconds: "", result: st ? "FAIL" : "ok", gating: true });
	console.log(`verify-all at ${head} · ${new Date().toISOString()}`);
	console.log("| Suite | Exit | Count | Baseline | s | Result |\n|---|---:|---:|---:|---:|---|");
	for (const r of rows) console.log(`| ${[r.suite, r.exit, r.count, r.baseline, r.seconds, r.result].join(" | ")} |`);
	for (const r of rows) if (r.tail) console.log(`\n--- ${r.suite} (last lines)\n${r.tail}`);
	if (st) console.log(`\n${st}`);
	const red = rows.filter((r) => r.gating && r.result !== "ok").map((r) => r.suite);
	console.log(red.length ? `\nRED: ${red.join(", ")}` : "\nGREEN");
	return red.length === 0;
}

// Allowed files per task, from TASKS/<id>-*.md "Branch and allowed files". Globs: ** any depth, * one segment.
const ALLOWED = {
	// experimento/config.json: the one "limite" line copied from contest a5bb149c on the coordinator's order.
	T02: ["mins/lc2/**", "docs/contest/reports/T02.md", "experimento/config.json"],
	T03: ["mins/escala/**", "docs/contest/reports/T03.md", "mins/scripts/hogares.mjs", "mins/scripts/medir-07.mjs", "mins/scripts/trabajo.mjs"],
	// T04 brief: RIGHTS.md, rights.json, report; rights-check.mjs is its Tests, the SVG its proactive note.
	T04: ["docs/contest/RIGHTS.md", "docs/contest/rights.json", "docs/contest/reports/T04.md", "scripts/contest/rights-check.mjs", "docs/contest/character-prototype.svg"],
	T05: ["rastro-app/src/server/http.ts", "rastro-app/src/server/routes/**", "rastro-app/src/bundle/**", "rastro-app/spec/v1/contratos/run-bundle.schema.json", "rastro-app/scripts/bundle.mjs", "rastro-app/runs/**", "rastro-app/tests/bundle*", "rastro-app/docs/RUN-BUNDLE.md", "docs/contest/reports/T05.md"],
	T06: ["rastro-app/web/index.html", "rastro-app/web/city.html", "rastro-app/web/style.css", "rastro-app/web/shell.*", "rastro-app/web/i18n/**", "rastro-app/web/views/_placeholder.js", "rastro-app/web/*.js", "rastro-app/tests/shell*", "rastro-app/tests/i18n*", "rastro-app/docs/SHELL.md", "rastro-app/src/server/routes/pages.ts", "docs/contest/reports/T06.md"],
	T07: ["rastro-app/web/views/country.js", "rastro-app/web/views/country.css", "rastro-app/src/server/routes/country.ts", "rastro-app/scripts/country-pack.mjs", "rastro-app/runs/_country/**", "rastro-app/tests/country*", "rastro-app/docs/COUNTRY-DATA.md", "docs/contest/reports/T07.md"],
	T08: ["rastro-app/web/views/report.js", "rastro-app/web/views/report.css", "rastro-app/src/report/**", "rastro-app/src/server/routes/report.ts", "rastro-app/scripts/report-check.mjs", "rastro-app/scripts/sector-read.mjs", "rastro-app/spec/v1/contratos/sector-claims.schema.json", "rastro-app/tests/report*", "rastro-app/docs/REPORT.md", "docs/contest/reports/T08.md"],
	// http.ts: only the method-check move for T09-1 (findRoute before the 405), agreed through the coordinator.
	T09: ["rastro-app/src/server/http.ts", "rastro-app/web/views/project.js", "rastro-app/web/views/project.css", "rastro-app/src/intake/**", "rastro-app/src/server/routes/intake.ts", "rastro-app/src/server/routes/model.ts", "rastro-app/scripts/intake-read.mjs", "rastro-app/spec/v1/contratos/proposal.schema.json", "rastro-app/tests/intake*", "rastro-app/docs/PROJECT-INTAKE.md", "docs/MODELS.md", "rastro-app/docs/MODELS.md", "docs/contest/reports/T09.md"],
	// routes/start.ts: allowed by I1 ([internal message]), loader contract, writes only under runs/user/.
	T10: ["rastro-app/web/views/start.js", "rastro-app/web/views/start.css", "rastro-app/tests/start*", "rastro-app/docs/GETTING-STARTED.md", "docs/contest/reports/T10.md", "rastro-app/src/server/routes/start.ts",
		// T10-1: run-selector label in web/shell.js (T06 finished; display text only, accepted by I1).
		"rastro-app/web/shell.js"],
	T11: ["rastro-app/src/city/bundle-case.ts", "rastro-app/src/city/api.ts", "rastro-app/web/city.js", "rastro-app/web/city-core.js", "rastro-app/tests/city-bundle*", "docs/GUIA-ciudad.md", "rastro-app/docs/CIUDAD.md", "docs/contest/t11/**", "docs/contest/reports/T11.md"],
	// evidence/lc2/proof.json: proof-pack output.
	T12: ["rastro-app/evidence/lc2/**", "rastro-app/web/views/proof2.js", "rastro-app/web/views/proof2.css", "rastro-app/src/server/routes/proof.ts", "rastro-app/scripts/proof-pack.mjs", "rastro-app/tests/proof2*", "rastro-app/docs/SAVANT-PROOF.md", "docs/contest/reports/T12.md"],
	// runs/*-quick: the three R10 Quick bundles T13 ships as examples (bundle verify runs on each).
	T13: ["rastro-app/runs/*-quick/**", "mins/runner/**", "rastro-app/src/jobs/**", "rastro-app/src/server/routes/jobs.ts", "rastro-app/web/views/simulate-panel.js", "rastro-app/tests/jobs*", "rastro-app/docs/SIMULATE.md", "docs/contest/reports/T13.md"],
	T14: ["docs/contest/usertest/**", "docs/contest/reports/T14.md"],
	T15: ["docs/contest/reports/T15.md", "docs/contest/EXPORT.md"],
	T16: ["docs/contest/README.contest.md", "docs/contest/CLAIMS.json", "scripts/contest/claims-check.mjs", "docs/contest/POST-X.md", "docs/contest/FORM-ANSWERS.md", "docs/contest/NOT-PROVEN.md", "docs/contest/reports/T16.md"],
	T17: ["docs/contest/demo/**", "rastro-app/scripts/demo-capture.mjs", "docs/contest/reports/T17.md"],
	T18: ["mins/propuestas-mx/roles-1.1mx/**", "docs/contest/reports/T18.md"],
	T19: ["mins/corridas-contest/**", "rastro-app/runs/bolsillo-a/**", "rastro-app/runs/bolsillo-b/**", "rastro-app/runs/bolsillo-*-1.1c/**", "rastro-app/runs/bolsillo-a-1.0/**", "docs/contest/reports/T19.md",
		// I1's mins/protocolo.json entry (d26eec88) carried in with the rebuild; T11-1 (per-Min channel, additive field) folded in
		// by T19 with the coordinator's OK, T05 finished.
		"mins/protocolo.json", "rastro-app/scripts/bundle.mjs", "rastro-app/spec/v1/contratos/run-bundle.schema.json", "rastro-app/src/bundle/dictionary.json", "rastro-app/tests/city-bundle-channel.test.ts"],
	P1: ["mins/mejoras/**", "docs/contest/reports/P1.md"],
	P2: ["docs/contest/ux/**", "rastro-app/tests/ux-*", "docs/contest/reports/P2.md"],
	P3: ["docs/contest/redteam/**", "rastro-app/tests/redteam-*", "docs/contest/reports/P3.md"],
	P4: ["mins/lc-explora/**", "docs/contest/reports/P4.md"],
	J1: ["docs/contest/verdict/**"],
	V1: ["docs/contest/verify/**", "docs/contest/reports/V1*.md"],
};
const glob = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*")}$`);
// Every task may write its own proposals (00-README §5).
const allowedFor = (id) => [...(ALLOWED[id] ?? []), `docs/contest/proposals/${id}-*.md`, `docs/contest/proposals/${id}-*.patch`].map(glob);
// Spanish in user-visible string literals of new views: accents, ñ, ¿¡, or common Spanish words. Lines wrapped in t() pass.
// Words count only between spaces or punctuation, not inside identifiers such as data-del.
const SPANISH = /["'`][^"'`\n]*([áéíóúñ¿¡]|(^|[\s>(¿¡])(el|la|los|las|del|para|con|una|que|sin|está|corrida|propuesta|ciudad|informe)(?=[\s.,:;!?<)]|$))[^"'`\n]*["'`]/i;

// An English→Spanish dictionary line: key (bare word, or a "…" / '…' string that may hold the other quote) : string.
const DICT = /^\s*(?:[A-Za-z_$][\w$]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')\s*:\s*(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'),?\s*$/;
function dictEntry(l) {
	if (!DICT.test(l)) return false;
	const key = l.trim().match(/^(?:[A-Za-z_$][\w$]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/)[0];
	return !/[áéíóúñ¿¡]/i.test(key);
}

export function premerge({ task, files, readFile, readBase }) {
	const issues = [];
	if (!ALLOWED[task]) issues.push({ kind: "unknown-task", detail: `${task} has no allowed-files entry in verify-all.mjs` });
	const allowed = allowedFor(task);
	for (const f of files) if (!allowed.some((re) => re.test(f))) issues.push({ kind: "outside-brief", detail: f });
	if (files.includes("rastro-app/package.json")) {
		const deps = (j) => Object.keys({ ...(j.dependencies ?? {}), ...(j.devDependencies ?? {}) });
		const before = new Set(deps(JSON.parse(readBase("rastro-app/package.json") ?? "{}")));
		for (const d of deps(JSON.parse(readFile("rastro-app/package.json") ?? "{}"))) if (!before.has(d)) issues.push({ kind: "new-dependency", detail: d });
	}
	for (const f of files.filter((f) => /^rastro-app\/web\/views\/[^/]+\.js$/.test(f))) {
		const text = readFile(f);
		if (text === null) continue;
		let esDepth = 0; // inside an explicit Spanish dictionary: `es: { ... }`
		const lines = text.split("\n"), esBranch = /lang\s*===?\s*["']es["']/;
		lines.forEach((l, i) => {
			if (esDepth === 0 && /^\s*["']?es["']?\s*:\s*\{/.test(l)) esDepth = 1 - (l.match(/\}/g) ?? []).length + (l.match(/\{/g) ?? []).length - 1;
			else if (esDepth > 0) esDepth += (l.match(/\{/g) ?? []).length - (l.match(/\}/g) ?? []).length;
			// An English→Spanish dictionary entry ("English text": "texto") is a translation, not a leak.
			else if (dictEntry(l)) return;
			else if (!/^\s*(\/\/|\*|\/\*)/.test(l) && SPANISH.test(l.replace(/["']Español["']/g, '""')) && !/\bt\(/.test(l) && !esBranch.test(l) && !esBranch.test(lines[i - 1] ?? ""))
				issues.push({ kind: "spanish-in-view", detail: `${f}:${i + 1} ${l.trim().slice(0, 90)}` });
		});
	}
	return issues;
}

function premergeCli() {
	const branch = opt("--premerge"), base = opt("--base", "contest");
	const task = opt("--task", (branch.match(/c\/([a-z]\d+)/i)?.[1] ?? "").toUpperCase());
	const files = git(["diff", "--name-only", `${base}...${branch}`]).split("\n").filter(Boolean);
	const show = (rev, f) => {
		const r = spawnSync("git", ["show", `${rev}:${f}`], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 28 });
		return r.status === 0 ? r.stdout : null;
	};
	const issues = premerge({ task, files, readFile: (f) => show(branch, f), readBase: (f) => show(base, f) });
	console.log(`premerge ${branch} (task ${task}) vs ${base}: ${files.length} files changed, ${issues.length} issues`);
	for (const i of issues) console.log(`  ${i.kind.padEnd(16)} ${i.detail}`);
	return issues.length === 0;
}

function drift() {
	const now = Date.now(), rows = [];
	for (const ref of git(["for-each-ref", "--format=%(refname:short)", "refs/heads/c/"]).split("\n").filter(Boolean)) {
		const [behind, ahead] = git(["rev-list", "--left-right", "--count", `contest...${ref}`]).trim().split(/\s+/).map(Number);
		const mins = Math.round((now - Number(git(["log", "-1", "--format=%ct", ref]).trim()) * 1000) / 60000);
		const warn = [ahead > 0 && mins > 90 ? `no commit for ${mins} min` : "", behind > 20 ? `behind contest by ${behind}` : ""].filter(Boolean).join("; ");
		rows.push(`| ${[ref, git(["rev-parse", "--short", ref]).trim(), ahead, behind, mins, warn || "-"].join(" | ")} |`);
	}
	console.log(`| Branch | Head | Ahead | Behind | Min since last commit | Warning |\n|---|---|---:|---:|---:|---|\n${rows.join("\n")}`);
	return true;
}

function selfTest() {
	const fake = (id, code, extra = {}) => ({ id, cwd: RAIZ, cmd: [process.execPath, ["-e", code]], ...extra });
	const counted = { count: num(/Tests\s+(\d+) passed/), min: 6 };
	const checks = [
		["failing suite is red", run(fake("dummy red", "process.exit(3)")).result === "FAIL"],
		["count below baseline is red", run(fake("dummy drop", "console.log('Tests  5 passed')", counted)).result === "FAIL"],
		["count at or above baseline is ok", run(fake("dummy ok", "console.log('Tests  7 passed')", counted)).result === "ok"],
		["node --test with a failure is red", run(fake("dummy fail", "console.log('ℹ pass 30\\nℹ fail 1')", { count: nodeTestPass, min: 1, zeroFail: true })).result === "FAIL"],
		["informative suite never gates", run(fake("dummy info", "process.exit(1)", { info: true })).gating === false],
	];
	const child = spawnSync(process.execPath, [import.meta.filename, "--dummy-red"], { cwd: RAIZ, encoding: "utf8" });
	checks.push(["verify-all with a failing dummy suite exits non-zero and prints RED", child.status === 1 && /RED: dummy failing suite/.test(child.stdout)]);
	const pm = premerge({
		task: "T07",
		files: ["rastro-app/web/views/country.js", "rastro-app/web/style.css", "rastro-app/package.json", "docs/contest/proposals/T07-1.md"],
		readFile: (f) => (f.endsWith(".json") ? JSON.stringify({ dependencies: { ajv: "1", leftpad: "1" } }) : "const a = t('Población');\nconst b = 'Población por lugar';\n// comentario en español\nconst c = 'Country data';\nconst T = {\n\ten: { title: 'Data' },\n\tes: {\n\t\ttitle: 'Datos del país',\n\t\tg: { age: 'Edad' },\n\t},\n};\nconst d = lang === 'es' ? 'Ver los datos' : 'See';\nconst o = [['es', 'Español']];\nconst e = 'Sin corrida elegida';\nconst f = \`<button data-del=\"x\" aria-label=\"Remove\">\`;\nconst M = {\n\t'See in the City': 'Ver en la Ciudad',\n\t'Población': 'Population',\n\tBack: 'Atrás',\n\t\"It's never sent\": \"Nunca se manda a otro lado\",\n};\n"),
		readBase: () => JSON.stringify({ dependencies: { ajv: "1" } }),
	});
	checks.push(["premerge: file outside the brief", pm.some((i) => i.kind === "outside-brief" && i.detail.endsWith("style.css"))]);
	checks.push(["premerge: package.json is not T07's", pm.some((i) => i.kind === "outside-brief" && i.detail.endsWith("package.json"))]);
	checks.push(["premerge: new dependency", pm.some((i) => i.kind === "new-dependency" && i.detail === "leftpad")]);
	checks.push(["premerge: Spanish in view (lines 2 and 15; es: dictionary, lang === 'es' and Español pass)", pm.filter((i) => i.kind === "spanish-in-view").map((i) => i.detail.split(" ")[0]).join() === "rastro-app/web/views/country.js:2,rastro-app/web/views/country.js:14,rastro-app/web/views/country.js:18"]);
	checks.push(["premerge: own proposal allowed", !pm.some((i) => i.detail.includes("proposals/T07-1.md"))]);
	// mins/protocolo.json is checked on the real file by protocolAppendOnly(); the fixture uses mins/config.json.
	const cm = "UNEXPECTED only-in-rev mins/mejoras/x/run.mjs\nUNEXPECTED differs mins/config.json\nUNEXPECTED differs mins/reglas-1.1.json\n";
	const bad = unexpectedAfterAllow("UNEXPECTED differs mins/config.json\n", () => '-  "limite": "a"\n+  "umbral": 3\n');
	checks.push(["compare-mins: mins/protocolo.json only appends reglas_11b/11c", protocolAppendOnly()]);
	checks.push(["1.1b patches: zona.mjs and genotipo.mjs equal mins-1-0 + aplicar.mjs", Object.values(PATCH_RESULT).length === 0 || Object.values(PATCH_RESULT).every(Boolean)]);
	const left = unexpectedAfterAllow(cm, () => '-  "limite": "a"\n+  "limite": "b"\n');
	checks.push(["compare-mins: new paths and limit-only edits allowed; other edits flagged", left.map((b) => b.path).join() === "mins/reglas-1.1.json" && bad.length === 1]);
	for (const [k, v] of checks) console.log(`${v ? "ok  " : "FAIL"} ${k}`);
	return checks.every(([, v]) => v);
}

let ok;
if (has("--self-test")) ok = selfTest();
else if (has("--dummy-red")) ok = verify([{ id: "dummy failing suite", cwd: RAIZ, cmd: [process.execPath, ["-e", "process.exit(3)"]] }]);
else if (has("--premerge")) ok = premergeCli();
else if (has("--drift")) ok = drift();
else if (has("--list")) {
	for (const s of suites()) console.log(s.id);
	ok = true;
} else ok = verify(suites(), true);
process.exit(ok ? 0 : 1);