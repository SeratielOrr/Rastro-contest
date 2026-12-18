import { compare, worldDraw } from "./random.ts";

export const TRAITS = [
	"soberbia",
	"avaricia",
	"lujuria",
	"ira",
	"gula",
	"envidia",
	"pereza",
	"humildad",
	"generosidad",
	"castidad",
	"paciencia",
	"templanza",
	"caridad",
	"diligencia",
] as const;
type Trait = (typeof TRAITS)[number];
export type Traits = Record<Trait, number>;

// Separar el reparto de los sorteos permite comprobar pesos iguales y extremos.
export function allocateBudget(
	budget: number,
	weight: (trait: Trait) => number,
	tie: (trait: Trait) => number,
): Traits {
	if (!Number.isSafeInteger(budget) || budget < 140 || budget > 1400)
		throw new RangeError("El presupuesto debe ser entero entre 140 y 1400");
	const base = budget === 1400 ? 100 : 10;
	const points = Object.fromEntries(TRAITS.map((t) => [t, base])) as Traits;
	if (budget === 140 || budget === 1400) return points;

	let left = budget - 140;
	let active = TRAITS.map((trait) => ({ trait, weight: weight(trait) }));
	if (active.some((w) => !Number.isFinite(w.weight) || w.weight <= 0))
		throw new RangeError("Los pesos deben ser positivos y finitos");

	while (left > 0) {
		const total = active.reduce((sum, t) => sum + t.weight, 0);
		if (!Number.isFinite(total) || total === 0)
			throw new RangeError("Suma de pesos inválida");
		const shares = active.map((t) => ({
			...t,
			quota: left * (t.weight / total),
		}));
		const full = shares.filter((t) => t.quota >= 90);
		if (full.length > 0) {
			for (const t of full) points[t.trait] = 100;
			left -= 90 * full.length;
			active = shares.filter((t) => t.quota < 90);
			continue;
		}

		// Aplicar el piso una sola vez, después de redistribuir las saturaciones.
		for (const t of shares) {
			const whole = Math.floor(t.quota);
			points[t.trait] += whole;
			left -= whole;
			t.quota -= whole;
		}
		shares.sort(
			(a, b) =>
				b.quota - a.quota ||
				tie(a.trait) - tie(b.trait) ||
				compare(a.trait, b.trait),
		);
		for (const t of shares.slice(0, left)) points[t.trait]++;
		break;
	}
	return points;
}

export function generateTraits(
	seed: number,
	id: string,
	budget: number,
): Traits {
	return allocateBudget(
		budget,
		(trait) => -Math.log(worldDraw(seed, id, `traits.${trait}`)),
		(trait) => worldDraw(seed, id, `tie.${trait}`),
	);
}
