import { existsSync, readFileSync } from "node:fs";
import { buildProject, type Project } from "./files.ts";
import type { Recorded } from "./run.ts";

const spec = (p: string) =>
	JSON.parse(readFileSync(new URL(`../../spec/${p}`, import.meta.url), "utf8"));
const recordedURL = (name: string) =>
	new URL(`./examples/${name}.recorded.json`, import.meta.url);

// Ejemplos armados con los datos que ya están en el repo (texto fuente en español, tal cual).
function bolsillo() {
	const c = spec("campaign/example.json");
	return [
		{
			name: "landing.md",
			data: `# ${c.name}\n\n${c.promise}\n\n${c.brief}\n\n## Anuncio A\n\n${c.headlines.A}\n\n## Anuncio B\n\n${c.headlines.B}\n\n[${c.cta}]\n`,
		},
		{
			name: "precios.md",
			data: `# Precio\n\n${c.name} cuesta ${c.priceMXN} MXN.\nEl usuario puede probar un presupuesto de ejemplo antes de pagar.\n`,
		},
	];
}
function nimbo() {
	const n = spec("v1/ejemplos/nimbo.json");
	const s = n.shared;
	return [
		{
			name: "landing.md",
			data: `# Nimbo\n\n${n.product}\n\n${s.ad}\n\n${s.value}\n\n## El problema\n\n${s.problem}\n\n## La solución\n\n${s.solution}\n\n${s.features}\n\n${s.demo}\n\n## Titulares\n\n- ${n.headlines.A}\n- ${n.headlines.B}\n\n[${s.cta}]\n`,
		},
		{
			name: "hechos.md",
			data: `# Hechos del producto\n\n${n.facts.map((f: { text: string }) => `- ${f.text}`).join("\n")}\n\n## Precio\n\n${s.price}\n`,
		},
	];
}
export const examples = [
	{
		name: "bolsillo",
		title: "Bolsillo",
		summary: "Savings app, 149 MXN (the Mins' reference proposal).",
		files: bolsillo,
	},
	{
		name: "nimbo",
		title: "Nimbo",
		summary: "Shared event photo album that works offline, 79 MXN.",
		files: nimbo,
	},
];
export function exampleProject(name: string): Project {
	const e = examples.find((x) => x.name === name);
	if (!e) throw new Error("Unknown example.");
	return buildProject(e.files(), `example-${e.name}`);
}
export function exampleRecords(name: string): Map<string, Recorded> {
	const url = recordedURL(name);
	if (!existsSync(url)) return new Map();
	const r: Recorded = JSON.parse(readFileSync(url, "utf8"));
	return new Map([[r.request_hash, r]]);
}
