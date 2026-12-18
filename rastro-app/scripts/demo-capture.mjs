#!/usr/bin/env node
// T17 demo capture: walks docs/contest/demo/beats.json in headless Chrome through the Replay-mode
// build, saves numbered PNGs plus the visible text layer of each frame, and checks determinism,
// Spanish leaks, forbidden wording and asset rights. No model calls, no key, no network.
//
//   node scripts/demo-capture.mjs                 capture the desktop viewport
//   node scripts/demo-capture.mjs --both          desktop and phone widths
//   node scripts/demo-capture.mjs --hold 6        hold each beat 6 s so a screen recorder can take it
//   node scripts/demo-capture.mjs --twice         capture twice and compare every PNG hash
//   node scripts/demo-capture.mjs --scan          scan the text layers (Spanish leaks, forbidden wording)
//   node scripts/demo-capture.mjs --rights        check every loaded asset against docs/contest/rights.json
//   node scripts/demo-capture.mjs --check-claims  every {{slug}} in the captions exists in CLAIMS.json
//   node scripts/demo-capture.mjs --dry           print the plan, touch nothing
//
// Output goes to docs/contest/demo/captures/<stamp>/ (git-ignored). Published media may only go to
// demo/contest/ after D4 and D8 are settled.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createApp } from "../src/server/http.ts";
import { launchChrome, Page } from "../tests/shell-cdp.mjs";

