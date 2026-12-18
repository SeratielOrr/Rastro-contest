import { parseArgs } from "node:util";
import {
	prompt,
	question,
	retrieve,
	type Fragment,
} from "../reading/corpus.ts";
import { plan } from "../reading/experiment.ts";

const k = 12;
const seed = 419;
type Document = Pick<Fragment, "id" | "parent" | "text">;

// La pregunta, los encabezados y los enlaces son públicos. Ningún otro
// metadato (ni siquiera role o quote) forma parte de la interfaz del selector.
export function expand(
	rows: readonly Document[],
	ranking: readonly { index: number }[],
	query: string,
	limit = k,
) {
	if (!Number.isInteger(limit) || limit < 1) throw Error("Cupo inválido");
	const refs = query.toLowerCase().match(/\b[a-z]+\d+\b/g) ?? [];
	const headers = rows.map(({ text }) =>
		(text.split("|", 1)[0] ?? "").toLowerCase(),
	);
	const order = ranking.map(({ index }) => index);
	const eligible = order.filter(
		(i) => !headers[i]?.includes("borrador retirado"),
	);
	const anchors = order.slice(0, limit).filter((i) => {
		const header = headers[i] ?? "";
		return (
			!header.includes("borrador retirado") &&
			refs.some((ref) => header.split(/\W+/).includes(ref))
		);
	});
	const children = new Map<string, Set<string>>();
	const index = new Map(rows.map((row) => [row.id, row]));
	for (const row of rows) {
		const ids = children.get(row.parent) ?? new Set<string>();
		ids.add(row.id);
		children.set(row.parent, ids);
	}
	const selected = new Set<string>();
	// Se ordena cada capa por el ranking original, sin redondear puntuaciones.
	function take(indices: number[]) {
		const layer: string[] = [];
		for (const i of indices) {
			if (selected.size === limit) break;
			const row = rows[i];
			if (!row || selected.has(row.id)) continue;
			selected.add(row.id);
			layer.push(row.id);
		}
		return layer;
	}
	let layer = take(anchors);
	while (layer.length && selected.size < limit) {
		const next = new Set<string>();
		for (const id of layer) {
			const row = index.get(id);
			if (row) next.add(row.parent);
			for (const child of children.get(id) ?? []) next.add(child);
		}
		layer = take(eligible.filter((i) => next.has(rows[i]?.id ?? "")));
	}
	take(eligible);
	return selected;
}

export function recover(rows: Fragment[]) {
	const { ranked } = retrieve(rows, rows.length);
	const selected = expand(rows, ranked, question);
	return rows.filter((row) => selected.has(row.id));
}

export function coverage() {
	const experiment = plan(k, seed);
	const { full, short } = experiment.inputs;
	const expanded = recover(full.rows);
	// Se consulta la clave únicamente después de cerrar los tres conjuntos.
	const chains = experiment.key.chains.map((c) =>
		c.links.map((link) => link.id),
	);
	const targets = chains.flat();
	function count(rows: Fragment[]) {
		const ids = rows.map((row) => row.id);
		const present = new Set(ids);
		const has = (id: string) => present.has(id);
		return {
			fragments: ids.length,
			available: targets.filter(has).length,
			total: targets.length,
			availableChains: chains.filter((chain) => chain.every(has)).length,
			totalChains: chains.length,
			ids,
		};
	}
	return {
		seed,
		k,
		fullPromptSha256: full.info.promptSha256,
		method: [
			"El corpus completo sirve de referencia. BM25 usa la consulta literal original, k1=1.2 y b=0.75.",
			"Entre los primeros 12 de BM25, se parte de los encabezados que contienen un identificador de la pregunta (letras seguidas de cifras).",
			"Se añaden padres e hijos por distancia mínima y se excluyen los borradores retirados según la consigna pública. Se rellena hasta 12 con BM25.",
			"Dentro de cada distancia se prioriza el mayor BM25. Los empates se resuelven por posición original. Las listas finales siguen el orden del archivo.",
		],
		limit:
			"Cada fuente requerida presente suma una unidad. Una cadena exige sus cinco fuentes. Estos recuentos son techos documentales de un caso sintético, sin inferencia ni evaluación de dictámenes.",
		full: count(full.rows),
		bm25: count(short.rows),
		expanded: count(expanded),
	};
}

if (import.meta.main) {
	const { values } = parseArgs({ options: { prompt: { type: "boolean" } } });
	if (values.prompt)
		process.stdout.write(prompt(recover(plan(k, seed).inputs.full.rows)));
	else console.log(JSON.stringify(coverage(), null, 2));
}
