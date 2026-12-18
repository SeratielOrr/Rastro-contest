import { createHash } from "node:crypto";

export const RULES_VERSION = "0.1";
export type DrawKey = readonly [
	seed: number,
	version: string,
	round: number,
	person: string,
	stage: string,
	decision: string,
	anchor: string,
	ordinal: number,
];

export function sha256(text: string): string {
	return createHash("sha256").update(text, "utf8").digest("hex");
}

export function checkSeed(seed: number): void {
	if (!Number.isSafeInteger(seed) || seed < 0 || seed > 2147483647)
		throw new RangeError("Semilla fuera de rango");
}

// La clave es lógica. No contiene el brazo ni la posición de un evento en el registro.
export function drawHash(key: DrawKey): string {
	checkSeed(key[0]);
	if (
		!Number.isSafeInteger(key[2]) ||
		key[2] < 0 ||
		!Number.isSafeInteger(key[7]) ||
		key[7] < 0
	)
		throw new RangeError("Ronda u ordinal inválido");
	return sha256(JSON.stringify(key));
}

export function draw(key: DrawKey): number {
	const k = Number.parseInt(drawHash(key).slice(0, 13), 16);
	return (k + 0.5) / 2 ** 52;
}

export function worldDraw(
	seed: number,
	id: string,
	field: string,
	anchor = "profile",
	ordinal = 0,
): number {
	return draw([seed, RULES_VERSION, 0, id, "world", field, anchor, ordinal]);
}

export function compare(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

// Calcular cada puntuación una vez, incluso si el orden de entrada cambia.
export function ranked(
	items: readonly string[],
	score: (id: string) => number,
): string[] {
	return items
		.map((id) => ({ id, score: score(id) }))
		.sort((a, b) => a.score - b.score || compare(a.id, b.id))
		.map(({ id }) => id);
}
