#!/usr/bin/env node
// I1 · P1-3 option B: check the provenance chain calibration → table without touching any gate file.
// Every fuentes_sha256 entry in the three calibration files must equal the sha256 of its table in
// datos/mexico/tablas/ read from git (LF), or the same table with CRLF line endings ("line-ending only":
// the hashes were taken on a Windows working copy before .gitattributes normalised the tables to LF).
// Anything else, or a missing table, exits 1. Reads git blobs, so the result is the same on a fresh clone.
// Usage (repo root): node scripts/contest/source-hashes.mjs [--rev HEAD] [--self-test]
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const argv = process.argv.slice(2), REV = argv.includes("--rev") ? argv[argv.indexOf("--rev") + 1] : "HEAD";
const CAL = ["calibracion.json", "calibracion-1.0.json", "calibracion-1.1.json"], DIRC = "mins/datos-pais/mx-inegi-2024/", TAB = "datos/mexico/tablas/";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const show = (p) => {
	const r = spawnSync("git", ["show", `${REV}:${p}`], { encoding: "buffer", maxBuffer: 1 << 30 });
	return r.status === 0 ? r.stdout : null;
};

export function classify(blob, expected) {
	if (blob === null) return "missing table";
	const lf = Buffer.from(blob.toString("utf8").replace(/\r\n/g, "\n"));
	if (sha(blob) === expected || sha(lf) === expected) return "equal";
	if (sha(Buffer.from(lf.toString("utf8").replace(/\n/g, "\r\n"))) === expected) return "equal, line-ending only";
	return "DIFFERENT";
}

if (argv.includes("--self-test")) {
	const t = Buffer.from("a,b\n1,2\n"), checks = [
		["LF equal", classify(t, sha(t)) === "equal"],
		["CRLF-only match", classify(t, sha(Buffer.from("a,b\r\n1,2\r\n"))) === "equal, line-ending only"],
		["one changed byte is DIFFERENT", classify(Buffer.from("a,b\n1,3\n"), sha(Buffer.from("a,b\r\n1,2\r\n"))) === "DIFFERENT"],
		["missing table", classify(null, sha(t)) === "missing table"],
	];
	for (const [k, v] of checks) console.log(`${v ? "ok  " : "FAIL"} ${k}`);
	process.exit(checks.every(([, v]) => v) ? 0 : 1);
}

const count = {}, bad = [];
for (const c of CAL) {
	const text = show(DIRC + c);
	if (text === null) { bad.push(`${c}: not in ${REV}`); continue; }
	for (const [f, h] of Object.entries(JSON.parse(text.toString("utf8")).fuentes_sha256 ?? {})) {
		const s = classify(show(TAB + f), h);
		count[s] = (count[s] ?? 0) + 1;
		if (s === "DIFFERENT" || s === "missing table") bad.push(`${c} → ${f}: ${s}`);
	}
}
console.log(`source hashes at ${REV}: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
for (const b of bad) console.log(`BAD ${b}`);
process.exit(bad.length ? 1 : 0);