// T06 · Criterio A2.4: en "en" no queda español visible en las siete salas ni en los recorridos principales.
// El detector es un script (tests/i18n-scan.mjs): palabras con acento, palabras funcionales del español
// y claves del diccionario sin traducir. Lo que es dato (titulares, anuncios, citas de los Mins, salidas
// de modelos) se registra como texto de origen al cargarlo y los nombres propios están en i18n-allow.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { scanFlows, unique } from "./i18n-run.mjs";
import { FLOWS } from "./i18n-flows.mjs";
import { launchChrome } from "./shell-cdp.mjs";
import { pinLanguage, startServer } from "./shell-helpers.mjs";
import { lang, plural, setDictionary, t, translateText } from "../web/shell.js";

const dict = JSON.parse(readFileSync(new URL("../web/i18n/en.json", import.meta.url), "utf8"));
let server;
let chrome;

describe("t() y el diccionario", () => {
	it("en Node el idioma es «es» y t() devuelve su argumento (las pruebas existentes no cambian)", () => {
		assert.equal(lang, "es");
		assert.equal(t("Ronda {n} de {m}", { n: 2, m: 4 }), "Ronda 2 de 4");
		assert.equal(t("Hilo"), "Hilo");
		assert.equal(plural(1, "persona", "personas"), "persona");
		assert.equal(plural(3, "persona", "personas"), "personas");
	});
	it("las traducciones con números, nombres, fechas, listas y frases compuestas", () => {
		setDictionary(dict);
		const cases = [
			["Ronda 2 de 4", "Round 2 of 4"],
			["Día 1 de 14 (14 dic) · salto 17", "Day 1 of 14 (Dec 14) · hop 17"],
			["Abrir ficha de Lía", "Open Lía's card"],
			["Lía comparte", "Lía shares"],
			["Corrillo 01, 12 personas. Acercar a Inés Luna", "Group 01, 12 people. Zoom to Inés Luna"],
			["Bolsillo · 10,000 Mins en México · B · Día 14 de 14 (27 dic) · Nivel Ciudad", "Bolsillo · 10,000 Mins in Mexico · B · Day 14 of 14 (Dec 27) · Level City"],
			["Qué hizo: lee (titular) → se retira (solución)", "What they did: reads (headline) → leaves (solution)"],
			["ahorro, hábitos", "saving, habits"],
			[" Hilo ", " Thread "],
		];
		for (const [es, en] of cases) assert.equal(translateText(es), en, es);
	});
	it("cada valor del diccionario es inglés y conserva los marcadores de su clave", () => {
		for (const [k, v] of Object.entries(dict)) {
			if (k.startsWith("//")) continue;
			assert.ok(!/[áéíóúñ¿¡]/i.test(v.replace(/Lía|Inés|México|Ríos|Solís|León|Raúl|Toño|Mía/g, "")), `valor en español: ${k}`);
			const marks = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
			assert.equal(marks(v), marks(k), `marcadores distintos: ${k}`);
		}
	});
});

describe("A2.4 · cero español visible en inglés", () => {
	before(async () => {
		pinLanguage("en");
		server = await startServer();
		chrome = await launchChrome();
	});
	after(async () => {
		chrome?.close();
		await server?.close();
		pinLanguage("es");
	});
	it(`${FLOWS.length} recorridos: cada sala carga en inglés, sin errores, y el detector no encuentra español`, { timeout: 900000 }, async () => {
		const { findings, report } = await scanFlows(chrome.port, server.base, { lang: "en" });
		for (const r of report) {
			assert.ok(r.loaded, `no cargó: ${r.flow}`);
			assert.equal(r.htmlLang, "en", `<html lang> en ${r.flow}`);
			assert.deepEqual(r.errors, [], `errores de consola en ${r.flow}`);
		}
		const leaks = unique(findings);
		assert.deepEqual(
			leaks.map((l) => `${l.flow} · ${l.where} · ${l.why} · ${l.text.slice(0, 120)}`),
			[],
			`${leaks.length} textos en español`,
		);
	});
});