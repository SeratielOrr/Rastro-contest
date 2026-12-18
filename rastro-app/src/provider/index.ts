import { fixture } from "../contracts/verify.ts";
import type { Ledger, Prepared, Task, Voice } from "./contracts.ts";
import {
	canonical,
	fail,
	hash,
	MODEL,
	ProviderError,
	preparePhrases,
	prepareReading,
} from "./contracts.ts";

export type { Ledger, Phrases, Reading, Voice } from "./contracts.ts";
export { MODEL, ProviderError };

export interface Limits {
	max_calls: number;
	max_usd: number;
	max_input_per_call: number;
	max_output_per_call: number;
}
type Transport = (url: string, init: RequestInit) => Promise<Response>;
export type Options = (
	| { mode: "fixture"; samples?: Partial<Record<Task, unknown>> }
	| {
			mode: "replay";
			records: ReadonlyMap<string, { output: unknown; responseHash: string }>;
	  }
	| {
			mode: "live";
			approved?: boolean;
			secret?: string;
			model?: string;
			limits?: Limits;
			nanoUsdPerToken?: { input: number; output: number };
			timeoutMs?: number;
			transport?: Transport;
			sleep?: (ms: number) => Promise<void>;
	  }
) & { maxTokens?: number };
export interface Receipt {
	origin: "fixture" | "replay" | "double" | "api";
	task: Task;
	model: string;
	code: string;
	requestHash: string;
	responseHash?: string;
	statuses: number[];
	usage?: { input: number; output: number };
	heldNanoUsd: number;
}
function object(v: unknown): Record<string, unknown> {
	if (!v || typeof v !== "object" || Array.isArray(v)) fail("INVALID_ENVELOPE");
	return v as Record<string, unknown>;
}
function integer(
	n: unknown,
	min = 1,
	max = Number.MAX_SAFE_INTEGER,
): n is number {
	return (
		typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max
	);
}

