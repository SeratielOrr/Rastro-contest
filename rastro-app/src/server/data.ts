import {
	loadMesa,
	mesaRun,
	verifyMesa,
	type Bundle,
} from "../contracts/verify.ts";
import { summarize, type Observation } from "../metrics/funnel.ts";
import {
	runPair,
	scenario,
	type Pair,
	type Scenario,
} from "../runs/compare.ts";

const actors = [
	["Teo", "teo"],
	["Ada", "brote"],
	["Lía", "nube"],
	["Nico", "chispa"],
	["Rui", "jefe"],
	["Mara", "luna"],
] as const;

const names =
	"Alba Bruno Cora Diego Eva Fede Gala Hugo Inés Joel Karla Leo Mía Noel Olga Paco Raúl Sara Toño Vale".split(
		" ",
	);
const surnames =
	"Lara Ríos Vega Solís Gil Paz León Cruz Luna Cano Rey Deza Soto Mora Vela Rosas Robles Tapia Ayala Salas".split(
		" ",
	);

export function identify<T extends { id: string }>(profile: T, index: number) {
	const actor = actors[index % actors.length];
	if (!actor) throw new Error("Falta la familia del personaje");
	const [name, sprite] = actor;
	if (/^p[1-6]$/.test(profile.id)) {
		if (profile.id !== `p${index + 1}`)
			throw new Error("Orden inesperado de la mesa");
		return { ...profile, alias: name, sprite };
	}
	const first = names[index % names.length];
	const last =
		surnames[(index + Math.floor(index / names.length)) % surnames.length];
	const batch = Math.floor(index / (names.length * surnames.length));
	const alias = `${first} ${last}${batch ? ` ${batch + 1}` : ""}`;
	return { ...profile, alias, sprite };
}

const group = ({ id, name }: { id: string; name: string }) => ({ id, name });

export function manual() {
	const mesa = loadMesa();
	verifyMesa(mesa);
	// El contrato verificado incluye campos que el validador de mesa no consume.
	const spec = mesa.spec as typeof mesa.spec &
		Pick<Scenario, "headlines" | "communities" | "facts">;
	const arm = (bundle: Bundle) => {
		const events = bundle.events as Observation[];
		return {
			events,
			threads: [{ ...bundle.thread }],
			metrics: summarize(events, spec.population),
		};
	};
	return {
		mode: "mesa",
		run: mesaRun,
		seed: spec.seeds[0],
		headlines: spec.headlines,
		facts: spec.facts,
		people: mesa.A.people.map(identify),
		groups: spec.communities.map(group),
		A: arm(mesa.A),
		B: arm(mesa.B),
	};
}

type RequestData = {
	seed: number;
	population: number;
	bridges: boolean;
	headlines: Scenario["headlines"];
};

function exactKeys(
	value: unknown,
	keys: string[],
): value is Record<string, unknown> {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value) &&
		Object.keys(value).length === keys.length &&
		keys.every((key) => Object.hasOwn(value, key))
	);
}

function headline(text: unknown): text is string {
	return (
		typeof text === "string" &&
		text.trim().length > 0 &&
		[...text].length <= 180 &&
		!/\p{Surrogate}/u.test(text) &&
		!text.includes("\0")
	);
}

export function isRequest(value: unknown): value is RequestData {
	return (
		exactKeys(value, ["seed", "population", "bridges", "headlines"]) &&
		typeof value.seed === "number" &&
		Number.isSafeInteger(value.seed) &&
		value.seed >= 0 &&
		value.seed <= 2147483647 &&
		typeof value.population === "number" &&
		[90, 300, 1000, 10000].includes(value.population) &&
		typeof value.bridges === "boolean" &&
		exactKeys(value.headlines, ["A", "B"]) &&
		headline(value.headlines.A) &&
		headline(value.headlines.B)
	);
}

export function simulate(request?: RequestData) {
	const base = scenario();
	const { seed, population, headlines, bridges } = request ?? {
		seed: 419,
		population: base.population,
		headlines: base.headlines,
		bridges: true,
	};
	// Misma distribución de las pruebas de escala de evidence.ts.
	const size = Math.floor(population / 3);
	const spec = {
		...base,
		population,
		headlines,
		exposed: Math.round(0.6 * population),
		communities: base.communities.map((c, i) => ({
			...c,
			count: i === 2 ? population - 2 * size : size,
		})),
	};
	const pair = runPair(spec, seed, bridges);
	const arm = ({ events, threads, metrics }: Pair["A"]) => ({
		events,
		threads,
		metrics,
	});
	return {
		mode: "run",
		run: pair.run,
		seed,
		headlines: pair.spec.headlines,
		facts: pair.spec.facts,
		people: pair.world.people.map(identify),
		groups: pair.world.groups.map(group),
		A: arm(pair.A),
		B: arm(pair.B),
	};
}
