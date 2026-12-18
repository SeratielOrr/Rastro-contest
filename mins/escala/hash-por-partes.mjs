// T03 · Prototipo (propuesta, no producto): hashWorld por partes. Mismos bytes que sha256(canonicalJSON({...})), sin armar un string de
// todo el mundo (a 1 M pasa el límite de longitud de string de V8). Comprobación: node mins/escala/hash-por-partes.mjs → compara con hashWorld a 10,000.
import { createHash } from "node:crypto";
export function hashPorPartes(world, canonicalJSON) {
	const { version, seed, people, groups, edges, direct, reducedDegree } = world;
	const h = createHash("sha256"), o = { direct, edges, groups, people, reducedDegree, seed, version };
	h.update("{");
	Object.keys(o).sort().forEach((k, i) => {
		h.update((i ? "," : "") + JSON.stringify(k) + ":");
		const v = o[k];
		if (Array.isArray(v)) { h.update("["); v.forEach((x, j) => h.update((j ? "," : "") + canonicalJSON(x))); h.update("]"); }
		else h.update(canonicalJSON(v));
	});
	h.update("}");
	return h.digest("hex");
}
if (import.meta.main) {
	const { importar, campana, config } = await import("../scripts/comun.mjs");
	const { makeWorld } = await importar("rastro-app/src/world/generator.ts");
	const { hashWorld, canonicalJSON } = await importar("rastro-app/src/world/snapshot.ts");
	const com = campana.segments.filter((s) => s.count > 0);
	const w = makeWorld({ population: com.reduce((n, c) => n + c.count, 0), exposed: com.reduce((n, s) => n + s.direct, 0), budget: config.mundo.budget,
		communities: com.map(({ id, name, count }) => ({ id, name, count, topics: config.mundo.temas })) }, campana.seed, { bridges: campana.bridges });
	const a = hashWorld(w), b = hashPorPartes(w, canonicalJSON);
	console.log(JSON.stringify({ personas: w.people.length, hashWorld: a, hash_por_partes: b, iguales: a === b, sello: w.hash === a }));
	process.exitCode = a === b ? 0 : 1;
}