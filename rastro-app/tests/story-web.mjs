// Historia sobre una corrida sin cadena social: el anuncio directo y la reacción de cada Min,
// sin errores en consola (antes: people vacío y TypeError en app.js al abrir la Historia).
// Uso: node --test tests/story-web.mjs (Chrome headless, como tests/shell.mjs).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { pinLanguage, startServer } from "./shell-helpers.mjs";

const ID = "sin-cadena";
const ids = ["MIN-0419-00001", "MIN-0419-00002", "MIN-0419-00003"];
let server, chrome, p;

// Corrida mínima sin cadena: solo entregas directas del anuncio y las decisiones de cada Min.
function writeRun() {
	const runs = mkdtempSync(join(tmpdir(), "rastro-story-web-"));
	const base = join(runs, ID);
	mkdirSync(join(base, "index"), { recursive: true });
	writeFileSync(
		join(base, "bundle.json"),
		JSON.stringify({
			format: "run-bundle-1",
			id: ID,
			title: "Corrida sin cadena",
			created: "2026-12-15T00:00:00-06:00",
			size: ids.length,
			seed: 7,
			mode: "quick",
			roles_mode: "neutral",
			rules: { version: "1.1" },
			country_pack: { id: "mx-inegi-2024" },
			messages: [{ id: "m-a", text: "Anuncio A: prueba" }],
		}),
	);
	writeFileSync(
		join(base, "diffusion.jsonl"),
		ids.map((to) => JSON.stringify({ round: 0, from: null, to, layer: null })).join("\n"),
	);
	writeFileSync(
		join(base, "decisions.jsonl"),
		ids
			.map((min_id, i) =>
				JSON.stringify({
					min_id,
					reaction: ["read_silent", "comment_critique", "share"][i % 3],
					intent: 0.5 - i / 10,
					place: "centro",
					gap: "precio",
					change: "mas_barato",
				}),
			)
			.join("\n"),
	);
	writeFileSync(join(base, "exact.json"), JSON.stringify({ total: { n: ids.length } }));
	writeFileSync(
		join(base, "index", "segments.json"),
		JSON.stringify({ dims: { place: { centro: ids } } }),
	);
	return runs;
}

before(async () => {
	pinLanguage("es");
	process.env.RASTRO_RUNS_DIR = writeRun();
	server = await startServer();
	chrome = await launchChrome({ port: 9453 });
	p = await Page.open(9453);
	await p.setViewport(1280, 800);
});
after(async () => {
	p?.ws.close();
	chrome?.proc.kill();
	await server?.close();
});

it("sin cadena: abre la Historia con el anuncio y la reacción de cada Min, sin errores", { timeout: 180000 }, async () => {
	await p.goto(`${server.base}/story?run=${ID}`);
	await p.waitFor("document.body.dataset.shell==='1' && document.querySelector('#detail')?.children.length", 90000);
	await sleep(600);
	assert.match(await p.eval("document.getElementById('mode').textContent"), /3 Mins de 3/);
	const detail = () => p.eval("document.getElementById('detail').innerText");
	const text = await detail();
	// El anuncio y la reacción de los tres Mins, en el día 1.
	assert.equal(await p.eval("document.querySelectorAll('.journey [data-event]').length"), 6);
	assert.match(text, /Recibe el anuncio/);
	for (const reaction of ["Lee en silencio", "Critica", "Comparte"]) assert.match(text, new RegExp(reaction));
	// El aviso de que no hubo reenvíos y el enlace de simular que ya existía.
	assert.match(text, /No hubo reenvíos entre Mins: se muestran 3 de 3/);
	assert.match(text, /Simular con 300/);
	// La lista de Mins tiene a los tres.
	await p.click('[data-tab="people"]');
	await p.waitFor("document.querySelectorAll('.personRow').length===3", 30000);
	// La ficha del primer Min cuenta lo que vio e hizo, sin romper la vista.
	await p.click(".personRow");
	await p.waitFor("document.getElementById('detail').innerText.includes('Cómo le llegó y qué hizo')", 30000);
	assert.match(await detail(), /Lee en silencio/);
	assert.deepEqual(p.errors, []);
});