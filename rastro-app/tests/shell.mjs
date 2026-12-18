// T06 · La barra común: siete rutas, teclado, foco visible, ?run= en cada enlace y alias de las lentes.
// Corre en Chrome headless (CDP) contra un servidor propio con el idioma fijado en "es" (pinLanguage).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { launchChrome, Page, sleep } from "./shell-cdp.mjs";
import { pinLanguage, startServer } from "./shell-helpers.mjs";
import { carry, roomOf, ROOMS } from "../web/shell.js";

const T = { timeout: 180000 };
const web = (f) => readFileSync(new URL(`../web/${f}`, import.meta.url), "utf8");
let server;
let chrome;
let p;

// Las siete rutas: cinco salas nuevas y las dos lentes de la ciudad.
const ROUTES = ["/start", "/project", "/data", "/story", "/city", "/report", "/proof"];
const ready = (path) =>
	["/story", "/"].includes(path)
		? "document.body.dataset.shell==='1' && document.querySelector('#detail')?.children.length"
		: path === "/city" || path === "/ciudad"
			? "document.body.dataset.shell==='1' && document.body.dataset.ready==='1'"
			: "document.body.dataset.ready==='1'";
const open = async (path, query = "") => {
	await p.goto(`${server.base}${path}${query}`);
	await p.waitFor(ready(path), 90000);
	await sleep(250);
};

before(async () => {
	pinLanguage("es");
	server = await startServer();
	chrome = await launchChrome();
	p = await Page.open(chrome.port);
	await p.setViewport(1440, 900);
}, T);
after(async () => {
	p?.close();
	chrome?.close();
	await server?.close();
});

describe("S1 · rutas y alias", () => {
	it("pages.ts sirve las cinco salas, los dos alias, /i18n y /views; '/' abre /start y '/ciudad' no cambia", T, async () => {
		const get = async (path) => {
			const r = await fetch(server.base + path);
			return { status: r.status, type: r.headers.get("content-type"), body: await r.text() };
		};
		const shellHtml = web("shell.html");
		for (const path of ["/start", "/project", "/data", "/report", "/proof"]) {
			const r = await get(path);
			assert.equal(r.status, 200, path);
			assert.equal(r.body, shellHtml, path);
		}
		assert.equal((await get("/story")).body, web("index.html"));
		const root = await fetch(server.base + "/", { redirect: "manual" });
		assert.equal(root.status, 302);
		assert.equal(root.headers.get("location"), "/start");
		assert.equal((await get("/city")).body, web("city.html"));
		assert.equal((await get("/ciudad")).body, web("city.html"));
		const config = JSON.parse((await get("/i18n/config.json")).body);
		assert.deepEqual(config, { default: "en", pinned: true, lang: "es" });
		assert.equal((await get("/i18n/en.json")).status, 200);
		assert.equal((await get("/views/_placeholder.js")).status, 200);
		assert.equal((await get("/views/nada.js")).status, 404);
		// Sin normalizar la ruta (fetch la normaliza): pages.ts no acepta ".." en /views.
		const { match } = await import("../src/server/routes/pages.ts");
		assert.equal(match("/views/../app.js"), false);
		assert.equal(match("/views/x/y.js"), false);
	});
	it("roomOf y carry: salas, lentes, y run/lang en cada enlace interno", () => {
		globalThis.location ??= { origin: "http://x", pathname: "/", search: "" };
		assert.deepEqual(ROOMS.map((r) => r.path), ["/start", "/project", "/data", "/city", "/report", "/proof"]);
		assert.deepEqual(roomOf("/"), { room: "city", lens: "story" });
		assert.deepEqual(roomOf("/ciudad"), { room: "city", lens: "city" });
		assert.deepEqual(roomOf("/report"), { room: "report", lens: null });
		assert.equal(carry("/report?segment=a", "?run=r1&lang=es"), "/report?segment=a&run=r1&lang=es");
		assert.equal(carry("/city?run=r2", "?run=r1"), "/city?run=r2");
		assert.equal(carry("/api/runs", "?run=r1"), "/api/runs");
	});
});

