import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer, request, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as route from "../src/server/routes/country.ts";

type Row = { id: string; source: string; unreliable: boolean; pass: boolean | null };
type Pop = { sections: { who: Row[]; safety: Row[] }; sources: { id: string }[]; checks: { pass: boolean }[] };
type View = {
	render: (p: Pop, o?: { lang?: string; index?: unknown }) => string;
	dataLink: (o: { rules?: string; lang?: string; section?: string }) => string;
	PALETTE: Record<string, [string, string]>;
	whoPreview: (p: Pop, o?: { lang?: string }) => string;
	mount: (root: { innerHTML: string; querySelector: () => null }, ctx: { run: string | null; lang: string; params: URLSearchParams }, o: { fetchJSON: (u: string) => Promise<unknown> }) => Promise<void>;
};
const view = (await import(new URL("../web/views/country.js", import.meta.url).href)) as View;
const app = new URL("../", import.meta.url);
const root = new URL("../", app);
const read = (rel: string) => readFileSync(new URL(rel, app), "utf8");
const pop = (v: string) => JSON.parse(read(`runs/_country/mx-inegi-2024/${v}/population.json`)) as Pop;
const index = JSON.parse(read("runs/_country/index.json"));
const medirRed = (v: string) =>
	["medir-07", "medir-10", "medir-11"].reduce((n, s) => {
		try {
			return n + (JSON.parse(readFileSync(new URL(`mins/corridas-${v}/${s}.json`, root), "utf8")) as { pruebas: { pasa: boolean }[] }).pruebas.filter((p) => !p.pasa).length;
		} catch {
			return n;
		}
	}, 0);
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("/data room renders from population.json", () => {
	for (const v of ["0.8", "1.1"])
		it(`rules ${v}: renders, and the red checks equal the medir outputs`, () => {
			const p = pop(v), html = view.render(p, { index });
			for (const id of ["sources", "who", "checks", "safety", "assumptions"]) expect(html).toContain(`id="${id}"`);
			expect(count(html, /data-check-state="fail"/g)).toBe(medirRed(v));
			expect(count(html, /data-check-state="fail"/g)).toBe(3);
			// Toda fila en pantalla existe en population.json.
			const ids = new Set([...p.sections.who, ...p.sections.safety].map((r) => r.id));
			for (const m of html.matchAll(/data-row="([^"]+)"/g)) expect(ids.has(m[1] ?? "")).toBe(true);
			// Toda fuente de una fila está en la tabla de fuentes que se muestra.
			for (const r of [...p.sections.who, ...p.sections.safety]) expect(html).toContain(`data-source="${r.source}"`);
			expect(html).toContain('lang="en"');
		});
	it("1.1: the three red checks appear first, by name and with their values", () => {
		const html = view.render(pop("1.1"), { index });
		const rows = [...html.matchAll(/data-check-state="(\w+)"/g)].map((m) => m[1]);
		expect(rows.slice(0, 3)).toEqual(["fail", "fail", "fail"]);
		for (const t of ["Zone by place and decile", "Unsafe neighbourhood by place × zone", "Use of each channel by zone × age", "error medio 3 puntos", "6.4 puntos", "tiktok a 5.4"]) expect(html).toContain(t);
		expect(html).toContain("3 red: <b>");
	});
	it("cells with fewer than 30 cases carry the unreliable mark", () => {
		const p = pop("1.1"), html = view.render(p, { index });
		const small = [...p.sections.who, ...p.sections.safety].filter((r) => r.unreliable);
		expect(small.length).toBeGreaterThan(0);
		for (const r of small) expect(html).toMatch(new RegExp(`data-row="${r.id}"(?:(?!data-row=)[^])*?data-unreliable`));
		// Y ninguna fila con 30 casos o más lleva la marca.
		const big = [...p.sections.who, ...p.sections.safety].filter((r) => !r.unreliable);
		for (const r of big) expect(html).not.toMatch(new RegExp(`data-row="${r.id}"[^<]*>(?:(?!data-row=|</tr>|</li>|</td>)[^])*?data-unreliable`));
	});
	it("shows a 'how computed' note for margin, age, place and sector, in English and Spanish", () => {
		for (const [lang, word] of [["en", "How computed"], ["es", "Cómo se calcula"]] as const) {
			const html = view.render(pop("1.1"), { lang, index });
			for (const g of ["margin", "age", "place", "sector"]) expect(html, `${lang} ${g}`).toMatch(new RegExp(`data-how="${g}"><b>${word}:`));
		}
		const html = view.render(pop("0.8"), { index });
		expect(html).not.toContain('data-how="sector"');
		expect(html).toContain("current income");
	});
	it("position vs ENIGH: official value from medir-10 with the table figure next to it and a note", () => {
		const html = view.render(pop("1.1"), { index });
		expect(html).toContain("Official 77.0 % · from the tables <b>77.2 %</b>");
		expect(html).toContain("Official 8.9 % · from the tables <b>8.9 %</b>");
		expect(html).toContain("Official 13.8 % · from the tables <b>13.9 %</b>");
		expect(html).toContain("literal typed in mins/scripts/medir-10.mjs");
		// Las filas sin cifra oficial muestran «—», no 0.
		expect(html).toMatch(/data-row="links-trabajo"><th scope="row">Work links<\/th><td>—<\/td>/);
		expect(view.render(pop("1.1"), { lang: "es", index })).toContain("literal escrito en medir-10.mjs");
	});
	it("English by default, Spanish on request; text is escaped", () => {
		const p = pop("1.1");
		expect(view.render(p)).toContain("Country data");
		expect(view.render(p, { lang: "es" })).toContain("Datos del país");
		const bad = structuredClone(p) as Pop & { checks: { name: string }[] };
		bad.checks[0] = { ...bad.checks[0], name: "<img onerror=x>" } as (typeof bad.checks)[0];
		expect(view.render(bad)).not.toContain("<img onerror");
		expect(view.dataLink({ rules: "1.1", section: "checks" })).toBe("/data?rules=1.1#checks");
	});
	it("every text colour pair passes WCAG AA (4.5:1), and the CSS uses only those text colours", () => {
		const lum = (hex: string) => {
			const c = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
			return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
		};
		const ratio = (a: string, b: string) => {
			const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
			return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
		};
		for (const [k, [fg, bg]] of Object.entries(view.PALETTE)) expect(ratio(fg, bg), k).toBeGreaterThanOrEqual(4.5);
		const fgs = new Set(Object.values(view.PALETTE).map(([fg]) => fg));
		const css = read("web/views/country.css");
		for (const m of css.matchAll(/(?:^|[\s;{])color:\s*(#[0-9a-f]{6})/gi)) expect(fgs.has((m[1] ?? "").toLowerCase()), m[1]).toBe(true);
		expect(css).not.toMatch(/font(?:-size)?:[^;]*\d+px/);
	});
	it("works with no network: the room loads nothing from outside", () => {
		const js = read("web/views/country.js");
		expect(js).not.toMatch(/fetch\(\s*["'`]https?:/);
		expect(js).not.toMatch(/import .* from ["']https?:/);
		expect(read("web/views/country.css")).not.toMatch(/url\(\s*["']?https?:/);
	});
});

describe("/api/country route (T05 loader contract) and the shell mount (T06 contract)", () => {
	let base = "";
	const server = createServer((req, res) => {
		const path = (req.url ?? "").split("?", 1)[0] ?? "";
		if (!route.match(path, req.method ?? "GET")) return void res.writeHead(404).end();
		route.handle({ res, path });
	});
	beforeAll(async () => {
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	});
	afterAll(() => server.close());
	const get = (p: string) =>
		new Promise<{ status: number; body: string }>((ok, ko) => {
			request(base + p, (r) => {
				let body = "";
				r.on("data", (c) => {
					body += c;
				});
				r.on("end", () => ok({ status: r.statusCode ?? 0, body }));
			})
				.on("error", ko)
				.end();
		});
	it("serves the index and each pack; unknown or unsafe ids give a clear 404 in English", async () => {
		expect(route.match("/api/country", "GET")).toBe(true);
		expect(route.match("/api/country", "POST")).toBe(false);
		expect(route.match("/api/runs", "GET")).toBe(false);
		expect(JSON.parse((await get("/api/country")).body).default_version).toBe("1.1");
		const p = JSON.parse((await get("/api/country/mx-inegi-2024/0.8")).body) as Pop;
		expect(p.checks.filter((c) => !c.pass).length).toBe(3);
		const bad = await get("/api/country/mx-inegi-2024/9.9");
		expect(bad.status).toBe(404);
		expect(JSON.parse(bad.body).error).toMatch(/^Unknown rules version/);
		expect((await get("/api/country/..%2F..%2Fpackage.json/1.1")).status).toBe(404);
		// Un cliente HTTP normaliza «..»: se llama a handle() directo con la ruta tal cual.
		for (const path of ["/api/country/mx-inegi-2024/..", "/api/country/../1.1", "/api/country/mx-inegi-2024/1.1/x"]) {
			let status = 0;
			const res = {
				writeHead: (s: number) => {
					status = s;
				},
				end: () => undefined,
			} as unknown as ServerResponse;
			await route.handle({ res, path });
			expect(status, path).toBe(404);
		}
		expect((await get("/api/country/%E0%A4%A/1.1")).status).toBe(404);
	});
	it("mount() follows the run in the bar, then ?rules=, and renders into the shell's root", async () => {
		const fetchJSON = async (u: string) => {
			if (u === "/api/runs/bolsillo-a-1.0") return { rules: { version: "1.0" } };
			const r = await get(u);
			if (r.status !== 200) throw new Error(String(r.status));
			return JSON.parse(r.body);
		};
		const root = { innerHTML: "", querySelector: () => null };
		await view.mount(root, { run: "bolsillo-a-1.0", lang: "en", params: new URLSearchParams() }, { fetchJSON });
		expect(root.innerHTML).toContain('data-rules="1.0"');
		await view.mount(root, { run: "bolsillo-a-1.0", lang: "es", params: new URLSearchParams("rules=0.8") }, { fetchJSON });
		expect(root.innerHTML).toContain('data-rules="0.8"');
		expect(root.innerHTML).toContain("Datos del país");
		await view.mount(root, { run: null, lang: "en", params: new URLSearchParams() }, { fetchJSON });
		expect(root.innerHTML).toContain('data-rules="1.1"');
	});
	it("whoPreview() gives T10 the 'who the Mins are' block with a link to the room", () => {
		const html = view.whoPreview(pop("1.1"));
		expect(html).toContain('data-group="age"');
		expect(html).toContain('href="/data?rules=1.1#who"');
		expect(html).not.toContain('id="checks"');
	});
});
