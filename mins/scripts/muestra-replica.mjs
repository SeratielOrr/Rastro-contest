// Réplica (revisión del modelo, punto 6.1): 100 Mins nuevos con el mismo método que experimento/scripts/muestra.mjs
// (estratificada 40 fest / 40 foto / 20 org; orden sha256(`<semilla>:<person>`)), semilla 236 y sin ninguno de los 100 originales.
// Solo lectura del motor; no escribe en experimento/. Uso: node mins/scripts/muestra-replica.mjs → mins/muestra-replica.json
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { makeWorld } from "../../rastro-app/src/world/generator.ts";
import { minProfile } from "../../rastro-app/src/campaign/min.ts";
const SEMILLA = 236;
const cfg = JSON.parse(readFileSync("experimento/config.json", "utf8"));
const campaign = JSON.parse(readFileSync("rastro-app/evidence/campaign/configuration.json", "utf8"));
const originales = new Set(JSON.parse(readFileSync("experimento/muestra.json", "utf8")).mins.map((m) => m.person));
const topics = ["calidad", "utilidad", "ahorro", "confianza", "facilidad"];
const active = campaign.segments.filter((s) => s.count > 0);
const world = makeWorld({ population: campaign.population, exposed: active.reduce((n, s) => n + s.direct, 0), budget: 700, communities: active.map(({ id, name, count }) => ({ id, name, count, topics })) }, campaign.seed, { bridges: campaign.bridges });
const h = (s) => createHash("sha256").update(s).digest("hex"), r2 = (x) => Math.round(x * 100) / 100;
const names = "Alba Bruno Cora Diego Eva Fede Gala Hugo Inés Joel Karla Leo Mía Noel Olga Paco Raúl Sara Toño Vale".split(" ");
const surnames = "Lara Ríos Vega Solís Gil Paz León Cruz Luna Cano Rey Deza Soto Mora Vela Rosas Robles Tapia Ayala Salas".split(" ");
const aliasDe = (index) => { const first = names[index % names.length], last = surnames[(index + Math.floor(index / names.length)) % surnames.length], batch = Math.floor(index / (names.length * surnames.length)); return `${first} ${last}${batch ? ` ${batch + 1}` : ""}`; };
const picked = [];
for (const segment of active) {
	const members = world.people.map((p, index) => ({ p, index })).filter(({ p }) => p.home === segment.id && !originales.has(p.id));
	members.sort((a, b) => (h(`${SEMILLA}:${a.p.id}`) < h(`${SEMILLA}:${b.p.id}`) ? -1 : 1));
	for (const { p, index } of members.slice(0, cfg.muestra.cuotas[segment.id])) {
		const m = minProfile(p, campaign.seed, segment, campaign);
		const traits = Object.entries(p.traits).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
		// Los mismos campos que experimento/muestra.json (para correr las formas A y E del 235 sobre la réplica).
		picked.push({ min_id: m.code, person: p.id, alias: aliasDe(index), segment: segment.id, segment_name: segment.name, segment_description: segment.description, age: m.age,
			interests: m.interests, mindset: m.mindset, readiness: r2(m.readiness), match: r2(m.match), incomeMXN: m.incomeMXN, availableMXN: m.availableMXN, wealth: m.wealth,
			curiosidad: r2(p.modifiers.curiosidad), apertura: r2(p.modifiers.apertura), escepticismo: r2(p.modifiers.escepticismo), presion_social: r2(p.modifiers.presion_social),
			price_sensitivity: r2(p.context.price_sensitivity), values: p.context.values, belief: p.context.belief, experience: p.context.experience,
			top_traits: traits.slice(0, 3).map(([t]) => t), low_traits: traits.slice(-2).map(([t]) => t) });
	}
}
const { ficha } = await import("../../experimento/scripts/muestra.mjs");
for (const x of picked) x.ficha = ficha(x);
writeFileSync("mins/muestra-replica.json", JSON.stringify({ metodo: "Igual que experimento/muestra.json (cuotas 40/40/20, orden sha256), semilla 236, excluye a los 100 originales.", semilla_muestra: SEMILLA, n: picked.length, mins: picked }, null, 1) + "\n");
console.log(picked.length, picked.filter((m) => originales.has(m.person)).length);