describe("S2 · la barra aparece en las siete rutas", () => {
	for (const path of ROUTES)
		it(`${path}: barra, seis salas en orden, sala actual marcada, run en los enlaces, sin errores`, T, async () => {
			await open(path, "?run=bolsillo-a-1.0&legend=0");
			const bar = await p.eval(`(()=>{const b=document.querySelector('.sh-bar');if(!b)return null;return{rooms:[...b.querySelectorAll('.sh-room')].map(a=>({room:a.dataset.room,href:a.getAttribute('href'),current:a.getAttribute('aria-current')})),run:document.getElementById('sh-run')?.value,lenses:[...b.querySelectorAll('.sh-lens')].map(a=>a.dataset.lens+':'+(a.getAttribute('aria-current')||'')),synth:!!b.querySelector('.sh-synth'),langs:[...b.querySelectorAll('.sh-lang')].map(a=>a.dataset.lang),htmlLang:document.documentElement.lang}})()`);
			assert.ok(bar, "no hay barra");
			assert.deepEqual(bar.rooms.map((r) => r.room), ["start", "project", "data", "city", "report", "proof"]);
			for (const r of bar.rooms) assert.match(r.href, /[?&]run=bolsillo-a-1.0(&|$)/, r.room);
			const expected = roomOf(path).room;
			assert.deepEqual(bar.rooms.filter((r) => r.current === "page").map((r) => r.room), [expected]);
			assert.equal(bar.run, "bolsillo-a-1.0");
			assert.ok(bar.synth);
			assert.deepEqual(bar.langs, ["en", "es"]);
			if (expected === "city") assert.deepEqual(bar.lenses, path === "/story" ? ["story:page", "city:"] : ["story:", "city:page"]);
			else assert.deepEqual(bar.lenses, []);
			assert.match(bar.htmlLang, /^es/);
			assert.deepEqual(p.errors, [], `errores en ${path}`);
		});
	it("una corrida desconocida: la sala queda lista y muestra el error, sin que la vista marque ready", T, async () => {
		await open("/report", "?run=no-such-run&legend=0");
		assert.match(await p.eval("document.body.dataset.error ?? ''"), /no-such-run/);
		assert.ok(await p.eval("!!document.querySelector('#sh-main .sh-room-error')"));
	});
	it("una sala sin vista dice qué tarea la construye", T, async () => {
		await open("/report");
		const text = await p.eval("document.getElementById('sh-main').innerText");
		if ((await p.eval("document.getElementById('sh-main').dataset.view")) === "_placeholder") assert.match(text, /T08/);
	});
});

