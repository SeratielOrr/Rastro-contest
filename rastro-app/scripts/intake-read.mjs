// Lectura de entrada (T09): el proyecto entero en una petición → proposal.json verificado.
// Uso:
//   node scripts/intake-read.mjs --dir <carpeta> | --text "<idea>" | --example bolsillo|nimbo
//        [--out <carpeta>] [--id <id>] [--live --label "SubQ 2"|"SubQ 3"] [--context 4000000] [--max-calls N]
// Sin tope por defecto (orden de Alan, 13-dic: Savant y Snap sin límite en SubQ 2 y SubQ 3); cada llamada se registra igual.
// Sin --live: vuelve a armar proposal.json desde <out>/recorded.json (sin red). Si no existe, formulario manual.
// Llaves: solo en memoria, por etiqueta (experimento/scripts/api.mjs); nunca la cuenta «SubQ»; nunca se escriben.
import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { exampleProject } from "../src/intake/examples.ts";
import { buildProject, readFolder, sha256 } from "../src/intake/files.ts";
import { DEFAULTS } from "../src/intake/models.ts";
import { planRead } from "../src/intake/read.ts";
import { runIntake } from "../src/intake/run.ts";

const ALLOWED = ["SubQ 2", "SubQ 3"];
const { values: a } = parseArgs({
	options: {
		dir: { type: "string" },
		text: { type: "string" },
		example: { type: "string" },
		out: { type: "string" },
		id: { type: "string" },
		live: { type: "boolean", default: false },
		label: { type: "string", default: "SubQ 3" },
		context: { type: "string" },
		"max-calls": { type: "string" },
	},
});
const app = resolve(import.meta.dirname, "..");
const id = a.id ?? (a.example ? `example-${a.example}` : "cli");
let project;
if (a.example) project = exampleProject(a.example);
else if (a.dir) project = buildProject(readFolder(resolve(a.dir)), id);
else if (a.text)
	project = buildProject([{ name: "idea.md", data: `${a.text}\n` }], id);
else throw Error("Give --dir, --text or --example.");
const out = resolve(a.out ?? join(app, "runs", "user", project.id));
mkdirSync(out, { recursive: true });
const reader = {
	...DEFAULTS.reader,
	contextTokens: a.context ? Number(a.context) : DEFAULTS.reader.contextTokens,
	maxOutputTokens: 32000,
};
const plan = planRead(project, reader);
console.log(
	`project ${project.id}: ${project.files.length} files, ${project.skipped.length} skipped, ~${project.tokens_estimate} tokens; read ${plan.read}${plan.left_out.length ? ` (left out: ${plan.left_out.join(", ")})` : ""}`,
);

const recPath = join(out, "recorded.json");
let how;
let key = null;
if (a.live) {
	if (!ALLOWED.includes(a.label))
		throw Error(`Only the accounts ${ALLOWED.join(" and ")} may be used.`);
	const ledger = join(app, "src", "intake", "evidence", "calls.jsonl");
	const used = existsSync(ledger)
		? readFileSync(ledger, "utf8").split("\n").filter(Boolean).length
		: 0;
	if (a["max-calls"] && used >= Number(a["max-calls"]))
		throw Error(`Call cap reached (${used} of ${a["max-calls"]}).`);
	const { llaves } = await import("../../experimento/scripts/api.mjs");
	key = llaves([a.label])[a.label];
	how = { mode: "live", key };
	const t0 = Date.now();
	try {
		const r = await runIntake(project, reader, how);
		finish(r, Date.now() - t0);
		appendFileSync(
			ledger,
			`${JSON.stringify({ at: new Date().toISOString(), project: project.id, account: a.label, model: reader.model, code: r.receipt.code, statuses: r.receipt.statuses, usage: r.receipt.usage })}\n`,
		);
	} catch (e) {
		appendFileSync(
			ledger,
			`${JSON.stringify({ at: new Date().toISOString(), project: project.id, account: a.label, model: reader.model, code: e.code ?? "ERROR" })}\n`,
		);
		throw e;
	}
} else if (existsSync(recPath)) {
	const rec = JSON.parse(readFileSync(recPath, "utf8"));
	finish(
		await runIntake(project, reader, {
			mode: "replay",
			records: new Map([[rec.request_hash, rec]]),
		}),
		0,
	);
} else finish(await runIntake(project, reader, { mode: "manual" }), 0);

function finish({ proposal, receipt, recorded }, ms) {
	const write = (name, v) => {
		const text = `${JSON.stringify(v, null, 1)}\n`;
		if (key && text.includes(key))
			throw Error("Refusing to write: the key appears in the output.");
		writeFileSync(join(out, name), text);
		return sha256(text);
	};
	if (recorded) write("recorded.json", recorded);
	const hp = write("proposal.json", proposal);
	write("receipt.json", { ...receipt, seconds: Math.round(ms / 100) / 10 });
	const v = proposal.verification;
	const shown =
		proposal.claims.length +
		proposal.contradictions.length +
		proposal.objections.filter((o) => o.origin === "model").length +
		proposal.changes.filter((o) => o.origin === "model").length;
	console.log(
		`${receipt.mode}: ${v.verified} of ${v.checked} quotes verified, ${v.dropped.length} dropped; shown: ${proposal.claims.length} claims, ${proposal.contradictions.length} contradictions, ${proposal.objections.length} objections, ${proposal.changes.length} changes (${shown} quoted items)${proposal.reader.invalid ? `; INVALID: ${proposal.reader.invalid}` : ""}`,
	);
	console.log(`proposal.json sha256 ${hp}`);
	for (const w of proposal.warnings) console.log(`warning: ${w}`);
}
