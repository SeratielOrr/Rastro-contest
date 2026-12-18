import { request } from "node:http";
// Auditoría del formulario de campaña y su reporte (lugares, roles, API, documentación).
// Uso: node --test tests/auditoria-campana.mjs   (desde rastro-app)
// Los casos con { todo } son hallazgos abiertos: se ven en el conteo pero no rompen la corrida.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { createApp } from "../src/server/http.ts";
import { runCampaign } from "../src/campaign/run.ts";
import { campaignPlan } from "../src/campaign/standard.ts";
import { csvFor, csvSegments, dailyPlan } from "../web/campaign-form.js";
import {
	COUNTRY_MIX_2024,
	placeTable,
	reweight,
	reweightTable,
	roleTable,
	rolesCompareTable,
} from "../web/campaign-report.js";
import {
	PLACES,
	card,
	countryMix,
	effects,
	minsFor,
	normalize,
	presetOf,
	presets,
	warnings,
} from "../web/places.js";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const example = JSON.parse(read("spec/campaign/example.json"));
const ficha = JSON.parse(read("web/mx-indicadores-lugar.json"));
const fuente = JSON.parse(read("src/campaign/mx-2024-lugares.json"));
const tablero = JSON.parse(read("../datos/mexico/dashboard/indicadores_por_lugar.json"));
const pais = { cdmx: 8, ciudad_grande: 43, ciudad_chica: 29, rural: 20 };
const rural = { cdmx: 0, ciudad_grande: 0, ciudad_chica: 0, rural: 100 };
const plan = (extra = {}) => campaignPlan({ ...example, ...extra }).campaign;

let server, base;
before(async () => {
	server = createApp();
	await new Promise((r) => server.listen(0, "127.0.0.1", r));
	base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));
// Cada POST abre su propia conexión: las pruebas síncronas largas (runCampaign) bloquean el
// proceso y una conexión reutilizada puede llegar cerrada (ECONNRESET intermitente).
const post = (path, body, headers = { "Content-Type": "application/json" }) =>
	new Promise((ok, fail) => {
		const data = typeof body === "string" ? body : JSON.stringify(body);
		const req = request(base + path, { method: "POST", headers: { ...headers, "Content-Length": Buffer.byteLength(data) }, agent: false }, (res) => {
			let text = "";
			res.setEncoding("utf8");
			res.on("data", (c) => (text += c));
			res.on("end", () => ok({ status: res.statusCode, ok: res.statusCode < 300, json: async () => JSON.parse(text), text: async () => text }));
		});
		req.on("error", fail);
		req.end(data);
	});

// F1-F3 · API /api/campaign
test("API plan: places y roles viajan en la campaña validada", async () => {
	const res = await post("/api/campaign/plan", { ...example, places: pais, roles: "comparar" });
	assert.equal(res.status, 200);
	const { campaign } = await res.json();
	assert.deepEqual(campaign.places, pais);
	assert.equal(campaign.roles, "comparar");
});
test("API plan: lugares que no suman 100, decimales y roles raros se rechazan en español", async () => {
	for (const [extra, texto] of [
		[{ places: { cdmx: 50, ciudad_grande: 40, ciudad_chica: 5, rural: 4 } }, /sumar 100/],
		[{ places: { cdmx: 0.5, ciudad_grande: 49.5, ciudad_chica: 25, rural: 25 } }, /entero/],
		[{ places: { cdmx: 100 } }, /entero/],
		[{ places: { ...pais, extra: 0 } }, /no pertenecen/],
		[{ roles: "otro" }, /roles en el hogar/],
	]) {
		const res = await post("/api/campaign/plan", { ...example, ...extra });
		assert.equal(res.status, 400, JSON.stringify(extra));
		assert.match((await res.json()).error, texto);
	}
});
test("API campaña: con places y roles «comparar» trae byPlace, byRole, rolesCompare y offlineSkipped", async () => {
	const res = await post("/api/campaign", { ...example, places: pais, roles: "comparar" });
	assert.equal(res.status, 200);
	const d = await res.json();
	for (const k of ["byPlace", "byRole", "rolesCompare", "offlineSkipped"]) assert.ok(d[k], k);
	assert.deepEqual(Object.keys(d.byPlace.A), ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]);
	const total = Object.values(d.byPlace.A).reduce((n, r) => n + r.population, 0);
	assert.equal(total, example.population);
	assert.deepEqual(Object.keys(d.rolesCompare), ["mexico", "neutral"]);
});
test("API campaña: sin places no hay campos de lugar ni de roles, aunque pidas «comparar»", async () => {
	const d = await (await post("/api/campaign", { ...example, roles: "comparar" })).json();
	for (const k of ["byPlace", "byRole", "rolesCompare", "offlineSkipped"]) assert.equal(k in d, false, k);
});
test("API campaña: 415 sin JSON, 413 si pesa más de 64 KiB, 405 con GET", async () => {
	assert.equal((await post("/api/campaign", "{}", { "Content-Type": "text/plain" })).status, 415);
	assert.equal((await post("/api/campaign", "x".repeat(70000))).status, 413);
	assert.equal((await fetch(`${base}/api/campaign`)).status, 405);
});
test("el servidor entrega la ficha por lugar y es la misma que usa la pantalla", async () => {
	const res = await fetch(`${base}/mx-indicadores-lugar.json`);
	assert.equal(res.status, 200);
	assert.deepEqual(await res.json(), ficha);
});

