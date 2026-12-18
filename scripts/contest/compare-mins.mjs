#!/usr/bin/env node
// T01: for every tracked file under mins/ and datos/, says whether its sha256 equals the one on mins-1-0.
// Usage (repo root): node scripts/contest/compare-mins.mjs [--ref <rev>] [--rev HEAD] [--all]
// --ref defaults to the mins-1-0 head merged into contest (2nd parent of the T01 merge), not the moving branch;
// pass --ref mins-1-0 to see how far the branch has moved since.
// Expected differences: mins/propuestas-mx/ (the 0.6mx copies) and files that exist only on mexico-datos
// (1st parent of the merge), byte-identical to it. Anything else is unexpected and exits 1.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const REV = opt("--rev", "HEAD"), ALL = argv.includes("--all");
const MERGE = "59429b71c26af45dd1ad4187f4990f7dadd9d125";
const REF = opt("--ref", MERGE + "^2"), MX = MERGE + "^1";
const ALLOWED = "mins/propuestas-mx/";
const git = (args, input) => {
	const r = spawnSync("git", args, { input, maxBuffer: 1 << 30, encoding: input === undefined ? "utf8" : "buffer" });
	if (r.status !== 0) throw Error(`git ${args.join(" ")}: ${r.stderr}`);
	return r.stdout;
};
const tree = (rev) => new Map(git(["ls-tree", "-r", "-z", rev, "--", "mins", "datos"]).split("\0").filter(Boolean).map((l) => { const [meta, path] = l.split("\t"); return [path, meta.split(" ")[2]]; }));
const a = tree(REV), b = tree(REF), mx = tree(MX);
const oids = [...new Set([...a.values(), ...b.values()])];
const out = git(["cat-file", "--batch"], Buffer.from(oids.join("\n") + "\n"));
const sha = new Map();
for (let i = 0, k = 0; k < oids.length; k++) {
	const nl = out.indexOf(10, i), [oid, , size] = out.subarray(i, nl).toString().split(" "), n = Number(size);
	sha.set(oid, createHash("sha256").update(out.subarray(nl + 1, nl + 1 + n)).digest("hex"));
	i = nl + 1 + n + 1;
}
const rows = [];
// Same blob id means same bytes, so mexico-datos files are matched by oid.
for (const [p, o] of a) rows.push({ path: p, state: b.has(p) ? (sha.get(o) === sha.get(b.get(p)) ? "equal" : "differs") : mx.get(p) === o ? "from-mexico-datos" : "only-in-rev", sha: sha.get(o) });
for (const [p, o] of b) if (!a.has(p)) rows.push({ path: p, state: "only-in-ref", sha: sha.get(o) });
rows.sort((x, y) => (x.path < y.path ? -1 : 1));
const count = {}, bad = [];
for (const r of rows) {
	count[r.state] = (count[r.state] ?? 0) + 1;
	if (r.state !== "equal" && r.state !== "from-mexico-datos" && !r.path.startsWith(ALLOWED)) bad.push(r);
	if (ALL || r.state !== "equal") console.log(`${r.state.padEnd(18)} ${r.sha.slice(0, 16)}  ${r.path}`);
}
const moved = rows.filter((r) => r.path.startsWith(ALLOWED)).length;
console.log(`\n${REV} vs ${REF} (${git(["rev-parse", REF]).trim().slice(0, 8)}): ${rows.length} paths under mins/ and datos/ · ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
console.log(`expected differences (${ALLOWED}, 0.6mx): ${moved} · unexpected: ${bad.length}`);
for (const r of bad) console.log(`UNEXPECTED ${r.state} ${r.path}`);
process.exit(bad.length ? 1 : 0);
