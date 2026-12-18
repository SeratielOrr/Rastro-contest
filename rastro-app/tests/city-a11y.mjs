import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const html = readFileSync(new URL("../web/city.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../web/city.css", import.meta.url), "utf8");
const js = readFileSync(new URL("../web/city.js", import.meta.url), "utf8");

test("C17 · teclado: el mapa recibe foco y responde a flechas, zoom, Enter, Escape y espacio", () => {
	assert.match(html, /<canvas id="map" tabindex="0"/);
	for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", '"+"', '"-"', '"0"', '"Enter"', '"Escape"'])
		assert.ok(js.includes(key), `falta la tecla ${key}`);
	// Todos los controles son botones, select o input reales (alcanzables con Tab).
	assert.doesNotMatch(html, /<div[^>]*onclick/);
	assert.match(css, /:focus-visible/);
});

test("C17 · movimiento reducido: sin animaciones y reproducción más lenta", () => {
	assert.match(css, /prefers-reduced-motion: reduce/);
	assert.match(js, /prefers-reduced-motion: reduce/);
	assert.match(js, /reduced\.matches \? 2500 : 1400/);
});

test("C17 · texto al 200 %: tamaños relativos y controles que se acomodan", () => {
	assert.match(css, /font-size: 100%/);
	// Los tamaños de texto del panel usan rem, no px.
	const px = [...css.matchAll(/font(?:-size)?:[^;]*?(\d+)px/g)];
	assert.equal(px.length, 0, "hay tamaños de texto en px");
	assert.match(css, /flex-wrap: wrap/);
	assert.match(css, /@media \(max-width: 52rem\)/);
});

test("C17 · etiquetas accesibles en controles sin texto", () => {
	for (const label of ["Alejar", "Acercar", "Día anterior", "Día siguiente", "Reproducir", "Día"])
		assert.ok(html.includes(`aria-label="${label}"`), `falta aria-label ${label}`);
	assert.match(html, /aria-live="polite"/);
	assert.match(html, /role="status"/);
});