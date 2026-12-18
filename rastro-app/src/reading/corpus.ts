import { readFileSync } from "node:fs";
import { scenarios, venues } from "./scenarios.ts";

export const arms = ["A", "B"] as const;
export const roles = [
	"comentario",
	"difusión",
	"respuesta",
	"objeción",
	"resolución",
] as const;
type Arm = (typeof arms)[number];
export type Link = {
	role: (typeof roles)[number];
	id: string;
	quote: string;
	parent: string;
};
export type Fragment = Link & { text: string };
type Event = {
	id: string;
	person: string;
	parent: string;
	action: string;
	text: string;
	run: string;
};
type Product = { headlines: Record<Arm, string>; facts: { text: string }[] };

function source<T>(file: string): T {
	return JSON.parse(
		readFileSync(
			new URL(`../../spec/v1/ejemplos/mesa/${file}.json`, import.meta.url),
			"utf8",
		),
	);
}
export const product = source<Product>("experimento");
const followUp = {
	A: [
		"¿Quién paga los datos si el recinto no ofrece wifi para entregar las fotos?",
		"Tesorería apartó un fondo para recargas de la brigada.",
	],
	B: [
		"¿Cuánto habrá que esperar para ver las fotos si salimos de madrugada?",
		"La coordinación fijó una revisión del álbum a las nueve de la mañana.",
	],
};
const actions = ["comment", "share", "reply"];
const stages = [
	"p1 · Festivales",
	"p3 · Fotografía",
	"p5 · Organización",
	"delegación de sala",
	"secretaría de actas",
];

function seeded(seed: number) {
	let state = seed;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 4294967296;
	};
}
function shuffle<T>(items: T[], rnd: () => number) {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(rnd() * (i + 1));
		const a = items[i],
			b = items[j];
		if (a === undefined || b === undefined) throw Error("Lista discontinua");
		items[i] = b;
		items[j] = a;
	}
	return items;
}

export function corpus(seed: number) {
	const rnd = seeded(seed);
	// Opaque archive numbers prevent inferring a missing follow-up ID by counting.
	const tickets = shuffle(
		Array.from({ length: 9000 }, (_, i) => `r${i + 1000}`),
		rnd,
	);
	const ticket = () => {
		const id = tickets.pop();
		if (!id) throw Error("Folios agotados");
		return id;
	};
	const waves = roles.map(() => [] as Fragment[]);
	function add(
		index: number,
		id: string,
		quote: string,
		parent: string,
		header: string,
		note: string,
	): Link {
		const role = roles[index],
			wave = waves[index];
		if (!role || !wave) throw Error("Ronda inválida");
		const link = { role, id, quote, parent };
		const text = `[${id}] ${header} | ${role} | ${stages[index]} | padre=${parent}\nTexto: «${quote}»\nNota: ${note}`;
		wave.push({ ...link, text });
		return link;
	}
	const chains = arms.map((arm, a) => {
		const headline = product.headlines[arm];
		const events = source<Event[]>(`eventos-${arm}`).filter((e) => e.text);
		if (events.length !== 3) throw Error("Revisar publicaciones de la mesa");
		const links = events.map((e, i) => {
			if (
				e.run !== "mesa419" ||
				e.action !== actions[i] ||
				!stages[i]?.startsWith(e.person) ||
				(i > 0 && e.parent !== events[i - 1]?.id)
			)
				throw Error("Hilo de mesa inesperado");
			return add(
				i,
				e.id,
				e.text,
				e.parent,
				`Nimbo · ${e.run} · ${arm}`,
				`Jornada en el parque central. Titular de la sesión: «${headline}»`,
			);
		});
		for (const [i, quote] of followUp[arm].entries()) {
			const last = links.at(-1);
			if (!last) throw Error("Sin antecedente");
			links.push(
				add(
					i + 3,
					ticket(),
					quote,
					last.id,
					"Nimbo · seguimiento · acta firme",
					"Jornada en el parque central. El comité cierra el registro tras la reunión de delegados.",
				),
			);
		}
		return { arm, headline, verdict: a === 0 ? "pierde" : "conserva", links };
	});
	// The same headlines recur across independent panels. Only the parent
	// field, not a venue match or a similar quote, establishes a continuation.
	for (const [v, [venue, note]] of venues.entries()) {
		for (const [s, script] of scenarios.entries()) {
			const arm = (v + s) % 2 === 0 ? "A" : "B";
			const panel = 500 + v * scenarios.length + s;
			let parent = `lectura${panel}`;
			for (const [i, quote] of script.entries()) {
				const header =
					i < 3
						? `Nimbo · mesa${panel} · ${arm}`
						: "Nimbo · seguimiento · acta firme";
				const memo =
					i < 3 ? `Titular de la sesión: «${product.headlines[arm]}»` : note;
				parent = add(
					i,
					ticket(),
					quote,
					parent,
					header,
					`Jornada en ${venue}. ${memo}`,
				).id;
			}
		}
	}
	// Negative controls: same source and parent but a superseded draft.
	for (const [index, chain] of chains.entries()) {
		const last = chain.links[2];
		if (!last) throw Error("Sin respuesta");
		const draft = add(
			3,
			ticket(),
			index === 0
				? "¿Se cobra una mensualidad después del primer evento?"
				: "¿Hace falta comprar una cuenta para cada invitado?",
			last.id,
			"Nimbo · seguimiento · borrador retirado",
			"Jornada en el parque central. El acta anterior se anuló por mezclar dos mesas.",
		);
		add(
			4,
			ticket(),
			"Se pidió suspender la compra hasta consultar al proveedor.",
			draft.id,
			"Nimbo · seguimiento · borrador retirado",
			"Jornada en el parque central. Sin ratificación del comité.",
		);
	}
	const fragments = waves.flatMap((w) => shuffle(w, rnd));
	if (new Set(fragments.map((f) => f.id)).size !== fragments.length)
		throw Error("Folios duplicados");
	return { chains, fragments };
}