describe("S3 · recorrido: de /start a cada sala por la barra, con el run en la URL", () => {
	it("cada clic en la barra llega a su sala y conserva run", T, async () => {
		await open("/start", "?run=bolsillo-a-1.0&legend=0");
		for (const room of ["project", "data", "city", "report", "proof", "start"]) {
			await p.eval(`document.querySelector('.sh-room[data-room="${room}"]').click()`);
			const path = ROOMS.find((r) => r.id === room).path;
			await p.waitFor(`location.pathname===${JSON.stringify(path)}`, 30000);
			await p.waitFor(ready(path), 90000);
			const q = new URLSearchParams(await p.eval("location.search"));
			assert.equal(q.get("run"), "bolsillo-a-1.0", room);
			assert.equal(await p.eval(`document.querySelector('.sh-room[aria-current="page"]').dataset.room`), room);
		}
		// Las dos lentes también conservan el run.
		await open("/city", "?run=bolsillo-a-1.0&legend=0");
		await p.eval(`document.querySelector('.sh-lens[data-lens="story"]').click()`);
		await p.waitFor("location.pathname==='/story'", 30000);
		assert.equal(new URLSearchParams(await p.eval("location.search")).get("run"), "bolsillo-a-1.0");
	});
	it("el selector de corrida cambia ?run= y lo conserva al navegar", T, async () => {
		await open("/data", "?run=bolsillo-a-1.0&legend=0");
		await p.eval(`(()=>{const s=document.getElementById('sh-run');s.value='bolsillo-b';s.dispatchEvent(new Event('change'))})()`);
		await p.waitFor("new URLSearchParams(location.search).get('run')==='bolsillo-b'", 30000);
		await p.waitFor(ready("/data"), 30000);
		assert.match(await p.eval(`document.querySelector('.sh-room[data-room="report"]').getAttribute('href')`), /run=bolsillo-b/);
	});
	it("el cambio de idioma lleva lang y conserva run", T, async () => {
		await open("/report", "?run=bolsillo-a-1.0&legend=0");
		const href = await p.eval(`document.querySelector('.sh-lang[data-lang="en"]').getAttribute('href')`);
		const q = new URLSearchParams(href.split("?")[1]);
		assert.equal(q.get("lang"), "en");
		assert.equal(q.get("run"), "bolsillo-a-1.0");
	});
});

describe("S4 · teclado y foco visible", () => {
	it("Tab recorre saltar-al-contenido, Rastro y las seis salas con foco visible", T, async () => {
		await open("/start", "?legend=0");
		await p.eval("document.activeElement?.blur(); window.focus()");
		const seen = [];
		for (let i = 0; i < 9; i++) {
			await p.key("Tab");
			seen.push(
				await p.eval(`(()=>{const e=document.activeElement;const cs=getComputedStyle(e);return{cls:e.className,room:e.dataset?.room??null,outline:cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>=2}})()`),
			);
		}
		assert.equal(seen[0].cls, "sh-skip");
		assert.equal(seen[1].cls, "sh-id");
		assert.deepEqual(seen.slice(2, 8).map((x) => x.room), ["start", "project", "data", "city", "report", "proof"]);
		for (const s of seen.slice(0, 8)) assert.ok(s.outline, `sin foco visible en ${s.cls}`);
	});
	it("Intro en una sala navega; el enlace de saltar lleva al contenido", T, async () => {
		await open("/start", "?legend=0");
		await p.eval(`document.querySelector('.sh-room[data-room="report"]').focus()`);
		await p.key("Enter");
		await p.waitFor("location.pathname==='/report'", 30000);
		await p.waitFor(ready("/report"), 30000);
		await p.eval("document.querySelector('.sh-skip').focus()");
		await p.key("Enter");
		await sleep(150);
		assert.equal(await p.eval("location.hash"), "#sh-main");
	});
	it("la leyenda de las lentes se abre con el botón, toma el foco y se cierra con Escape", T, async () => {
		await open("/city", "?legend=0");
		await p.eval("document.querySelector('.sh-help').focus()");
		await p.key("Enter");
		await sleep(150);
		assert.equal(await p.eval("document.getElementById('sh-legend').hidden"), false);
		assert.equal(await p.eval("document.activeElement.className"), "sh-legend-close");
		assert.match(await p.eval("document.getElementById('sh-legend').innerText"), /Historia: sigue un mensaje\.[\s\S]*Ciudad: mira a 10,000 personas\./);
		await p.key("Escape");
		await sleep(150);
		assert.equal(await p.eval("document.getElementById('sh-legend').hidden"), true);
		assert.equal(await p.eval("document.activeElement.className"), "sh-help");
	});
	it("primera visita a una lente: la leyenda se abre sola (sin idioma fijado por pruebas)", T, async () => {
		// Con el idioma fijado por el servidor no se abre sola; se prueba la regla en el código.
		const js = web("shell.js");
		assert.match(js, /if \(!seen && !pinned\(\) && new URLSearchParams\(location\.search\)\.get\("legend"\) !== "0"\) set\(true\);/);
	});
});

