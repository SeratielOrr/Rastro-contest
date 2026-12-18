import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parse, validate, promptFor, grade } from "../web/notebook-core.js";

const version = "promise-notebook-1";
function requireThat(ok, message) {
	if (!ok) throw Error(message);
}
const usage =
	"node scripts/notebook.mjs example <input.json> | prepare <input.json> <new-directory> | verify <directory> [response.json]";
const encode = (value) => `${JSON.stringify(value, null, 2)}\n`;
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const save = (file, data) =>
	writeFileSync(file, data, { flag: "wx", mode: 0o600 });
const example = {
	promise:
		"Tidecard makes the last downloaded ferry timetable readable offline. Live delay alerts require a network connection.",
	notes: [
		{
			id: "brief",
			text: "At the ticket desk the guide said I can open a saved timetable in airplane mode.",
		},
		{
			id: "field-01",
			text: "The deck map was hard to read in direct sunlight.",
		},
		{
			id: "flyer",
			text: "Even at sea with no signal, Tidecard sends live delay alerts.",
		},
		{
			id: "handoff",
			text: "Our team corrected the script. Live alerts only arrive when the phone is online.",
		},
	],
};
function build(input) {
	validate(input);
	const snapshot = encode(input);
	const prompt = promptFor(input);
	const manifest = {
		version,
		notes: input.notes.length,
		inputSha256: hash(snapshot),
		promptSha256: hash(prompt),
		promptBytes: Buffer.byteLength(prompt),
	};
	return { snapshot, prompt, manifest };
}
export function prepare(file, dir) {
	const { snapshot, prompt, manifest } = build(parse(readFileSync(file)));
	mkdirSync(dirname(dir), { recursive: true, mode: 0o700 });
	mkdirSync(dir, { mode: 0o700 });
	save(join(dir, "input.json"), snapshot);
	save(join(dir, "prompt.txt"), prompt);
	save(join(dir, "manifest.json"), encode(manifest));
	return manifest;
}

function summarize(report) {
	const body = [
		`Launch notebook · ${report.notes} notes`,
		`${report.exact}/${report.total} quotes matched the requested sources and minimum length.`,
	];
	if (!report.valid)
		return `${[
			...body,
			"REJECTED. No interpretation accepted.",
			...report.errors,
		].join("\n")}\n`;
	const evidence = (side) =>
		report[side].length
			? report[side].map(({ id, quote }) => `[${id}] ${JSON.stringify(quote)}`)
			: ["No citation supplied."];
	return [
		...body,
		`Evidence pattern · ${report.verdict}`,
		"",
		"Reader interpretation",
		report.reading,
		"",
		"Preserved promise",
		...evidence("support"),
		"",
		"Changed promise",
		...evidence("counter"),
		"",
		"Alternative explanation",
		report.alternative,
		"",
		"Test with people",
		report.humanTest,
		"",
		"Limits",
		report.limits,
		"",
		"Checked IDs, exact quotation text and response structure only. Review interpretation and omissions against the originals.",
		"",
	].join("\n");
}
export function verify(dir, response = join(dir, "response.json")) {
	const read = (name) => readFileSync(join(dir, name));
	const snapshot = read("input.json");
	const input = parse(snapshot);
	const current = build(input);
	requireThat(
		snapshot.equals(Buffer.from(current.snapshot)) &&
			read("prompt.txt").equals(Buffer.from(current.prompt)) &&
			read("manifest.json").equals(Buffer.from(encode(current.manifest))),
		"Notebook inputs or prompt changed. Prepare a new directory.",
	);
	const bytes = readFileSync(response);
	const report = grade(input, bytes, {
		...current.manifest,
		responseSha256: hash(bytes),
	});
	let suffix = "";
	for (
		let i = 2;
		existsSync(join(dir, `report${suffix}.json`)) ||
		existsSync(join(dir, `summary${suffix}.txt`));
		i++
	)
		suffix = `-${i}`;
	save(join(dir, `report${suffix}.json`), encode(report));
	save(join(dir, `summary${suffix}.txt`), summarize(report));
	return { report, suffix };
}
if (import.meta.main) {
	const [op, file, other, ...extra] = process.argv.slice(2);
	try {
		requireThat(!extra.length && file, usage);
		if (op === "example" && !other) {
			save(file, encode(example));
			console.log("Saved a fictional launch notebook.");
		} else if (op === "prepare" && other) {
			const m = prepare(file, resolve(other));
			console.log(
				`Prepared ${m.notes} notes, ${m.promptBytes} prompt bytes. Review prompt.txt before sharing. Nothing sent.`,
			);
		} else if (op === "verify") {
			const { report: r, suffix } = verify(file, other);
			console.log(
				`${r.valid ? "Accepted" : "Rejected"} · ${r.exact}/${r.total} quote matches · summary${suffix}.txt · report${suffix}.json`,
			);
			if (!r.valid) process.exitCode = 1;
		} else throw Error(usage);
	} catch (error) {
		console.error(
			error.code
				? `Local file error (${error.code}). Use a fresh path and check file permissions.`
				: error.message,
		);
		process.exitCode = 1;
	}
}