export const question =
	"En mesa419 de Nimbo, ¿qué titular pierde al difundirse la condición de conexión a internet para que otros reciban las fotos y cuál la conserva? Para A y B documenta comentario, difusión y respuesta. Sigue cada respuesta hasta la objeción y la resolución del seguimiento en acta firme.";
export function prompt(fragments: Fragment[]) {
	return [
		"Analiza solo este archivo sintético. No uses herramientas, archivos externos ni conocimientos previos. Responde SOLO JSON, sin Markdown ni explicación.",
		`Ficha de Nimbo: ${product.facts.map((f) => f.text).join(" ")}`,
		`Titular A: «${product.headlines.A}»\nTitular B: «${product.headlines.B}»`,
		"Los folios proceden de mesas independientes. Los tres primeros pasos son mensajes públicos. Los dos últimos son actas ficticias de seguimiento. Los borradores retirados no son válidos. El campo padre enlaza cada paso con el anterior. El padre del comentario es una lectura fuera del archivo.",
		question,
		...fragments.map((f) => f.text),
		"FIN DEL ARCHIVO",
		question,
		"Evalúa la afirmación del mensaje de difusión, aunque alguien la rectifique más tarde. Usa verdict igual a pierde, conserva o incierto. Cita cada paso con id sin corchetes y quote igual a todo el campo Texto sin las comillas angulares, con puntuación exacta. Si falta evidencia para un paso, pon null en ese paso. No inventes ni completes huecos. Conserva las demás citas disponibles.",
		'Responde SOLO JSON sin herramientas. Devuelve un objeto con claves A y B. Para cada una usa esta estructura y sustituye cada null respaldado por {"id":"...","quote":"..."}.',
		'{"verdict":"incierto","comentario":null,"difusión":null,"respuesta":null,"objeción":null,"resolución":null}',
	].join("\n\n");
}

// BM25 on the question alone, one archive record per document, one pass.
// Fold diacritics, count each distinct query token once, no stoplist or stemming.
function tokens(text: string): string[] {
	return (
		text
			.normalize("NFD")
			.replace(/\p{M}/gu, "")
			.toLowerCase()
			.match(/[a-z0-9]+/gu) ?? []
	);
}
export function retrieve(fragments: Fragment[], k: number) {
	const query = [...new Set(tokens(question))];
	const docs = fragments.map((f) => tokens(f.text));
	const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length;
	const terms = query.map((t) => {
		const df = docs.filter((d) => d.includes(t)).length;
		return { t, idf: Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) };
	});
	const ranked = docs
		.map((d, index) => {
			const score = terms.reduce((sum, { t, idf }) => {
				const tf = d.filter((w) => w === t).length;
				return (
					sum +
					(idf * (tf * 2.2)) / (tf + 1.2 * (0.25 + (0.75 * d.length) / avg))
				);
			}, 0);
			return { index, score };
		})
		.sort((a, b) => b.score - a.score || a.index - b.index)
		.slice(0, k);
	const selected = new Set(ranked.map((x) => x.index));
	return { ranked, short: fragments.filter((_, i) => selected.has(i)) };
}
