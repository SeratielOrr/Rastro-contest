import { fixture, shape } from "../contracts/verify.ts";
import { makeWorld } from "./index.ts";

// Evidencia de R04. Solo inicializa R0, sin ejecutar decisiones de producto.
const spec = fixture("nimbo");
shape("experimento", spec);
const [first, second] = spec.seeds;
const world = makeWorld(spec, first);
const repeat = makeWorld(spec, first);
const alternate = makeWorld(spec, second);
if (world.hash !== repeat.hash || world.hash === alternate.hash)
	throw new Error("Falló la reproducción de Nimbo");
const direct = new Set(world.direct);
console.log(
	JSON.stringify(
		{
			version: world.version,
			runs: [world, repeat, alternate].map(({ seed, hash }) => ({
				seed,
				hash,
			})),
			population: world.people.length,
			direct: world.direct.length,
			edges: world.edges.length,
			reducedDegree: world.reducedDegree.length,
			groups: world.groups.map((g) => ({
				id: g.id,
				people: g.primary_count,
				direct: world.people.filter((p) => p.home === g.id && direct.has(p.id))
					.length,
				bridges: g.bridges.length,
			})),
		},
		null,
		2,
	),
);
