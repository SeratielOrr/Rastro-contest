import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const encode = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
type Arm = "A" | "B";
const quota = 12;

function parse(text: string) {
	const blocks = text.replace(/\r\n/g, "\n").split("\n\n");
	const question = blocks[3];
	if (!question || blocks[10] !== "FIN DEL REGISTRO" || question !== blocks[11])
		throw Error("Estructura de auditoría inesperada");
	function world(arm: Arm, block: number) {
		const lines = blocks[block]?.split("\n");
		if (
			!lines?.[0]?.startsWith(`MUNDO ${arm}. Titular `) ||
			!lines[2]?.startsWith("id | hilo |")
		)
			throw Error("Cabecera de mundo inválida");
		const header = lines.slice(0, 3);
		const rows = lines
			.slice(3)
			.filter(Boolean)
			.map((line, index) => {
				const [
					id,
					thread,
					prior,
					round,
					person,
					community,
					action,
					deliveries,
					...rest
				] = line.split(" | ");
				const quote: unknown = JSON.parse(rest.join(" | "));
				if (
					!id ||
					!thread ||
					!prior ||
					!person ||
					!community ||
					!action ||
					typeof quote !== "string" ||
					!Number.isInteger(Number(round)) ||
					!Number.isInteger(Number(deliveries))
				)
					throw Error("Publicación inválida");
				return {
					arm,
					id,
					thread,
					parent: prior === "-" ? null : prior,
					round: Number(round),
					person,
					community,
					action,
					deliveries: Number(deliveries),
					quote,
					index,
					line,
				};
			});
		const ids = new Map(rows.map((r) => [r.id, r]));
		if (ids.size !== rows.length) throw Error("ID de publicación repetido");
		for (const r of rows) {
			if (r.parent === null) continue;
			const p = ids.get(r.parent);
			if (!p || p.thread !== r.thread || p.round >= r.round)
				throw Error("Padre público inválido");
		}
		return { header, rows };
	}
	return { blocks, question, A: world("A", 8), B: world("B", 9) };
}
type Row = ReturnType<typeof parse>["A"]["rows"][number];
const tokens = (text: string): string[] =>
	text
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.match(/[a-z0-9]+/g) ?? [];

function bm25(rows: Row[], question: string) {
	const docs = rows.map((r) => tokens(r.quote));
	const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
	const terms = [...new Set(tokens(question))].map((t) => {
		const df = docs.filter((doc) => doc.includes(t)).length;
		return { t, idf: Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) };
	});
	return new Map(
		rows.map((row, i) => {
			const doc = docs[i] ?? [];
			const score = terms.reduce((sum, { t, idf }) => {
				const tf = doc.filter((w) => w === t).length;
				return (
					sum +
					(idf * (tf * 2.2)) / (tf + 1.2 * (0.25 + (0.75 * doc.length) / avg))
				);
			}, 0);
			return [row, score];
		}),
	);
}

function select(rows: Row[], scores: Map<Row, number>) {
	const ranked = [...rows].sort(
		(a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0) || a.index - b.index,
	);
	const neighbors = new Map(rows.map((r) => [r.id, new Set<string>()]));
	for (const row of rows)
		if (row.parent) {
			neighbors.get(row.id)?.add(row.parent);
			neighbors.get(row.parent)?.add(row.id);
		}
	const kept = new Set<string>();
	for (const seed of ranked) {
		if (kept.size === quota) break;
		if (kept.has(seed.id) || !neighbors.get(seed.id)?.size) continue;
		let layer = [seed];
		while (layer.length && kept.size < quota) {
			const next = new Set<string>();
			for (const row of layer) {
				if (kept.size === quota) break;
				kept.add(row.id);
				for (const id of neighbors.get(row.id) ?? []) next.add(id);
			}
			layer = ranked.filter((r) => next.has(r.id) && !kept.has(r.id));
		}
	}
	for (const row of ranked) {
		if (kept.size === quota) break;
		kept.add(row.id);
	}
	return rows.filter((r) => kept.has(r.id));
}

