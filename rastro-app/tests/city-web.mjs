import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addressCode, addressOf } from "../src/city/address.ts";
import * as web from "../web/city-core.js";

// Equivalente mínimo de expect sobre node:assert.
const expect = (v) => ({
	toBe: (x) => assert.equal(v, x),
	toEqual: (x) => assert.deepEqual(v, x),
	toBeNull: () => assert.equal(v, null),
	toBeCloseTo: (x, d = 2) => assert.ok(Math.abs(v - x) < 10 ** -d / 2, `${v} ≈ ${x}`),
	toBeGreaterThanOrEqual: (x) => assert.ok(v >= x, `${v} >= ${x}`),
	toBeLessThanOrEqual: (x) => assert.ok(v <= x, `${v} <= ${x}`),
});

describe("C04 · el navegador usa el mismo domicilio que el servidor", () => {
	it("coinciden las 10,000 plazas", () => {
		for (let s = 0; s < 10000; s++) {
			const a = addressOf(s),
				b = web.addressOf(s);
			expect([b.barrio, b.manzana, b.edificio, b.vivienda, b.x, b.y]).toEqual([
				a.barrio,
				a.manzana,
				a.edificio,
				a.vivienda,
				a.x,
				a.y,
			]);
			expect(web.addressCode(b)).toBe(addressCode(a));
		}
	});
	it("cada edificio cae en su manzana y su barrio", () => {
		for (let b = 0; b < 1000; b++) {
			const p = web.placeAt(web.buildingTile(b).x + 0.5, web.buildingTile(b).y + 0.5);
			expect(p?.kind).toBe("edificio");
			expect(p?.building).toBe(b);
		}
		expect(web.placeAt(-5, -5)).toBeNull();
		const plaza = web.cityPlazaRect();
		expect(web.placeAt(plaza.x + 1, plaza.y + 1)?.kind).toBe("plaza-ciudad");
	});
});

describe("C11 · cámara, niveles y recorte", () => {
	const W = 1000,
		H = 700;
	it("el zoom conserva el punto bajo el cursor", () => {
		const cam = { x: 120, y: 80, scale: 0.7 };
		for (const [sx, sy, f] of [[100, 200, 1.5], [900, 650, 0.6], [500, 350, 3]]) {
			const before = web.toWorld(cam, W, H, sx, sy);
			const after = web.toWorld(web.zoomAt(cam, W, H, sx, sy, f), W, H, sx, sy);
			expect(after.x).toBeCloseTo(before.x, 6);
			expect(after.y).toBeCloseTo(before.y, 6);
		}
	});
	it("bandas de 14, 36 y 72 px con histéresis del 12 %", () => {
		expect(web.levelFor(10)).toBe(0);
		expect(web.levelFor(15)).toBe(1);
		expect(web.levelFor(40)).toBe(2);
		expect(web.levelFor(80)).toBe(3);
		// Justo bajo la banda no se cambia de nivel si ya se estaba arriba.
		expect(web.levelFor(35, 2)).toBe(2);
		expect(web.levelFor(37, 1)).toBe(1);
		expect(web.levelFor(30, 2)).toBe(1);
	});
	it("encuadrar la ciudad deja todos los barrios dentro de la ventana", () => {
		const cam = web.fit({ x: -1, y: -1, w: web.CITY.w + 1, h: web.CITY.h + 1 }, W, H);
		for (let b = 0; b < 10; b++) {
			const r = web.barrioRect(b);
			const box = web.boxOf(cam, W, H, r.x, r.y, r.w, r.h);
			expect(box.x0).toBeGreaterThanOrEqual(-1);
			expect(box.x1).toBeLessThanOrEqual(W + 1);
		}
	});
	it("una ruta con extremos fuera de la ventana se dibuja si la cruza", () => {
		const pts = web.curve({ x: -300, y: 350 }, { x: 1300, y: 350 }, 0);
		expect(web.polylineVisible(pts, W, H)).toBe(true);
		const away = web.curve({ x: -300, y: -300 }, { x: -100, y: -500 }, 0);
		expect(web.polylineVisible(away, W, H)).toBe(false);
	});
	it("recorte exacto: un edificio fuera de la ventana no se dibuja", () => {
		const cam = web.fit(web.blockRect(0), W, H);
		const far = web.buildingTile(999);
		expect(web.intersects(web.boxOf(cam, W, H, far.x, far.y, 1, 1, 40), W, H)).toBe(false);
		const near = web.buildingTile(0);
		expect(web.intersects(web.boxOf(cam, W, H, near.x, near.y, 1, 1, 40), W, H)).toBe(true);
	});
});