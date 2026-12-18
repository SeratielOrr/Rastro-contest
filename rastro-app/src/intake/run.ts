import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CallError, chat, type Transport } from "./client.ts";
import { type Project, sha256, userRunsDir, validId } from "./files.ts";
import {
	assemble,
	manualProposal,
	planRead,
	type Proposal,
	type ReaderConfig,
	requestBody,
	requestHash,
	schemaErrors,
} from "./read.ts";

export interface Recorded {
	request_hash: string;
	model: string | null;
	usage: { input: number; output: number } | null;
	finish: string | null;
	response_hash: string;
	output: unknown;
}
export type IntakeMode =
	| { mode: "live"; key: string; transport?: Transport; maxCalls?: number }
	| { mode: "replay"; records: ReadonlyMap<string, Recorded> }
	| { mode: "fixture"; output: unknown }
	| { mode: "manual" };

export interface Receipt {
	kind: "intake-read";
	mode: IntakeMode["mode"];
	model: string | null;
	endpoint: string | null;
	request_hash: string | null;
	response_hash: string | null;
	usage: { input: number; output: number } | null;
	statuses: number[];
	code: string;
	read: "full" | "sampled" | "none";
	left_out: string[];
	prompt_tokens_estimate: number;
}

export class IntakeRunError extends Error {
	readonly code: string;
	constructor(code: string, message: string) {
		super(message);
		this.code = code;
	}
}

// Una sola lectura. Devuelve la propuesta, el recibo y (en vivo) la respuesta grabada para repetirla sin red.
export async function runIntake(
	project: Project,
	reader: ReaderConfig,
	how: IntakeMode,
) {
	if (how.mode === "manual") {
		const p = manualProposal(project);
		return {
			proposal: p,
			receipt: receiptOf(how.mode, reader, null, "OK", {
				read: "none",
				left_out: [],
				promptTokens: 0,
			}),
			recorded: null as Recorded | null,
		};
	}
	const plan = planRead(project, reader);
	const body = requestBody(reader, plan);
	const hash = requestHash(body);
	let output: unknown,
		usage: Recorded["usage"] = null,
		model: string | null = reader.model,
		responseHash: string | null = null,
		finish: string | null = null;
	const statuses: number[] = [];
	if (how.mode === "fixture") output = structuredClone(how.output);
	else if (how.mode === "replay") {
		const r = how.records.get(hash);
		if (!r)
			throw new IntakeRunError(
				"REPLAY_MISSING",
				"No recorded answer for this exact project and reader; replay needs the same files and settings.",
			);
		if (sha256(JSON.stringify(r.output)) !== r.response_hash)
			throw new IntakeRunError(
				"REPLAY_HASH",
				"The recorded answer does not match its hash.",
			);
		({ output, usage, model, finish } = r);
		responseHash = r.response_hash;
	} else {
		try {
			const res = await chat({
				baseUrl: reader.baseUrl,
				key: how.key,
				body,
				transport: how.transport,
			});
			output = res.raw;
			usage = res.usage;
			model = res.model;
			finish = res.finish;
			statuses.push(...res.statuses);
		} catch (e) {
			const code = e instanceof CallError ? e.code : "PROVIDER_FAILURE";
			throw new IntakeRunError(code, e instanceof Error ? e.message : code);
		}
		responseHash = sha256(JSON.stringify(output));
	}
	const proposal = assemble(project, output, {
		mode: how.mode,
		model,
		endpoint: reader.baseUrl,
		read: plan.read,
		left_out: plan.left_out,
		request_hash: hash,
		response_hash: responseHash,
		usage,
	});
	const err = schemaErrors(proposal);
	if (err)
		throw new IntakeRunError(
			"PROPOSAL_SCHEMA",
			`proposal.json failed its own schema: ${err}`,
		);
	const receipt = {
		...receiptOf(
			how.mode,
			reader,
			hash,
			proposal.reader.invalid ? "INVALID_OUTPUT" : "OK",
			{
				read: plan.read,
				left_out: plan.left_out,
				promptTokens: plan.promptTokens,
			},
		),
		response_hash: responseHash,
		usage,
		statuses,
		model,
	};
	const recorded: Recorded | null =
		how.mode === "live"
			? {
					request_hash: hash,
					model,
					usage,
					finish,
					response_hash: responseHash as string,
					output,
				}
			: null;
	return { proposal, receipt, recorded };
}

function receiptOf(
	mode: IntakeMode["mode"],
	reader: ReaderConfig,
	hash: string | null,
	code: string,
	plan: { read: Receipt["read"]; left_out: string[]; promptTokens: number },
): Receipt {
	return {
		kind: "intake-read",
		mode,
		model: mode === "manual" ? null : reader.model,
		endpoint: mode === "manual" ? null : reader.baseUrl,
		request_hash: hash,
		response_hash: null,
		usage: null,
		statuses: [],
		code,
		read: plan.read,
		left_out: plan.left_out,
		prompt_tokens_estimate: plan.promptTokens,
	};
}

// Escribe en runs/user/<id>/. Antes de escribir comprueba que ninguna llave conocida aparece en el texto.
export function writeRun(
	root: string,
	id: string,
	files: Record<string, unknown>,
	secrets: (string | null | undefined)[] = [],
) {
	if (!validId(id)) throw new IntakeRunError("ID", "Invalid project id.");
	const dir = join(userRunsDir(root), id);
	mkdirSync(dir, { recursive: true });
	for (const [name, value] of Object.entries(files)) {
		if (!/^[\w.-]+\.json$/.test(name))
			throw new IntakeRunError("NAME", "Invalid output name.");
		const text = `${JSON.stringify(value, null, 1)}\n`;
		for (const s of secrets)
			if (s && s.length >= 8 && text.includes(s))
				throw new IntakeRunError(
					"SECRET",
					"Refusing to write: a key appears in the output.",
				);
		writeFileSync(join(dir, name), text);
	}
	return dir;
}
export type { Proposal };
