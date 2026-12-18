import { readFileSync } from "node:fs";
import { worldDraw } from "../world/random.ts";

export const placeIds = [
	"cdmx",
	"ciudad_grande",
	"ciudad_chica",
	"rural",
] as const;
export type PlaceId = (typeof placeIds)[number];
export type PlaceMix = Record<PlaceId, number>;

type Ages = { hasta: number; p_usa: number; horas_dia: number }[];
type Deciles = {
	ingreso_corriente_mes: number[];
	ingreso_monetario_mes: number[];
	gasto_monetario_mes: number[];
};
type Couple = {
	p: number;
	aporte_ella: number;
	horas_pagadas_ella: number;
	horas_pagadas_el: number;
	horas_no_pagadas_ella: number;
	horas_no_pagadas_el: number;
};
export type CoupleCategory = "los_dos" | "solo_el" | "solo_ella" | "ninguno";
type CareCover = Record<
	"I-III" | "IV-VII" | "VIII-X",
	{ otro_adulto: number; pagado: number; nadie: number }
>;
type PlacesFile = {
	formato: string;
	precios: { factor: number };
	nombres: Record<PlaceId, string>;
	mezcla_pais: PlaceMix;
	deciles_nacionales: Deciles;
	parejas_con_menores_por_decil_nacional: Record<CoupleCategory, number>[];
	trabajo_domestico_pagado_por_decil: { p: number; gasto_mes: number }[];
	por_lugar: Record<
		PlaceId,
		{
			deciles: Deciles;
			internet_por_edad: Ages;
			edad: { tramos: [number, number][]; p: number[]; p_mujer: number[] };
			parejas: { todas: Record<CoupleCategory, Couple> };
			quien_cuida_si_los_dos_trabajan: CareCover;
		}
	>;
};

// ENIGH 2024: el ingreso es del hogar; un hogar tiene en promedio 2.2
// perceptores. El ingreso de un Min es el del hogar entre esa cifra.
export const EARNERS_PER_HOME = 2.2;

let cache: PlacesFile | undefined;
export function placesData(): PlacesFile {
	if (cache) return cache;
	const data = JSON.parse(
		readFileSync(new URL("./mx-2024-lugares.json", import.meta.url), "utf8"),
	) as PlacesFile;
	if (data.formato !== "mx-lugares-1")
		throw new Error("Formato de lugares desconocido");
	cache = data;
	return data;
}

export const placeName = (place: PlaceId) => placesData().nombres[place];

// Mezcla del país (fracciones que suman 1) como enteros de porcentaje.
export function countryMix(): PlaceMix {
	const { mezcla_pais } = placesData();
	return Object.fromEntries(
		placeIds.map((id) => [id, mezcla_pais[id] * 100]),
	) as PlaceMix;
}

// Lee `places` de la campana; sin el campo devuelve undefined y nada cambia.
export function campaignPlaces(campaign: object): PlaceMix | undefined {
	const { places } = campaign as { places?: Partial<PlaceMix> };
	if (!places) return undefined;
	return Object.fromEntries(
		placeIds.map((id) => [id, places[id] ?? 0]),
	) as PlaceMix;
}

// Sorteo con clave propia: no mueve ningún otro sorteo del Min.
export function drawPlace(
	seed: number,
	personId: string,
	mix: Partial<PlaceMix>,
): PlaceId {
	const weights = placeIds.map((id) => Math.max(0, mix[id] ?? 0));
	const total = weights.reduce((n, w) => n + w, 0);
	if (!(total > 0)) throw new RangeError("Mezcla de lugares inválida");
	const target = worldDraw(seed, personId, "min.place") * total;
	let acc = 0;
	for (const [i, id] of placeIds.entries()) {
		acc += weights[i] ?? 0;
		if (target < acc) return id;
	}
	return [...placeIds].reverse().find((id) => (mix[id] ?? 0) > 0) ?? "cdmx";
}

// u en [0,1) → decil dentro del lugar (cada decil pesa 10 %).
// Devuelve el ingreso MENSUAL DEL HOGAR a pesos de hoy y el margen del decil:
// (ingreso monetario − gasto monetario) / ingreso corriente. Puede ser negativo.
export function placeIncome(place: PlaceId, u: number) {
	const { precios, por_lugar } = placesData();
	const { deciles } = por_lugar[place];
	const decile = Math.min(9, Math.max(0, Math.floor(u * 10)));
	const current = deciles.ingreso_corriente_mes[decile] ?? 0;
	const money = deciles.ingreso_monetario_mes[decile] ?? 0;
	const spent = deciles.gasto_monetario_mes[decile] ?? 0;
	return {
		decile,
		householdMXN: current * precios.factor,
		margin: current > 0 ? (money - spent) / current : 0,
	};
}

// Ingreso por perceptor de un hogar típico del país (mediana aproximada:
// promedio de los deciles V y VI nacionales). Referencia de la categoría de riqueza.
export function nationalReferenceMXN() {
	const { precios, deciles_nacionales } = placesData();
	const d = deciles_nacionales.ingreso_corriente_mes;
	return (((d[4] ?? 0) + (d[5] ?? 0)) / 2 / EARNERS_PER_HOME) * precios.factor;
}

export function placeOnline(place: PlaceId, age: number, u: number) {
	const rows = placesData().por_lugar[place].internet_por_edad;
	const row = rows.find((r) => age <= r.hasta) ?? rows[rows.length - 1];
	if (!row) throw new Error("Sin datos de internet");
	const online = u < row.p_usa;
	return { online, hoursOnline: online ? row.horas_dia : 0 };
}
