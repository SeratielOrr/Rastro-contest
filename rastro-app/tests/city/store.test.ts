import { beforeAll, describe, expect, it } from "vitest";
import { diffusion, inboxOf } from "../../src/city/inbox.ts";
import {
	block,
	brief,
	type CityCase,
	exportCase,
	find,
	loadCase,
	profile,
	routeEvidence,
	routes,
	summary,
	tally,
} from "../../src/city/store.ts";
import { addressOf } from "../../src/city/address.ts";
import { type CityEvent, indexHistory } from "../../src/city/history.ts";
import { simulate } from "../../src/server/data.ts";

let c: CityCase;
beforeAll(() => {
	c = loadCase("bolsillo");
}, 60000);

describe("C05 · hilo hb17 de Bolsillo B", () => {
	it("cinco publicaciones, doce entregas a doce destinatarios", () => {
		const d = diffusion(c.arms.B.history, "hb17", { day: 14 });
		expect(d.posts.map((p) => p.id)).toEqual([
			"b17",
			"b1394",
			"b2934",
			"b4636",
			"b6026",
		]);
		expect(d.deliveries.length).toBe(12);
		expect(d.recipients.length).toBe(12);
		expect(d.unanswered.length).toBe(8);
	});
	it("día 2: dos publicaciones acumuladas y tres entregas", () => {
		const d = diffusion(c.arms.B.history, "hb17", { day: 2 });
		expect(d.posts.length).toBe(2);
		expect(d.deliveries.map((e) => e.person)).toEqual([
			"p00290",
			"p02081",
			"p03975",
		]);
	});
	it("Joel recibe, lee dos etapas, se retira y comparte", () => {
		const i = inboxOf(c.arms.B.history, "p00290", { day: 14 });
		const r = i.received.find((x) => x.exposure.id === "b1390");
		expect(r?.post?.id).toBe("b17");
		expect(r?.trail.map((e) => `${e.action}/${e.stage}`)).toEqual([
			"read/headline",
			"read/value",
			"leave/solution",
		]);
		expect(r?.responses.map((e) => e.id)).toEqual(["b1394"]);
	});
	it("Alba observa sin lectura nueva ni respuesta", () => {
		const i = inboxOf(c.arms.B.history, "p02081", { day: 14 });
		const r = i.received.find((x) => x.exposure.id === "b1699");
		expect(r?.trail.map((e) => e.action)).toEqual(["observe"]);
		expect(r?.responses).toEqual([]);
		expect(i.published).toEqual([]);
	});
	it("Olga es receptora silenciosa: lee dos etapas y no publica", () => {
		const i = inboxOf(c.arms.B.history, "p03975", { day: 14 });
		expect(i.received.length).toBe(1);
		expect(i.silent.map((r) => r.exposure.id)).toEqual(["b2041"]);
		expect(i.received[0]?.trail.filter((e) => e.action === "read").length).toBe(
			2,
		);
		expect(i.published).toEqual([]);
	});
	it("Bolsillo no registra entradas múltiples en un mismo turno", () => {
		for (const arm of ["A", "B"] as const)
			expect(
				c.arms[arm].history.events.some((e) => e.reason === "joint_signal"),
			).toBe(false);
	});
	it("entradas múltiples en otra prueba (Nimbo 300) se marcan juntas", () => {
		const d = simulate({
			seed: 419,
			population: 300,
			bridges: true,
			headlines: { A: "x", B: "y" },
		});
		const events = d.B.events as unknown as CityEvent[];
		const h = indexHistory(events, {
			run: d.run,
			arm: "B",
			days: Math.max(...events.map((e) => e.round)),
		});
		const joint = events.find((e) => e.reason === "joint_signal");
		expect(joint?.person).toBe("p244");
		const i = inboxOf(h, "p244", { day: 4 });
		const same = i.received.filter((r) => r.exposure.round === joint?.round);
		expect(same.length).toBeGreaterThan(1);
		expect(same.every((r) => r.joint)).toBe(true);
		expect(same.slice(1).every((r) => r.responses.length === 0)).toBe(true);
		expect(new Set(same.map((r) => r.post?.id)).size).toBe(same.length);
	});
});

describe("C08 · lecturas por región y tiempo", () => {
	it("los hijos suman el total del padre y coinciden con las métricas", () => {
		for (const arm of ["A", "B"] as const) {
			const t = tally(c, arm, 14, "barrio");
			for (const key of Object.keys(t.total) as (keyof typeof t.total)[]) {
				expect(t.cells.reduce((n, x) => n + x[key], 0)).toBe(t.total[key]);
				const blocks = tally(c, arm, 14, "manzana");
				expect(blocks.cells.reduce((n, x) => n + x[key], 0)).toBe(t.total[key]);
			}
			expect(t.total.residents).toBe(10000);
		}
		const b = tally(c, "B", 14, "barrio").total;
		expect(b.reached).toBe(6583);
		expect(b.silent).toBe(5598);
		expect(b.authors).toBe(607);
		expect(b.deliveries).toBe(1103);
		const a = tally(c, "A", 14, "barrio").total;
		expect([a.reached, a.silent, a.authors, a.deliveries]).toEqual([
			6789, 5622, 837, 1509,
		]);
	});
	it("rutas agregadas conservan todas las entregas con su evidencia", () => {
		const r = routes(c, "B", { day: 14 }, "barrio");
		expect(r.reduce((n, x) => n + x.count, 0)).toBe(1103);
		expect(r.reduce((n, x) => n + x.cross, 0)).toBe(21);
		const top = r[0];
		const ev = routeEvidence(
			c,
			"B",
			{ day: 14 },
			"barrio",
			top?.from ?? 0,
			top?.to ?? 0,
			0,
			5,
		);
		expect(ev.total).toBe(top?.count);
		expect(ev.rows.length).toBe(5);
		expect(ev.rows[0]?.post?.thread).toBe(ev.rows[0]?.delivery.thread);
	});
	it("paginación estable y lectura de una manzana", () => {
		const m = block(c, "B", { day: 2 }, addressOf(3974).block);
		expect(m.residents.length).toBe(100);
		const olga = m.residents.find((r) => r.id === "p03975");
		expect(olga?.status.exposed).toBe(true);
		expect(olga?.status.posted).toBe(false);
		const before = block(c, "B", { day: 1 }, addressOf(3974).block);
		expect(
			before.residents.find((r) => r.id === "p03975")?.status.exposed,
		).toBe(false);
	});
	it("primera vista con resumen y localizador compacto", () => {
		const s = summary(c, "B", 14);
		expect(s.locator.ids.length).toBe(10000);
		expect(s.opening).toBe("ciudad");
		expect(JSON.stringify(s).length).toBeLessThan(400000);
	});
	it("búsqueda universal y ficha de cualquier Min", () => {
		expect(find(c, "MIN-0419-03975")[0]?.id).toBe("p03975");
		const p = profile(c, "B", { day: 14 }, "p03975");
		expect(p?.firstContact?.cause).toBe("social");
		expect(p?.firstContact?.author?.alias).toBe("Hugo Deza");
		expect(p?.payment?.canPay).toBe(true);
		expect(brief(c, "nadie")).toBeNull();
	});
	it("exportación completa reproducible", () => {
		const e = exportCase(c);
		expect(e.addresses.length).toBe(10000);
		expect(e.B.events.length).toBe(22096);
		expect(e.A.events.length).toBe(21598);
	});
});
