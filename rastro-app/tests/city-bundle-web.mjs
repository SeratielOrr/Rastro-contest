// T11 · La ciudad leída de un run bundle, en el navegador: deep links, filtros, ficha, cadena y fotogramas.
// Uso: node --test tests/city-bundle-web.mjs (Chrome headless, como tests/shell.mjs).
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { pinLanguage, startServer } from "./shell-helpers.mjs";

const RUN = "bolsillo-a";
const CHAIN = ["MIN-0419-03185", "MIN-0419-03259", "MIN-0419-03084", "MIN-0419-00012"];
const T = { timeout: 180000 };
let server, chrome, p;
const open = async (query) => {
	await p.goto(`${server.base}/city${query}`);
	await p.waitFor("document.body.dataset.ready==='1' || document.body.dataset.ready==='error'", 150000);
	await sleep(400);
	assert.equal(await p.eval("document.body.dataset.ready"), "1");
};
const st = () => p.eval("JSON.parse(JSON.stringify({case:__city.state.case, bundle:__city.state.bundle, segment:__city.state.segment, layer:__city.state.layer, tab:__city.state.tab, sel:__city.state.sel, cam:__city.state.cam, level:__city.state.level}))");
const detail = () => p.eval("document.getElementById('detail').innerText");

before(async () => {
	pinLanguage("es");
	server = await startServer();
	chrome = await launchChrome({ port: 9452 });
	p = await Page.open(9452);
	await p.setViewport(1280, 800);
});
after(async () => {
	p?.ws.close();
	chrome?.proc.kill();
	await server?.close();
});

