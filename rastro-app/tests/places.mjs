import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	PLACES,
	card,
	countryMix,
	effects,
	normalize,
	placesActive,
	presets,
	setOne,
	warnings,
} from "../web/places.js";

const data = JSON.parse(
	readFileSync(new URL("../web/mx-indicadores-lugar.json", import.meta.url), "utf8"),
);
const keys = PLACES.map((p) => p.key);
const total = (m) => keys.reduce((a, k) => a + m[k], 0);
const preset = (id) => presets(data).find((p) => p.id === id).mix;
function random(seed) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

test("la bandera de simulación es booleana", () => {
	assert.equal(typeof placesActive, "boolean");
});
test("normalize suma 100 con enteros en 1000 casos con semilla fija", () => {
	const rnd = random(238);
	for (let i = 0; i < 1000; i++) {
		const m = Object.fromEntries(
			keys.map((k) => [k, rnd() < 0.25 ? 0 : rnd() * 1000]),
		);
		const n = normalize(m);
		assert.equal(total(n), 100, JSON.stringify(m));
		assert.ok(keys.every((k) => Number.isInteger(n[k]) && n[k] >= 0));
		assert.deepEqual(normalize(m), n);
	}
	assert.equal(total(normalize({ cdmx: 0, ciudad_grande: 0, ciudad_chica: 0, rural: 0 })), 100);
});
test("setOne respeta el valor pedido y reparte el resto en proporción", () => {
	const rnd = random(7);
	const mix = countryMix(data);
	for (let i = 0; i < 400; i++) {
		const k = keys[Math.floor(rnd() * 4)];
		const v = Math.floor(rnd() * 101);
		const n = setOne(mix, k, v);
		assert.equal(n[k], v);
		assert.equal(total(n), 100);
	}
	const n = setOne(mix, "rural", 60);
	assert.equal(n.rural, 60);
	assert.ok(n.ciudad_grande > n.ciudad_chica && n.ciudad_chica > n.cdmx);
	// 8/43/29 → resto 40: 4 + 21.5 + 14.5; el empate lo gana el primer lugar.
	assert.deepEqual(n, { cdmx: 4, ciudad_grande: 22, ciudad_chica: 14, rural: 60 });
	assert.deepEqual(setOne(preset("rural"), "cdmx", 40), { cdmx: 40, ciudad_grande: 0, ciudad_chica: 0, rural: 60 });
	assert.equal(total(setOne({ cdmx: 100, ciudad_grande: 0, ciudad_chica: 0, rural: 0 }, "cdmx", 40)), 100);
	assert.equal(setOne(mix, "cdmx", 140).cdmx, 100);
	assert.equal(setOne(mix, "cdmx", -5).cdmx, 0);
});
test("la mezcla del país es 8 / 43 / 29 / 20", () => {
	assert.deepEqual(countryMix(data), { cdmx: 8, ciudad_grande: 43, ciudad_chica: 29, rural: 20 });
	assert.deepEqual(countryMix(), countryMix(data));
});
test("la ficha con la mezcla del país no se aleja del país", () => {
	for (const r of card(data, countryMix(data))) assert.equal(r.diff, 0, r.key);
	assert.equal(card(data, countryMix(data)).length, Object.keys(data.indicadores).length);
});
test("la ficha de Solo rural: internet 67.0 y unos 15 puntos menos", () => {
	const row = card(data, preset("rural")).find((r) => r.key === "pct_usa_internet");
	assert.equal(row.value.toFixed(1), "67.0");
	assert.ok(Math.abs(row.diff + 15) < 1, String(row.diff));
	assert.equal(row.valueText, "67.0 %");
	assert.ok(row.source.includes("ENDUTIH"));
});
test("avisos: menos de 400 Mins y 0 %", () => {
	const w = warnings({ cdmx: 2, ciudad_grande: 48, ciudad_chica: 50, rural: 0 }, 10000);
	assert.ok(w.some((x) => x.kind === "small" && x.key === "cdmx" && x.text.includes("200 Mins")));
	assert.ok(w.some((x) => x.kind === "zero" && x.key === "rural"));
	assert.equal(warnings(countryMix(data), 10000).length, 0);
	assert.ok(warnings(countryMix(data), 1000).some((x) => x.kind === "small"));
	assert.ok(warnings(preset("iguales"), 10000).some((x) => x.kind === "info"));
});
test("efectos: Solo rural dice que menos Mins pueden pagar; el país no", () => {
	const rural = effects(data, preset("rural"));
	assert.ok(rural.some((t) => t.startsWith("Menos Mins pueden pagar.")));
	assert.ok(rural.some((t) => t.startsWith("Menos alcance digital")));
	assert.ok(effects(data, preset("cdmx")).some((t) => t.startsWith("Población más rica")));
	assert.deepEqual(effects(data, countryMix(data)).length, 1);
});
