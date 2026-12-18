// Genera la muestra de 100 Mins y los 3 mensajes a partir del motor de Rastro (solo lectura).
// Uso: node experimento/scripts/muestra.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { makeWorld } from "../../rastro-app/src/world/generator.ts";
import { minProfile } from "../../rastro-app/src/campaign/min.ts";
import { config } from "./config.mjs";

const root = new URL("../", import.meta.url);
const campaign = JSON.parse(
	readFileSync(new URL("../rastro-app/evidence/campaign/configuration.json", root), "utf8"),
);
const SEED_MUESTRA = config.muestra.semilla;
const topics = ["calidad", "utilidad", "ahorro", "confianza", "facilidad"];
const active = campaign.segments.filter((s) => s.count > 0);
const world = makeWorld(
	{
		population: campaign.population,
		exposed: active.reduce((n, s) => n + s.direct, 0),
		budget: 700,
		communities: active.map(({ id, name, count }) => ({ id, name, count, topics })),
	},
	campaign.seed,
	{ bridges: campaign.bridges },
);

// Alias como en rastro-app/src/server/data.ts (identify).
const names = "Alba Bruno Cora Diego Eva Fede Gala Hugo Inés Joel Karla Leo Mía Noel Olga Paco Raúl Sara Toño Vale".split(" ");
const surnames = "Lara Ríos Vega Solís Gil Paz León Cruz Luna Cano Rey Deza Soto Mora Vela Rosas Robles Tapia Ayala Salas".split(" ");
const alias = (index) => {
	const first = names[index % names.length];
	const last = surnames[(index + Math.floor(index / names.length)) % surnames.length];
	const batch = Math.floor(index / (names.length * surnames.length));
	return `${first} ${last}${batch ? ` ${batch + 1}` : ""}`;
};

const h = (s) => createHash("sha256").update(s).digest("hex");
const r2 = (x) => Math.round(x * 100) / 100;
const quota = config.muestra.cuotas; // proporcional a 4000/4000/2000
const picked = [];
for (const segment of active) {
	const members = world.people
		.map((p, index) => ({ p, index }))
		.filter(({ p }) => p.home === segment.id);
	members.sort((a, b) => (h(`${SEED_MUESTRA}:${a.p.id}`) < h(`${SEED_MUESTRA}:${b.p.id}`) ? -1 : 1));
	for (const { p, index } of members.slice(0, quota[segment.id])) {
		const m = minProfile(p, campaign.seed, segment, campaign);
		const traits = Object.entries(p.traits).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
		picked.push({
			min_id: m.code,
			person: p.id,
			alias: alias(index),
			segment: segment.id,
			segment_name: segment.name,
			segment_description: segment.description,
			age: m.age,
			interests: m.interests,
			mindset: m.mindset,
			readiness: r2(m.readiness),
			match: r2(m.match),
			incomeMXN: m.incomeMXN,
			availableMXN: m.availableMXN,
			wealth: m.wealth,
			curiosidad: r2(p.modifiers.curiosidad),
			apertura: r2(p.modifiers.apertura),
			escepticismo: r2(p.modifiers.escepticismo),
			presion_social: r2(p.modifiers.presion_social),
			price_sensitivity: r2(p.context.price_sensitivity),
			values: p.context.values,
			belief: p.context.belief,
			experience: p.context.experience,
			top_traits: traits.slice(0, 3).map(([t]) => t),
			low_traits: traits.slice(-2).map(([t]) => t),
		});
	}
}

export function ficha(m) {
	return [
		`min_id: ${m.min_id}`,
		`Nombre: ${m.alias}. Edad: ${m.age} años.`,
		`Segmento: ${m.segment_name} (${m.segment}). ${m.segment_description}`,
		`Intereses: ${m.interests.join(", ")}. Valores: ${m.values.join(", ")}.`,
		`Disposición: ${m.mindset} (readiness ${m.readiness}, afinidad con la oferta ${m.match}).`,
		`Curiosidad ${m.curiosidad}, apertura ${m.apertura}, escepticismo ${m.escepticismo}, presión social ${m.presion_social}, sensibilidad al precio ${m.price_sensitivity} (escala 0-1).`,
		`Ingreso mensual ${m.incomeMXN} MXN (${m.wealth}); disponible para gastos opcionales ${m.availableMXN} MXN.`,
		`Rasgos dominantes: ${m.top_traits.join(", ")}; más bajos: ${m.low_traits.join(", ")}.`,
		`${m.belief} ${m.experience}`,
	].join("\n");
}
for (const m of picked) m.ficha = ficha(m);

const mensajes = [
	{
		id: "m1_hb17",
		origen: "Bolsillo B · hilo hb17 · publicación b17 · Hugo Deza (MIN-0419-00088) · día 1 · comment",
		autor: "Hugo Deza, un contacto de tu red",
		tipo: "publicación de un contacto",
		texto: "Me llamó la atención esto «Probar un presupuesto de ejemplo»",
	},
	{
		id: "m2_anuncioA",
		origen: "Bolsillo · titular del anuncio A (configuration.json headlines.A)",
		autor: "Anuncio patrocinado de Bolsillo",
		tipo: "anuncio",
		texto: "¡Controla tus gastos ahora! Ahorro garantizado.",
	},
	{
		id: "m3_a22",
		origen: "Bolsillo A · publicación a22 · p00117 · día 1 · criticize",
		autor: "Un contacto de tu red",
		tipo: "publicación de un contacto",
		texto: "Esto no termina de convencerme «Una app de educación financiera que ayuda a registrar gastos y practicar un plan de ahorro semanal. El usuario puede probar un presupuesto de ejemplo antes de pagar.»",
	},
];
if (import.meta.main) {
	const out = new URL("./", root);
	mkdirSync(out, { recursive: true });
	writeFileSync(new URL("muestra.json", root), JSON.stringify({
		fuente: "rastro-app/evidence/campaign/configuration.json (Bolsillo, semilla 419, 10,000 Mins)",
		metodo: "Estratificada proporcional por segmento (40 fest, 40 foto, 20 org); orden sha256(`235:<person>`) dentro de cada segmento.",
		semilla_muestra: SEED_MUESTRA,
		n: picked.length,
		mins: picked,
	}, null, 2) + "\n");
	writeFileSync(new URL("mensajes.json", root), JSON.stringify({
		campana: { nombre: campaign.name, brief: campaign.brief, precioMXN: campaign.priceMXN, cta: campaign.cta, promesa: campaign.promise },
		mensajes,
	}, null, 2) + "\n");
	const hugo = world.people.findIndex((p) => p.id === "p00088");
	console.log("control alias p00088:", alias(hugo));
	console.log(picked.length, picked.filter((m) => m.person === "p00088").length, picked[0].ficha);
}