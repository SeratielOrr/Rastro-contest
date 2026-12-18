import {
	addressCode,
	addressOf,
	barrioRect,
	blockRect,
	boxOf,
	buildingTile,
	cityPlazaRect,
	distanceToPolyline,
	fit,
	HOME_STATES,
	homeState,
	intersects,
	LAYERS,
	LEVELS,
	levelFor,
	occupiedRect,
	pan,
	placeAt,
	project,
	routeLevel,
	TW,
	toWorld,
	unproject,
	zoomAt,
} from "./city-core.js";
import { drawCity, drawShape, SEGMENT_COLORS } from "./city-draw.js";
import { ARRIVED_COLORS, BUNDLE_LAYERS, bundleQuery, chainParam, reportLink, segmentParam } from "./city-core.js";

const $ = (id) => document.getElementById(id);
const canvas = $("map");
const ctx = canvas.getContext("2d");
const detail = $("detail");
const h = (v) =>
	String(v ?? "").replace(
		/[&<>"']/g,
		(c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
	);
const n = (v) => (typeof v === "number" ? v.toLocaleString("es-MX") : "—");
const pct = (a, b) => (b ? `${((100 * a) / b).toLocaleString("es-MX", { maximumFractionDigits: 1 })} %` : "—");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const params = new URLSearchParams(location.search);
const state = {
	case: params.get("caso") ?? "bolsillo",
	arm: params.get("arm") === "A" ? "A" : "B",
	day: Number.isInteger(Number(params.get("dia"))) && Number(params.get("dia")) > 0 ? Number(params.get("dia")) : null,
	seq: Number.isInteger(Number(params.get("salto"))) && Number(params.get("salto")) > 0 ? Number(params.get("salto")) : null,
	layer: LAYERS[params.get("capa")] ? params.get("capa") : "alcance",
	segment: params.get("segmento") ?? "",
	// Lugar de México y papel en el hogar: solo en casos con lugares (Bolsillo en México).
	place: params.get("lugar") ?? "",
	role: params.get("papel") ?? "",
	tab: ["place", "min", "thread", "route", "market"].includes(params.get("pestana")) ? params.get("pestana") : params.get("segmento") ? "market" : "place",
	level: 0,
	cam: { x: 0, y: 0, scale: 0.3 },
	sel: { barrio: null, block: null, building: null, person: null },
	thread: null,
	threadData: null,
	route: null,
	homeFilter: null,
	back: [],
	playing: null,
	expectRun: params.get("run"),
	// T11 · Caso leído de un run bundle: /city?run=<id>[&min=][&segment=dim:valor][&chain=id,id,…].
	bundle: null,
	chain: chainParam(params.get("chain")),
	chainData: null,
};
const data = { summary: null, blocks: new Map(), routes: [], routeLevel: "barrio" };
// Filtros activos para las lecturas del servidor: segmento, lugar y papel.
const filters = () => ({ ...(state.segment ? { segment: state.segment } : {}), ...(state.place ? { place: state.place } : {}), ...(state.role ? { role: state.role } : {}) });
const ROLE_NAMES = {
	provee: "Provee",
	trabaja: "Trabaja (los dos trabajan)",
	trabaja_y_cuida: "Trabaja y cuida",
	cuida_y_trabaja_poco: "Cuida y trabaja poco",
	cuida: "Cuida",
	sin_empleo: "Ninguno trabaja",
	sin_pareja: "Sin pareja",
};
const PLACE_ORDER = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"];
const roleName = (k) => ROLE_NAMES[k] ?? k;
let lugares = null;
const loadLugares = () => (lugares ??= fetch("/mx-indicadores-lugar.json").then((r) => (r.ok ? r.json() : null)).catch(() => null));
const placeName = (k, L) => L?.lugares?.[k]?.nombre ?? k;
const stats = { frames: 0, last: null, requests: 0, cancelled: 0, stale: 0, frameTimes: [] };
window.__city = { state, data, stats };
// Medición de fotogramas en pruebas (T11): el mismo render que usa ?medir.
window.__cityRender = () => render();

// ---- Lecturas con cancelación y versión --------------------------------
const pending = new Map();
async function read(key, path, query = {}) {
	pending.get(key)?.abort();
	const ctrl = new AbortController();
	pending.set(key, ctrl);
	const all = { arm: state.arm, ...(state.day ? { day: state.day } : {}), ...(state.seq ? { seq: state.seq } : {}), ...query };
	// Un valor vacío quita el parámetro (por ejemplo, el hilo completo sin salto).
	const q = new URLSearchParams(Object.entries(all).filter(([, v]) => v !== "" && v !== null && v !== undefined));
	stats.requests++;
	try {
		if (state.case === "run") q.set("run", state.bundle);
		const res = await fetch(`/api/city/${state.case}/${path}?${q}`, { signal: ctrl.signal });
		const body = await res.json();
		if (!res.ok) throw Error(body.error ?? "No se pudo leer la ciudad.");
		if (data.summary && body.version && body.version !== data.summary.version && path !== "summary") {
			stats.stale++;
			return null;
		}
		return body;
	} catch (e) {
		if (e.name === "AbortError") {
			stats.cancelled++;
			return null;
		}
		throw e;
	} finally {
		if (pending.get(key) === ctrl) pending.delete(key);
	}
}
const BLOCK_CACHE = 80;
const blockKey = (i) => `${state.case}/${state.arm}/${state.day}/${state.seq ?? ""}/${i}`;
async function loadBlock(i) {
	const k = blockKey(i);
	if (data.blocks.has(k)) {
		const v = data.blocks.get(k);
		data.blocks.delete(k);
		data.blocks.set(k, v);
		return v;
	}
	const body = await read(`block:${i}`, "block", { index: i });
	if (!body || k !== blockKey(i)) return null;
	data.blocks.set(k, body);
	while (data.blocks.size > BLOCK_CACHE) data.blocks.delete(data.blocks.keys().next().value);
	return body;
}

let noticeCount = 0;
function notice(text) {
	const el = $("status");
	el.textContent = text;
	el.hidden = !text;
	const shown = ++noticeCount;
	if (text) setTimeout(() => shown === noticeCount && (el.hidden = true), 4500);
}

// ---- Cámara ------------------------------------------------------------
let W = 0,
	H = 0;
function resize() {
	const r = canvas.getBoundingClientRect();
	const dpr = Math.min(2, devicePixelRatio || 1);
	W = r.width;
	H = r.height;
	canvas.width = Math.round(W * dpr);
	canvas.height = Math.round(H * dpr);
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	schedule();
}
new ResizeObserver(resize).observe(canvas);

function setCam(cam, remember = false) {
	if (remember) pushBack();
	state.cam = cam;
	const next = levelFor(TW * cam.scale, state.level);
	if (next !== state.level) state.level = next;
	schedule();
	refreshDetailSoon();
}
function pushBack() {
	state.back.push({ cam: { ...state.cam }, sel: { ...state.sel }, tab: state.tab });
	if (state.back.length > 30) state.back.shift();
	$("back").disabled = false;
}
function goBack() {
	const prev = state.back.pop();
	$("back").disabled = !state.back.length;
	if (!prev) return;
	state.sel = prev.sel;
	state.tab = prev.tab;
	setCam(prev.cam);
	renderDetail();
}
function frame(rect) {
	return fit(rect, W || 800, H || 600);
}
function frameCity() {
	// Encuadrar la ciudad completa siempre es el nivel Ciudad. Con 10,000 Mins el encuadre
	// mide unos 14.5 px por baldosa y la histéresis lo dejaba en Barrio (H-16).
	const cam = frame(occupiedRect(data.summary?.population ?? 10000));
	state.level = 0;
	setCam(cam, true);
	state.level = Math.min(state.level, levelFor(TW * cam.scale, 0));
}
function frameBarrio(b) {
	setCam(frame(barrioRect(b)), true);
}
function frameBlock(i) {
	setCam(frame(blockRect(i)), true);
}
function frameBuilding(b) {
	const t = buildingTile(b);
	const c = project(t.x + 0.5, t.y + 0.5, 20);
	setCam({ x: c.x, y: c.y, scale: Math.max(2.6, state.cam.scale) }, true);
}

// ---- Dibujo ------------------------------------------------------------
let raf = 0;
function schedule() {
	if (raf) return;
	// En pestañas ocultas o sin pintado, requestAnimationFrame puede no llegar.
	raf = requestAnimationFrame(render);
	setTimeout(() => raf && (cancelAnimationFrame(raf), render()), 120);
}
let lastStats = null;
// Índices por barrio y manzana del resumen: se arman una vez por resumen, no en cada fotograma.
const cellCache = new WeakMap();
function cellMaps(s) {
	let m = cellCache.get(s);
	if (!m) {
		m = { barrios: new Map(s.barrios.cells.map((c) => [c.index, c])), manzanas: new Map(s.manzanas.cells.map((c) => [c.index, c])) };
		cellCache.set(s, m);
	}
	return m;
}
function visibleBlocks() {
	const out = [];
	const pop = data.summary?.population ?? 0;
	for (let i = 0; i < Math.ceil(pop / 100); i++) {
		const r = blockRect(i);
		if (intersects(boxOf(state.cam, W, H, r.x, r.y, r.w, r.h, 60), W, H)) out.push(i);
	}
	return out;
}
function render() {
	raf = 0;
	document.body.dataset.render = `${Boolean(data.summary)}/${W}x${H}`;
	if (!data.summary || !W) return;
	const t0 = performance.now();
	const s = data.summary;
	const blocks = new Map();
	const wanted = state.level >= 2 ? visibleBlocks() : [];
	for (const i of wanted) {
		const b = data.blocks.get(blockKey(i));
		if (b) blocks.set(i, state.case === "run" && state.layer === "llegada" ? arrivedBlock(b) : b);
	}
	const view = {
		cam: state.cam,
		W,
		H,
		level: state.level,
		population: s.population,
		layer: drawLayer(),
		segment: state.segment,
		place: state.place,
		role: state.role,
		groups: s.groups,
		locator: s.locator,
		...cellMaps(s),
		blocks,
		buildingOrder,
		sel: state.sel,
		routes: data.routes,
		routeLevel: data.routeLevel,
		thread: state.thread ?? (state.case === "run" && state.chain ? "chain" : null),
		selectedRoute: state.route,
		homeFilter: state.homeFilter,
		maxFigures: matchMedia("(max-width: 52rem)").matches ? 60 : 180,
	};
	lastStats = drawCity(ctx, view);
	const ms = performance.now() - t0;
	stats.frames++;
	stats.frameTimes.push(ms);
	if (stats.frameTimes.length > 240) stats.frameTimes.shift();
	stats.last = { ...lastStats, hits: lastStats.hits.length, ms, level: state.level, scale: state.cam.scale };
	canvas.dataset.frame = JSON.stringify({ b: lastStats.buildings, c: lastStats.culled, f: lastStats.figures, r: lastStats.routes, l: state.level, ms: Math.round(ms) });
	// Resumen legible por pruebas sin interfaz.
	document.body.dataset.draw = JSON.stringify({ ...stats.last, W, H, cam: state.cam });
	if (params.has("prueba")) {
		const px = ctx.getImageData(Math.round(W / 2), Math.round(H / 2), 1, 1).data;
		document.body.dataset.pixel = [...px].join(",");
		document.body.dataset.canvas = `${canvas.width}x${canvas.height}`;
	}
	updateWhere();
	const missing = wanted.filter((i) => !blocks.has(i));
	if (missing.length) loadBlocks(missing);
}
let loading = false;
async function loadBlocks(list) {
	if (loading) return;
	loading = true;
	try {
		await Promise.all(list.slice(0, 48).map(loadBlock));
	} finally {
		loading = false;
		schedule();
	}
}
let buildingOrder = [];
function sortBuildings() {
	const pop = data.summary?.population ?? 0;
	buildingOrder = Array.from({ length: Math.ceil(pop / 10) }, (_, i) => i).sort((a, b) => {
		const ta = buildingTile(a),
			tb = buildingTile(b);
		return ta.x + ta.y - (tb.x + tb.y) || ta.x - tb.x;
	});
}

function updateWhere() {
	const s = data.summary;
	if (!s) return;
	const lv = ["Ciudad", "Barrio", "Manzana", "Casa"][state.level];
	const sel = state.sel;
	const bits = [s.bundle ? `<b>${h(s.label)}</b> · ${dayText()}` : `<b>${h(s.label)}</b> · ${state.arm} · ${dayText()}`, `Nivel <b>${lv}</b>`];
	if (sel.barrio !== null) bits.push(`Barrio ${sel.barrio + 1}`);
	if (sel.block !== null) bits.push(`Manzana ${(sel.block % 10) + 1}`);
	if (sel.building !== null) bits.push(`Edificio ${(sel.building % 10) + 1}`);
	const text = bits.join(" · ");
	if ($("where").dataset.source !== text) {
		$("where").dataset.source = text;
		$("where").innerHTML = text;
		// En pantalla angosta la ubicación se recorta a una línea; el texto completo queda en el título.
		$("where").title = $("where").textContent;
	}
}
function dayText() {
	const s = data.summary;
	if (!s) return "";
	if (s.bundle) return `Round ${state.day - 1} of ${s.days - 1} (0 = the ad)`;
	let t = `Día ${state.day} de ${s.days}`;
	if (s.start) {
		const d = new Date(`${s.start}T12:00:00Z`);
		d.setUTCDate(d.getUTCDate() + state.day - 1);
		t += ` (${d.toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" })})`;
	}
	if (state.seq) t += ` · salto ${state.seq}`;
	return t;
}

// ---- Rutas -------------------------------------------------------------
async function loadRoutes() {
	const s = data.summary;
	if (!s) return;
	if (state.case === "run" && state.chain) return loadChain();
	let level = routeLevel(Math.min(state.level, 2));
	const query = { level };
	if (state.thread) {
		query.level = level = state.level >= 1 ? "edificio" : "barrio";
		query.thread = state.thread;
	} else if (state.level >= 1) {
		const c = centerPlace();
		if (state.level === 1 && c?.barrio !== undefined && c.barrio < 10) Object.assign(query, { scope: "barrio", index: c.barrio });
		else if (state.level >= 2 && c?.block !== undefined) Object.assign(query, { scope: "barrio", index: Math.floor(c.block / 10) });
	}
	Object.assign(query, filters());
	const body = await read("routes", "routes", query);
	if (!body) return;
	// En la vista de ciudad se dibujan las rutas más densas; la lista completa sigue en el panel.
	const cap = state.thread ? 400 : state.level === 0 ? 12 : 40;
	data.routes = body.routes.slice(0, cap).map((r) => ({ ...r, thread: state.thread }));
	data.routeLevel = level;
	schedule();
}
function centerPlace() {
	const w = toWorld(state.cam, W, H, W / 2, H / 2);
	const t = unproject(w.x, w.y);
	return placeAt(t.x, t.y);
}
let routeTimer = 0,
	lastRouteKey = "";
function refreshDetailSoon() {
	clearTimeout(routeTimer);
	routeTimer = setTimeout(() => {
		const c = centerPlace();
		const key = `${state.level}/${c?.barrio}/${c?.block}/${state.thread}/${state.day}/${state.seq}/${state.arm}/${state.segment}/${state.place}/${state.role}`;
		if (key !== lastRouteKey) {
			lastRouteKey = key;
			loadRoutes();
		}
	}, 160);
}

// ---- Interacción -------------------------------------------------------
const pointers = new Map();
let drag = null;
canvas.addEventListener("pointerdown", (e) => {
	canvas.setPointerCapture(e.pointerId);
	pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
	drag = { x: e.offsetX, y: e.offsetY, moved: 0, dist: null };
});
canvas.addEventListener("pointermove", (e) => {
	if (!pointers.has(e.pointerId) || !drag) return;
	const prev = pointers.get(e.pointerId);
	pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
	if (pointers.size === 2) {
		const [a, b] = [...pointers.values()];
		const dist = Math.hypot(a.x - b.x, a.y - b.y);
		if (drag.dist) setCam(zoomAt(state.cam, W, H, (a.x + b.x) / 2, (a.y + b.y) / 2, dist / drag.dist));
		drag.dist = dist;
		drag.moved += 10;
		return;
	}
	const dx = e.offsetX - prev.x,
		dy = e.offsetY - prev.y;
	drag.moved += Math.abs(dx) + Math.abs(dy);
	if (drag.moved > 4) setCam(pan(state.cam, dx, dy));
});
canvas.addEventListener("pointerup", (e) => {
	pointers.delete(e.pointerId);
	if (drag && drag.moved <= 4 && pointers.size === 0) pick(e.offsetX, e.offsetY);
	if (!pointers.size) drag = null;
});
canvas.addEventListener("pointercancel", (e) => {
	pointers.delete(e.pointerId);
	drag = null;
});
// Doble clic: acerca hacia el punto (C06). El primer clic ya seleccionó y encuadró.
canvas.addEventListener("dblclick", (e) => {
	e.preventDefault();
	setCam(zoomAt(state.cam, W, H, e.offsetX, e.offsetY, 1.4));
});
canvas.addEventListener(
	"wheel",
	(e) => {
		e.preventDefault();
		setCam(zoomAt(state.cam, W, H, e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)));
	},
	{ passive: false },
);
canvas.addEventListener("keydown", (e) => {
	const step = 60;
	const k = e.key;
	if (k === "ArrowLeft") setCam(pan(state.cam, step, 0));
	else if (k === "ArrowRight") setCam(pan(state.cam, -step, 0));
	else if (k === "ArrowUp") setCam(pan(state.cam, 0, step));
	else if (k === "ArrowDown") setCam(pan(state.cam, 0, -step));
	else if (k === "+" || k === "=") setCam(zoomAt(state.cam, W, H, W / 2, H / 2, 1.25));
	else if (k === "-") setCam(zoomAt(state.cam, W, H, W / 2, H / 2, 0.8));
	else if (k === "0") frameCity();
	else if (k === "Enter" || k === " ") pick(W / 2, H / 2);
	else if (k === "Escape" || k === "Backspace") goBack();
	else return;
	e.preventDefault();
});

function pick(x, y) {
	const hits = lastStats?.hits ?? [];
	for (let i = hits.length - 1; i >= 0; i--) {
		const hit = hits[i];
		if (hit.type === "person" && x >= hit.box.x0 && x <= hit.box.x1 && y >= hit.box.y0 && y <= hit.box.y1) return openMin(hit.id);
	}
	for (const hit of hits)
		if (hit.type === "route" && distanceToPolyline(hit.pts, x, y) < 7) return openRoute(hit.route);
	const w = toWorld(state.cam, W, H, x, y);
	// Los edificios ocupan altura: probar baldosas bajo el punto en varias alturas.
	for (const lift of [0, 10, 20, 30, 40]) {
		const t = unproject(w.x, w.y + lift);
		const p = placeAt(t.x, t.y);
		if (p?.kind === "edificio" && p.building * 10 < (data.summary?.population ?? 0)) return select(p);
	}
	const t = unproject(w.x, w.y);
	select(placeAt(t.x, t.y));
}
function select(p) {
	if (!p) return;
	pushBack();
	if (p.kind === "plaza-ciudad" || p.kind === "parque-ciudad") {
		state.sel = { barrio: null, block: null, building: null, person: state.sel.person, plaza: "ciudad" };
	} else {
		state.sel = {
			barrio: p.barrio ?? null,
			block: p.block ?? null,
			building: p.building ?? null,
			person: state.sel.person,
			plaza: p.kind === "plaza-barrio" ? "barrio" : null,
		};
		if (state.level === 0 && p.barrio !== undefined && p.barrio < 10) frameBarrio(p.barrio);
		else if (state.level === 1 && p.block !== undefined) frameBlock(p.block);
		else if (state.level === 2 && p.building !== undefined) frameBuilding(p.building);
	}
	state.tab = "place";
	renderDetail();
	schedule();
}

// ---- Panel -------------------------------------------------------------
function tabs() {
	for (const b of document.querySelectorAll("[data-tab]")) {
		const on = b.dataset.tab === state.tab;
		b.setAttribute("aria-selected", String(on));
		b.tabIndex = on ? 0 : -1;
	}
	detail.setAttribute("aria-labelledby", `tab-${state.tab}`);
	if (data.summary) writeUrl();
}
// Patrón WAI-ARIA de pestañas: flechas, Inicio y Fin mueven el foco y activan la pestaña.
document.querySelector(".c-tabs").addEventListener("keydown", (e) => {
	const list = [...document.querySelectorAll("[data-tab]")];
	const i = list.indexOf(document.activeElement);
	if (i < 0) return;
	const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
	if (next === undefined) return;
	e.preventDefault();
	const b = list[(next + list.length) % list.length];
	b.focus();
	b.click();
});
document.querySelector(".c-tabs").addEventListener("click", (e) => {
	const b = e.target.closest("[data-tab]");
	if (!b) return;
	state.tab = b.dataset.tab;
	renderDetail();
});
detail.addEventListener("click", (e) => {
	const t = e.target.closest("[data-go]");
	if (!t) return;
	const [kind, value] = [t.dataset.go, t.dataset.value];
	if (kind === "min") {
		// Desde la lista de resultados, además de abrir la ficha, el mapa viaja a su casa (H-02).
		if (t.closest("[data-results]")) locate(value);
		openMin(value);
	}
	else if (kind === "thread") openThread(value);
	else if (kind === "place" || kind === "role") {
		state[kind] = state[kind] === value ? "" : value;
		refresh();
	}
	else if (kind === "barrio") {
		// Abre el panel del barrio además de encuadrarlo (H-18).
		pushBack();
		state.sel = { barrio: Number(value), block: null, building: null, person: state.sel.person, plaza: null };
		frameBarrio(Number(value));
		state.tab = "place";
		renderDetail();
	}
	else if (kind === "block") {
		state.sel = { ...state.sel, block: Number(value), barrio: Math.floor(Number(value) / 10), building: null };
		frameBlock(Number(value));
		renderDetail();
	} else if (kind === "building") {
		const b = Number(value);
		state.sel = { ...state.sel, building: b, block: Math.floor(b / 10), barrio: Math.floor(b / 100) };
		frameBuilding(b);
		renderDetail();
	} else if (kind === "locate") locate(value);
	else if (kind === "event") jumpToEvent(Number(t.dataset.day), Number(t.dataset.seq));
	else if (kind === "route-page") openRoute(state.route, Number(value));
	else if (kind === "tab") {
		state.tab = value;
		renderDetail();
	}
});
detail.addEventListener("change", (e) => {
	if (e.target.name === "home") {
		const on = [...detail.querySelectorAll("input[name=home]:checked")].map((x) => x.value);
		state.homeFilter = on.length === Object.keys(HOME_STATES).length ? null : new Set(on);
		schedule();
	}
	if (e.target.id === "marketSeg") {
		state.segment = e.target.value;
		$("segment").value = state.segment;
		refresh();
	}
});

const kpi = (label, v, base) => `<div class="c-kpi"><b>${n(v)}</b><span>${h(label)}${base !== undefined ? ` · ${pct(v, base)}` : ""}</span></div>`;
// Bolsillo en México: cifras por lugar y por papel, y la ficha del lugar contra el país (filas 54 a 56).
function mexicoBlock(s) {
	const L = lugares && typeof lugares.then !== "function" ? lugares : null;
	if (!L) loadLugares().then((x) => { lugares = x; renderDetailSoon(); controls(); });
	const mx = s.mexico;
	const ps = [...mx.places].sort((a, b) => PLACE_ORDER.indexOf(a.id) - PLACE_ORDER.indexOf(b.id));
	const row = (name, t) => `<tr><th scope="row">${name}</th><td>${n(t.residents)}</td><td>${n(t.reached)} · ${pct(t.reached, t.residents)}</td><td>${n(t.intent)} · ${pct(t.intent, t.reached)}</td></tr>`;
	const head = (first) => `<thead><tr><th scope="col">${first}</th><th scope="col">Residentes</th><th scope="col">Alcanzados</th><th scope="col">Intención</th></tr></thead>`;
	const places = `<h3>Lugares de México</h3><table class="c-table" id="cityPlaces"><caption class="c-sr">Residentes, alcanzados e intención por lugar de México</caption>${head("Lugar")}<tbody>${ps.map((x) => row(`<button class="c-link" data-go="place" data-value="${h(x.id)}">${h(placeName(x.id, L))}</button>`, x)).join("")}</tbody></table>
	<p class="c-muted">Los Mins se reparten como los adultos del país (Censo 2020). El lugar cambia su dinero, su tiempo y su acceso a internet; la casa en el mapa no es su ubicación real.</p>`;
	const roles = `<h3>Papel en el hogar</h3><table class="c-table" id="cityRoles"><caption class="c-sr">Residentes, alcanzados e intención por papel en el hogar</caption>${head("Papel")}<tbody>${mx.roles.map((x) => row(`<button class="c-link" data-go="role" data-value="${h(x.id)}">${h(roleName(x.id))}</button>`, x)).join("")}</tbody></table>
	<p class="c-muted">Roles como en México: en pareja, quién cuida y quién trabaja sale de los datos de uso del tiempo. Más en docs/CAMPANAS.md.</p>`;
	return places + (L ? fichaPais(L, state.place) : "<p>Cargando la ficha contra el país…</p>") + roles;
}
// Ficha de un lugar (o de la mezcla del país) contra el promedio nacional, con su fuente.
function fichaPais(L, place) {
	const ids = Object.keys(L.lugares);
	const w = Object.fromEntries(ids.map((k) => [k, L.lugares[k].pct_adultos_pais]));
	const total = ids.reduce((a, k) => a + w[k], 0);
	const pais = (ind) => ids.reduce((a, k) => a + (L.lugares[k].ficha[ind] ?? 0) * w[k], 0) / total;
	const fmt = (v) => v.toLocaleString("es-MX", { maximumFractionDigits: 1 });
	const rows = Object.entries(L.indicadores)
		.map(([ind, meta]) => {
			const p = pais(ind);
			const v = place ? L.lugares[place]?.ficha[ind] : null;
			return `<tr><th scope="row">${h(meta.etiqueta)} <span class="c-muted">· ${h(meta.fuente)}</span></th>${place ? `<td>${fmt(v)}</td>` : ""}<td>${fmt(p)}</td>${place ? `<td>${v - p > 0 ? "+" : ""}${fmt(v - p)}</td>` : ""}</tr>`;
		})
		.join("");
	const title = place ? `Ficha de ${h(placeName(place, L))} contra el país` : "Ficha del país";
	return `<h3>${title}</h3><table class="c-table" id="cityFicha"><caption class="c-sr">${title}</caption><thead><tr><th scope="col">Indicador</th>${place ? `<th scope="col">${h(placeName(place, L))}</th>` : ""}<th scope="col">País</th>${place ? '<th scope="col">Diferencia</th>' : ""}</tr></thead><tbody>${rows}</tbody></table>
	<p class="c-muted">${place ? "Elige otro lugar con el filtro «Lugar» o en la tabla de arriba." : "Elige un lugar con el filtro «Lugar» o en la tabla de arriba para compararlo."} El país es el promedio de los cuatro lugares ponderado por sus adultos.</p>`;
}
function tallyBlock(t, title) {
	return `<h3>${h(title)}</h3><div class="c-kpis">
	${kpi("Residentes", t.residents)}${kpi("Alcanzados", t.reached, t.residents)}${kpi("Por anuncio", t.direct)}${kpi("Por otro Min", t.social)}
	${kpi("Leyeron titular", t.readers)}${kpi("Publicaron", t.authors)}${kpi("Apoyo", t.support, t.reached)}${kpi("Crítica", t.criticism, t.reached)}
	${kpi("Intención", t.intent, t.reached)}${kpi("Silencio", t.silent, t.reached)}${kpi("Entregas sociales", t.deliveries)}</div>
	<p class="c-muted">Silencio: alcanzados sin publicar ni reaccionar. No indica rechazo. Una persona puede apoyar y criticar.</p>`;
}
let detailTimer = 0;
function renderDetailSoon() {
	clearTimeout(detailTimer);
	detailTimer = setTimeout(renderDetail, 120);
}
async function renderDetail() {
	tabs();
	const s = data.summary;
	if (!s) return;
	const tab = state.tab;
	if (tab === "min") return renderMin();
	if (tab === "thread") return renderThread();
	if (tab === "route") return renderRoute();
	if (tab === "market") return renderMarket();
	const sel = state.sel;
	if (sel.plaza === "ciudad" || sel.barrio === null) {
		// Cuarta columna: la capa elegida, salvo que ya sea Residentes o Alcanzados (H-19).
		const key = layerDef()?.key;
		const extra = key && key !== "reached";
		detail.innerHTML = `<h2>${sel.plaza === "ciudad" ? "Plaza de la ciudad · resumen urbano" : "Ciudad"}</h2>
		<p class="c-muted">Resumen urbano: suma de todos los barrios. No es una plaza con personas presentes.</p>
		${s.bundle ? bundleBlock(s) : ""}
		${tallyBlock(s.barrios.total, "Toda la población")}
		${s.mexico ? mexicoBlock(s) : ""}
		<h3>Barrios</h3><table class="c-table"><caption class="c-sr">Residentes y alcanzados por barrio</caption><thead><tr><th scope="col">Barrio</th><th scope="col">Residentes</th><th scope="col">Alcanzados</th>${extra ? `<th scope="col">${h(layerDef().label)}</th>` : ""}</tr></thead><tbody>
		${s.barrios.cells.map((c) => `<tr><th scope="row"><button class="c-link" data-go="barrio" data-value="${c.index}">Barrio ${c.index + 1}</button></th><td>${n(c.residents)}</td><td>${n(c.reached)}</td>${extra ? `<td>${n(c[key])}</td>` : ""}</tr>`).join("")}
		</tbody><tfoot><tr><th scope="row">Suma</th><td>${n(s.barrios.cells.reduce((a, c) => a + c.residents, 0))}</td><td>${n(s.barrios.cells.reduce((a, c) => a + c.reached, 0))}</td>${extra ? "<td></td>" : ""}</tr></tfoot></table>`;
		return;
	}
	const bt = s.barrios.cells.find((c) => c.index === sel.barrio);
	if (sel.block === null) {
		const blocks = s.manzanas.cells.filter((c) => Math.floor(c.index / 10) === sel.barrio);
		detail.innerHTML = `<h2>${sel.plaza === "barrio" ? `Plaza local del Barrio ${sel.barrio + 1}` : `Barrio ${sel.barrio + 1}`}</h2>
		${sel.plaza === "barrio" ? `<p class="c-muted">Plaza local: cuenta solo a quienes viven en este barrio. El resumen urbano está en la plaza de la ciudad.</p>` : ""}
		${bt ? tallyBlock(bt, "Residentes del barrio") : "<p>Barrio sin residentes en este caso.</p>"}
		<h3>Manzanas</h3><ul class="c-list">${blocks.map((c) => `<li><button class="c-link" data-go="block" data-value="${c.index}">Manzana ${(c.index % 10) + 1}</button> · ${n(c.residents)} residentes · ${n(c.reached)} alcanzados · ${n(c.authors)} voces</li>`).join("")}</ul>`;
		return;
	}
	const block = await loadBlock(sel.block);
	if (!block) return;
	const mt = s.manzanas.cells.find((c) => c.index === sel.block);
	const buildings = [];
	for (let e = 0; e < 10; e++) {
		const rs = block.residents.slice(e * 10, e * 10 + 10);
		if (rs.length) buildings.push({ e, b: sel.block * 10 + e, rs });
	}
	const filters = Object.entries(HOME_STATES)
		.map(([k, v]) => `<label><input type="checkbox" name="home" value="${k}" ${!state.homeFilter || state.homeFilter.has(k) ? "checked" : ""}> <span style="color:${v.color}">■</span> ${h(v.label)}</label>`)
		.join("");
	if (sel.building === null) {
		detail.innerHTML = `<h2>Manzana ${(sel.block % 10) + 1} · Barrio ${sel.barrio + 1}</h2>
		${mt ? tallyBlock(mt, "Residentes de la manzana") : ""}
		<h3>Edificios</h3><ul class="c-list">${buildings.map(({ e, b, rs }) => `<li><button class="c-link" data-go="building" data-value="${b}">Edificio ${e + 1}</button> · ${rs.length} viviendas · ${rs.filter((r) => r.status.posted).length} voces · ${rs.filter((r) => r.status.exposed && !r.status.posted).length} sin publicar</li>`).join("")}</ul>`;
		return;
	}
	const rs = block.residents.slice((sel.building % 10) * 10, (sel.building % 10) * 10 + 10);
	detail.innerHTML = `<h2>Edificio ${(sel.building % 10) + 1} · Manzana ${(sel.block % 10) + 1} · Barrio ${sel.barrio + 1}</h2>
	<p class="c-muted">Techo abierto. Cada vivienda es una plaza visual: no implica parentesco ni contacto entre vecinos.</p>
	<div class="c-filters" role="group" aria-label="Filtros de viviendas">${filters}</div>
	<div class="c-homes">${Array.from({ length: 10 }, (_, k) => {
		const r = rs[k];
		if (!r) return `<div class="c-home empty">V${k + 1}<span>Vacía</span></div>`;
		const st = homeState(r.status);
		return `<button class="c-home" data-go="min" data-value="${h(r.id)}" style="border-color:${HOME_STATES[st].color}" aria-label="${h(r.alias)}, ${h(HOME_STATES[st].label)}">V${k + 1}<b>${h(r.alias)}</b><span class="c-glyphs">${r.status.posted ? "✎" : ""}${r.status.social ? "↘" : ""}${r.status.direct ? "◎" : ""}${r.status.support ? "▲" : ""}${r.status.criticism ? "◆" : ""}${r.status.intent ? "★" : ""}${!r.status.exposed ? "○" : ""}</span></button>`;
	}).join("")}</div>
	<p class="c-muted">✎ publicó · ↘ recibió de otro Min · ◎ anuncio · ▲ apoyo · ◆ crítica · ★ intención · ○ sin exposición</p>
	<h3>Voces del edificio</h3><ul class="c-list">${rs.filter((r) => r.voice).map((r) => `<li><button class="c-link" data-go="min" data-value="${h(r.id)}">${h(r.alias)}</button> · día ${r.voice.day}<div class="c-quote">${h(r.voice.text)}</div><button class="c-link" data-go="thread" data-value="${h(r.voice.thread)}">Ver hilo ${h(r.voice.thread)}</button></li>`).join("") || "<li>Nadie publicó en este edificio hasta este corte.</li>"}</ul>`;
}

const ACTION = {
	expose: "recibe",
	read: "lee",
	leave: "se retira",
	ignore: "pasa de largo",
	observe: "observa",
	comment: "comenta",
	share: "comparte",
	recommend: "recomienda",
	ask: "pregunta",
	reply: "responde",
	defend: "defiende",
	criticize: "critica",
	like: "le gusta",
	dislike: "no le gusta",
	intent: "muestra intención",
	shift: "cambia de postura",
};
const STAGE = { headline: "titular", value: "valor", problem: "problema", solution: "solución", features: "funciones", demo: "demostración", price: "precio", cta: "invitación" };
const KIND = { exposure: "entrega", reading: "lectura", decision: "decisión sin texto", text: "publicación", revision: "revisión privada" };
const evLine = (e) => `${ACTION[e.action] ?? e.action}${e.stage ? ` (${STAGE[e.stage] ?? e.stage})` : ""}`;
const who = (p) => (p ? `<button class="c-link" data-go="min" data-value="${h(p.id)}">${h(p.alias)}</button> <span class="c-code">${h(p.code)}</span>` : "—");
const evBtn = (e, text) => `<button class="c-link" data-go="event" data-day="${e.round}" data-seq="${e.seq}">${h(text ?? e.id)}</button>`;

let minData = null;
async function openMin(id) {
	if (!id) return;
	if (state.sel.person !== id) pushBack();
	state.sel.person = id;
	state.tab = "min";
	tabs();
	detail.innerHTML = "<p>Cargando ficha…</p>";
	const body = await read("min", "min", { id });
	if (!body) return;
	minData = body;
	renderMin();
	schedule();
}
async function refreshMin() {
	if (!state.sel.person) return;
	const body = await read("min", "min", { id: state.sel.person });
	if (body) minData = body;
}
function locate(id) {
	const slot = data.summary.locator.ids.indexOf(id);
	if (slot < 0) return notice("Ese Min no vive en este caso.");
	const a = addressOf(slot);
	state.sel = { barrio: a.barrio, block: a.block, building: a.building, person: id };
	frameBuilding(a.building);
}
function renderMin() {
	if (state.case === "run") return renderBundleMin();
	tabs();
	const m = minData;
	if (!m || m.person.id !== state.sel.person) {
		detail.innerHTML = state.sel.person ? "<p>Cargando ficha…</p>" : "<p>Selecciona una vivienda o busca un código.</p>";
		if (state.sel.person) refreshMin().then(renderMin);
		return;
	}
	const p = m.person,
		st = m.status;
	const status = !st.exposed ? "Sin exposición hasta este corte: el mensaje no le ha llegado." : st.posted ? "Publicó al menos un mensaje." : st.social ? "Recibió de otro Min y no ha publicado." : "Lo alcanzó el anuncio y no ha publicado.";
	const fc = m.firstContact;
	const min = m.min ?? {};
	const traits = m.traits ? Object.entries(m.traits).map(([k, v]) => `${k} ${v}`).join(" · ") : "—";
	const ib = m.inbox;
	const absent = m.compare.missingThere.length
		? `<p class="c-quote">En la variante ${m.compare.other} no recibe entregas sociales en ${m.compare.missingThere.map((d) => `el día ${d}`).join(", ")}.</p>`
		: "";
	const absentHere = m.compare.missingHere.length
		? `<p class="c-muted">En la variante ${m.compare.other} sí recibe entregas sociales en ${m.compare.missingHere.map((d) => `el día ${d}`).join(", ")} que aquí no existen.</p>`
		: "";
	detail.innerHTML = `<h2>${h(p.alias)}</h2>
	<p class="c-code">${h(p.code)} · ${h(p.address)}</p>
	<p>${h(status)}</p>
	<p><button class="c-link" data-go="locate" data-value="${h(p.id)}">Ubicar su casa en el mapa</button></p>
	<h3>Ficha</h3>
	${p.place ? `<p>Lugar <b>${h(placeName(p.place, lugares && typeof lugares.then !== "function" ? lugares : null))}</b> · papel en el hogar <b>${h(roleName(p.role))}</b>.</p>` : ""}
	<p>Segmento <b>${h(data.summary.groups.find((g) => g.id === p.segment)?.name ?? p.segment)}</b>. Ubicación representada: barrio ${m.address.barrio + 1}, manzana ${m.address.manzana + 1}, edificio ${m.address.edificio + 1}, vivienda ${m.address.vivienda + 1}. La dirección es una plaza visual, no una residencia inferida.</p>
	${min.age ? `<p>Edad ${min.age} · gustos ${h((min.interests ?? []).join(", "))} · disposición ${h(min.mindset)} · nivel ${h(min.wealth)}</p>` : ""}
	${m.payment ? `<p>Capacidad de pago: dispone de ${n(m.payment.availableMXN)} MXN; el producto cuesta ${n(m.payment.priceMXN)} MXN · <b>${m.payment.canPay ? "puede pagarlo" : "no puede pagarlo"}</b>.</p>` : ""}
	<details><summary>Genotipo (rasgos privados de la simulación)</summary><p class="c-muted">${h(traits)}</p><p class="c-muted">Los rasgos no son palabras dichas por el Min.</p></details>
	<h3>Causa del primer contacto</h3>
	<p>${fc ? `Día ${fc.day}: ${fc.cause === "anuncio" ? "lo alcanzó el anuncio de la campaña" : `le llegó el mensaje de ${who(fc.author)}`} (${evBtn({ round: fc.day, seq: Number(String(fc.event).slice(1)) || 0, id: fc.event })}).${fc.post?.text ? `<span class="c-quote">${h(fc.post.text)}</span>` : ""}` : "Sin contacto hasta este corte."}</p>
	${absent}${absentHere}
	<h3>Recibió (${ib.received.length})</h3>
	<ul class="c-list">${ib.received.map((r) => `<li><span class="c-tag exposure">${r.cause === "anuncio" ? "anuncio" : "entrega social"}</span> día ${r.exposure.round} · ${evBtn(r.exposure)}
		${r.author ? `<br>De ${who(r.author)}${r.post?.thread ? ` · <button class="c-link" data-go="thread" data-value="${h(r.post.thread)}">hilo ${h(r.post.thread)}</button>` : ""}<div class="c-quote">${h(r.post?.text)}</div>` : ""}
		<br>Qué hizo: ${r.trail.length ? r.trail.map(evLine).join(" → ") : "sin registro de lectura"}${r.joint ? " · llegó junto con otra entrega el mismo día" : ""}
		<br>${r.responses.length ? `Respondió: ${r.responses.map((x) => `${evLine(x)} ${evBtn(x)}`).join(", ")}` : "<b>No respondió</b> a esta entrega."}</li>`).join("") || "<li>Nada recibido hasta este corte.</li>"}</ul>
	<h3>Publicó (${ib.published.length})</h3>
	<ul class="c-list">${ib.published.map((x) => `<li>${evBtn(x.post)} · día ${x.post.round} · ${h(ACTION[x.post.action])}<div class="c-quote">${h(x.post.text)}</div>Llegó a ${x.recipients.length}: ${x.recipients.map(who).join(", ") || "nadie todavía"}</li>`).join("") || "<li>Sin publicaciones propias. No se le atribuye ninguna frase.</li>"}</ul>
	<h3>Reaccionó sin texto (${ib.reactions.length})</h3>
	<ul class="c-list">${ib.reactions.map((e) => `<li>Día ${e.round} · ${h(evLine(e))} ${evBtn(e)}</li>`).join("") || "<li>Ninguna reacción sin texto.</li>"}</ul>
	<p>Entregas sin respuesta: ${ib.silent.length}. Postura sin voz al corte: ${ib.stance === null ? "sin dato" : ib.stance.toFixed(2)} (de −1 a 1; no es una frase).</p>
	${m.lastAuthors.length ? `<h3>Último autor de cada hilo recibido</h3><ul class="c-list">${m.lastAuthors.map((x) => `<li>Hilo ${h(x.thread)} · ${x.lastAuthor ? (x.lastAuthor.id === p.id ? `${who(x.lastAuthor)} (es este Min)` : who(x.lastAuthor)) : "—"}</li>`).join("")}</ul>` : ""}`;
}

async function openThread(id) {
	if (!id) return;
	state.thread = id;
	state.tab = "thread";
	steps();
	await loadThread();
	renderThread();
	lastRouteKey = "";
	refreshDetailSoon();
}
async function loadThread() {
	if (!state.thread) return;
	const full = await read("thread", "thread", { id: state.thread, size: 200, day: data.summary.days, seq: "" });
	const now = await read("thread-now", "thread", { id: state.thread, size: 200 });
	if (!full || !now) return;
	state.threadData = { full, now };
}
function steps() {
	$("steps").hidden = !state.thread && !(state.case === "run" && state.chain);
}
function renderThread() {
	tabs();
	const t = state.threadData;
	if (!state.thread || !t) {
		detail.innerHTML = "<p>Abre un hilo desde una ficha o una voz. El recorrido hb17 empieza con «Recorrido hb17».</p>";
		return;
	}
	const visible = new Set(t.now.rows.map((r) => r.event.id));
	const cur = t.now.rows.at(-1)?.event.id;
	detail.innerHTML = `<h2>Hilo ${h(state.thread)}</h2>
	<p>Hasta este corte: <b>${t.now.posts}</b> publicaciones · <b>${t.now.deliveries}</b> entregas sociales · <b>${t.now.recipients}</b> destinatarios · ${t.now.unanswered.length} entregas sin respuesta.</p>
	<p class="c-muted">Total del hilo al cierre: ${t.full.posts} publicaciones y ${t.full.deliveries} entregas. Los eventos futuros se muestran atenuados y sin texto.</p>
	<p>Último autor: ${who(t.now.lastAuthor)}</p>
	<p class="c-muted">Línea continua: entrega social registrada. Burbuja: publicación con texto. Marca sin burbuja: acción sin texto. Una recepción no es un diálogo.</p>
	<ol class="c-list">${t.full.rows.map(({ event: e, kind, who: w }) => {
		const shown = visible.has(e.id);
		return `<li class="${shown ? (e.id === cur ? "c-now" : "") : "c-dim"}"><span class="c-tag ${kind}">${h(KIND[kind])}</span> día ${e.round} · ${shown ? who(w) : "…"} ${shown ? h(evLine(e)) : ""} · ${evBtn(e)}${shown && e.text ? `<div class="c-quote">${h(e.text)}</div>` : ""}</li>`;
	}).join("")}</ol>`;
}
async function stepThread(dir) {
	if (state.case === "run" && state.chainData) return stepChain(dir);
	const t = state.threadData;
	if (!t) return;
	const rows = t.full.rows.map((r) => r.event);
	const curSeq = state.seq ?? t.now.rows.at(-1)?.event.seq ?? 0;
	const idx = rows.findIndex((e) => e.seq === curSeq);
	let next = rows[Math.max(0, Math.min(rows.length - 1, (idx < 0 ? (dir > 0 ? -1 : rows.length) : idx) + dir))];
	if (!next) next = rows[0];
	await jumpToEvent(next.round, next.seq);
	const p = data.summary.locator.ids.indexOf(next.person);
	if (p >= 0) {
		state.sel.person = next.person;
		const a = addressOf(p);
		state.sel = { ...state.sel, barrio: a.barrio, block: a.block, building: a.building };
		if (state.level >= 2) frameBuilding(a.building);
	}
	state.tab = "thread";
	renderThread();
}
async function jumpToEvent(day, seq) {
	state.day = day;
	state.seq = seq || null;
	await refresh();
}

async function openRoute(route, page = 0) {
	if (!route) return;
	if (route.step) {
		state.chainStep = route.step;
		state.route = route;
		state.tab = "route";
		renderBundleRoute();
		schedule();
		return;
	}
	state.route = route;
	state.tab = "route";
	tabs();
	const body = await read("route", "route", { level: data.routeLevel, from: route.from, to: route.to, page, size: 20 });
	if (!body) return;
	state.routeData = body;
	renderRoute();
	schedule();
}
function routeName(level, i) {
	if (level === "barrio") return `Barrio ${i + 1}`;
	if (level === "manzana") return `B${Math.floor(i / 10) + 1}·M${(i % 10) + 1}`;
	return `B${Math.floor(i / 100) + 1}·M${(Math.floor(i / 10) % 10) + 1}·E${(i % 10) + 1}`;
}
function renderRoute() {
	if (state.case === "run") return renderBundleRoute();
	tabs();
	const r = state.route,
		d = state.routeData;
	if (!r || !d) {
		detail.innerHTML = "<p>Pulsa una flecha del mapa para ver los eventos que la justifican.</p>";
		return;
	}
	detail.innerHTML = `<h2>${routeName(data.routeLevel, r.from)} → ${routeName(data.routeLevel, r.to)}</h2>
	<p>${n(d.total)} entregas sociales${r.cross ? ` · ${n(r.cross)} entre segmentos (línea discontinua)` : ""}. Cada fila es un evento <code>expose</code> del registro.</p>
	<ul class="c-list">${d.rows.map((x) => `<li>${evBtn(x.delivery)} · día ${x.delivery.round}${x.cross ? ' · <span class="c-tag decision">cruce de segmento</span>' : ""}<br>De ${who(x.author)} a ${who(x.recipient)}<div class="c-quote">${h(x.post?.text)}</div><button class="c-link" data-go="thread" data-value="${h(x.delivery.thread)}">Hilo ${h(x.delivery.thread)}</button></li>`).join("")}</ul>
	<p>Página ${d.page + 1} de ${d.pages}
	${d.page > 0 ? `<button class="c-link" data-go="route-page" data-value="${d.page - 1}">anterior</button>` : ""}
	${d.page + 1 < d.pages ? `<button class="c-link" data-go="route-page" data-value="${d.page + 1}">siguiente</button>` : ""}</p>`;
}

async function renderMarket() {
	if (state.case === "run") return renderBundleMarket();
	tabs();
	const s = data.summary;
	if (!s.campaign) {
		detail.innerHTML = "<h2>Mercado</h2><p>La mesa de seis es un guion didáctico sin campaña ni segmentos de mercado.</p>";
		return;
	}
	const seg = state.segment;
	const [A, B] = await Promise.all(["A", "B"].map((arm) => fetch(`/api/city/${state.case}/tally?${new URLSearchParams({ arm, day: state.day, ...(state.seq && arm === state.arm ? { seq: state.seq } : {}), level: "barrio", ...filters() })}`).then((r) => r.json())));
	const c = s.campaign;
	const rows = [
		["Residentes", "residents"],
		["Alcanzados", "reached"],
		["Por el anuncio", "direct"],
		["Por difusión espontánea", "social"],
		["Publicaron", "authors"],
		["Apoyo", "support"],
		["Crítica", "criticism"],
		["Silencio", "silent"],
		["Intención", "intent"],
		["Entregas sociales recibidas", "deliveries"],
	];
	detail.innerHTML = `<h2>Mercado · ${h(c.name)}</h2>
	<label class="c-field">Segmento <select id="marketSeg"><option value="">Todos</option>${c.segments.map((g) => `<option value="${g.id}" ${g.id === seg ? "selected" : ""}>${h(g.name)} (${n(g.count)})</option>`).join("")}</select></label>
	<p>Mismo corte que el mapa: ${dayText()}. El mapa atenúa los edificios sin residentes del segmento.</p>
	<table class="c-table"><caption class="c-sr">Variante A contra B con el mismo corte</caption><thead><tr><th scope="col">Medida</th><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody>
	${rows.map(([l, k]) => `<tr><th scope="row">${h(l)}</th><td>${n(A.total?.[k])}</td><td>${n(B.total?.[k])}</td></tr>`).join("")}
	</tbody></table>
	<h3>Presupuesto y precio</h3>
	<p>Presupuesto del anuncio: <b>${n(c.budgetMXN)} MXN</b> por variante, a ${n(c.unitCostMXN)} MXN por contacto directo. Precio del producto: <b>${n(c.priceMXN)} MXN</b>. Son cifras distintas: el presupuesto compra alcance, el precio lo paga cada Min.</p>
	<p class="c-muted">La difusión espontánea cuenta a quienes recibieron el mensaje de otro Min; su origen se conserva en cada entrega (pestaña Ruta o la ficha). Interactuar no implica aceptación ni el silencio rechazo.</p>
	<p><a href="/?${new URLSearchParams({ bolsillo: "", mercado: "", arm: state.arm, dia: state.day, ...(state.segment ? { segmento: state.segment } : {}) }).toString().replace("bolsillo=&mercado=", "bolsillo&mercado")}">Volver al informe de la campaña</a></p>
	<h3>Descargar</h3>
	<p><a id="cityExport" download="ciudad-${h(state.case)}.json" href="/api/city/${h(state.case)}/export">Descargar todo el caso (JSON)</a></p>
	<p class="c-muted">Incluye la dirección de cada Min y todos los eventos de A y B con su huella. Sirve para auditar o rehacer cualquier cifra; no depende de la vista ni del día elegido.</p>`;
}

// ---- Controles ---------------------------------------------------------
function legend() {
	const L = layerDef();
	const items = [[L.shape, L.color, L.label]];
	items.push(["flecha", "#2f5d9e", "Entrega social (flecha y recuento)"], ["flecha", "#7a3fa0", "Entre segmentos (discontinua)"]);
	if (state.case === "run" && state.layer === "llegada") for (const [k, label] of Object.entries(ARRIVED_LABELS)) items.push(["círculo", ARRIVED_COLORS[k], label]);
	else if (state.level >= 2) for (const [, v] of Object.entries(HOME_STATES)) items.push(["círculo", v.color, v.label]);
	if (data.summary?.groups) for (const [i, g] of data.summary.groups.entries()) items.push(["casa", SEGMENT_COLORS[i], `Franja: ${g.name}`]);
	$("legend").innerHTML = `<b>${h(L.label)}</b><ul>${items.map((_, i) => `<li><canvas width="36" height="36" data-i="${i}" aria-hidden="true"></canvas>${h(items[i][2])}</li>`).join("")}</ul>`;
	for (const c of $("legend").querySelectorAll("canvas")) {
		const [shape, color] = items[Number(c.dataset.i)];
		const g = c.getContext("2d");
		drawShape(g, shape, 18, 18, 11, color);
	}
}
let lastLegend = "";
function maybeLegend() {
	const k = `${state.case}/${state.layer}/${state.level >= 2}/${data.summary?.key}/${state.segment}`;
	if (k !== lastLegend) {
		lastLegend = k;
		legend();
	}
}

function controls() {
	const s = data.summary;
	$("day").max = s.days;
	$("day").value = state.day;
	$("day").setAttribute("aria-valuetext", dayText());
	$("clock").textContent = dayText();
	for (const b of document.querySelectorAll("[data-arm]")) b.setAttribute("aria-pressed", String(b.dataset.arm === state.arm));
	if (s.bundle) $("segment").innerHTML = bundleOptions(s.bundle);
	else $("segment").innerHTML = `<option value="">Todos</option>${s.groups.map((g) => `<option value="${g.id}">${h(g.name)}</option>`).join("")}`;
	$("segment").value = state.segment;
	// Un run tiene un solo mensaje: A y B no aplican.
	for (const b of document.querySelectorAll("[data-arm]")) b.disabled = Boolean(s.bundle);
	fillLayers();
	// Lugar y papel solo aparecen en casos con lugares de México.
	const mx = s.mexico;
	$("placeField").hidden = $("roleField").hidden = !mx;
	if (mx) {
		const L = lugares && typeof lugares.then !== "function" ? lugares : null;
		const ps = [...mx.places].sort((a, b) => PLACE_ORDER.indexOf(a.id) - PLACE_ORDER.indexOf(b.id));
		$("place").innerHTML = `<option value="">Todos</option>${ps.map((x) => `<option value="${h(x.id)}">${h(placeName(x.id, L))}</option>`).join("")}`;
		$("role").innerHTML = `<option value="">Todos</option>${mx.roles.map((x) => `<option value="${h(x.id)}">${h(roleName(x.id))}</option>`).join("")}`;
		$("place").value = state.place;
		$("role").value = state.role;
	}
	maybeLegend();
	writeUrl();
}
// La URL reproduce lo que se ve: caso, variante, día, salto, capa, segmento, Min, hilo y pestaña (H-04 a H-06).
function writeUrl() {
	if (state.case === "run") return writeBundleUrl();
	const q = new URLSearchParams({ caso: state.case, arm: state.arm, dia: state.day, capa: state.layer });
	if (state.seq) q.set("salto", state.seq);
	if (state.segment) q.set("segmento", state.segment);
	if (state.place) q.set("lugar", state.place);
	if (state.role) q.set("papel", state.role);
	if (state.sel.person) q.set("min", state.sel.person);
	if (state.thread) q.set("hilo", state.thread);
	if (state.tab !== "place" && !(state.tab === "market" && state.segment)) q.set("pestana", state.tab);
	if (state.expectRun) q.set("run", state.expectRun);
	const next = `/ciudad?${q}`;
	if (location.pathname + location.search !== next) history.replaceState(null, "", next);
}

async function refresh() {
	const body = await read("summary", "summary", filters());
	if (!body) return;
	data.summary = body;
	controls();
	if (state.thread) await loadThread();
	if (state.sel.person && (state.tab === "min" || minData)) await refreshMin();
	lastRouteKey = "";
	refreshDetailSoon();
	renderDetail();
	schedule();
}

async function loadCaseData(fitView = true) {
	detail.innerHTML = "<p>Leyendo la ciudad… El primer cálculo de 10,000 Mins tarda unos segundos.</p>";
	data.blocks.clear();
	data.routes = [];
	// Un día o un segmento que no existen en este caso se corrigen antes de leer (H-07, H-09).
	const asked = { day: state.day, segment: state.segment, place: state.place, role: state.role };
	const first = await read("summary", "summary", { day: "" });
	if (!first) return;
	if (state.day && state.day > first.days) state.day = null;
	if (state.segment && !(first.bundle ? bundleHas(first.bundle, state.segment) : first.groups?.some((g) => g.id === state.segment))) state.segment = "";
	if (state.place && !first.mexico?.places.some((x) => x.id === state.place)) state.place = "";
	if (state.role && !first.mexico?.roles.some((x) => x.id === state.role)) state.role = "";
	const fixes = [];
	if (asked.day && !state.day) fixes.push(`el día ${asked.day} no existe (este caso tiene ${first.days})`);
	if (asked.segment && !state.segment) fixes.push(`el segmento «${asked.segment}» no existe`);
	if (asked.place && !state.place) fixes.push(`el lugar «${asked.place}» no existe en este caso`);
	if (asked.role && !state.role) fixes.push(`el papel «${asked.role}» no existe en este caso`);
	if (fixes.length) notice(`Se ajustó la vista: ${fixes.join(" y ")}.`);
	const body = state.segment || state.place || state.role || state.day ? await read("summary", "summary", filters()) : first;
	if (!body) return;
	data.summary = body;
	if (!state.day || state.day > body.days) state.day = body.days;
	if (state.case !== "run" && state.expectRun && state.expectRun !== body.run)
		notice("La campaña del informe no coincide con este caso local. Se muestra el caso de referencia.");
	sortBuildings();
	controls();
	if (fitView) setCam(frame(occupiedRect(body.population)));
	await refresh();
}

$("case").addEventListener("change", async (e) => {
	state.case = e.target.value;
	if (state.case !== "run") leaveBundle();
	else state.segment = "";
	state.thread = null;
	state.threadData = null;
	state.sel = { barrio: null, block: null, building: null, person: null };
	state.seq = null;
	state.day = null;
	state.place = "";
	state.role = "";
	minData = null;
	steps();
	await loadCaseData();
});
fillLayers();
$("layer").addEventListener("change", (e) => {
	state.layer = e.target.value;
	controls();
	renderDetail();
	schedule();
});
$("segment").addEventListener("change", (e) => {
	state.segment = e.target.value;
	refresh();
});
$("place").addEventListener("change", (e) => {
	state.place = e.target.value;
	refresh();
});
$("role").addEventListener("change", (e) => {
	state.role = e.target.value;
	refresh();
});
for (const b of document.querySelectorAll("[data-arm]"))
	b.addEventListener("click", async () => {
		if (b.dataset.arm === state.arm) return;
		state.arm = b.dataset.arm;
		data.blocks.clear();
		// Los identificadores de hilo son propios de cada variante.
		const had = state.thread;
		state.thread = null;
		state.threadData = null;
		state.seq = null;
		steps();
		await refresh();
		if (had) notice(`Se conserva el Min y el día. El hilo ${had} pertenece a la otra variante; ábrelo desde la ficha.`);
		if (state.sel.person) {
			state.tab = "min";
			renderMin();
		}
	});
$("day").addEventListener("input", (e) => {
	state.day = Number(e.target.value);
	state.seq = null;
	$("clock").textContent = dayText();
	e.target.setAttribute("aria-valuetext", dayText());
	clearTimeout(dayTimer);
	dayTimer = setTimeout(refresh, 120);
});
let dayTimer = 0;
document.querySelector(".c-time").addEventListener("click", (e) => {
	const b = e.target.closest("button");
	if (!b) return;
	const s = data.summary;
	if (b.dataset.step) return stepThread(Number(b.dataset.step));
	const t = b.dataset.time;
	if (t === "play") return togglePlay();
	stopPlay();
	if (t === "start") state.day = 1;
	else if (t === "prev") state.day = Math.max(1, state.day - 1);
	else if (t === "next") state.day = Math.min(s.days, state.day + 1);
	state.seq = null;
	refresh();
});
function stopPlay() {
	if (state.playing) clearInterval(state.playing);
	state.playing = null;
	$("play").textContent = "▶";
	$("play").setAttribute("aria-label", "Reproducir");
}
function togglePlay() {
	if (state.playing) return stopPlay();
	const s = data.summary;
	if (state.day >= s.days) state.day = 0;
	$("play").textContent = "⏸";
	$("play").setAttribute("aria-label", "Pausar");
	const tick = () => {
		if (state.day >= s.days) return stopPlay();
		state.day++;
		state.seq = null;
		refresh();
	};
	tick();
	state.playing = setInterval(tick, reduced.matches ? 2500 : 1400);
}
document.querySelector(".c-zoom").addEventListener("click", (e) => {
	const b = e.target.closest("button");
	if (!b) return;
	const z = b.dataset.zoom,
		a = b.dataset.act;
	const c = centerPlace();
	if (z === "ciudad") frameCity();
	else if (z === "barrio") frameBarrio(state.sel.barrio ?? (c?.barrio < 10 ? c.barrio : 0));
	else if (z === "manzana") frameBlock(state.sel.block ?? c?.block ?? 0);
	else if (a === "in") setCam(zoomAt(state.cam, W, H, W / 2, H / 2, 1.4));
	else if (a === "out") setCam(zoomAt(state.cam, W, H, W / 2, H / 2, 1 / 1.4));
	else if (a === "back") goBack();
});
$("searchForm").addEventListener("submit", async (e) => {
	e.preventDefault();
	const q = $("search").value.trim();
	if (!q) return;
	const body = await read("search", "search", { q });
	if (!body) return;
	if (!body.results.length) return notice(`Sin resultados para «${q}» en este caso.`);
	if (body.results.length === 1) {
		locate(body.results[0].id);
		return openMin(body.results[0].id);
	}
	state.tab = "min";
	tabs();
	detail.innerHTML = `<h2>Resultados</h2><ul class="c-list" data-results>${body.results.map((r) => `<li>${who(r)} · ${h(r.address)}</li>`).join("")}</ul>`;
});
$("tour").addEventListener("click", tour);
async function tour() {
	stopPlay();
	if (state.case !== "bolsillo" || state.arm !== "B") {
		leaveBundle();
		state.case = "bolsillo";
		state.arm = "B";
		$("case").value = "bolsillo";
		state.day = 1;
		await loadCaseData(false);
	}
	state.day = 1;
	state.seq = 17;
	state.thread = "hb17";
	steps();
	await refresh();
	locate("p00088");
	await openMin("p00088");
	await loadThread();
	state.tab = "thread";
	renderThread();
	notice("Día 1: Hugo publica b17. Usa «Salto +» para seguir la entrega a Joel, Alba y Olga.");
}

// ---- T11 · Caso del run bundle ------------------------------------------
// /city?run=<id> lee runs/<id>/ por /api/city/run/*. Las casas son las de la semilla 419; el servidor
// comprueba por ID y edad que cada Min del run es quien vive ahí antes de devolver nada.
const ARRIVED_LABELS = { ad: "Saw the ad", contact: "Through a contact", none: "Not reached" };
const layerDef = () => (state.case === "run" ? BUNDLE_LAYERS[state.layer] : LAYERS[state.layer]) ?? LAYERS.alcance;
const drawLayer = () => (state.case === "run" ? (BUNDLE_LAYERS[state.layer]?.draw ?? "alcance") : state.layer);
function fillLayers() {
	const run = state.case === "run";
	const set = run ? BUNDLE_LAYERS : LAYERS;
	if (!set[state.layer]) state.layer = run ? "llegada" : "alcance";
	const kind = run ? "run" : "cases";
	if ($("layer").dataset.set !== kind) {
		$("layer").innerHTML = Object.entries(set).map(([k, v]) => `<option value="${k}">${h(v.label)}</option>`).join("");
		$("layer").dataset.set = kind;
	}
	$("layer").value = state.layer;
}
function enterBundle(id) {
	state.case = "run";
	state.bundle = id;
	state.arm = "B";
	const capa = params.get("capa");
	state.layer = BUNDLE_LAYERS[capa] ? capa : "llegada";
	state.segment = params.get("segment") ?? "";
	state.place = state.role = "";
	state.thread = null;
	if (!$("case").querySelector('option[value="run"]')) $("case").insertAdjacentHTML("afterbegin", `<option value="run">Run · ${h(id)}</option>`);
}
function leaveBundle() {
	state.chain = null;
	state.chainData = null;
	state.chainStep = 0;
	state.segment = "";
	state.route = null;
}
const bundleHas = (b, seg) => b.filters.some((f) => f.values.some((v) => `${f.dim}:${v.value}` === seg));
function bundleOptions(b) {
	return `<option value="">Everyone</option>${b.filters.map((f) => `<optgroup label="${h(f.label)}">${f.values.map((v) => `<option value="${h(`${f.dim}:${v.value}`)}">${h(v.label)} (${n(v.n)})</option>`).join("")}</optgroup>`).join("")}`;
}
const arrivedCache = new WeakMap();
// «How it arrived»: las viviendas se pintan con su primer contacto (anuncio, contacto o nada); se ignora si publicó.
function arrivedBlock(b) {
	let x = arrivedCache.get(b);
	if (!x) {
		x = { ...b, residents: b.residents.map((r) => ({ ...r, status: { ...r.status, posted: false } })) };
		arrivedCache.set(b, x);
	}
	return x;
}
const reportBtn = (b) =>
	b.segment && !b.report
		? `<p class="c-muted">The report has no table for this filter. <a id="cityReport" href="${h(reportLink(b.id, ""))}">Open the report of this run</a></p>`
		: `<p><a id="cityReport" class="c-link" href="${h(reportLink(b.id, b.segment))}">Open in report</a></p>`;
function bundleBlock(s) {
	const b = s.bundle;
	return `<h3>Run ${h(b.id)}</h3>
	<p>${h(b.title)}${b.title.includes(b.rules) ? "" : ` · rules ${h(b.rules)}`}</p>
	${b.message ? `<p class="c-quote" lang="es">${h(b.message)}</p>` : ""}
	<p id="cityIdentity" data-ok="${b.identity.ok}">Identity check: ${n(b.identity.same)} of ${n(b.identity.checked)} Mins of the run are the residents of these homes (same id and same age).</p>
	${b.segment ? `<p id="citySegment" data-n="${b.members}">Filter <b>${h(b.segmentLabel)}</b>: ${n(b.members)} Mins${b.exact ? ` (exact.json: ${n(b.exact.n)})` : ""}. Homes without them are dimmed; their share is the coloured stripe.</p>` : ""}
	${reportBtn(b)}`;
}
function renderBundleMarket() {
	tabs();
	const b = data.summary.bundle;
	const rows = [
		["n", "Mins"],
		["adopcion", "Adoption"],
		["le_alcanza", "Can afford it"],
		["critica", "Criticises in public"],
		["comparte_o_apoya", "Shares or supports"],
		["alcanzado", "Reached"],
		["llego_por_red", "Reached through a contact"],
		["recomienda", "Would recommend"],
	];
	const v = (x, k) => (!x ? "—" : k === "n" ? n(x[k]) : typeof x[k] === "number" ? `${(x[k] * 100).toFixed(1)}%` : "—");
	detail.innerHTML = `<h2>Exact numbers</h2>
	<p>From exact.json of run ${h(b.id)}: computed by script and weighted by the Census age pyramid. No model.</p>
	<table class="c-table" id="cityExact"><caption class="c-sr">Exact numbers of the run</caption><thead><tr><th scope="col">Measure</th><th scope="col">Everyone</th>${b.segment ? `<th scope="col">${h(b.segmentLabel)}</th>` : ""}</tr></thead><tbody>
	${rows.map(([k, l]) => `<tr><th scope="row">${h(l)}</th><td>${v(b.exactTotal, k)}</td>${b.segment ? `<td>${v(b.exact, k)}</td>` : ""}</tr>`).join("")}</tbody></table>
	${b.segment && !b.exact ? '<p class="c-muted">exact.json has no row for this filter. The counts on the map are unweighted.</p>' : ""}
	<p class="c-muted">The map counts people (unweighted); the report and this table weight them by age, as exact.json does.</p>
	${reportBtn(b)}`;
}
const whoId = (id) => who({ id, alias: `Min ${id.slice(-5)}`, code: id });
function renderBundleMin() {
	tabs();
	const m = minData;
	if (!m || m.person.id !== state.sel.person) {
		detail.innerHTML = state.sel.person ? "<p>Loading the card…</p>" : "<p>Choose a home or search for a code.</p>";
		if (state.sel.person) refreshMin().then(renderMin);
		return;
	}
	const p = m.person;
	const r = m.received;
	const how =
		m.arrived === "ad" ? "Saw the ad (round 0)."
		: m.arrived === "contact" ? (r?.visible ? `Heard about it from ${who(r.from)} through ${h(r.link ?? "a contact")}, round ${r.round}.` : `Hears about it from a contact in round ${r?.round}, after this point.`)
		: "The proposal never reached this Min.";
	const table = (id, rows) => `<table class="c-table" id="${id}"><tbody>${rows.map((f) => `<tr><th scope="row">${h(f.label)}</th><td>${h(f.value)}</td></tr>`).join("")}</tbody></table>`;
	const sent = m.sent.map((x) => `<li>${x.visible ? `Told ${who(x.to)} through ${h(x.link ?? "a contact")}, round ${x.round}` : `Tells someone in round ${x.round}, after this point`}</li>`).join("");
	detail.innerHTML = `<h2>${h(p.code)}</h2>
	<p class="c-code">${h(p.address)} · run ${h(state.bundle)}</p>
	<p><span class="c-tag">Synthetic person</span> ${how}</p>
	<p><button class="c-link" data-go="locate" data-value="${h(p.id)}">Show their home on the map</button> · <a href="/api/runs/${encodeURIComponent(state.bundle)}/min/${encodeURIComponent(p.id)}">Card data (JSON)</a></p>
	<h3>Who they are</h3>${table("cityCard", m.card.profile)}
	<h3>What they decided</h3>${table("cityDecision", m.card.decision)}
	<h3>Deliveries</h3>
	<ul class="c-list" id="cityDeliveries"><li>${how}</li>${sent || "<li>Told nobody.</li>"}</ul>
	<p class="c-muted">Same person as the resident of this home: id ${h(p.code)} and age ${h(m.identity.run)} (the city has ${h(m.identity.city)}). The home is a visual address, not where they live in Mexico.</p>`;
}
async function loadChain() {
	if (!state.chain) return;
	if (!state.chainData) {
		const body = await read("chain", "chain", { ids: state.chain.join(",") }).catch((e) => {
			notice(`The chain cannot be drawn: ${e.message}`);
			state.chain = null;
			return null;
		});
		if (!body) return;
		state.chainData = body;
		state.chainStep = state.chainStep || 0;
	}
	data.routes = state.chainData.routes.map((r) => ({ ...r, thread: "chain" }));
	data.routeLevel = "edificio";
	steps();
	schedule();
}
async function stepChain(dir) {
	const c = state.chainData;
	const k = Math.max(1, Math.min(c.routes.length, (state.chainStep || 0) + dir));
	state.chainStep = k;
	const r = c.routes[k - 1];
	state.route = r;
	locate(r.b);
	await openMin(r.b);
	state.tab = "route";
	renderBundleRoute();
	schedule();
}
function renderBundleRoute() {
	tabs();
	const c = state.chainData;
	if (c && (!state.route || state.route.step)) {
		detail.innerHTML = `<h2>Chain of ${c.ids.length} Mins</h2>
		<p>${c.delivered} of ${c.routes.length} links are deliveries in diffusion.jsonl. ${c.startsAtAd ? "It starts at a Min who saw the ad." : "The first Min did not see the ad."} ${c.endsAdopting ? "The last Min would adopt." : "The last Min would not adopt."}</p>
		<ol class="c-list" id="cityChain">${c.routes.map((r) => `<li class="${r.step === state.chainStep ? "c-now" : ""}">${whoId(r.a)} → ${whoId(r.b)} · ${r.delivered ? `round ${r.round}, ${h(r.link ?? "contact")}` : "<b>no delivery between them</b>"}</li>`).join("")}</ol>
		<p class="c-muted">Salto + and Salto − follow it one link at a time. A dashed line is a link with no delivery in the run.</p>`;
		return;
	}
	const r = state.route,
		d = state.routeData;
	if (!r || !d) {
		detail.innerHTML = "<p>Click an arrow on the map to see the deliveries behind it.</p>";
		return;
	}
	detail.innerHTML = `<h2>${routeName(data.routeLevel, r.from)} → ${routeName(data.routeLevel, r.to)}</h2>
	<p>${n(d.total)} deliveries from diffusion.jsonl.</p>
	<ul class="c-list">${d.rows.map((x) => `<li>Round ${x.delivery.round} · ${h(x.delivery.link ?? "contact")}<br>From ${who(x.author)} to ${who(x.recipient)}</li>`).join("")}</ul>
	<p>Page ${d.page + 1} of ${d.pages}
	${d.page > 0 ? `<button class="c-link" data-go="route-page" data-value="${d.page - 1}">previous</button>` : ""}
	${d.page + 1 < d.pages ? `<button class="c-link" data-go="route-page" data-value="${d.page + 1}">next</button>` : ""}</p>`;
}
function writeBundleUrl() {
	const q = new URLSearchParams({ run: state.bundle, dia: state.day, capa: state.layer });
	if (state.segment) q.set("segment", state.segment);
	if (state.sel.person) q.set("min", state.sel.person);
	if (state.chain) q.set("chain", state.chain.join(","));
	if (state.tab !== "place") q.set("pestana", state.tab);
	const next = `${location.pathname}?${q}`;
	if (location.pathname + location.search !== next) history.replaceState(null, "", next);
}

// ---- Arranque ----------------------------------------------------------
(async () => {
	let cases;
	try {
		const res = await fetch("/api/city");
		const body = await res.json();
		if (!res.ok) throw Error(body.error ?? "No se pudo leer la lista de casos.");
		cases = body.cases;
		resize();
		state.case = cases[state.case] ? state.case : "bolsillo";
		$("case").innerHTML = Object.entries(cases).map(([k, v]) => `<option value="${k}">${h(v.label)}</option>`).join("");
		// /city?run=<id> sin «caso» (o con caso=run) abre ese run bundle si existe.
		const asked = params.get("run");
		if (asked && (!params.get("caso") || params.get("caso") === "run")) {
			const check = await fetch(`/api/city/run/check?${new URLSearchParams({ run: asked })}`).then((r) => r.json()).catch(() => null);
			if (check?.bundle) enterBundle(asked);
			else if (params.get("caso") === "run") state.case = "bolsillo";
		}
		$("case").value = state.case;
		await loadCaseData();
	} catch (e) {
		// Sin servidor o con un caso que no carga: lo dice en el panel y deja la página marcada.
		const msg = friendly(e);
		detail.innerHTML = `<h2>No se pudo abrir la ciudad</h2><p>${h(msg)}</p><p>Cuando el servidor vuelva, recarga la página.</p>`;
		notice(msg);
		document.body.dataset.ready = "error";
		return;
	}
	const min = params.get("min"),
		thread = params.get("hilo");
	if (thread)
		await openThread(thread).catch(() => {
			state.thread = null;
			state.threadData = null;
			state.tab = "place";
			steps();
			notice(`El hilo «${thread}» no existe en este caso.`);
		});
	if (min)
		await openMin(min)
			.then(() => locate(min))
			.catch(() => {
				state.sel.person = null;
				minData = null;
				state.tab = "place";
				notice(`El Min «${min}» no existe en este caso.`);
			});
	if (state.case === "run" && state.chain) {
		await loadChain();
		if (state.chainData) state.tab = "route";
	}
	const wanted = params.get("pestana");
	if (["place", "min", "thread", "route", "market"].includes(wanted) && (wanted !== "min" || state.sel.person) && (wanted !== "thread" || state.thread)) state.tab = wanted;
	if (state.tab !== "market") renderDetail();
	if (state.tab === "market") renderMarket();
	document.body.dataset.ready = "1";
	if (params.has("medir")) {
		const { measure } = await import("./city-measure.js");
		const result = await measure({
			cases: () => [...$("case").options].map((o) => o.value),
			async open(key) {
				state.case = key;
				$("case").value = key;
				state.day = null;
				state.seq = null;
				await loadCaseData();
			},
			population: () => data.summary.population,
			fitCity: () => setCam(frame(occupiedRect(data.summary.population))),
			pan: (dx, dy) => (state.cam = pan(state.cam, dx, dy)),
			async zoomTo(scale) {
				const b = Math.floor(Math.min(data.summary.population - 1, 3974) / 10);
				const t = buildingTile(b);
				const c = project(t.x + 0.5, t.y + 0.5, 20);
				setCam({ x: c.x, y: c.y, scale });
				await loadBlocks(visibleBlocks());
			},
			render,
			stats: () => ({ ...stats.last }),
			// Ningún edificio dibujado queda completamente fuera de la ventana.
			offscreenCheck: () =>
				(lastStats?.hits ?? []).filter((x) => x.type === "building" && !intersects(x.box, W, H)).length,
		});
		document.body.dataset.measure = JSON.stringify(result);
	}
})().catch((e) => {
	detail.innerHTML = `<p>No se pudo abrir la ciudad: ${h(friendly(e))}</p><p><a href="/ciudad">Abrir la ciudad con los valores por omisión</a></p>`;
});
// Errores que el usuario puede entender y corregir (H-10).
function friendly(e) {
	return e instanceof TypeError && /fetch|network|Failed/i.test(e.message)
		? "No hay conexión con el servidor local. Comprueba que «npm start» siga abierto."
		: e.message;
}
// Cualquier acción que falle (por ejemplo, sin servidor) avisa en pantalla en vez de fallar en silencio.
window.addEventListener("unhandledrejection", (e) => {
	if (e.reason?.name === "AbortError") return;
	e.preventDefault();
	notice(`No se pudo actualizar la ciudad: ${friendly(e.reason ?? Error("error desconocido"))}`);
});
void cityPlazaRect;
void addressCode;
void LEVELS;
void renderDetailSoon;