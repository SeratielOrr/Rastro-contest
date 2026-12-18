// Cliente del lector: cualquier extremo compatible con /chat/completions. Sin llave en errores ni recibos.
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { sha256 } from "./files.ts";

export type Transport = (url: string, init: RequestInit) => Promise<Response>;
export class CallError extends Error {
	readonly code: string;
	constructor(code: string, detail = "") {
		super(detail ? `${code}: ${detail}` : code);
		this.code = code;
	}
}
export interface CallResult {
	raw: unknown;
	model: string | null;
	usage: { input: number; output: number } | null;
	statuses: number[];
	finish: string | null;
	responseHash: string;
}
// fetch de Node corta si las cabeceras tardan más de 300 s; una lectura larga de Savant tarda más.
// Este transporte no tiene límite propio: solo el AbortController del llamador.
export const longTransport: Transport = (url, init) =>
	new Promise((resolve, reject) => {
		const u = new URL(url);
		const req = (u.protocol === "https:" ? httpsRequest : httpRequest)(
			u,
			{
				method: init.method ?? "GET",
				headers: init.headers as Record<string, string>,
				signal: init.signal ?? undefined,
			},
			(res) => {
				const chunks: Buffer[] = [];
				res.on("data", (d: Buffer) => chunks.push(d));
				res.on("end", () =>
					resolve(
						new Response(Buffer.concat(chunks), {
							status: res.statusCode ?? 0,
						}),
					),
				);
				res.on("error", reject);
			},
		);
		req.on("error", reject);
		req.setTimeout(0);
		req.end(typeof init.body === "string" ? init.body : undefined);
	});
const scrub = (s: string, key: string) =>
	key ? s.split(key).join("[key]") : s;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function chat(opts: {
	baseUrl: string;
	key: string;
	body: Record<string, unknown>;
	timeoutMs?: number;
	retries?: number;
	transport?: Transport;
	sleep?: (ms: number) => Promise<void>;
}): Promise<CallResult> {
	const {
		baseUrl,
		key,
		body,
		timeoutMs = 1_800_000,
		retries = 2,
		transport = longTransport,
		sleep = wait,
	} = opts;
	const statuses: number[] = [];
	for (let i = 0; ; i++) {
		const ctl = new AbortController();
		const timer = setTimeout(() => ctl.abort(), timeoutMs);
		let status = 0,
			text = "";
		try {
			const r = await transport(`${baseUrl}/chat/completions`, {
				method: "POST",
				redirect: "error",
				signal: ctl.signal,
				headers: {
					Authorization: `Bearer ${key}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(body),
			});
			status = r.status;
			text = await r.text();
		} catch (e) {
			clearTimeout(timer);
			if (i < retries) {
				await sleep(1000 * 2 ** i);
				continue;
			}
			throw new CallError(
				ctl.signal.aborted ? "TIMEOUT" : "TRANSPORT",
				scrub(String((e as Error)?.message ?? ""), key).slice(0, 200),
			);
		}
		clearTimeout(timer);
		statuses.push(status);
		if (status === 401 || status === 403)
			throw new CallError("AUTH", `HTTP ${status}`);
		if ((status === 429 || status >= 500) && i < retries) {
			await sleep(1000 * 2 ** i);
			continue;
		}
		if (status !== 200)
			throw new CallError(
				"HTTP_ERROR",
				`HTTP ${status} ${scrub(text, key).slice(0, 300)}`,
			);
		let env: Record<string, unknown>;
		try {
			env = JSON.parse(text);
		} catch {
			throw new CallError("INVALID_ENVELOPE");
		}
		const choice = (
			env.choices as
				| { finish_reason?: string; message?: { content?: unknown } }[]
				| undefined
		)?.[0];
		const u = env.usage as
			| { prompt_tokens?: number; completion_tokens?: number }
			| undefined;
		const usage =
			u &&
			Number.isInteger(u.prompt_tokens) &&
			Number.isInteger(u.completion_tokens)
				? {
						input: u.prompt_tokens as number,
						output: u.completion_tokens as number,
					}
				: null;
		const finish = choice?.finish_reason ?? null;
		const content = choice?.message?.content;
		if (finish === "length")
			throw Object.assign(new CallError("TRUNCATED"), { usage, statuses });
		if (typeof content !== "string") throw new CallError("UNEXPECTED_RESPONSE");
		let raw: unknown;
		try {
			raw = JSON.parse(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
		} catch {
			raw = { invalid_json: content.slice(0, 2000) };
		}
		return {
			raw,
			model: typeof env.model === "string" ? env.model : null,
			usage,
			statuses,
			finish,
			responseHash: sha256(content),
		};
	}
}

// «Probar conexión»: una llamada mínima. Primero /models (no genera); si el extremo no lo tiene, un chat de 1 token.
export async function testConnection(opts: {
	baseUrl: string;
	key: string;
	model: string;
	transport?: Transport;
	timeoutMs?: number;
}) {
	const { baseUrl, key, model, transport = fetch, timeoutMs = 20_000 } = opts;
	const ctl = new AbortController();
	const timer = setTimeout(() => ctl.abort(), timeoutMs);
	try {
		const r = await transport(`${baseUrl}/models`, {
			method: "GET",
			redirect: "error",
			signal: ctl.signal,
			headers: { Authorization: `Bearer ${key}` },
		});
		if (r.status === 401 || r.status === 403)
			return { ok: false, message: "The endpoint rejected the key." };
		if (r.status === 200) {
			const j = (await r.json().catch(() => null)) as {
				data?: { id?: string }[];
			} | null;
			const ids = Array.isArray(j?.data) ? j.data.map((d) => d?.id) : null;
			if (ids && !ids.includes(model))
				return {
					ok: false,
					message: `Connected, but the model "${model}" is not in this endpoint's list.`,
				};
			return {
				ok: true,
				message: ids ? `Connected. "${model}" is available.` : "Connected.",
			};
		}
		const c = await transport(`${baseUrl}/chat/completions`, {
			method: "POST",
			redirect: "error",
			signal: ctl.signal,
			headers: {
				Authorization: `Bearer ${key}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				model,
				max_tokens: 1,
				messages: [{ role: "user", content: "ok" }],
			}),
		});
		if (c.status === 200)
			return { ok: true, message: "Connected (one 1-token call)." };
		return { ok: false, message: `The endpoint answered HTTP ${c.status}.` };
	} catch (e) {
		return {
			ok: false,
			message: ctl.signal.aborted
				? "No answer within 20 seconds."
				: `Could not reach the endpoint (${scrub(String((e as Error)?.message ?? "error"), key).slice(0, 120)}).`,
		};
	} finally {
		clearTimeout(timer);
	}
}