describe("S5 · teléfono de 390 px: la barra no tapa el HUD", () => {
	it("en /city y /story la barra cabe y no se encima con el mapa ni con su HUD", T, async () => {
		await p.setViewport(390, 844, true);
		try {
			for (const path of ["/city", "/story"]) {
				await open(path, "?legend=0");
				await sleep(600);
				const m = await p.eval(`(()=>{const r=(s)=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return{top:b.top,bottom:b.bottom,left:b.left,right:b.right,w:b.width,h:b.height}};const bar=r('.sh-bar');const items=[...document.querySelectorAll('.sh-bar a, .sh-bar select, .sh-bar button, .sh-bar .sh-synth')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());return{bar,maxRight:Math.max(...items.filter(b=>b.top<bar.bottom).map(b=>b.right)),docW:document.documentElement.scrollWidth,next:r(${JSON.stringify(path === "/city" ? ".c-bar" : "header.bar")}),hud:r(${JSON.stringify(path === "/city" ? "#where" : ".hud.timeline")})}})()`);
				assert.ok(m.bar.h <= 100, `barra demasiado alta: ${m.bar.h}`);
				const spill = await p.eval("(()=>{const b=document.querySelector('.sh-bar').getBoundingClientRect();return [...document.querySelectorAll('.sh-tools > *, .sh-lenses, .sh-id')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect()).filter(r=>r.bottom>b.bottom+0.5||r.top<b.top-0.5||r.right>390.5).length})()");
				assert.equal(spill, 0, "controles de la barra fuera de la barra");
				assert.ok(m.docW <= 391, `desborda a lo ancho: ${m.docW}`);
				assert.ok(m.next.top >= m.bar.bottom - 0.5, "la barra tapa la cabecera de la lente");
				if (m.hud) assert.ok(m.hud.top >= m.bar.bottom - 0.5, "la barra tapa el HUD");
			}
		} finally {
			await p.setViewport(1440, 900);
		}
	});
});

describe("S6 · idioma por defecto y contraste", () => {
	it("sin fijar idioma, el valor por omisión es inglés y <html lang> sigue al idioma", T, async () => {
		process.env.RASTRO_LANG = "";
		try {
			await p.goto(`${server.base}/report?legend=0`);
			await p.eval("localStorage.removeItem('rastro.lang')");
			await open("/report", "?legend=0");
			assert.equal(await p.eval("document.documentElement.lang"), "en");
			assert.equal(await p.eval(`document.querySelector('.sh-room[data-room="data"]').textContent`), "Country data");
			await open("/story", "?lang=es&legend=0");
			assert.match(await p.eval("document.documentElement.lang"), /^es/);
			assert.equal(await p.eval(`document.querySelector('.sh-room[data-room="data"]').textContent`), "Datos del país");
		} finally {
			await p.eval("localStorage.removeItem('rastro.lang')");
			pinLanguage("es");
		}
	});
	it("los colores de la barra pasan WCAG AA (4.5:1) en texto normal", () => {
		const hex = (h) => h.match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
		const L = (h) => {
			const [r, g, b] = hex(h);
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const ratio = (a, b) => {
			const [x, y] = [L(a), L(b)].sort((m, n) => n - m);
			return (x + 0.05) / (y + 0.05);
		};
		// Pares que usa shell.css: texto sobre la barra, sala actual, lente actual, insignia, selector.
		for (const [fg, bg] of [["f4f7f2", "182e2b"], ["d7e3dc", "182e2b"], ["182e2b", "fffef8"], ["ffffff", "08695f"], ["6b3606", "f5e9cf"], ["ffffff", "23403b"], ["08695f", "fffef8"], ["4b625b", "fffef8"]])
			assert.ok(ratio(fg, bg) >= 4.5, `${fg} sobre ${bg}: ${ratio(fg, bg).toFixed(2)}`);
	});
});