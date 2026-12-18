import { ranked, worldDraw } from "./random.ts";
import { generateTraits, type Traits } from "./traits.ts";

export interface Person {
	id: string;
	home: string;
	also: string[];
	sampling: "budget";
	budget: number;
	traits: Traits;
	modifiers: {
		curiosidad: number;
		apertura: number;
		escepticismo: number;
		presion_social: number;
	};
	context: {
		interests: string[];
		values: string[];
		need: string;
		expertise: number;
		price_sensitivity: number;
		activity: string;
		aesthetic: string;
		belief: string;
		experience: string;
		generation: string | null;
	};
	state: {
		animo: number;
		energia: number;
		tiempo: number;
		estres: number;
		receptividad: number;
		paciencia_actual: number;
		recent: string;
	};
	memory: {
		seen: string[];
		own: string[];
		contacts: string[];
		stance: number;
		summary: string;
	};
}

// Repertorio de las reglas 0.1. Se usa el mismo para todos los grupos.
const descriptions = {
	need: ["Reunir recuerdos.", "Encontrar una foto.", "Organizar archivos."],
	activity: [
		"Prepara una salida.",
		"Revisa su galería.",
		"Ordena una carpeta.",
	],
	aesthetic: ["simple", "colorida", "sobria"],
	belief: [
		"Prefiere comprobar los detalles.",
		"Valora una explicación breve.",
		"Le sirven ejemplos concretos.",
	],
	experience: [
		"Ha creado un álbum.",
		"Ha enviado fotos por enlace.",
		"Ha archivado imágenes.",
	],
};
const values = [
	"claridad",
	"autonomia",
	"privacidad",
	"simplicidad",
	"colaboracion",
];

export function makePerson(
	seed: number,
	id: string,
	budget: number,
	home: string,
	topics: readonly string[],
	externalTopics: readonly string[],
): Person {
	const u = (field: string, anchor = "profile") =>
		worldDraw(seed, id, field, anchor);
	const describe = (field: keyof typeof descriptions) => {
		const options = descriptions[field];
		const value = options[Math.floor(u(`context.${field}`) * options.length)];
		if (value === undefined) throw new Error(`Repertorio vacío para ${field}`);
		return value;
	};
	const interests = ranked(topics, (topic) =>
		u("context.interests", topic),
	).slice(0, 2);
	if (externalTopics.length && u("context.add_external") < 0.3) {
		const [extra] = ranked(externalTopics, (topic) =>
			u("context.external", topic),
		);
		if (extra !== undefined) interests.push(extra);
	}
	return {
		id,
		home,
		also: [],
		sampling: "budget",
		budget,
		traits: generateTraits(seed, id, budget),
		modifiers: {
			curiosidad: u("modifiers.curiosidad"),
			apertura: u("modifiers.apertura"),
			escepticismo: u("modifiers.escepticismo"),
			presion_social: u("modifiers.presion_social"),
		},
		context: {
			interests,
			values: ranked(values, (value) => u("context.values", value)).slice(0, 2),
			need: describe("need"),
			expertise: u("context.expertise"),
			price_sensitivity: u("context.price_sensitivity"),
			activity: describe("activity"),
			aesthetic: describe("aesthetic"),
			belief: describe("belief"),
			experience: describe("experience"),
			generation: null,
		},
		state: {
			animo: u("state.animo"),
			energia: u("state.energia"),
			tiempo: u("state.tiempo"),
			estres: u("state.estres"),
			receptividad: u("state.receptividad"),
			paciencia_actual: u("state.paciencia_actual"),
			recent: "",
		},
		memory: { seen: [], own: [], contacts: [], stance: 0, summary: "" },
	};
}
