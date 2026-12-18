#!/usr/bin/env node
// Claims ledger checker for the contest texts.
//
// Every number and every capability stated in the public contest texts must be
// tied to a file in CLAIMS.json. This script:
//   1. re-reads each evidence file and compares its value with the ledger,
//   2. scans the public texts for numeric tokens and fails on any token that is
//      not inside a claimed pattern,
//   3. scans for the forbidden wording of CRITERIA.md B7.3, allowing negations.
//
// Usage:
//   node scripts/contest/claims-check.mjs              # check the public texts
//   node scripts/contest/claims-check.mjs --self-test  # planted failures must fail
//   node scripts/contest/claims-check.mjs --json       # machine-readable result
//
// Rules of the scan, also written in CLAIMS.json:
//   - code blocks, inline code, URLs and HTML comments are not claims;
//   - a leading markdown list marker ("1.") is not a claim;
//   - K1/K2/K3 and other identifiers count as numbers: claim the identifier.
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LEDGER_PATH = "docs/contest/CLAIMS.json";

const FORBIDDEN = [
  "predicts",
  "real people",
  "accurate",
  "reads everyone",
  "endorsed by INEGI",
  "INEGI endorsement",
];
const NEGATION = /\b(not|no|never|cannot|can't|without|none|neither|nor|isn't|doesn't|don't|didn't)\b/i;

function readText(path) {
  return readFileSync(resolve(ROOT, path), "utf8");
}

// Replace regions that are not claims with spaces, keeping line structure.
function stripNonClaims(text) {
  let out = text;
  // fenced code blocks
  out = out.replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, " "));
  // inline code
  out = out.replace(/`[^`\n]*`/g, (m) => " ".repeat(m.length));
  // HTML comments
  out = out.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
  // markdown link and image targets
  out = out.replace(/\]\([^)]*\)/g, (m) => " ".repeat(m.length));
  // bare URLs
  out = out.replace(/https?:\/\/[^\s)>]+/g, (m) => " ".repeat(m.length));
  // leading list markers
  out = out.replace(/^([ \t]*)\d+[.)][ \t]/gm, (m, indent) => " ".repeat(m.length));
  return out;
}

const TOKEN = /([0-9][0-9,]*(?:\.[0-9]+)*%?|[A-Za-z][A-Za-z0-9_.]*[0-9][A-Za-z0-9_.]*)/g;

function numericTokens(stripped) {
  const tokens = [];
  for (const m of stripped.matchAll(TOKEN)) {
    tokens.push({ raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  return tokens;
}

function occurrences(haystack, needle) {
  const spans = [];
  if (!needle) return spans;
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) break;
    spans.push({ start: at, end: at + needle.length });
    from = at + needle.length;
  }
  return spans;
}

function tokenIndex(path) {
  const parts = [];
  for (const piece of String(path).split(".")) {
    if (!piece) continue;
    const m = piece.match(/^([^\[\]]+)((?:\[\d+\])*)$/);
    if (!m) return null;
    parts.push(m[1]);
    for (const idx of m[2].matchAll(/\[(\d+)\]/g)) parts.push(Number(idx[1]));
  }
  return parts;
}

function getPath(value, path) {
  let cur = value;
  for (const part of tokenIndex(path) || []) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sentences(text) {
  return text.split(/(?<=[.!?])\s+|\n+/);
}

// texts: { "docs/contest/README.contest.md": "...", ... }
function check({ ledger, texts }) {
  const errors = [];
  const publicFiles = ledger.public_texts || [];
  for (const file of publicFiles) {
    if (!(file in texts)) errors.push(`public text not provided: ${file}`);
  }
  const claims = ledger.claims || [];
  const ids = new Set();
  for (const claim of claims) {
    if (!claim.id || ids.has(claim.id)) errors.push(`claim id missing or repeated: ${claim.id}`);
    ids.add(claim.id);
    for (const field of ["text", "where", "evidence_file", "command"]) {
      if (!claim[field] || (Array.isArray(claim[field]) && claim[field].length === 0)) {
        errors.push(`${claim.id}: missing ${field}`);
      }
    }
    const evidence = resolve(ROOT, claim.evidence_file || "");
    if (!existsSync(evidence)) {
      errors.push(`${claim.id}: evidence file does not exist: ${claim.evidence_file}`);
    }
    if (claim.command && !claim.command.includes(basename(claim.evidence_file || ""))) {
      errors.push(`${claim.id}: command does not name the evidence file`);
    }
    if (claim.evidence_path) {
      let data;
      try {
        data = JSON.parse(readFileSync(evidence, "utf8"));
      } catch (e) {
        errors.push(`${claim.id}: evidence file is not JSON: ${claim.evidence_file}`);
        continue;
      }
      const found = getPath(data, claim.evidence_path);
      if (found === undefined) {
        errors.push(`${claim.id}: path not found: ${claim.evidence_path}`);
      } else if (!deepEqual(found, claim.value)) {
        errors.push(`${claim.id}: value changed: ${claim.evidence_path} is ${JSON.stringify(found)}, ledger says ${JSON.stringify(claim.value)}`);
      }
    }
    for (const file of claim.where || []) {
      if (!publicFiles.includes(file)) errors.push(`${claim.id}: where names a text not scanned: ${file}`);
      else if (!(claim.patterns || []).some((p) => texts[file].includes(p))) {
        errors.push(`${claim.id}: no pattern appears in ${file}`);
      }
    }
  }

  let numbers = 0;
  for (const file of publicFiles) {
    if (!(file in texts)) continue;
    const raw = texts[file];
    const stripped = stripNonClaims(raw);
    const covered = [];
    for (const claim of claims) {
      if (!(claim.where || []).includes(file)) continue;
      for (const pattern of claim.patterns || []) covered.push(...occurrences(stripped, pattern));
    }
    for (const token of numericTokens(stripped)) {
      numbers += 1;
      const inside = covered.some((span) => token.start >= span.start && token.end <= span.end);
      if (!inside) errors.push(`${file}: unmapped number ${token.raw} (offset ${token.start})`);
    }
    for (const forbidden of FORBIDDEN) {
      const re = new RegExp(forbidden.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      for (const m of raw.matchAll(re)) {
        const sentence = sentences(raw).find((s) => s.toLowerCase().includes(forbidden.toLowerCase()));
        const before = raw.slice(Math.max(0, m.index - 120), m.index + m[0].length + 120);
        if (!NEGATION.test(before)) {
          errors.push(`${file}: forbidden wording "${m[0]}" outside a negation`);
        }
      }
    }
  }
  return { errors, numbers, claims: claims.length };
}

function loadTexts(ledger) {
  const texts = {};
  for (const file of ledger.public_texts || []) {
    if (existsSync(resolve(ROOT, file))) texts[file] = readText(file);
  }
  return texts;
}

function selfTest(ledger) {
  const texts = loadTexts(ledger);
  const base = check({ ledger, texts });
  const failures = [];
  if (base.errors.length) failures.push(`clean texts already fail: ${base.errors[0]}`);

  const firstText = ledger.public_texts[0];
  const plant = (suffix) => ({ ...texts, [firstText]: texts[firstText] + suffix });

  const unmapped = check({ ledger, texts: plant("\n\nIt reached 123,456 people.\n") });
  if (!unmapped.errors.some((e) => e.includes("123,456"))) failures.push("planted unmapped number was not caught");

  const changed = JSON.parse(JSON.stringify(ledger));
  const target = changed.claims.find((c) => c.evidence_path);
  if (target) {
    target.value = "__changed__";
    const changedResult = check({ ledger: changed, texts });
    if (!changedResult.errors.some((e) => e.startsWith(`${target.id}: value changed`))) failures.push("planted changed value was not caught");
  } else {
    failures.push("no claim with an evidence_path to plant a changed value");
  }

  const forbidden = check({ ledger, texts: plant("\n\nRastro predicts adoption.\n") });
  if (!forbidden.errors.some((e) => e.includes('forbidden wording "predicts"'))) failures.push("planted forbidden word was not caught");

  const negated = check({ ledger, texts: plant("\n\nRastro does not predict adoption, and it is not validated against real people.\n") });
  if (negated.errors.length) failures.push(`a negation was flagged: ${negated.errors[0]}`);

  return failures;
}

const args = process.argv.slice(2);
const ledger = JSON.parse(readText(LEDGER_PATH));
let result;
let ok = true;
if (args.includes("--self-test")) {
  const failures = selfTest(ledger);
  ok = failures.length === 0;
  result = { mode: "self-test", ok, failures };
} else {
  result = { mode: "check", ...check({ ledger, texts: loadTexts(ledger) }) };
  result.ok = result.errors.length === 0;
  ok = result.ok;
}
if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
else if (result.mode === "self-test") console.log(ok ? "claims-check self-test: ok (unmapped number, changed value, forbidden word, negation)" : `claims-check self-test: FAIL\n${result.failures.join("\n")}`);
else if (ok) console.log(`claims-check: ok · ${result.claims} claims · ${result.numbers} numbers mapped · 0 forbidden`);
else console.log(`claims-check: FAIL · ${result.errors.length} error(s)\n${result.errors.join("\n")}`);
process.exit(ok ? 0 : 1);
