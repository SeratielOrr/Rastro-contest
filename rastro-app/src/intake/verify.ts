import type { Project } from "./files.ts";

// Normalización declarada: CRLF→LF, todo espacio en blanco (incl. NBSP) colapsado a un espacio, extremos recortados.
// Nada más: mayúsculas, comillas tipográficas y puntuación deben coincidir byte a byte.
export const NORMALISATION =
	"Whitespace only: every run of whitespace (spaces, tabs, line breaks, no-break spaces) counts as one space, and leading and trailing whitespace is ignored. Letters, case, punctuation and quote marks must match byte for byte. A quote must start on the cited line and may run on for at most 4 more lines.";
export const MIN_QUOTE = 8;
const MAX_SPAN = 5;
export const norm = (s: string) => s.replace(/\s+/gu, " ").trim();

export type QuoteResult = { ok: true } | { ok: false; reason: string };
export interface Lines {
	get(file: string): string[] | undefined;
}
export function indexLines(project: Pick<Project, "files">): Lines {
	const map = new Map(
		project.files.map((f) => [f.name, f.text.split(/\r?\n/)]),
	);
	return { get: (file) => map.get(file) };
}

export function checkQuote(
	lines: Lines,
	file: unknown,
	line: unknown,
	quote: unknown,
): QuoteResult {
	if (
		typeof file !== "string" ||
		typeof quote !== "string" ||
		typeof line !== "number"
	)
		return { ok: false, reason: "missing file, line or quote" };
	const src = lines.get(file);
	if (!src)
		return {
			ok: false,
			reason: `file not in the project: ${file.slice(0, 120)}`,
		};
	if (!Number.isInteger(line) || line < 1 || line > src.length)
		return { ok: false, reason: `line ${line} is outside ${file}` };
	const q = norm(quote);
	if (q.length < MIN_QUOTE)
		return { ok: false, reason: `quote shorter than ${MIN_QUOTE} characters` };
	const first = norm(src[line - 1] ?? "");
	if (!first) return { ok: false, reason: `line ${line} of ${file} is empty` };
	const window = norm(src.slice(line - 1, line - 1 + MAX_SPAN).join("\n"));
	const at = window.indexOf(q);
	// Debe empezar dentro de la línea citada (no en las siguientes).
	if (at >= 0 && at < first.length) return { ok: true };
	const elsewhere = src.findIndex(
		(l, i) =>
			i !== line - 1 &&
			norm(src.slice(i, i + MAX_SPAN).join("\n")).indexOf(q) >= 0 &&
			norm(src.slice(i, i + MAX_SPAN).join("\n")).indexOf(q) < norm(l).length,
	);
	if (elsewhere >= 0)
		return {
			ok: false,
			reason: `quote is on line ${elsewhere + 1}, not ${line}`,
		};
	return { ok: false, reason: "quote not found in the file" };
}
