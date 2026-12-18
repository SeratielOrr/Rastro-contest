import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	rmdirSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { openRetrieval, verifyOpen } from "../src/benchmark/open.ts";
import { recover } from "../src/benchmark/recovery.ts";
import { prompt } from "../src/reading/corpus.ts";
import { plan } from "../src/reading/experiment.ts";
import { evaluate } from "../src/reading/score.ts";

const model = "subq/subq-savant-1.4";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const encode = (value) => `${JSON.stringify(value, null, 2)}\n`;
const save = (path, value) =>
	writeFileSync(path, value, { flag: "wx", mode: 0o600 });
const usage =
	"node scripts/savant.mjs <audit|mesa|notes|all> <new-directory> [--send]";

async function prepare(suite, dir) {
	const jobs = [];
	if (suite === "all" || suite === "audit") {
		const { auditPlan, verifyAudit } = await import(
			"../src/reading/live-audit.ts"
		);
		const audit = auditPlan(10000, 419);
		const retrieval = openRetrieval(audit.text);
		save(join(dir, "audit-meta.json"), encode(audit.meta));
		save(join(dir, "retrieval-meta.json"), encode(retrieval.meta));
		jobs.push(
			{
				name: "audit",
				text: audit.text,
				grade: (raw) => verifyAudit(audit, raw),
			},
			{
				name: "retrieval",
				text: retrieval.text,
				grade: (raw) => verifyOpen(retrieval, raw),
			},
		);
	}
	if (suite === "all" || suite === "mesa") {
		const { inputs, key } = plan(12, 419);
		save(join(dir, "key.json"), encode(key));
		const expanded = recover(inputs.full.rows);
		for (const [name, rows] of [
			["full", inputs.full.rows],
			["short", inputs.short.rows],
			["expanded", expanded],
		]) {
			jobs.push({
				name,
				text: prompt(rows),
				grade: (raw) => evaluate(raw, key.chains, rows),
			});
		}
	}
	if (suite === "all" || suite === "notes") {
		const { mix } = await import("./mix.mjs");
		const { grade, validate, promptFor } = await import(
			"../web/notebook-core.js"
		);
		const { input } = mix();
		const seen = new Set();
		const notes = input.notes.filter(({ text }) => {
			if (seen.has(text)) return false;
			seen.add(text);
			return true;
		});
		for (const [name, data] of [
			["blind", input],
			["compact", { ...input, notes }],
		]) {
			validate(data);
			jobs.push({
				name,
				text: promptFor(data),
				grade: (raw) =>
					grade(data, Buffer.from(raw), { notes: data.notes.length }),
			});
		}
	}
	for (const j of jobs) save(join(dir, `${j.name}.txt`), j.text);
	return jobs;
}

const number = (v) => (Number.isFinite(v) && v >= 0 ? v : null);
// Whitelist telemetry fields. Never copy provider diagnostics or session IDs.
export function extract(stdout) {
	const events = stdout
		.trim()
		.split(/\r?\n/u)
		.map((line) => JSON.parse(line));
	const parts = events.map((e) => e.type);
	if (
		parts.join(",") !== "step_start,text,step_finish" ||
		events.length !== 3 ||
		parts.some((p) => typeof p !== "string")
	)
		throw Error("Unexpected events");
	const text = events[1].part.text;
	const { reason, cost, tokens: t } = events[2].part;
	if (reason !== "stop" || typeof text !== "string" || !text.trim())
		throw Error("Incomplete response");
	return {
		text,
		info: {
			parts,
			finish: reason,
			estimatedUSD: number(cost),
			tokens: {
				input: number(t?.input),
				output: number(t?.output),
				reasoning: number(t?.reasoning),
				cache: { read: number(t?.cache?.read), write: number(t?.cache?.write) },
			},
			sha256_stdout_text: hash(text),
		},
	};
}