export function createProvider(config: Options = { mode: "fixture" }) {
	const options = { ...config };
	const maxTokens = options.maxTokens ?? 1600;
	if (!integer(maxTokens, 1, 100_000)) fail("OUTPUT_LIMIT");
	const limits = options.mode === "live" ? { ...options.limits } : {};
	const price = options.mode === "live" ? { ...options.nanoUsdPerToken } : {};
	const receipts: Receipt[] = [];
	let calls = 0,
		held = 0,
		disabled = false,
		catalog = false,
		busy = false;

	async function request<T>(job: Prepared<T>, receipt: Receipt) {
		if (options.mode !== "live") fail("MODE");
		const {
			secret,
			approved,
			model,
			transport = fetch,
			timeoutMs = 120_000,
		} = options;
		const {
			max_calls: cap,
			max_usd: usd,
			max_input_per_call: input,
			max_output_per_call: output,
		} = limits;
		const { input: unitIn, output: unitOut } = price;
		if (disabled || approved !== true) fail("LIVE_DISABLED");
		if (!secret?.trim() || /\s/.test(secret)) fail("CREDENTIAL");
		if (model !== MODEL) fail("MODEL");
		if (!integer(timeoutMs, 1, 600_000)) fail("TIMEOUT_CONFIG");
		if (
			!integer(cap, 1, 20_000) ||
			typeof usd !== "number" ||
			!(usd > 0 && usd <= 1000) ||
			!integer(input, 1, 3_900_000) ||
			!integer(output, 1, 100_000) ||
			!integer(unitIn, 1, 1_000_000) ||
			!integer(unitOut, 1, 1_000_000)
		)
			fail("BUDGET");
		if (
			maxTokens > output ||
			Math.ceil(Buffer.byteLength(job.body) * 1.1) + 512 > input
		)
			fail("TOKEN_LIMIT");
		const ceiling = Math.floor(usd * 1e9),
			reserve = input * unitIn + maxTokens * unitOut;
		if (held + reserve > ceiling) fail("BUDGET");
		let retries = 0;
		const send = async (
			generate: boolean,
		): Promise<Record<string, unknown>> => {
			for (;;) {
				if (calls + (generate ? 1 : 2) > cap || held + reserve > ceiling)
					fail("BUDGET");
				if (generate) {
					held += reserve;
					receipt.heldNanoUsd = reserve;
				}
				calls++;
				const controller = new AbortController();
				let timer: ReturnType<typeof setTimeout> | undefined;
				const http = async () => {
					const response = await transport(
						`https://api.subq.ai/v1/${generate ? "chat/completions" : "models"}`,
						{
							method: generate ? "POST" : "GET",
							redirect: "error",
							signal: controller.signal,
							headers: {
								Authorization: `Bearer ${secret}`,
								"Content-Type": "application/json",
							},
							...(generate ? { body: job.body } : {}),
						},
					);
					const { status } = response;
					return { status, body: status === 200 ? await response.text() : "" };
				};
				let result: { status: number; body: string };
				try {
					result = await Promise.race([
						http(),
						new Promise<never>((_, reject) => {
							timer = setTimeout(() => {
								controller.abort();
								reject(new Error());
							}, timeoutMs);
						}),
					]);
				} catch {
					fail(controller.signal.aborted ? "TIMEOUT" : "TRANSPORT");
				} finally {
					clearTimeout(timer);
				}
				const { status, body } = result;
				receipt.statuses.push(status);
				if (status === 200) {
					try {
						return object(JSON.parse(body));
					} catch {
						fail("INVALID_ENVELOPE");
					}
				}
				if (generate && [400, 401, 403, 422, 429].includes(status)) {
					held -= reserve;
					receipt.heldNanoUsd = 0;
				}
				if (status === 401 || status === 403) {
					disabled = true;
					fail("AUTH");
				}
				if (status !== 429) fail("HTTP_ERROR");
				if (retries >= 2 || calls + (generate ? 1 : 2) > cap)
					fail("RATE_LIMIT");
				const delay = 250 * 2 ** retries++ + Math.floor(Math.random() * 100);
				if (options.sleep) await options.sleep(delay);
				else await new Promise((resolve) => setTimeout(resolve, delay));
			}
		};
		if (!catalog) {
			const { data } = await send(false);
			if (!Array.isArray(data) || !data.some((d) => d?.id === MODEL))
				fail("MODEL_UNAVAILABLE");
			catalog = true;
		}
		const answer = await send(true);
		if (answer.model !== MODEL) fail("MODEL_MISMATCH");
		const usage = object(answer.usage);
		const { prompt_tokens: usedIn, completion_tokens: usedOut } = usage;
		if (!integer(usedIn, 0) || !integer(usedOut, 0)) fail("USAGE");
		receipt.usage = { input: usedIn, output: usedOut };
		if (usedIn > input || usedOut > maxTokens) {
			disabled = true;
			fail("USAGE_LIMIT");
		}
		receipt.heldNanoUsd = usedIn * unitIn + usedOut * unitOut;
		held += receipt.heldNanoUsd - reserve;
		if (!Array.isArray(answer.choices) || answer.choices.length !== 1)
			fail("INVALID_ENVELOPE");
		const choice = object(answer.choices[0]);
		if (choice.finish_reason === "length") fail("TRUNCATED");
		const message = object(choice.message);
		if (
			choice.finish_reason !== "stop" ||
			message.role !== "assistant" ||
			message.tool_calls ||
			message.refusal ||
			typeof message.content !== "string"
		)
			fail("UNEXPECTED_RESPONSE");
		try {
			return JSON.parse(message.content) as unknown;
		} catch {
			fail("INVALID_JSON");
		}
	}
	async function execute<T>(
		job: Prepared<T>,
	): Promise<{ output: T; receipt: Receipt }> {
		if (busy) fail("BUSY");
		busy = true;
		const receipt: Receipt = {
			origin:
				options.mode === "live"
					? options.transport
						? "double"
						: "api"
					: options.mode,
			task: job.task,
			model: MODEL,
			requestHash: job.requestHash,
			code: "OK",
			statuses: [],
			heldNanoUsd: 0,
		};
		try {
			let raw: unknown;
			switch (options.mode) {
				case "fixture":
					raw = structuredClone(
						options.samples?.[job.task] ?? fixture(`mesa/${job.task}`),
					);
					break;
				case "replay": {
					const record = options.records.get(job.requestHash);
					if (!record) fail("REPLAY_MISSING");
					raw = structuredClone(record.output);
					if (hash(canonical(raw)) !== record.responseHash) fail("REPLAY_HASH");
					break;
				}
				case "live":
					raw = await request(job, receipt);
					break;
				default:
					fail("MODE");
			}
			const output = job.validate(raw);
			receipt.responseHash = hash(canonical(output));
			return { output, receipt: structuredClone(receipt) };
		} catch (e) {
			receipt.code = e instanceof ProviderError ? e.code : "PROVIDER_FAILURE";
			fail(receipt.code);
		} finally {
			receipts.push(receipt);
			busy = false;
		}
	}
	return {
		async phrase(batch: readonly Voice[]) {
			return execute(preparePhrases(structuredClone(batch), maxTokens));
		},
		async read(ledger: Ledger) {
			return execute(prepareReading(structuredClone(ledger), maxTokens));
		},
		report() {
			return { calls, heldNanoUsd: held, receipts: structuredClone(receipts) };
		},
	};
}
