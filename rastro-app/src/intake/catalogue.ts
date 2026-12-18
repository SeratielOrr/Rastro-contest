import { readFileSync } from "node:fs";
import { CHANGES, GAPS } from "../report/segments.ts";
import { norm } from "./verify.ts";

// Etiquetas del informe por sector, las mismas que usa la sala del informe.
const LABELS = JSON.parse(
	readFileSync(new URL("../report/labels.json", import.meta.url), "utf8"),
) as { gap: Record<string, string>; change: Record<string, string> };

export interface CatalogueItem {
	id: string;
	label: string;
	why: string;
	origin: "model" | "manual" | "generic";
	evidence: { file: string; line: number; quote: string } | null;
}

// Fijos, iguales para todo proyecto (equivalen a no_lo_necesita / ninguno y ninguno_no / ya_probaria de 1.0).
export const GENERIC_OBJECTIONS: CatalogueItem[] = [
	{
		id: "no-need",
		label: "Does not need it",
		why: "The person does not have the problem this project solves.",
		origin: "generic",
		evidence: null,
	},
	{
		id: "none",
		label: "None",
		why: "The person has no objection.",
		origin: "generic",
		evidence: null,
	},
];
export const GENERIC_CHANGES: CatalogueItem[] = [
	{
		id: "no-change",
		label: "No change would help",
		why: "Nothing in the offer would make the person try it.",
		origin: "generic",
		evidence: null,
	},
	{
		id: "as-is",
		label: "Would try it as it is",
		why: "The person would try it without any change.",
		origin: "generic",
		evidence: null,
	},
];
export const CATALOGUE_MIN = 8;
export const CATALOGUE_MAX = 12;

const STOP = new Set(
	"a an the of to for and or in on at by with no not too is are be it its this that their they them people person user users does do can cannot will would may might lack lacks lacking about from into one show make add more less get".split(
		" ",
	),
);
// Raíz de la etiqueta: primera palabra con contenido, sin plural y recortada a 5 letras.
export function labelStem(label: string) {
	const words = label
		.toLowerCase()
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.split(/[^\p{L}\p{N}]+/u)
		.filter((w) => w && !STOP.has(w));
	const w = (words[0] ?? "").replace(/ies$/u, "y").replace(/(?<!s)s$/u, "");
	return w.slice(0, 5);
}

export interface Duplicate {
	a: string;
	b: string;
	kind: "shared-quote" | "same-stem";
}
// Misma cita: el mismo texto, o uno contiene al otro (en un párrafo único todo está en la línea 1, así que la línea sola no basta).
const sameQuote = (a: string, b: string) => {
	const x = norm(a).toLowerCase(),
		y = norm(b).toLowerCase();
	return (
		x === y ||
		(Math.min(x.length, y.length) >= 20 && (x.includes(y) || y.includes(x)))
	);
};
// Casi duplicados: misma cita o misma raíz de etiqueta.
export function nearDuplicates(items: CatalogueItem[]): Duplicate[] {
	const out: Duplicate[] = [];
	const list = items.filter((i) => i.origin !== "generic");
	for (let i = 0; i < list.length; i++)
		for (let j = i + 1; j < list.length; j++) {
			const x = list[i] as CatalogueItem,
				y = list[j] as CatalogueItem;
			const ex = x.evidence,
				ey = y.evidence;
			if (ex && ey && ex.file === ey.file && sameQuote(ex.quote, ey.quote))
				out.push({ a: x.id, b: y.id, kind: "shared-quote" });
			else if (labelStem(x.label) && labelStem(x.label) === labelStem(y.label))
				out.push({ a: x.id, b: y.id, kind: "same-stem" });
		}
	return out;
}

// Catálogo estándar de una ficha hecha a mano: las mismas objeciones y palancas del
// informe por sector (GAPS/CHANGES), sin cita y marcadas como genéricas. No inventa datos.
export const STANDARD_OBJECTIONS: CatalogueItem[] = [
	...GAPS.map((id) => ({
		id,
		label: LABELS.gap[id] ?? id,
		why: "Standard objection: the same list the sector report uses.",
		origin: "generic" as const,
		evidence: null,
	})),
	{
		id: "ninguno",
		label: LABELS.gap.ninguno ?? "None",
		why: "The person has no objection.",
		origin: "generic",
		evidence: null,
	},
];
export const STANDARD_CHANGES: CatalogueItem[] = [
	...CHANGES.map((id) => ({
		id,
		label: LABELS.change[id] ?? id,
		why: "Standard lever: the same list the sector report uses.",
		origin: "generic" as const,
		evidence: null,
	})),
	{
		id: "ninguno_no",
		label: LABELS.change.ninguno_no ?? "Nothing, still no",
		why: "Nothing in the offer would make the person try it.",
		origin: "generic",
		evidence: null,
	},
	{
		id: "ya_probaria",
		label: LABELS.change.ya_probaria ?? "Would already try it",
		why: "The person would try it without any change.",
		origin: "generic",
		evidence: null,
	},
];
