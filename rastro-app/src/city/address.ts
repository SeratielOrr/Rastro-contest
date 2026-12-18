import { compare } from "../world/random.ts";

// Esquema provisional (C01). Valores del plan pendientes de aprobación de Alan.
export const SCHEME = Object.freeze({
	version: "domicilios-1",
	homesPerBuilding: 10,
	buildingsPerBlock: 10,
	blocksPerBarrio: 10,
	barrios: 10,
	// Cuadrícula de 4 × 3 en cada nivel. Las dos celdas sobrantes son plaza y parque.
	cols: 4,
	rows: 3,
	street: 1,
	avenue: 2,
	// Aperturas por población. Parámetros de prueba, no decisiones.
	parkMax: 100,
	colonyMax: 500,
});
export type Scheme = typeof SCHEME;

export const capacity = (s: Scheme = SCHEME) =>
	s.homesPerBuilding * s.buildingsPerBlock * s.blocksPerBarrio * s.barrios;

export interface Address {
	slot: number;
	barrio: number;
	manzana: number;
	edificio: number;
	vivienda: number;
	// Edificio global (0..999) y manzana global (0..99).
	building: number;
	block: number;
	// Coordenada de baldosa del edificio en el plano de la ciudad.
	x: number;
	y: number;
}

function cell(i: number, s: Scheme) {
	return [i % s.cols, Math.floor(i / s.cols)] as const;
}

export function addressOf(slot: number, s: Scheme = SCHEME): Address {
	if (!Number.isInteger(slot) || slot < 0 || slot >= capacity(s))
		throw new RangeError("Plaza fuera del esquema");
	const vivienda = slot % s.homesPerBuilding;
	const building = Math.floor(slot / s.homesPerBuilding);
	const edificio = building % s.buildingsPerBlock;
	const block = Math.floor(building / s.buildingsPerBlock);
	const manzana = block % s.blocksPerBarrio;
	const barrio = Math.floor(block / s.blocksPerBarrio);
	const blockW = s.cols + s.street,
		blockH = s.rows + s.street;
	const barrioW = s.cols * blockW + s.avenue,
		barrioH = s.rows * blockH + s.avenue;
	const [bx, by] = cell(barrio, s),
		[mx, my] = cell(manzana, s),
		[ex, ey] = cell(edificio, s);
	return {
		slot,
		barrio,
		manzana,
		edificio,
		vivienda,
		building,
		block,
		x: bx * barrioW + mx * blockW + ex,
		y: by * barrioH + my * blockH + ey,
	};
}

export const addressCode = (a: Address) =>
	`B${a.barrio + 1}-M${a.manzana + 1}-E${a.edificio + 1}-V${a.vivienda + 1}`;

export interface Resident {
	id: string;
	home: string;
}

// Orden estable: segmentos en el orden configurado y, dentro de cada uno, ID.
// Un segmento sin miembros no ocupa plazas. Las fronteras entre segmentos
// pueden caer dentro de un edificio. La vivienda no depende del día, la
// variante ni la cámara.
export function assignHomes(
	people: readonly Resident[],
	order: readonly string[],
	s: Scheme = SCHEME,
) {
	if (people.length > capacity(s))
		throw new RangeError("La población supera la capacidad del esquema");
	const rank = new Map(order.map((id, i) => [id, i]));
	const ids = new Set<string>();
	for (const p of people) {
		if (ids.has(p.id)) throw new Error(`Min duplicado ${p.id}`);
		ids.add(p.id);
		if (!rank.has(p.home)) throw new Error(`Segmento desconocido ${p.home}`);
	}
	const sorted = [...people].sort(
		(a, b) =>
			(rank.get(a.home) ?? 0) - (rank.get(b.home) ?? 0) || compare(a.id, b.id),
	);
	const slots = new Map<string, number>();
	for (const [i, p] of sorted.entries()) slots.set(p.id, i);
	return { order: sorted.map((p) => p.id), slots };
}