export function openRetrieval(source: string) {
	const audit = parse(source);
	const scores = bm25([...audit.A.rows, ...audit.B.rows], audit.question);
	const A = select(audit.A.rows, scores),
		B = select(audit.B.rows, scores);
	const blocks = [...audit.blocks];
	const all = "Se muestran todas las publicaciones, agrupadas por hilo.";
	if (!blocks[2]?.includes(all)) throw Error("Falta descripción de cobertura");
	blocks[2] = blocks[2].replace(
		all,
		`Se muestra una selección parcial de publicaciones agrupadas por hilo (${A.length} de A y ${B.length} de B). Los totales de cada mundo corresponden al registro completo. Si la selección no permite documentar una pareja completa, devuelve ambas listas vacías. No concluyas que falta en el registro completo.`,
	);
	blocks[8] = [...audit.A.header, ...A.map((r) => r.line)].join("\n");
	blocks[9] = [...audit.B.header, ...B.map((r) => r.line)].join("\n");
	const text = blocks.join("\n\n");
	const info = (rows: Row[], total: number) => ({
		available: rows.length,
		total,
		ids: rows.map((r) => r.id),
	});
	const meta = {
		version: "nimbo-retrieval-1",
		question: audit.question,
		method: [
			"BM25 global sobre el texto de cada publicación de ambos mundos, con la pregunta literal una vez por término distinto, sin acentos ni distinción de mayúsculas. k1=1.2, b=0.75. Sin eliminación de palabras frecuentes ni lematización.",
			"Máximo 12 por mundo. Se priorizan hilos con enlaces públicos. Se parte de la publicación de mayor BM25 aún sin seleccionar y se añaden padres e hijos por distancia hasta agotar su componente o el cupo. Si quedan plazas se repite y al final se completa con mensajes aislados.",
			"Cada capa se ordena por BM25 descendente con desempate por posición original. Presentación en orden de archivo. Sin filtros por acción, autor, barrio o ronda. Sin consultar respuestas.",
		],
		sourceSha256: hash(source),
		promptSha256: hash(text),
		chars: text.length,
		bytes: Buffer.byteLength(text),
		A: info(A, audit.A.rows.length),
		B: info(B, audit.B.rows.length),
	};
	return { text, meta, A, B };
}

export function prepareOpen(dir: string) {
	const { text, meta } = openRetrieval(
		readFileSync(join(dir, "audit.txt"), "utf8"),
	);
	writeFileSync(join(dir, "retrieval.txt"), text, { flag: "wx" });
	writeFileSync(join(dir, "retrieval-meta.json"), encode(meta), { flag: "wx" });
	return meta;
}

type Worlds = Record<Arm, Row[]>;
type Index = Map<string, Row>;
const lookup = (rows: Row[]) => new Map(rows.map((r) => [r.id, r]));
function path(end: Row, index: Index) {
	const rows = [end];
	let current = end;
	while (current.parent) {
		const prior = index.get(current.parent);
		if (
			!prior ||
			prior.thread !== current.thread ||
			prior.round >= current.round
		)
			return [];
		rows.push(prior);
		current = prior;
	}
	return rows.reverse();
}
function crossing(end: Row, index: Index) {
	const parent = end.parent ? index.get(end.parent) : undefined;
	return (
		!!parent &&
		parent.community !== end.community &&
		["ask", "criticize"].includes(end.action)
	);
}
const matched = (a: Row, b: Row) =>
	a.person === b.person && a.round === b.round;
const object = (x: unknown): x is Record<string, unknown> =>
	!!x && typeof x === "object" && !Array.isArray(x);

