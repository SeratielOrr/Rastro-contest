#!/usr/bin/env node
// T01: one-command health check of the contest branch. Runs every G0 suite in order and prints one table.
// Usage (repo root): node scripts/contest/verify.mjs [--sin-mins]   (needs rastro-app/node_modules and mins/raw)
// Exit 1 if any suite exits non-zero or a count drops below the G0 baseline (docs/contest/reports/T01.md).
// medir-11 exits 1 on mins-1-0 too (7 of 10, reported as is in mins/1.0/BITACORA.md); here it must print exactly 7 "ok".
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const RAIZ = join(import.meta.dirname, "..", ".."), APP = join(RAIZ, "rastro-app");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const BASE = { vitest: 361, web: 66 };
const run = (cwd, cmd, args, env = {}) => {
	const t0 = Date.now(), r = spawnSync(cmd, args, { cwd, encoding: "utf8", shell: cmd === npm, maxBuffer: 1 << 28, env: { ...process.env, ...env } });
	return { status: r.status, out: ((r.stdout ?? "") + (r.stderr ?? "")).replace(/\x1b\[[0-9;]*m/g, ""), s: Math.round((Date.now() - t0) / 1000) };
};
const num = (re, s) => Number(s.match(re)?.[1] ?? NaN);
const suites = [
	{ id: "check", cwd: APP, cmd: [npm, ["run", "check"]] },
	{ id: "test (vitest)", cwd: APP, cmd: [npm, ["test"]], count: (o) => num(/Tests\s+(\d+) passed/, o), min: BASE.vitest },
	{ id: "test:web", cwd: APP, cmd: [npm, ["run", "test:web"]], count: (o) => num(/pass (\d+)/, o), min: BASE.web },
	{ id: "city:verify", cwd: APP, cmd: [npm, ["run", "city:verify"]] },
	{ id: "campaign:check", cwd: APP, cmd: [npm, ["run", "campaign:check"]] },
	{ id: "evidence:check", cwd: APP, cmd: [npm, ["run", "evidence:check"]] },
];
if (!process.argv.includes("--sin-mins")) suites.push(
	{ id: "mins revisar-reglas", cwd: RAIZ, cmd: ["node", ["mins/scripts/revisar-reglas.mjs"]] },
	{ id: "mins medir-11 (1.1)", cwd: RAIZ, cmd: ["node", ["mins/scripts/medir-11.mjs"]], env: { MINS_REGLAS: "1.1" }, okExit: [0, 1], count: (o) => (o.match(/^ok /gm) ?? []).length, min: 7, max: 7 },
	{ id: "mins harness 1.0 --sin-red", cwd: RAIZ, cmd: ["node", ["mins/harness.mjs", "--reglas", "1.0", "--sin-red"]], env: { MINS_REGLAS: "1.0" } },
	{ id: "0.6mx chequeo-lugar", cwd: RAIZ, cmd: ["node", ["mins/propuestas-mx/scripts/chequeo-lugar.mjs"]] },
	{ id: "0.6mx chequeo-roles", cwd: RAIZ, cmd: ["node", ["mins/propuestas-mx/scripts/chequeo-roles.mjs"]] },
	{ id: "compare-mins", cwd: RAIZ, cmd: ["node", ["scripts/contest/compare-mins.mjs"]] },
);
const rows = [];
for (const s of suites) {
	const r = run(s.cwd, s.cmd[0], s.cmd[1], s.env), n = s.count ? s.count(r.out) : null;
	const ok = (s.okExit ?? [0]).includes(r.status) && (n === null || (n >= s.min && (s.max === undefined || n <= s.max)));
	rows.push({ suite: s.id, exit: r.status, count: n ?? "", baseline: s.min ?? "", seconds: r.s, result: ok ? "ok" : "FAIL" });
	process.stderr.write(`${ok ? "ok  " : "FAIL"} ${s.id}\n`);
}
const status = spawnSync("git", ["status", "--short"], { cwd: RAIZ, encoding: "utf8" }).stdout.trim();
rows.push({ suite: "git status clean after runs", exit: "", count: status ? status.split("\n").length : 0, baseline: 0, seconds: "", result: status ? "FAIL" : "ok" });
console.log("| Suite | Exit | Count | G0 baseline | s | Result |\n|---|---:|---:|---:|---:|---|");
for (const r of rows) console.log(`| ${r.suite} | ${r.exit} | ${r.count} | ${r.baseline} | ${r.seconds} | ${r.result} |`);
if (status) console.log("\n" + status);
process.exit(rows.every((r) => r.result === "ok") ? 0 : 1);
