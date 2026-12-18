import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cityRequest } from "../src/city/api.ts";
import {
	BUNDLE_DIMS,
	bundleChain,
	cityBase,
	identity,
	loadBundleCase,
	type Row,
} from "../src/city/bundle-case.ts";
import { CASES } from "../src/city/store.ts";
// Módulo del navegador, sin tipos: se importa en tiempo de ejecución como en roles.test.ts.
const { BUNDLE_LAYERS, chainParam, LAYERS, reportLink, segmentParam } = await import(new URL("../web/city-core.js", import.meta.url).href);

// T11 · La ciudad leída de un run bundle. Sin red ni modelos: solo runs/<id>/.
const RUN = "bolsillo-a";
const q = (s: string) => new URLSearchParams(s);
const lines = (f: string) =>
	readFileSync(new URL(`../runs/${RUN}/${f}`, import.meta.url), "utf8")
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));
const exact = JSON.parse(readFileSync(new URL(`../runs/${RUN}/exact.json`, import.meta.url), "utf8"));
const index = JSON.parse(readFileSync(new URL(`../runs/${RUN}/index/segments.json`, import.meta.url), "utf8"));
// Una cadena real del run: anuncio → grupo → salud → salud.
const CHAIN = ["MIN-0419-03185", "MIN-0419-03259", "MIN-0419-03084", "MIN-0419-00012"];