describe("T11 · /city?run=<id>", () => {
	it("abre el run con sus 10,000 Mins y la comprobación de identidad", T, async () => {
		await open(`?run=${RUN}`);
		const s = await st();
		assert.equal(s.case, "run");
		assert.equal(s.bundle, RUN);
		assert.equal(s.layer, "llegada");
		assert.equal(await p.eval("__city.data.summary.population"), 10000);
		assert.equal(await p.eval("document.getElementById('cityIdentity').dataset.ok"), "true");
		assert.match(await detail(), /Identity check: 10,000 of 10,000/);
		assert.match(await p.eval("location.search"), /run=bolsillo-a/);
		assert.deepEqual(p.errors, []);
	});
	it("&min= abre la ficha de ese Min y centra su casa", T, async () => {
		await open(`?run=${RUN}&min=MIN-0419-00012`);
		const s = await st();
		assert.equal(s.tab, "min");
		assert.equal(s.sel.person, "MIN-0419-00012");
		assert.equal(s.sel.building, 1);
		// La cámara apunta al edificio 1 (B1-M1-E2) y está a nivel casa.
		const center = await p.eval("(()=>{const {cam}=__city.state;return {x:cam.x,y:cam.y}})()");
		const want = await p.eval("import('/city-core.js').then(c=>{const t=c.buildingTile(1);return c.project(t.x+0.5,t.y+0.5,20)})");
		assert.ok(Math.abs(center.x - want.x) < 1 && Math.abs(center.y - want.y) < 1, JSON.stringify({ center, want }));
		assert.equal(s.level, 3);
		const d = await detail();
		assert.match(d, /MIN-0419-00012/);
		assert.match(d, /B1-M1-E2-V2/);
		assert.match(d, /Heard about it from .*MIN-0419-03084.* through Health, round 3/);
		assert.match(d, /Sector[\s\S]*Occupation[\s\S]*Income quintile/);
		assert.deepEqual(p.errors, []);
	});
	it("&segment=dim:valor aplica el filtro y «Open in report» lleva al informe con el mismo segmento", T, async () => {
		await open(`?run=${RUN}&segment=place:rural`);
		assert.equal((await st()).segment, "place:rural");
		assert.equal(await p.eval("document.getElementById('segment').value"), "place:rural");
		assert.equal(await p.eval("document.getElementById('citySegment').dataset.n"), "1960");
		assert.equal(await p.eval("__city.data.summary.barrios.total.residents"), 1960);
		assert.equal(await p.eval("document.getElementById('cityReport').getAttribute('href')"), "/report?run=bolsillo-a&segment=place%3Arural");
		// Cambiar el filtro desde el control actualiza la URL y el enlace.
		await p.select("#segment", "arrived:contact");
		await p.waitFor("__city.data.summary.bundle.segment==='arrived:contact'", 60000);
		assert.match(await p.eval("location.search"), /segment=arrived%3Acontact/);
		assert.equal(await p.eval("__city.data.summary.barrios.total.residents"), 1212);
		assert.deepEqual(p.errors, []);
	});
	it("un segmento desconocido se quita con aviso y la ciudad sigue usable", T, async () => {
		await open(`?run=${RUN}&segment=place:luna`);
		assert.equal((await st()).segment, "");
		assert.match(await p.eval("document.getElementById('status').textContent"), /place:luna/);
	});
	it("&chain= dibuja tres tramos para una cadena de cuatro Mins y Salto + la recorre", T, async () => {
		await open(`?run=${RUN}&chain=${CHAIN.join(",")}`);
		await p.waitFor("__city.data.routes.length===3", 60000);
		await sleep(300);
		const draw = JSON.parse(await p.eval("document.body.dataset.draw"));
		assert.equal(draw.routes, 3);
		assert.equal(await p.eval("__city.data.routeLevel"), "edificio");
		assert.match(await detail(), /Chain of 4 Mins[\s\S]*3 of 3 links/);
		assert.equal(await p.eval("document.getElementById('steps').hidden"), false);
		await p.click('[data-step="1"]');
		await p.waitFor("__city.state.chainStep===1 && __city.state.sel.person==='MIN-0419-03259'", 60000);
		assert.deepEqual(p.errors, []);
	});
	it("sin run, /city abre el caso de siempre con sus ocho capas", T, async () => {
		await open("");
		const s = await st();
		assert.equal(s.case, "bolsillo");
		assert.equal(await p.eval("document.getElementById('layer').options.length"), 8);
		assert.equal(await p.eval("document.querySelector('#case option[value=run]')"), null);
	});
	it("fotogramas al desplazar: el run no es más lento que bolsillo-mexico", { timeout: 900000 }, async () => {
		const frames = async (query) => {
			await open(query);
			return p.eval(`(async()=>{const c=__city;const pan=(dx)=>{c.state.cam={...c.state.cam,x:c.state.cam.x-dx/c.state.cam.scale}};const out=[];for(let r=0;r<5;r++){const t=[];for(let i=0;i<40;i++){pan(i%2?8:-8);const a=performance.now();window.__cityRender();t.push(performance.now()-a);await new Promise(r=>setTimeout(r,0))}t.sort((a,b)=>a-b);out.push(t[20])}out.sort((a,b)=>a-b);return {p50:out[2],buildings:JSON.parse(document.body.dataset.draw).buildings}})()`);
		};
		// Orden alternado (A B B A …): el caso que se mide segundo salía más lento por calentamiento y memoria,
		// no por su dibujo (las dos ciudades hacen las mismas llamadas al canvas). Mediana de seis tomas por caso.
		const take = { mexico: [], run: [] };
		for (let k = 0; k < 6; k++)
			for (const name of k % 2 ? ["run", "mexico"] : ["mexico", "run"]) take[name].push(await frames(name === "run" ? `?run=${RUN}` : "?caso=bolsillo-mexico"));
		const median = (xs) => [...xs].sort((x, y) => x.p50 - y.p50)[xs.length >> 1];
		const mexico = { ...median(take.mexico), all: take.mexico.map((x) => x.p50) };
		const run = { ...median(take.run), all: take.run.map((x) => x.p50) };
		writeFileSync(join(tmpdir(), "t11-frames.json"), `${JSON.stringify({ mexico, run, note: "median of six alternated loads, each the median of five 40-frame pans at city zoom, ms per frame (city.js render)" }, null, 1)}\n`);
		assert.equal(run.buildings, mexico.buildings);
		// Mismo número de edificios; se tolera el ruido de la máquina (1 ms o 25 %), nunca más.
		assert.ok(run.p50 <= Math.max(mexico.p50 * 1.25, mexico.p50 + 1), JSON.stringify({ mexico, run }));
	});
});