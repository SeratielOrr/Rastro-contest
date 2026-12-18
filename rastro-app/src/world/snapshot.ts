import type { Person } from "./person.ts";
import { compare, sha256 } from "./random.ts";

export interface Group {
	id: string;
	name: string;
	topics: string[];
	primary_count: number;
	bridges: string[];
}
export interface Edge {
	src: string;
	dst: string;
	weight: number;
}
export interface WorldData {
	version: string;
	seed: number;
	people: Person[];
	groups: Group[];
	edges: Edge[];
	direct: string[];
	reducedDegree: string[];
}

type Frozen<T> = { readonly [K in keyof T]: Frozen<T[K]> };
export type WorldSnapshot = Frozen<WorldData & { hash: string }>;
export type World = WorldData & {
	readonly arm: "A" | "B";
	// Huella de partida. No representa el estado mutable de rondas posteriores.
	readonly hash: string;
};

// Solo la serialización para huellas redondea los números.
export function canonicalJSON(value: unknown): string {
	return JSON.stringify(value, (_key, item: unknown) => {
		if (typeof item === "number") {
			if (!Number.isFinite(item))
				throw new Error("Número no finito en la instantánea");
			return Number(item.toFixed(6));
		}
		if (typeof item === "string") return item.replace(/\r\n?/g, "\n");
		if (item && typeof item === "object" && !Array.isArray(item))
			return Object.fromEntries(
				Object.entries(item).sort(([a], [b]) => compare(a, b)),
			);
		return item;
	});
}

export function hashWorld(world: Frozen<WorldData>): string {
	const { version, seed, people, groups, edges, direct, reducedDegree } = world;
	return sha256(
		canonicalJSON({
			version,
			seed,
			people,
			groups,
			edges,
			direct,
			reducedDegree,
		}),
	);
}

function freeze<T extends object>(value: T): Frozen<T> {
	for (const child of Object.values(value)) {
		if (child && typeof child === "object") freeze(child);
	}
	return Object.freeze(value);
}

export function seal(data: WorldData): WorldSnapshot {
	return freeze({ ...data, hash: hashWorld(data) });
}

export function cloneWorlds(snapshot: WorldSnapshot): { A: World; B: World } {
	if (snapshot.hash !== hashWorld(snapshot))
		throw new Error("La huella de la instantánea no coincide");
	// structuredClone crea objetos mutables nuevos, incluso en las memorias anidadas.
	const copy = (arm: World["arm"]): World =>
		({ ...structuredClone(snapshot), arm }) as World;
	return { A: copy("A"), B: copy("B") };
}