describe("T11 · caso del bundle", () => {
	it("carga los 10,000 Mins del run en las casas de la semilla 419", () => {
		const s = cityRequest("/api/city/run/summary", q(`run=${RUN}`)) as Record<string, any>;
		expect(s.population).toBe(10000);
		expect(s.locator.ids.length).toBe(10000);
		expect(s.barrios.total.residents).toBe(10000);
		expect(s.seed).toBe(419);
		expect(s.bundle.identity).toMatchObject({ ok: true, checked: 10000, same: 10000 });
		// Las casas son las del caso «bolsillo»: mismo orden de códigos.
		expect(s.locator.ids).toEqual(cityBase().codes);
		// Alcanzados = filas de diffusion.jsonl; por anuncio = ronda 0.
		const dif = lines("diffusion.jsonl");
		expect(s.barrios.total.reached).toBe(dif.length);
		expect(s.barrios.total.direct).toBe(dif.filter((d) => d.round === 0).length);
	});
	it("los tres bundles del repo pasan la comprobación de identidad", () => {
		for (const id of ["bolsillo-a", "bolsillo-b", "bolsillo-a-1.0"])
			expect(loadBundleCase(id).identity.same).toBe(10000);
	});
	it("identidad por ID: rechaza un Min ajeno, uno repetido, otra edad y otra semilla", () => {
		const b = cityBase();
		const rows = lines("decisions.jsonl") as Row[];
		expect(identity(rows, 419, b).ok).toBe(true);
		const r0 = rows[0] as Row;
		const older = [{ ...r0, age: r0.age + 1 }, ...rows.slice(1)];
		const v = identity(older, 419, b);
		expect(v.ok).toBe(false);
		expect(v.problems[0]).toMatch(/MIN-0419-00001 is \d+ in the run and \d+ in the city/);
		const stranger = [{ ...r0, min_id: "MIN-0419-99999" }, ...rows.slice(1)];
		expect(identity(stranger, 419, b).problems.join()).toMatch(/does not live in the city/);
		const twice = [r0, r0, ...rows.slice(2)];
		expect(identity(twice, 419, b).problems.join()).toMatch(/appears twice/);
		expect(identity(rows, 420, b).problems.join()).toMatch(/seed 420/);
	});
	it("cada filtro con fila en exact.json cuenta lo mismo que exact.json", () => {
		const s = cityRequest("/api/city/run/summary", q(`run=${RUN}`)) as Record<string, any>;
		let checked = 0;
		// «channel» (Main channel) existe solo en bundles construidos con la propuesta T11-1.
		const dims = BUNDLE_DIMS.filter((x) => x.exact && s.bundle.filters.some((f: { dim: string }) => f.dim === x.key));
		for (const d of dims) {
			const f = s.bundle.filters.find((x: { dim: string }) => x.dim === d.key);
			const table = exact.por[d.exact as string];
			const mine = Object.fromEntries(f.values.map((v: { value: string; n: number }) => [v.value, v.n]));
			// exact.json tabula todas las ocupaciones con n suficiente, no las 138; las demás dimensiones, completas.
			if (d.key === "occupation") expect(Object.keys(table).every((k) => k in mine)).toBe(true);
			else expect(Object.keys(table).sort(), d.key).toEqual(Object.keys(mine).sort());
			for (const [value, cell] of Object.entries(table) as [string, { n: number }][]) {
				expect(mine[value], `${d.key}:${value}`).toBe(cell.n);
				checked++;
			}
		}
		// Todas las celdas de las 13 tablas de exact.json que la ciudad filtra.
		expect(checked).toBe(dims.reduce((a, d) => a + Object.keys(exact.por[d.exact as string]).length, 0));
		// 13 tablas (105 celdas) en los bundles del repo; 14 (111) con «channel».
		expect(checked).toBe(dims.some((d) => d.key === "channel") ? 111 : 105);
	});
	it("los filtros sin fila en exact.json cuentan como el índice del bundle y diffusion.jsonl", () => {
		const s = cityRequest("/api/city/run/summary", q(`run=${RUN}`)) as Record<string, any>;
		const f = (dim: string) =>
			Object.fromEntries(s.bundle.filters.find((x: { dim: string }) => x.dim === dim).values.map((v: { value: string; n: number }) => [v.value, v.n]));
		for (const dim of ["gap", "change", "reaction", "state"])
			expect(f(dim)).toEqual(Object.fromEntries(Object.entries(index.dims[dim]).map(([k, v]) => [k, (v as number[]).length])));
		const dif = lines("diffusion.jsonl");
		const by = (pred: (d: { round: number }) => boolean) => dif.filter(pred).length;
		expect(f("arrived")).toEqual({ ad: by((d) => d.round === 0), contact: by((d) => d.round > 0), none: 10000 - dif.length });
		const links: Record<string, number> = {};
		for (const d of dif) if (d.round > 0) links[d.layer] = (links[d.layer] ?? 0) + 1;
		expect(f("link")).toEqual(links);
	});
	it("un filtro deja en el mapa solo a sus Mins y trae su fila de exact.json", () => {
		const s = cityRequest("/api/city/run/summary", q(`run=${RUN}&segment=place:rural`)) as Record<string, any>;
		expect(s.barrios.total.residents).toBe(exact.por.lugar.rural.n);
		expect(s.bundle.members).toBe(exact.por.lugar.rural.n);
		expect(s.bundle.exact).toEqual(exact.por.lugar.rural);
		expect(s.locator.segments.filter((x: string) => x === "place:rural").length).toBe(exact.por.lugar.rural.n);
		expect(s.bundle.report).toBe(true);
		expect(() => cityRequest("/api/city/run/summary", q(`run=${RUN}&segment=place:luna`))).toThrow(/Unknown segment/);
	});
	it("la ficha trae los campos 1.x y quién le avisó, por qué vínculo", () => {
		const m = cityRequest("/api/city/run/min", q(`run=${RUN}&id=MIN-0419-00012`)) as Record<string, any>;
		expect(m.person.address).toBe("B1-M1-E2-V2");
		expect(m.arrived).toBe("contact");
		expect(m.received).toMatchObject({ from: { id: "MIN-0419-03084" }, round: 3, layer: "salud", link: "Health" });
		const labels = m.card.profile.map((x: { label: string }) => x.label);
		for (const k of ["Age", "Sector", "Occupation", "Income quintile", "Zone", "Neighbourhood safety", "Internet"]) expect(labels).toContain(k);
		expect(m.card.decision.map((x: { label: string }) => x.label)).toEqual(["Reaction", "Intent", "Can afford it", "Main gap", "Change asked", "Would recommend"]);
		expect(m.identity.run).toBe(m.identity.city);
		const sender = cityRequest("/api/city/run/min", q(`run=${RUN}&id=MIN-0419-03084`)) as Record<string, any>;
		expect(sender.sent.map((x: { to: { id: string } }) => x.to.id)).toContain("MIN-0419-00012");
	});
	it("una cadena de tres tramos da tres segmentos, en orden y con su vínculo", () => {
		const c = cityRequest("/api/city/run/chain", q(`run=${RUN}&ids=${CHAIN.join(",")}`)) as Record<string, any>;
		expect(c.routes.length).toBe(3);
		expect(c.routes.map((r: { step: number }) => r.step)).toEqual([1, 2, 3]);
		expect(c.routes.map((r: { layer: string }) => r.layer)).toEqual(["grupo", "salud", "salud"]);
		expect(c.delivered).toBe(3);
		expect(c.startsAtAd).toBe(true);
		// Edificio de origen y de destino de cada tramo = plaza / 10.
		const slot = cityBase().slots;
		expect(c.routes[0]).toMatchObject({ from: Math.floor((slot.get(CHAIN[0] as string) as number) / 10), to: Math.floor((slot.get(CHAIN[1] as string) as number) / 10) });
		// Un tramo inventado se dibuja marcado como sin entrega.
		const fake = bundleChain(loadBundleCase(RUN), [CHAIN[0] as string, "MIN-0419-00001"]);
		expect(fake.routes[0]).toMatchObject({ delivered: false, cross: 1 });
		expect(() => cityRequest("/api/city/run/chain", q(`run=${RUN}&ids=MIN-0419-00001`))).toThrow(/2 to 50/);
	});
	it("el corte por ronda solo muestra lo que ya llegó", () => {
		const s = cityRequest("/api/city/run/summary", q(`run=${RUN}&day=1`)) as Record<string, any>;
		expect(s.barrios.total.reached).toBe(lines("diffusion.jsonl").filter((d) => d.round === 0).length);
		expect(s.barrios.total.social).toBe(0);
	});
	it("errores: run desconocido, operación de hilos y Min ajeno responden 400 con frase en inglés", () => {
		expect(() => cityRequest("/api/city/run/summary", q("run=nope"))).toThrow("Unknown run: nope");
		expect(() => cityRequest("/api/city/run/thread", q(`run=${RUN}&id=hb17`))).toThrow(/no threads/);
		expect(() => cityRequest("/api/city/run/min", q(`run=${RUN}&id=MIN-0419-99999`))).toThrow(/Unknown Min/);
		expect(cityRequest("/api/city/run/check", q(`run=${RUN}`))).toEqual({ run: RUN, bundle: true });
		expect(cityRequest("/api/city/run/check", q("run=nope"))).toEqual({ run: "nope", bundle: false });
	});
	it("los seis casos y las ocho capas de antes no cambian", () => {
		expect(Object.keys(CASES)).toEqual(["mesa", "bolsillo-90", "bolsillo-300", "bolsillo-1000", "bolsillo", "bolsillo-mexico"]);
		expect(Object.keys((cityRequest("/api/city", q("")) as { cases: object }).cases)).toEqual(Object.keys(CASES));
		expect(Object.keys(LAYERS).length).toBe(8);
		for (const v of Object.values(BUNDLE_LAYERS) as { draw: string; key: string }[]) expect(LAYERS[v.draw].key).toBe(v.key);
	});
	it("las dos formas de URL acordadas con el informe (T08)", () => {
		expect(segmentParam("place:rural")).toEqual({ dim: "place", value: "rural", id: "place:rural" });
		expect(segmentParam("sector:Comercio al por menor")?.value).toBe("Comercio al por menor");
		expect(segmentParam("rural")).toBeNull();
		expect(reportLink(RUN, "place:rural")).toBe("/report?run=bolsillo-a&segment=place%3Arural");
		expect(chainParam(CHAIN.join(","))).toEqual(CHAIN);
		expect(chainParam("MIN-0419-00001")).toBeNull();
		expect(chainParam("MIN-0419-00001,x")).toBeNull();
	});
});