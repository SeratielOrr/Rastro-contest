import type { IncomingMessage, ServerResponse } from "node:http";

export class RouteError extends Error {
	readonly status: number;
	constructor(message: string, status = 400) {
		super(message);
		this.status = status;
	}
}
export function send(res: ServerResponse, value: unknown, status = 200) {
	res.writeHead(status, {
		"Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "no-store",
		"X-Content-Type-Options": "nosniff",
	});
	res.end(JSON.stringify(value));
}
// Mismo criterio que http.ts: solo el origen local.
export function localOnly(req: IncomingMessage) {
	const host = req.headers.host;
	const port = req.socket.localPort;
	const suffix = port === 80 ? "" : `:${port}`;
	return (
		(host === `127.0.0.1${suffix}` || host === `localhost${suffix}`) &&
		(!req.headers.origin || req.headers.origin === `http://${host}`) &&
		(!req.headers["sec-fetch-site"] ||
			["same-origin", "none"].includes(req.headers["sec-fetch-site"] as string))
	);
}
export async function readJSON(
	req: IncomingMessage,
	maxBytes: number,
): Promise<Record<string, unknown>> {
	if (
		!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
			req.headers["content-type"] ?? "",
		)
	)
		throw new RouteError("JSON in UTF-8 is required.", 415);
	if (Number(req.headers["content-length"]) > maxBytes)
		throw new RouteError("Request too large.", 413);
	let size = 0;
	const chunks: Buffer[] = [];
	for await (const chunk of req.iterator({ destroyOnReturn: false })) {
		size += chunk.length;
		if (size > maxBytes) throw new RouteError("Request too large.", 413);
		chunks.push(chunk);
	}
	let v: unknown;
	try {
		v = JSON.parse(
			new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
		);
	} catch {
		throw new RouteError("Invalid JSON.");
	}
	if (!v || typeof v !== "object" || Array.isArray(v))
		throw new RouteError("A JSON object is required.");
	return v as Record<string, unknown>;
}
export function methodIs(
	req: IncomingMessage,
	res: ServerResponse,
	allowed: string[],
) {
	if (allowed.includes(req.method ?? "")) return true;
	res.setHeader("Allow", allowed.join(", "));
	send(res, { error: "Method not allowed." }, 405);
	return false;
}