// F4 · datos coherentes entre pantalla, motor y datos de INEGI
test("la ficha de la pantalla coincide con datos/mexico/dashboard/indicadores_por_lugar.json", () => {
	assert.deepEqual(ficha.lugares, tablero.lugares);
	assert.deepEqual(Object.keys(ficha.indicadores), Object.keys(tablero.indicadores));
});
test("las mezclas del país de pantalla, reporte y motor coinciden (±0.05 pp)", () => {
	for (const k of PLACES.map((p) => p.key)) {
		const motor = fuente.mezcla_pais[k] * 100;
		assert.ok(Math.abs(ficha.lugares[k].pct_adultos_pais - motor) < 0.05, `ficha ${k}`);
		assert.ok(Math.abs(COUNTRY_MIX_2024[k] - motor) < 0.05, `reporte ${k}`);
	}
	assert.deepEqual(countryMix(ficha), pais);
});
test("cada indicador de la ficha tiene etiqueta, fuente y valor en los cuatro lugares", () => {
	for (const [k, info] of Object.entries(ficha.indicadores)) {
		assert.ok(info.etiqueta && info.fuente, k);
		for (const l of PLACES) assert.equal(typeof ficha.lugares[l.key].ficha[k], "number", `${l.key}/${k}`);
	}
});

// F5 · mezclas, avisos y «¿Cómo afecta esto?»
test("los siete botones de mezcla se reconocen y Personalizar es lo demás", () => {
	for (const p of presets(ficha)) assert.equal(presetOf(ficha, p.mix), p.id);
	assert.equal(presetOf(ficha, normalize({ cdmx: 2, ciudad_grande: 46, ciudad_chica: 31, rural: 21 })), "custom");
});
test("«Solo Ciudad de México» y «Solo ciudades» tienen efectos en lenguaje llano", () => {
	const mix = (id) => presets(ficha).find((p) => p.id === id).mix;
	assert.match(effects(ficha, mix("cdmx")).join(" "), /Población más rica/);
	assert.match(effects(ficha, mix("cdmx")).join(" "), /Más alcance digital/);
	assert.match(effects(ficha, mix("ciudades")).join(" "), /./);
	assert.ok(card(ficha, mix("cdmx")).every((r) => r.valueText && r.countryText && r.diffText));
});
test("bajar CDMX a 2 % con 1 000 Mins avisa de ±22 puntos de error", () => {
	const mix = normalize({ cdmx: 2, ciudad_grande: 46, ciudad_chica: 31, rural: 21 });
	const aviso = warnings(mix, 1000).find((w) => w.key === "cdmx");
	assert.equal(aviso.kind, "small");
	assert.match(aviso.text, /20 Mins.*±22/);
});
test("H-02: los Mins que muestra la pantalla por lugar suman la población (todas las mezclas)", () => {
	for (const pop of [90, 300, 1000, 10000])
		for (const p of presets(ficha))
			assert.equal(Object.values(minsFor(p.mix, pop)).reduce((a, b) => a + b, 0), pop, `${p.id}@${pop}`);
	let seed = 7;
	const rnd = () => {
		seed = (seed * 1103515245 + 12345) % 2147483648;
		return seed / 2147483648;
	};
	for (let i = 0; i < 2000; i++) {
		const mix = normalize({ cdmx: rnd() * 100, ciudad_grande: rnd() * 100, ciudad_chica: rnd() * 100, rural: rnd() * 100 });
		const pop = [90, 300, 1000, 10000][i % 4];
		const m = minsFor(mix, pop);
		assert.equal(Object.values(m).reduce((a, b) => a + b, 0), pop);
		for (const k of Object.keys(mix)) assert.ok(Math.abs(m[k] - (mix[k] * pop) / 100) < 1, "cada lugar queda a menos de 1 Min de su parte exacta");
	}
	assert.deepEqual(minsFor({ cdmx: 25, ciudad_grande: 25, ciudad_chica: 25, rural: 25 }, 90), { cdmx: 23, ciudad_grande: 23, ciudad_chica: 22, rural: 22 });
});