// La respuesta larga no es la clave. Cada subconjunto se verifica sobre sus
// propias rutas completas, incluso si el modelo eligió otra pareja.
export function verifyOpen(worlds: Worlds, raw: string) {
	const index = { A: lookup(worlds.A), B: lookup(worlds.B) };
	const eligible = (arm: Arm) =>
		worlds[arm].filter(
			(end) => crossing(end, index[arm]) && path(end, index[arm]).length,
		);
	const candidates = eligible("B");
	const eligiblePairs = eligible("A").reduce(
		(n, a) => n + candidates.filter((b) => matched(a, b)).length,
		0,
	);
	const errors: string[] = [];
	let data: Record<string, unknown> = {};
	try {
		const parsed: unknown = JSON.parse(raw);
		if (object(parsed)) data = parsed;
		else errors.push("Se requiere un objeto");
	} catch {
		errors.push("JSON inválido");
	}
	const analysis: Record<string, string> = {};
	for (const field of ["lectura", "alternativa", "prueba", "limite"]) {
		const value = data[field];
		if (typeof value !== "string" || !value.trim())
			errors.push(`Falta ${field}`);
		else analysis[field] = value;
	}
	function check(arm: Arm) {
		const list = data[arm];
		if (!Array.isArray(list)) errors.push(`Falta lista ${arm}`);
		const items: unknown[] = Array.isArray(list) ? list : [];
		const links = items.map((item, i) => {
			const id = object(item) && typeof item.id === "string" ? item.id : null;
			const quote =
				object(item) && typeof item.quote === "string" ? item.quote : null;
			const row = id ? index[arm].get(id) : undefined;
			const exact = !!row && row.quote === quote;
			if (!row)
				errors.push(`${arm} paso ${i + 1}: ID no mostrado en este mundo`);
			else if (!exact) errors.push(`${arm} paso ${i + 1}: cita distinta`);
			return { arm, id, quote, available: !!row, exact };
		});
		const id = links.at(-1)?.id;
		const end = id ? index[arm].get(id) : undefined;
		const route = end ? path(end, index[arm]) : [];
		const linked =
			!!links.length &&
			route.length === links.length &&
			route.every((row, i) => row.id === links[i]?.id);
		const crossed = !!end && crossing(end, index[arm]);
		if (links.length && !linked)
			errors.push(`${arm}: falta la ruta completa en orden desde la raíz`);
		if (links.length && !crossed)
			errors.push(`${arm}: falta pregunta o crítica final desde otro barrio`);
		return {
			end,
			links,
			complete: linked && crossed && links.every((l) => l.exact),
		};
	}
	const A = check("A"),
		B = check("B");
	const links = [...A.links, ...B.links];
	const abstained =
		Array.isArray(data.A) && Array.isArray(data.B) && !links.length;
	const same = !!A.end && !!B.end && matched(A.end, B.end);
	if (abstained && eligiblePairs)
		errors.push("Hay una pareja disponible que no se citó");
	if (!abstained && !same)
		errors.push("Se requieren dos finales con el mismo autor y ronda");
	const verifiedPair = same && A.complete && B.complete;
	const valid = errors.length === 0;
	const exact = links.filter((l) => l.exact).length;
	return {
		responseSha256: hash(raw),
		eligiblePairs,
		abstained,
		verifiedPair,
		valid,
		errors,
		outcome: valid
			? verifiedPair
				? "verified_pair"
				: "supported_abstention"
			: abstained && eligiblePairs
				? "missed_pair"
				: "invalid_response",
		available: links.filter((l) => l.available).length,
		exact,
		total: links.length,
		accuracy: links.length ? exact / links.length : null,
		links,
		analysis,
	};
}

export function scoreOpen(dir: string) {
	const read = (name: string) => readFileSync(join(dir, name), "utf8");
	const source = read("audit.txt");
	const control = openRetrieval(source);
	if (
		read("retrieval.txt") !== control.text ||
		read("retrieval-meta.json") !== encode(control.meta)
	)
		throw Error("El control no coincide con la selección reproducida");
	const full = parse(source);
	const reference = verifyOpen(
		{ A: full.A.rows, B: full.B.rows },
		read("audit-response.txt"),
	);
	const retrieval = verifyOpen(control, read("retrieval-response.txt"));
	const present = { A: lookup(control.A), B: lookup(control.B) };
	const ids = reference.links.map(({ arm, id }) => ({
		arm,
		id,
		available: !!id && present[arm].has(id),
	}));
	const result = {
		version: control.meta.version,
		sourceSha256: control.meta.sourceSha256,
		promptSha256: control.meta.promptSha256,
		referenceCoverage: {
			verifiedReference: reference.verifiedPair,
			available: ids.filter((x) => x.available).length,
			total: ids.length,
			ids,
		},
		reference,
		retrieval,
		limitations: [
			"La cobertura de referencia cuenta IDs del mismo mundo de la respuesta larga. Una pareja alternativa completa también se acredita.",
			"Se verifica cada cita contra las publicaciones mostradas, el camino desde la raíz, la acción y el cruce final, la identidad y la ronda. Una abstención válida no acredita una pareja ni suma citas.",
			"Los campos interpretativos se comprueban solo por presencia. Un caso sintético y un método de recuperación no demuestran una ventaja general de contexto, comprensión ni causalidad.",
			"Los hashes identifican archivos locales. No demuestran qué recibió un proveedor.",
		],
	};
	writeFileSync(join(dir, "retrieval-result.json"), encode(result));
	return result;
}

if (import.meta.main) {
	const [op, dir] = process.argv.slice(2);
	if (!dir || (op !== "prepare" && op !== "score"))
		throw Error("Uso: node src/benchmark/open.ts prepare|score <directorio>");
	console.log(encode(op === "prepare" ? prepareOpen(dir) : scoreOpen(dir)));
}
