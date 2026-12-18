import { once } from "node:events";
import { request } from "node:http";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
	cityRequest,
	LOCAL_OPERATIONS,
	PERSPECTIVE_OPERATIONS,
} from "../../src/city/api.ts";
import { createApp } from "../../src/server/http.ts";

let server: ReturnType<typeof createApp>;
let origin: string;
beforeAll(async () => {
	server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const a = server.address();
	if (!a || typeof a === "string") throw Error("sin puerto");
	origin = `127.0.0.1:${a.port}`;
});
afterAll(() => server.close());

function get(path: string) {
	return new Promise<{ status: number; body: string }>((ok, fail) => {
		const req = request(
			`http://${origin}${path}`,
			{ headers: { host: origin } },
			(res) => {
				let body = "";
				res.setEncoding("utf8");
				res.on("data", (c) => (body += c));
				res.on("end", () => ok({ status: res.statusCode ?? 0, body }));
			},
		);
		req.on("error", fail);
		req.end();
	});
}

describe("C07 · la ciudad solo hace lecturas locales", () => {
	it("no declara operaciones de perspectiva", () => {
		expect(PERSPECTIVE_OPERATIONS.length).toBe(0);
		expect(LOCAL_OPERATIONS).toContain("search");
	});
	it("el código de la ciudad no importa proveedores ni hace solicitudes de red", () => {
		for (const f of ["api", "store", "inbox", "history", "address"]) {
			const src = readFileSync(
				new URL(`../../src/city/${f}.ts`, import.meta.url),
				"utf8",
			);
			expect(src).not.toMatch(/provider|fetch\(|https?:\/\/|savant|opencode/i);
		}
		for (const f of ["city.js", "city-draw.js"]) {
			const src = readFileSync(
				new URL(`../../web/${f}`, import.meta.url),
				"utf8",
			);
			expect(src).not.toMatch(
				/https?:\/\/(?!www\.w3\.org)|savant|opencode|provider/i,
			);
			// Solo la API local o un JSON estático del mismo servidor (ficha por lugar).
			for (const m of src.matchAll(/fetch\(([^)]*)\)/g))
				expect(m[1]).toMatch(/api\/city|\/api\/|^"\/[\w-]+\.json"$/);
		}
	});
	it("navegar la ciudad conserva las huellas del motor", () => {
		const before = cityRequest("/api/city/mesa/export", new URLSearchParams());
		for (const op of ["summary", "tally", "routes", "search"])
			cityRequest(
				`/api/city/mesa/${op}`,
				new URLSearchParams("q=p1&day=2&arm=A"),
			);
		const after = cityRequest("/api/city/mesa/export", new URLSearchParams());
		expect(JSON.stringify(after)).toBe(JSON.stringify(before));
	});
});

describe("C08 · API de la ciudad", () => {
	it("sirve la página y valida parámetros", async () => {
		expect((await get("/ciudad")).status).toBe(200);
		expect((await get("/api/city")).status).toBe(200);
		expect((await get("/api/city/nada")).status).toBe(400);
		expect((await get("/api/city/mesa/min?id=zz")).status).toBe(400);
		expect((await get("/api/city/mesa/summary?day=99")).status).toBe(400);
		expect((await get("/api/city/mesa/summary?arm=C")).status).toBe(400);
	});
	it("mesa: resumen, ficha y hilo con versión", async () => {
		const s = JSON.parse(
			(await get("/api/city/mesa/summary?arm=B&day=4")).body,
		);
		expect(s.population).toBe(6);
		expect(s.opening).toBe("parque");
		expect(s.barrios.total.residents).toBe(6);
		const m = JSON.parse((await get("/api/city/mesa/min?arm=B&id=p3")).body);
		expect(m.version).toBe(s.version);
		expect(m.inbox.received.length).toBe(2);
		const t = JSON.parse(
			(await get("/api/city/mesa/thread?arm=B&id=hb&size=5&page=1")).body,
		);
		expect(t.page).toBe(1);
		expect(t.total).toBe(7);
		expect(t.rows.length).toBe(2);
		expect(t.posts).toBe(3);
	});
	it("un corte por salto oculta los eventos posteriores", async () => {
		const full = JSON.parse(
			(await get("/api/city/mesa/tally?arm=B&day=2")).body,
		);
		const step = JSON.parse(
			(await get("/api/city/mesa/tally?arm=B&day=2&seq=11")).body,
		);
		expect(full.total.authors).toBe(2);
		expect(step.total.authors).toBe(1);
		expect(step.total.deliveries).toBe(1);
	});
});