// F6 · reporte
test("la tabla «tu mezcla contra el país» no sale si la mezcla ya es la del país", () => {
	const byPlace = { A: {}, B: {} };
	for (const k of Object.keys(COUNTRY_MIX_2024))
		for (const arm of ["A", "B"])
			byPlace[arm][k] = { population: Math.round(COUNTRY_MIX_2024[k] * 100), online: 1, reached: 1, intent: 0, priceBlocked: 0 };
	assert.equal(reweight(byPlace).sameMix, true);
	assert.equal(reweightTable({ byPlace }), "");
});
test("Solo rural: el reporte avisa que el país no se puede estimar y cuenta las entregas no hechas", () => {
	const d = runCampaign(plan({ places: rural, coverage: 100, delivery: "coverage" }));
	assert.ok(d.offlineSkipped.total > 0, "con cobertura 100 % algunos rurales no tienen internet");
	const html = placeTable({ byPlace: d.byPlace, offlineSkipped: d.offlineSkipped });
	assert.match(html, /Rural/);
	assert.doesNotMatch(html, /Ciudad grande/);
	assert.match(html, /entregas directas no se hicieron/);
	const cmp = reweightTable({ byPlace: d.byPlace });
	assert.match(cmp, /No se puede estimar el total del país/);
	assert.match(cmp, /sin datos/);
});
test("tabla por papel: con roles «mexico» hay papeles de pareja y «Sin pareja»", () => {
	const d = runCampaign(plan({ places: pais, roles: "mexico" }));
	const html = roleTable({ byRole: d.byRole });
	for (const t of ["Provee", "Trabaja y cuida", "Cuida", "Sin pareja"]) assert.ok(html.includes(t), t);
	assert.doesNotMatch(html, /undefined|NaN/);
	const total = Object.values(d.byRole.A).reduce((n, r) => n + r.population, 0);
	assert.equal(total, example.population);
});
test("tabla de roles México contra neutral: viene de la corrida real y la diferencia es México − neutral", () => {
	const d = runCampaign(plan({ places: pais, roles: "comparar" }));
	const html = rolesCompareTable({ rolesCompare: d.rolesCompare });
	assert.match(html, /Roles: como en México contra neutral/);
	assert.match(html, /Toda la población/);
	const a = d.rolesCompare.mexico.A, b = d.rolesCompare.neutral.A;
	assert.equal(a.population, b.population);
	assert.equal(a.priceBlocked === b.priceBlocked, false, "el costo del cuidado cambia el dinero disponible entre modos");
});
test("el nombre de un papel desconocido se escapa en el HTML", () => {
	const html = roleTable({ byRole: { A: { "<img src=x onerror=1>": { population: 5, reached: 1, intent: 0, priceBlocked: 0 } } } });
	assert.doesNotMatch(html, /<img/);
});
test("determinismo: la misma campaña con lugares y roles repite run y cifras", () => {
	const a = runCampaign(plan({ places: pais, roles: "comparar" }));
	const b = runCampaign(plan({ places: pais, roles: "comparar" }));
	assert.equal(a.run, b.run);
	assert.deepEqual(a.byPlace, b.byPlace);
	assert.deepEqual(a.rolesCompare, b.rolesCompare);
});
test("H-01: con «Como el país» y la casilla activa, places viaja y los roles se simulan", async () => {
	const { placesValue } = await import("../web/places.js");
	const country = countryMix(ficha);
	assert.equal(placesValue(country, country, false), undefined, "sin la casilla, la mezcla del país no se guarda");
	assert.deepEqual(placesValue(country, country, true), country, "con la casilla se guarda aunque sea la del país");
	assert.deepEqual(placesValue(rural, country, false), rural, "otra mezcla siempre se guarda");
	const d = runCampaign(plan({ places: placesValue(country, country, true), roles: "comparar" }));
	assert.ok(d.rolesCompare && d.byRole, "con la casilla, «Comparar las dos» simula los roles");
	const ui = read("web/campaign.js");
	assert.match(ui, /id="cwPlacesOn"/, "la casilla existe en el formulario");
	assert.match(ui, /no usa lugares ni roles/, "la pantalla avisa cuando los roles no se simulan");
});

// F7 · importar / exportar
test("CSV: el prefijo contra fórmulas cambia el nombre al reimportar", () => {
	const seg = (name) => ({ id: "fest", name, description: "d", weight: 100, fit: 50, minAge: 18, maxAge: 75, interests: ["a", "b"], openness: 50, income: 100, margin: 5 });
	const back = csvSegments(csvFor([seg("=SUMA(1)"), seg("Normal")]));
	assert.equal(back[0].name, "'=SUMA(1)");
	assert.equal(back[1].name, "Normal");
});
test("calendario: los contactos por día suman lo directo y no dejan días fuera", () => {
	for (const [days, direct] of [[7, 600], [30, 17], [1, 5], [14, 0]]) {
		const plan = dailyPlan({ days, segments: [{ direct }] });
		assert.equal(plan.length, days);
		assert.equal(plan.reduce((a, b) => a + b, 0), direct);
	}
});

