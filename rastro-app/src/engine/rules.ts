import type { Person } from "../world/person.ts";
export { RULES_VERSION } from "../world/random.ts";

// Hipótesis 0.1. La referencia de precio pertenece a Nimbo, no al texto del titular.
export const NIMBO = Object.freeze({
	tags: Object.freeze(["fotos", "eventos"]),
	priceMXN: 79,
	priceReferenceMXN: 200,
	neutral: 0.5,
});

export function clamp(x: number, min = 0, max = 1) {
	if (!Number.isFinite(x)) throw new RangeError("Se esperaba un número finito");
	return Math.max(min, Math.min(max, x));
}

export function bounded(x: number, min = 0, max = 1) {
	if (clamp(x, min, max) !== x) throw new RangeError("Señal fuera de rango");
	return x;
}

function normalized(points: number) {
	if (!Number.isInteger(points)) throw new RangeError("Rasgo no entero");
	return (bounded(points, 10, 100) - 10) / 90;
}

export function derive(person: Person) {
	const x = (key: keyof Person["traits"]) => normalized(person.traits[key]);
	const m = person.modifiers;
	return {
		D: clamp(
			0.4 * x("ira") +
				0.2 * x("soberbia") +
				0.15 * x("envidia") +
				0.25 * (1 - x("templanza")),
		),
		C: clamp(
			0.45 * x("generosidad") + 0.3 * x("caridad") + 0.25 * x("soberbia"),
		),
		P: clamp(
			0.4 * x("diligencia") +
				0.25 * x("paciencia") +
				0.2 * (1 - x("pereza")) +
				0.15 * x("gula"),
		),
		I: clamp(
			0.45 * x("lujuria") +
				0.25 * (1 - x("castidad")) +
				0.3 * (1 - x("templanza")),
		),
		R: clamp(
			0.4 * bounded(m.apertura) +
				0.35 * x("humildad") +
				0.25 * bounded(m.escepticismo),
		),
		K: clamp(
			0.75 * bounded(person.context.price_sensitivity) + 0.25 * x("avaricia"),
		),
	};
}

export function affinity(person: Person, tags: readonly string[] = NIMBO.tags) {
	const interests = person.context.interests;
	if (!interests.length) return 0;
	return (
		interests.filter((interest) => tags.includes(interest)).length /
		interests.length
	);
}

export function availability(person: Pick<Person, "state">) {
	const s = person.state;
	return (
		(bounded(s.energia) +
			bounded(s.tiempo) +
			bounded(s.paciencia_actual) +
			bounded(s.receptividad) +
			bounded(s.animo) +
			(1 - bounded(s.estres))) /
		6
	);
}

export function effort(text: string) {
	if (typeof text !== "string" || !text.trim())
		throw new Error("Falta el texto de la etapa visible");
	return Math.min(1, Array.from(text).length / 160);
}

export function friction(priceMXN: number) {
	if (priceMXN < 0) throw new RangeError("Precio negativo");
	return clamp(priceMXN / NIMBO.priceReferenceMXN);
}

export function sigmoid(logit: number) {
	if (!Number.isFinite(logit)) throw new RangeError("Logit no finito");
	return 1 / (1 + Math.exp(-logit));
}

export type Signals = {
	F: number;
	T: number;
	E: number;
	V: number;
	N: number;
	Q: number;
	L: number;
	S: number;
	curiosity: number;
	pressure: number;
	skepticism: number;
	stress: number;
	stance: number;
} & ReturnType<typeof derive>;

export function attention(s: Signals) {
	return (
		-1.65 +
		1.7 * s.F +
		0.9 * s.T +
		0.8 * s.curiosity +
		0.35 * s.I -
		0.9 * s.E +
		0.35 * s.pressure * s.S
	);
}

export function assessment(s: Signals, firstRead: boolean) {
	const z =
		1.4 * (s.F - 0.5) +
		0.8 * (s.V - 0.5) +
		0.8 * (s.N - 0.5) +
		0.9 * (s.Q - 0.5) -
		0.6 * s.skepticism * (1 - s.Q) -
		s.K * s.L +
		0.6 * s.pressure * s.S;
	const alpha = firstRead ? 1 : 0.2 + 0.6 * s.R;
	return clamp((1 - alpha) * s.stance + alpha * Math.tanh(z), -1, 1);
}

export function crossed(before: number, after: number) {
	return (
		(before >= 0.25 && after <= -0.25) || (before <= -0.25 && after >= 0.25)
	);
}

export function continuation(s: Signals) {
	return -0.55 + s.P + s.T + 0.8 * s.stance - 1.3 * s.E - s.stress;
}

export function intention(s: Signals) {
	return -1.1 + 1.7 * s.stance + s.N - s.K * s.L;
}