function invoke(input, cwd) {
	return new Promise((resolveCall) => {
		const command = process.platform === "win32" ? "opencode.exe" : "opencode";
		const client = spawn(
			command,
			[
				"run",
				"--format",
				"json",
				"--model",
				model,
				"--title",
				"Rastro synthetic reading",
			],
			{
				cwd,
				shell: false,
				windowsHide: true,
				stdio: ["pipe", "pipe", "ignore"],
			},
		);
		const buffers = [];
		let size = 0,
			failure = null;
		const abort = (reason) => {
			failure ??= reason;
			client.kill("SIGKILL");
		};
		const timer = setTimeout(() => abort("timeout"), 1_000_000);
		client.once("error", () => {
			failure ??= "launch_failed";
		});
		client.stdin.once("error", () => abort("stdin_failed"));
		client.stdout.once("error", () => abort("stdout_failed"));
		client.stdout.on("data", (chunk) => {
			size += chunk.length;
			if (size > 4 * 1024 * 1024) abort("output_limit");
			else buffers.push(chunk);
		});
		client.once("close", (exit) => {
			clearTimeout(timer);
			resolveCall({
				exit,
				failure,
				stdout: Buffer.concat(buffers).toString("utf8"),
			});
		});
		client.stdin.end(input, "utf8");
	});
}

async function run(job, dir) {
	const { name, text, grade } = job;
	const started = performance.now();
	const receipt = {
		name,
		provider: "subq",
		model: model.split("/")[1],
		client: "OpenCode",
		sha256_stdin: hash(text),
		bytes: Buffer.byteLength(text),
		status: "runner_failed",
	};
	const cwd = mkdtempSync(join(tmpdir(), "rastro-read-"));
	const config = join(cwd, "opencode.json");
	try {
		save(config, encode({ permission: { "*": "deny" }, share: "disabled" }));
		const { exit, failure, stdout } = await invoke(text, cwd);
		receipt.exit = exit;
		if (failure || exit !== 0) {
			receipt.status = failure ?? "client_failed";
			throw Error("Client failed");
		}
		receipt.status = "invalid_event_stream";
		const answer = extract(stdout);
		Object.assign(receipt, answer.info);
		receipt.status = "save_failed";
		save(join(dir, `${name}-response.txt`), answer.text);
		const result = encode(grade(answer.text));
		save(join(dir, `${name}-result.json`), result);
		receipt.sha256_result = hash(result);
		receipt.status = "scored";
	} finally {
		receipt.durationSeconds =
			Math.round((performance.now() - started) / 10) / 100;
		save(join(dir, `${name}-receipt.json`), encode(receipt));
		console.log(name, receipt.status);
		// Only remove the configuration we created and an empty working directory.
		try {
			unlinkSync(config);
			rmdirSync(cwd);
		} catch {
			console.warn("Temporary OpenCode files may remain.");
		}
	}
}

export async function main(args) {
	const { values, positionals } = parseArgs({
		args,
		options: {
			send: { type: "boolean", default: false },
			help: { type: "boolean" },
		},
		allowPositionals: true,
	});
	if (values.help) {
		console.log(usage);
		return;
	}
	const [suite, folder] = positionals;
	if (
		!["audit", "mesa", "notes", "all"].includes(suite) ||
		!folder ||
		positionals.length !== 2 ||
		(!args.includes("--send") && values.send)
	)
		throw Error("Invalid options");
	const dir = resolve(folder);
	mkdirSync(dirname(dir), { recursive: true, mode: 0o700 });
	mkdirSync(dir, { mode: 0o700 });
	const jobs = await prepare(suite, dir);
	const manifest = {
		suite,
		model,
		sendRequested: values.send,
		prompts: jobs.map(({ name, text }) => ({
			name,
			bytes: Buffer.byteLength(text),
			sha256_stdin: hash(text),
		})),
	};
	save(join(dir, "manifest.json"), encode(manifest));
	console.log(encode(manifest));
	if (!values.send) {
		console.log("Offline preview. No client launched.");
		return;
	}
	for (const job of jobs) await run(job, dir);
}
if (import.meta.main) {
	try {
		await main(process.argv.slice(2));
	} catch (error) {
		console.error(
			error?.code === "EEXIST"
				? "Refusing to overwrite existing files."
				: "Stopped. Check arguments, dependencies and local receipts. No automatic retry.",
		);
		console.error(usage);
		process.exitCode = 1;
	}
}