// F8 · documentación
test("H-03: CAMPANAS.md explica lugares y roles a quien usa la app; ESTANDAR-CAMP-1.md, las entradas y claves nuevas", () => {
	const guia = read("docs/CAMPANAS.md");
	for (const t of ["¿Dónde vive tu población?", "Usar lugares y roles en la simulación", "Roles en el hogar", "Comparar con el país", "Resultados por papel en el hogar", "Como en México"])
		assert.ok(guia.includes(t), `CAMPANAS.md no menciona «${t}»`);
	assert.match(guia, /ESTANDAR-CAMP-1\.md#8-lugares-y-roles-en-el-hogar/);
	const est = read("docs/ESTANDAR-CAMP-1.md");
	assert.match(est, /^## 8\. Lugares y roles en el hogar$/m);
	for (const k of ["places", "roles", "byPlace", "byRole", "rolesCompare", "offlineSkipped", "min.place", "min.couple", "min.cover"])
		assert.ok(est.includes(k), `ESTANDAR-CAMP-1.md no menciona ${k}`);
	// Las claves documentadas existen de verdad en la respuesta.
	const d = runCampaign(plan({ places: pais, roles: "comparar" }));
	for (const k of ["byPlace", "byRole", "rolesCompare", "offlineSkipped"]) assert.ok(k in d, k);
	for (const k of ["population", "online", "reached", "intent", "priceBlocked", "priceBlockedReached"]) assert.ok(k in d.byPlace.A.cdmx, `byPlace.${k}`);
	for (const k of ["trabaja_y_cuida", "trabaja", "cuida_y_trabaja_poco", "provee", "cuida", "sin_empleo", "sin_pareja"]) assert.ok(k in d.byRole.A, `byRole.${k}`);
	for (const k of ["population", "reach", "reached", "intent", "priceBlocked"]) assert.ok(k in d.rolesCompare.mexico.A, `rolesCompare.${k}`);
});

test("CAMPANAS.md explica cómo leer las tablas nuevas y los errores de lugares, con los mismos textos que la pantalla y la API", async () => {
	const guia = read("docs/CAMPANAS.md");
	for (const t of ["Resultados por lugar", "Con tu mezcla / Si la población fuera como el país", "sin datos", "Comparar con el país", "Resultados por papel en el hogar", "Roles: como en México contra neutral", "8.19 / 42.84 / 29.15 / 19.82"])
		assert.ok(guia.includes(t), `CAMPANAS.md no menciona «${t}»`);
	const rep = read("web/campaign-report.js");
	for (const t of ["Resultados por lugar", "Resultados por papel en el hogar", "Roles: como en M"]) assert.ok(rep.includes(t), `el informe no usa «${t}»`);
	for (const [bad, msg] of [
		[{ places: { cdmx: 50, ciudad_grande: 40, ciudad_chica: 5, rural: 4 } }, "Los porcentajes de los lugares deben sumar 100 %."],
		[{ roles: "otro" }, "Elige los roles en el hogar: como en México, neutral o comparar."],
	]) {
		const res = await post("/api/campaign/plan", { ...example, ...bad });
		assert.equal(res.status, 400);
		const { error } = await res.json();
		assert.equal(error, msg);
		assert.ok(guia.includes(msg), `CAMPANAS.md no trae el mensaje «${msg}»`);
	}
});

test("mejoras proactivas: sin servidor, el formulario, el ejemplo y «Comparar con el país» avisan en español", () => {
	const c = read("web/campaign.js");
	assert.match(c, /import \{[^}]*NETWORK_ERROR[^}]*\} from "\.\/app\.js"/);
	assert.match(c, /throw Error\(res \? "La respuesta del servidor no es válida\." : NETWORK_ERROR\)/);
	assert.match(c, /function getStatic\(/);
	assert.doesNotMatch(c, /fetch\("\/campaign-example\.json"\)\.then\(\(r\) => r\.json\(\)\)/);
	// El recorrido de navegador está en docs/auditoria/pruebas-campana/errores-red.mjs.
});

test("mejoras proactivas: un segundo «Lanzar simulación» mientras se cierra el formulario no hace nada", () => {
	assert.match(read("web/campaign.js"), /function advance\(\) \{\s*\/\/[^\n]*\n\s*if \(!draft \|\| !sheet\.open\) return;/);
});
