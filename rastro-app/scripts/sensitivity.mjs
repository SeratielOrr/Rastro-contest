import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { openRetrieval, verifyOpen } from "../src/benchmark/open.ts";

const arms = ["A", "B"];
const seed = 419;
const trials = 10;

// Cada permutación empieza siempre con la misma lista original. Los dos
// brazos usan sorteos sucesivos del mismo generador, sin intercambiar filas.
function generator(initial) {
	let state = initial;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 4294967296;
	};
}
export function reorder(text, draw) {
	const blocks = text.split("\n\n");
	for (const i of [8, 9]) {
		const lines = blocks[i].split("\n");
		for (let j = lines.length - 1; j > 3; j--) {
			const k = 3 + Math.floor(draw() * (j - 2));
			[lines[j], lines[k]] = [lines[k], lines[j]];
		}
		blocks[i] = lines.join("\n");
	}
	return blocks.join("\n\n");
}

function documents(source) {
	const blocks = source.split("\n\n");
	function read(i) {
		return blocks[i]
			.split("\n")
			.slice(3)
			.map((line) => {
				const [
					id,
					thread,
					parent,
					round,
					person,
					community,
					action,
					,
					...text
				] = line.split(" | ");
				return {
					id,
					thread,
					parent: parent === "-" ? null : parent,
					round: Number(round),
					person,
					community,
					action,
					quote: JSON.parse(text.join(" | ")),
				};
			});
	}
	return { A: read(8), B: read(9) };
}

function paths(rows) {
	const index = new Map(rows.map((row) => [row.id, row]));
	const result = [];
	for (const end of rows) {
		const prior = index.get(end.parent);
		if (
			!prior ||
			prior.community === end.community ||
			!["ask", "criticize"].includes(end.action)
		)
			continue;
		const ids = [end.id];
		let row = end;
		while (row.parent !== null) {
			const parent = index.get(row.parent);
			if (!parent || parent.thread !== row.thread || parent.round >= row.round)
				break;
			ids.push(parent.id);
			row = parent;
		}
		if (row.parent === null)
			result.push({ person: end.person, round: end.round, ids: ids.reverse() });
	}
	return result;
}

// Se retienen todas las parejas, sin elegir por coincidencia con una respuesta.
export function structural(worlds) {
	const a = paths(worlds.A),
		b = paths(worlds.B);
	const pairs = [];
	for (const left of a) {
		for (const right of b) {
			if (left.person === right.person && left.round === right.round)
				pairs.push({
					person: left.person,
					round: left.round,
					A: left.ids,
					B: right.ids,
				});
		}
	}
	const ids = (arm) => [...new Set(pairs.flatMap((pair) => pair[arm]))];
	return {
		candidates: { A: a.length, B: b.length },
		pairs,
		A: ids("A"),
		B: ids("B"),
	};
}

function select(text) {
	const { meta, A, B } = openRetrieval(text);
	const all = documents(text);
	return {
		sourceSha256: meta.sourceSha256,
		all,
		brief: {
			A: meta.A.ids,
			B: meta.B.ids,
			eligiblePairs: structural({ A, B }).pairs.length,
		},
		structural: structural(all),
	};
}

export function sensitivity(
	root = join(import.meta.dirname, "../evidence/city"),
) {
	const read = (file) => readFileSync(join(root, file), "utf8");
	const source = read("audit.txt");
	const draw = generator(seed);
	const original = select(source);
	const runs = Array.from({ length: trials }, () =>
		select(reorder(source, draw)),
	);
	// La referencia se abre tras calcular las once selecciones.
	const reference = verifyOpen(original.all, read("audit-response.txt"));
	const receipt = JSON.parse(read("audit-receipt.json"));
	assert.equal(receipt.sha256_stdin, original.sourceSha256);
	assert.equal(receipt.sha256_stdout_text, reference.responseSha256);
	assert.ok(reference.verifiedPair && reference.valid);
	assert.equal(reference.eligiblePairs, original.structural.pairs.length);
	const total = reference.links.length;
	function coverage(choice) {
		const available = reference.links.filter(({ arm, id }) =>
			choice[arm].includes(id),
		).length;
		return {
			records: arms.reduce((n, arm) => n + choice[arm].length, 0),
			eligiblePairs: choice.eligiblePairs ?? choice.pairs.length,
			available,
			total,
			complete: available === total,
		};
	}
	const permutations = runs.map((run, i) => ({
		trial: i + 1,
		sourceSha256: run.sourceSha256,
		brief: coverage(run.brief),
		structural: coverage(run.structural),
	}));
	const hits = (key) => permutations.filter((row) => row[key].complete).length;
	return {
		seed,
		sourceSha256: original.sourceSha256,
		records: { A: original.all.A.length, B: original.all.B.length },
		method: [
			"BM25 y vecinos usa openRetrieval sin cambios, hasta doce publicaciones por mundo.",
			"El filtro estructural recorre el registro completo. Busca finales ask o criticize de otro barrio respecto del padre, empareja por autor y ronda entre mundos y devuelve todas las rutas desde la raíz, sin duplicar publicaciones.",
			"Se barajan las filas dentro de A y después de B con Fisher–Yates. Generador de 32 bits con multiplicador 1664525 e incremento 1013904223. Se continúa la secuencia entre ensayos. El orden original se informa aparte.",
			"La cobertura cuenta los IDs del mismo mundo en la respuesta completa verificada. El filtro usa criterios específicos de esta consigna. Diez órdenes del mismo registro no son diez ciudades ni miden la interpretación del modelo.",
		],
		original: {
			brief: { ...original.brief, ...coverage(original.brief) },
			structural: { ...original.structural, ...coverage(original.structural) },
		},
		completeInPermutations: {
			trials,
			brief: hits("brief"),
			structural: hits("structural"),
		},
		permutations,
	};
}

if (import.meta.main) console.log(JSON.stringify(sensitivity(), null, 2));