const here = import.meta.dirname;
const repo = resolve(here, "../..");
const args = process.argv.slice(2);
const has = (n) => args.includes("--" + n);
const val = (n, d) => {
	const i = args.indexOf("--" + n);
	return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

const beatsFile = resolve(val("beats", join(repo, "docs/contest/demo/beats.json")));
const plan = JSON.parse(readFileSync(beatsFile, "utf8"));
const viewportFilter = has("both") ? plan.viewports : [plan.viewports[0]];
const holdOverride = val("hold", null) === null ? null : Number(val("hold"));
const outRoot = resolve(val("out", join(repo, "docs/contest/demo/captures", new Date().toISOString().replace(/[:.]/g, "-"))));

// Placeholders in captions must come from the ledger, never from this script.
const PLACEHOLDER = /\{\{([a-z0-9-]+)\}\}/g;
const FORBIDDEN = [
	{ id: "internal:orca", re: /\borca_session_id\b|\bctx_[0-9a-f]{6,}\b|\btask_[0-9a-f]{6,}\b/gi },
	{ id: "internal:path", re: /\b[A-Z]:\\Users\\|\/Users\/|\/home\//g },
	{ id: "internal:key", re: /\bsk-[A-Za-z0-9_-]{8,}|\bBearer\s+[A-Za-z0-9._-]{8,}/g },
	{ id: "internal:account", re: /\bSubQ\s+[23]\b/g },
	{ id: "claim:predicts", re: /\bpredicts?\b/gi, negation: true },
	{ id: "claim:real-people", re: /\breal people\b/gi, negation: true },
	{ id: "claim:accurate", re: /\baccurate\b/gi, negation: true },
	{ id: "claim:reads-everyone", re: /\breads?\s+everyone\b|\bsees?\s+everyone\b/gi, negation: true },
	{ id: "claim:endorsement", re: /\bendorsed by INEGI\b|\bINEGI\s+endorses?\b/gi }
];
// Spanish stopwords: a line is a leak when it has two or more distinct ones outside lang="es".
const SPANISH = ["el", "la", "los", "las", "una", "que", "para", "con", "por", "del", "más", "pero", "como", "dónde", "desde", "entre", "sobre", "sin", "este", "esta", "son", "hay", "puede", "cuando", "también", "solo", "muy"];

function claimIds(json) {
	const out = new Set();
	const add = (c) => {
		if (!c) return;
		if (typeof c === "string") out.add(c);
		else if (Array.isArray(c)) c.forEach(add);
		else if (typeof c === "object") {
			if (c.id) out.add(c.id);
			if (c.slug) out.add(c.slug);
			if (c.claims) add(c.claims);
		}
	};
	if (Array.isArray(json)) add(json);
	else if (json && typeof json === "object") {
		add(json.claims ?? json.items ?? json);
		if (!json.claims && !json.items) for (const k of Object.keys(json)) if (k !== "schema") out.add(k);
	}
	return out;
}

function placeholdersIn(file) {
	const text = readFileSync(file, "utf8");
	return [...text.matchAll(PLACEHOLDER)].map((m) => m[1]);
}

function checkClaims() {
	const claimsFile = resolve(val("claims", join(repo, "docs/contest/CLAIMS.json")));
	if (!existsSync(claimsFile)) {
		console.error("check-claims: " + claimsFile + " does not exist yet (T16 owns it)");
		return 1;
	}
	const ids = claimIds(JSON.parse(readFileSync(claimsFile, "utf8")));
	const files = ["captions.txt", "captions.srt", "captions.es.srt", "STORYBOARD.md", "beats.json"].map((f) => join(repo, "docs/contest/demo", f)).filter(existsSync);
	const missing = new Map();
	for (const f of files) for (const slug of placeholdersIn(f)) if (!ids.has(slug)) missing.set(slug, f);
	for (const [slug, f] of missing) console.error("check-claims: {{" + slug + "}} in " + f + " is not in CLAIMS.json");
	console.log("check-claims: " + (missing.size ? missing.size + " missing" : "ok, every placeholder is in the ledger"));
	return missing.size ? 1 : 0;
}

// Rights: every asset a frame loads must map to a row whose status allows redistribution.
function globToRe(g) {
	return new RegExp("^" + g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*") + "$");
}
function rightsRows() {
	const file = join(repo, "docs/contest/rights.json");
	if (!existsSync(file)) return null;
	const json = JSON.parse(readFileSync(file, "utf8"));
	return (json.rows ?? []).map((r) => ({ id: r.id, status: r.status, res: (r.paths ?? []).map(globToRe) }));
}
const OK_STATUS = new Set(["keep", "keep-attribute", "keep-redact"]);
function assetAllowed(urlPath, rows) {
	const p = decodeURIComponent(urlPath.replace(/^\//, ""));
	const candidates = [p, "rastro-app/web/" + p, "Rastro-Parque-Central/recursos/" + p, "demo/" + p];
	for (const row of rows) for (const c of candidates) if (row.res.some((re) => re.test(c)))
		return { ok: OK_STATUS.has(row.status), why: row.id + " (" + row.status + ")" };
	return { ok: !/sprite|demo\/|\.mp4|\.png$/i.test(p), why: "no rights row" };
}

const EXTRACT_TEXT = `(() => {
	const sel = (window.__i18nSourceSelector || "[data-source-text],[lang='es'],[lang='es-MX'],script,style,textarea,code,pre,[contenteditable],[data-i18n-skip]") + ",#pj-out";
	const skip = (el) => el.closest(sel);
	const out = [];
	const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	let n;
	while ((n = walk.nextNode())) {
		const t = n.textContent.replace(/\\s+/g, " ").trim();
		if (!t) continue;
		const el = n.parentElement;
		if (!el || skip(el)) continue;
		const s = getComputedStyle(el);
		if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") continue;
		out.push(t);
	}
	return out.join("\\n");
})()`;
const EXTRACT_ASSETS = `[...performance.getEntriesByType("resource")].map((e) => e.name).filter((u) => u.startsWith(location.origin)).map((u) => new URL(u).pathname)`;
const FREEZE = `(() => {
	const s = document.createElement("style");
	s.textContent = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}";
	document.head.append(s);
})()`;

async function findSelector(page, sel, timeout) {
	await page.waitFor(`!!document.querySelector(${JSON.stringify(sel)})`, timeout);
}

async function runFrame(page, frame, dir, problems) {
	await page.setViewport(page.width, page.height, page.mobile);
	await page.goto(page.base + frame.url);
	try {
		if (frame.waitFor) await findSelector(page, frame.waitFor, frame.timeout ?? 15000);
	} catch {
		problems.push(frame.name + ": missing ~" + frame.waitFor + "~ on " + frame.url);
	}
	await page.eval(FREEZE);
	for (const a of frame.actions ?? []) {
		try {
			if (a.click) await page.click(a.click);
			else if (a.waitFor) await findSelector(page, a.waitFor, a.timeout ?? 15000);
			else if (a.wait) await sleep(a.wait);
			else if (a.scrollTo) {
				const list = Array.isArray(a.scrollTo) ? a.scrollTo : [a.scrollTo];
				await page.eval(`(() => { for (const s of ${JSON.stringify(list)}) { const e = document.querySelector(s); if (e) { e.scrollIntoView({block: "center"}); return s; } } return null; })()`);
			} else if (a.eval) await page.eval(a.eval);
			else if (a.key) await page.key(a.key);
			else if (a.type) await page.type(a.type);
		} catch (e) {
			problems.push(frame.name + ": action failed (" + JSON.stringify(a) + "): " + e.message.split("\n")[0]);
		}
	}
	if (frame.freeze) {
		// Stop animation and timers, then redraw once from the frozen state (city exposes __cityRender).
		await page.eval("window.requestAnimationFrame = () => 0");
		await page.eval("(() => { for (let i = 1; i < 100000; i++) { clearTimeout(i); clearInterval(i); } })()");
		await page.eval("window.__cityRender && window.__cityRender()");
	}
	await sleep(frame.settle ?? 500);
	const hold = holdOverride ?? frame.hold ?? 0;
	if (hold > 0) {
		console.log("  hold " + hold + " s  (" + frame.name + ")");
		await sleep(hold * 1000);
	}
	const png = join(dir, frame.name + ".png");
	await page.shot(png);
	writeFileSync(join(dir, frame.name + ".txt"), (await page.eval(EXTRACT_TEXT)) + "\n");
	const assets = await page.eval(EXTRACT_ASSETS);
	writeFileSync(join(dir, frame.name + ".assets.json"), JSON.stringify(assets, null, 1));
	const textFile = join(dir, frame.name + ".txt");
	return { name: frame.name, png, text: textFile, assets, sha: sha(readFileSync(png)), textSha: sha(readFileSync(textFile)), tolerance: frame.tolerance ?? null };
}

function scanText(file) {
	const lines = readFileSync(file, "utf8").split("\n");
	const hits = [];
	for (const [i, line] of lines.entries()) {
		const words = new Set((line.toLowerCase().match(/[a-záéíóúñü]+/gi) ?? []).filter((w) => SPANISH.includes(w)));
		if (words.size >= 2) hits.push({ kind: "spanish", line: i + 1, text: line.slice(0, 140) });
		for (const f of FORBIDDEN) {
			f.re.lastIndex = 0;
			const m = f.re.exec(line);
			if (!m) continue;
			if (f.negation && /\b(not|never|n't|nothing|no)\b/i.test(line.slice(0, m.index))) continue;
			if (f.id === "claim:predicts" && /\): predicts$/.test(line)) continue;
			hits.push({ kind: f.id, line: i + 1, text: line.slice(0, 140) });
		}
	}
	return hits;
}

async function capturePass(passDir, viewport) {
	mkdirSync(passDir, { recursive: true });
	const server = createApp();
	await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
	const base = "http://127.0.0.1:" + server.address().port;
	const chrome = await launchChrome({ width: viewport.width, height: viewport.height, mobile: viewport.id === "phone" });
	const page = await Page.open(chrome.port, "about:blank");
	// Deterministic frames: every animation callback gets the same timestamp, so the last drawn
	// frame of the city does not depend on how long the run took. CSS animations are off too (FREEZE).
	await page.send("Page.addScriptToEvaluateOnNewDocument", {
		source: "(() => { try { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf(() => cb(1000)); } catch {} try { performance.now = () => 1000; } catch {} })()"
	});
	page.base = base;
	page.width = viewport.width;
	page.height = viewport.height;
	page.mobile = viewport.id === "phone";
	const problems = [];
	const frames = [];
	try {
		for (const beat of plan.beats) for (const frame of beat.frames) {
			console.log("[" + viewport.id + "] " + beat.id + " / " + frame.name);
			frames.push({ beat: beat.id, ...(await runFrame(page, frame, passDir, problems)) });
		}
	} finally {
		page.close();
		chrome.close();
		await new Promise((ok) => server.close(ok));
	}
	return { frames, problems };
}

function compare(passA, passB) {
	const diffs = [];
	for (let i = 0; i < passA.frames.length; i++) {
		const a = passA.frames[i];
		const b = passB.frames[i];
		if (!b) diffs.push(a.name + ": missing in pass 2");
		else if (a.tolerance) {
			// Declared tolerance: a live canvas animation may differ in pixels; the text layer must not.
			if (a.textSha !== b.textSha) diffs.push(a.name + " (tolerance " + a.tolerance + "): text layer differs");
			else console.log("tolerance: " + a.name + " compared by text layer (" + a.tolerance + ")");
		} else if (a.sha !== b.sha) diffs.push(a.name + ": " + a.sha.slice(0, 8) + " != " + b.sha.slice(0, 8));
	}
	return diffs;
}

async function main() {
	if (has("dry")) {
		for (const v of viewportFilter) for (const b of plan.beats) for (const f of b.frames)
			console.log("[" + v.id + " " + v.width + "x" + v.height + "] " + b.id + " -> " + f.url + (f.waitFor ? "  wait " + f.waitFor : ""));
		return 0;
	}
	if (has("check-claims")) return checkClaims();
	let code = 0;
	const manifest = [];
	for (const viewport of viewportFilter) {
		const dir = join(outRoot, viewport.id);
		const pass1 = await capturePass(has("twice") ? join(dir, "pass1") : dir, viewport);
		const finalPass = pass1;
		if (has("twice")) {
			const pass2 = await capturePass(join(dir, "pass2"), viewport);
			const diffs = compare(pass1, pass2);
			if (diffs.length) {
				console.error("twice: " + diffs.length + " frame(s) differ:\n  " + diffs.join("\n  "));
				code = 1;
			} else console.log("twice: all " + pass1.frames.length + " frames identical");
		}
		for (const p of pass1.problems) console.error("problem: " + p);
		if (pass1.problems.length) code = 1;
		if (has("scan")) for (const f of finalPass.frames) {
			const hits = scanText(f.text);
			for (const h of hits) console.error("scan " + h.kind + " " + f.name + ".txt:" + h.line + ": " + h.text);
			if (hits.length) code = 1;
		}
		if (has("rights")) {
			const rows = rightsRows();
			if (!rows) {
				console.error("rights: docs/contest/rights.json not found");
				code = 1;
			} else for (const f of finalPass.frames) for (const asset of f.assets) {
				const v = assetAllowed(asset, rows);
				if (!v.ok) {
					console.error("rights " + f.name + ": " + asset + " -> " + v.why);
					code = 1;
				}
			}
		}
		const stills = {};
		for (const b of plan.beats) for (const f of b.frames) if (f.still) stills[f.still] = finalPass.frames.find((x) => x.name === f.name)?.png ?? null;
		manifest.push({ viewport, dir, frames: finalPass.frames.map(({ name, sha: h }) => ({ name, sha256: h })), stills, problems: pass1.problems });
	}
	writeFileSync(join(outRoot, "manifest.json"), JSON.stringify({ beats: beatsFile, plan: plan.schema, viewports: manifest }, null, 1));
	console.log("out: " + outRoot);
	if (code) console.error("demo-capture: finished with problems (see above)");
	else console.log("demo-capture: ok");
	return code;
}

process.exitCode = await main();