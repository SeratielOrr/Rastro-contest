import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { checkCampaign } from "../web/campaign-report.js";
import { parse } from "../web/notebook-core.js";
import { example } from "./campaign-demo.mjs";

const originalReceipt =
	"44ae7dd6913d5d8ce205771ee2522f3f5468ebaaed0e78cd56863702ab185699";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const metric = (value) => (Number.isFinite(value) && value >= 0 ? value : null);
const tokens = (value) =>
	Number.isSafeInteger(value) && value >= 0 ? value : null;
const name = (value) =>
	typeof value === "string" && value.trim() ? value : null;
function usage(receipt = {}) {
	const t = receipt.tokens;
	return {
		durationSeconds: metric(receipt.durationSeconds),
		estimatedUSD: metric(receipt.estimatedUSD),
		tokens: {
			input: tokens(t?.input),
			output: tokens(t?.output),
			reasoning: tokens(t?.reasoning),
			cache: { read: tokens(t?.cache?.read), write: tokens(t?.cache?.write) },
		},
	};
}
function pending() {
	return {
		status: "pending",
		valid: null,
		provider: null,
		model: null,
		client: null,
		promptSha256: null,
		responseSha256: null,
		receiptSha256: null,
		...usage(),
		exact: null,
		total: null,
		citations: [],
		summary: null,
		errors: [],
	};
}
function invalid(row, message) {
	return { ...row, status: "invalid", valid: false, errors: [message] };
}

// Keep the literal citation count available even when a different field
// invalidates the answer. Repeating a source cannot earn another match.
function inspectQuotes(model, answer) {
	const refs = answer?.citations;
	if (!Array.isArray(refs)) return {};
	const used = new Set();
	const citations = refs.map((q) => {
		const key = JSON.stringify([q?.arm, q?.id]);
		const source = model.posts.find((p) => p.arm === q?.arm && p.id === q?.id);
		const exact = Boolean(
			!used.has(key) &&
				source &&
				source.day === q.day &&
				source.segment === q.segment &&
				source.text === q.quote,
		);
		if (exact) used.add(key);
		return { arm: name(q?.arm), id: name(q?.id), exact };
	});
	return {
		citations,
		total: refs.length,
		exact: citations.filter((c) => c.exact).length,
	};
}
export function reviewBundle(reference, files, baseline = false) {
	const row = pending();
	const { prompt, response, receipt } = files;
	row.promptSha256 = hash(prompt);
	row.responseSha256 = hash(response);
	row.receiptSha256 = hash(receipt);
	if (!prompt.equals(Buffer.from(reference.prompt)))
		return invalid(row, "campaign.txt difiere del expediente regenerado.");
	if (baseline && row.receiptSha256 !== originalReceipt)
		return invalid(row, "Cambió el recibo original de Savant.");
	let info;
	try {
		info = parse(receipt);
	} catch {
		return invalid(row, "Recibo JSON inválido.");
	}
	if (
		info?.name !== "campaign" ||
		!name(info.model) ||
		!name(info.provider) ||
		!name(info.client)
	)
		return invalid(
			row,
			"Falta identificar el experimento, proveedor, modelo o cliente.",
		);
	if (
		info.sha256_stdin !== row.promptSha256 ||
		info.sha256_stdout_text !== row.responseSha256
	)
		return invalid(
			row,
			"El recibo no corresponde a los bytes de entrada y respuesta.",
		);
	Object.assign(
		row,
		{ provider: info.provider, model: info.model, client: info.client },
		usage(info),
	);
	if (info.exit !== 0 || info.finish !== "stop")
		return invalid(row, "La ejecución no terminó correctamente.");
	let answer;
	try {
		answer = parse(response);
	} catch {
		return invalid(row, "Respuesta JSON inválida o con campos repetidos.");
	}
	Object.assign(row, inspectQuotes(reference.model, answer));
	row.summary = name(answer?.reading);
	try {
		checkCampaign(reference.model, response.toString("utf8"));
		return { ...row, status: "valid", valid: true };
	} catch (error) {
		return invalid(row, error.message);
	}
}
function fromDisk(reference, dir, baseline = false) {
	if (!baseline && dir === undefined) return pending();
	if (!baseline && !dir) return invalid(pending(), "Directorio vacío.");
	try {
		const read = (file) =>
			readFileSync(
				baseline
					? new URL(`../evidence/campaign/${file}`, import.meta.url)
					: join(dir, file),
			);
		return reviewBundle(
			reference,
			{
				prompt: read("campaign.txt"),
				response: read("campaign-response.txt"),
				receipt: read("campaign-receipt.json"),
			},
			baseline,
		);
	} catch {
		return invalid(
			pending(),
			"No se pudieron comprobar los tres archivos del directorio indicado.",
		);
	}
}
export function compareReaders({ lector1, lector2 } = {}) {
	const reference = example();
	const readers = {
		savant: fromDisk(reference, null, true),
		lector1: fromDisk(reference, lector1),
		lector2: fromDisk(reference, lector2),
	};
	const seen = new Set();
	for (const [id, row] of Object.entries(readers)) {
		if (!row.receiptSha256) continue;
		if (seen.has(row.receiptSha256))
			readers[id] = invalid(
				row,
				"Recibo repetido. Se requiere otra ejecución.",
			);
		seen.add(row.receiptSha256);
	}
	return {
		version: "bolsillo-readers-1",
		run: reference.run,
		posts: reference.model.posts.length,
		promptSha256: hash(reference.prompt),
		readers,
		limitations: [
			"Cada etiqueta corresponde al directorio indicado. El modelo y el uso se toman de su recibo local. Las huellas no autentican al proveedor ni demuestran que el cliente entregara el texto íntegro.",
			"Se comprueban estructura, ID, variante, día, segmento y cita literal. El resumen reproduce reading sin evaluar afirmaciones ni puntuar similitud semántica.",
			"Los tokens se informan por separado, sin sumarlos. El tratamiento de caché, razonamiento e instrucciones puede variar entre clientes. El costo es la estimación declarada en USD. null indica un dato desconocido y 0 un cero informado.",
		],
	};
}
if (import.meta.main) {
	try {
		const { values } = parseArgs({
			options: {
				lector1: { type: "string" },
				lector2: { type: "string" },
				help: { type: "boolean" },
			},
		});
		if (values.help)
			console.log(
				"node scripts/compare-readers.mjs [--lector1 <dir>] [--lector2 <dir>]",
			);
		else {
			const report = compareReaders(values);
			console.log(JSON.stringify(report, null, 2));
			if (Object.values(report.readers).some((r) => r.status === "invalid"))
				process.exitCode = 1;
		}
	} catch {
		console.error(
			"No se pudo regenerar el expediente o leer los argumentos. Consulta --help.",
		);
		process.exitCode = 1;
	}
}
