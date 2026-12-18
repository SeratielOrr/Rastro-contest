// Núcleo de la ciudad. Funciones puras compartidas por el navegador y las pruebas.
// Debe coincidir con src/city/address.ts (domicilios-1).
export const SCHEME = Object.freeze({
	homesPerBuilding: 10,
	buildingsPerBlock: 10,
	blocksPerBarrio: 10,
	barrios: 10,
	cols: 4,
	rows: 3,
	street: 1,
	avenue: 2,
});
const BW = SCHEME.cols + SCHEME.street,
	BH = SCHEME.rows + SCHEME.street;
const RW = SCHEME.cols * BW + SCHEME.avenue,
	RH = SCHEME.rows * BH + SCHEME.avenue;
export const CITY = { w: SCHEME.cols * RW, h: SCHEME.rows * RH };
const cell = (i) => [i % SCHEME.cols, Math.floor(i / SCHEME.cols)];

export function addressOf(slot) {
	if (!Number.isInteger(slot) || slot < 0 || slot >= 10000)
		throw new RangeError("Plaza fuera del esquema");
	const vivienda = slot % 10,
		building = Math.floor(slot / 10),
		edificio = building % 10,
		block = Math.floor(building / 10),
		manzana = block % 10,
		barrio = Math.floor(block / 10);
	const [bx, by] = cell(barrio),
		[mx, my] = cell(manzana),
		[ex, ey] = cell(edificio);
	return {
		slot,
		barrio,
		manzana,
		edificio,
		vivienda,
		building,
		block,
		x: bx * RW + mx * BW + ex,
		y: by * RH + my * BH + ey,
	};
}
export const addressCode = (a) =>
	`B${a.barrio + 1}-M${a.manzana + 1}-E${a.edificio + 1}-V${a.vivienda + 1}`;

// Origen (baldosa superior izquierda) y tamaño de cada nivel.
export function barrioRect(b) {
	const [bx, by] = cell(b);
	return { x: bx * RW, y: by * RH, w: SCHEME.cols * BW, h: SCHEME.rows * BH };
}
export function blockRect(block) {
	const r = barrioRect(Math.floor(block / 10));
	const [mx, my] = cell(block % 10);
	return { x: r.x + mx * BW, y: r.y + my * BH, w: SCHEME.cols, h: SCHEME.rows };
}
export function buildingTile(building) {
	const r = blockRect(Math.floor(building / 10));
	const [ex, ey] = cell(building % 10);
	return { x: r.x + ex, y: r.y + ey };
}
// Celdas libres de cada nivel: la 10 es plaza y la 11 parque.
export const PLAZA = 10,
	PARK = 11;
export function cityPlazaRect() {
	const [x, y] = cell(PLAZA);
	return { x: x * RW, y: y * RH, w: 2 * RW - SCHEME.avenue, h: SCHEME.rows * BH };
}
export function localPlazaRect(b) {
	const r = barrioRect(b);
	const [mx, my] = cell(PLAZA);
	return { x: r.x + mx * BW, y: r.y + my * BH, w: 2 * BW - 1, h: SCHEME.rows };
}

// Proyección isométrica ortográfica fija: una baldosa mide 32 × 16 px a escala 1.
export const TW = 32,
	TH = 16;
export const project = (x, y, z = 0) => ({
	x: ((x - y) * TW) / 2,
	y: ((x + y) * TH) / 2 - z,
});
export const unproject = (px, py) => {
	const a = px / (TW / 2),
		b = py / (TH / 2);
	return { x: (a + b) / 2, y: (b - a) / 2 };
};

// Cámara: centro en coordenadas del mundo proyectado y escala.
export const toScreen = (cam, W, H, p) => ({
	x: (p.x - cam.x) * cam.scale + W / 2,
	y: (p.y - cam.y) * cam.scale + H / 2,
});
export const toWorld = (cam, W, H, sx, sy) => ({
	x: (sx - W / 2) / cam.scale + cam.x,
	y: (sy - H / 2) / cam.scale + cam.y,
});
export const MIN_SCALE = 0.15,
	MAX_SCALE = 6;
const clampScale = (s) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
// Conserva el punto del mundo bajo el cursor.
export function zoomAt(cam, W, H, sx, sy, factor) {
	const before = toWorld(cam, W, H, sx, sy);
	const scale = clampScale(cam.scale * factor);
	return {
		scale,
		x: before.x - (sx - W / 2) / scale,
		y: before.y - (sy - H / 2) / scale,
	};
}
export const pan = (cam, dx, dy) => ({
	...cam,
	x: cam.x - dx / cam.scale,
	y: cam.y - dy / cam.scale,
});
// Encuadra un rectángulo de baldosas.
export function fit(rect, W, H, pad = 24) {
	const corners = [
		project(rect.x, rect.y),
		project(rect.x + rect.w, rect.y),
		project(rect.x, rect.y + rect.h),
		project(rect.x + rect.w, rect.y + rect.h),
	];
	const xs = corners.map((p) => p.x),
		ys = corners.map((p) => p.y);
	const w = Math.max(...xs) - Math.min(...xs),
		h = Math.max(...ys) - Math.min(...ys) + 40;
	const scale = clampScale(
		Math.min((W - 2 * pad) / w, (H - 2 * pad) / h),
	);
	return {
		scale,
		x: (Math.max(...xs) + Math.min(...xs)) / 2,
		y: (Math.max(...ys) + Math.min(...ys)) / 2 - 20,
	};
}

// Niveles por ancho de baldosa en pantalla: bandas de 14, 36 y 72 px con 12 % de histéresis.
export const LEVELS = ["ciudad", "barrio", "manzana", "casa"];
export const BANDS = [14, 36, 72];
export const HYSTERESIS = 0.12;
export function levelFor(tilePx, previous = 0) {
	let level = 0;
	for (const [i, band] of BANDS.entries()) {
		const above = previous > i;
		const threshold = above
			? band * (1 - HYSTERESIS / 2)
			: band * (1 + HYSTERESIS / 2);
		if (tilePx >= threshold) level = i + 1;
	}
	return level;
}

// Caja en pantalla de un volumen sobre una baldosa (altura en px de mundo).
export function boxOf(cam, W, H, tx, ty, w = 1, h = 1, height = 0) {
	const pts = [
		project(tx, ty),
		project(tx + w, ty),
		project(tx, ty + h),
		project(tx + w, ty + h),
	].map((p) => toScreen(cam, W, H, p));
	const top = toScreen(cam, W, H, project(tx, ty, height));
	return {
		x0: Math.min(...pts.map((p) => p.x)),
		x1: Math.max(...pts.map((p) => p.x)),
		y0: Math.min(top.y, ...pts.map((p) => p.y)),
		y1: Math.max(...pts.map((p) => p.y)),
	};
}
export const intersects = (a, W, H) =>
	a.x1 >= 0 && a.x0 <= W && a.y1 >= 0 && a.y0 <= H;

// Curva de una ruta entre dos puntos de pantalla y recorte contra la ventana.
export function curve(a, b, bend = 0.25, steps = 16) {
	const mx = (a.x + b.x) / 2,
		my = (a.y + b.y) / 2;
	const dx = b.x - a.x,
		dy = b.y - a.y;
	const len = Math.hypot(dx, dy) || 1;
	const c = { x: mx - (dy / len) * len * bend, y: my + (dx / len) * len * bend - len * 0.15 };
	const pts = [];
	for (let i = 0; i <= steps; i++) {
		const t = i / steps,
			u = 1 - t;
		pts.push({
			x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
			y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
		});
	}
	return pts;
}
function segHitsRect(p, q, W, H) {
	// Liang–Barsky
	let t0 = 0,
		t1 = 1;
	const dx = q.x - p.x,
		dy = q.y - p.y;
	for (const [pp, qq] of [
		[-dx, p.x],
		[dx, W - p.x],
		[-dy, p.y],
		[dy, H - p.y],
	]) {
		if (pp === 0) {
			if (qq < 0) return false;
		} else {
			const r = qq / pp;
			if (pp < 0) t0 = Math.max(t0, r);
			else t1 = Math.min(t1, r);
			if (t0 > t1) return false;
		}
	}
	return true;
}
export function polylineVisible(pts, W, H) {
	for (let i = 1; i < pts.length; i++)
		if (segHitsRect(pts[i - 1], pts[i], W, H)) return true;
	return false;
}
export function distanceToPolyline(pts, x, y) {
	let best = Number.POSITIVE_INFINITY;
	for (let i = 1; i < pts.length; i++) {
		const a = pts[i - 1],
			b = pts[i];
		const dx = b.x - a.x,
			dy = b.y - a.y;
		const t = Math.max(
			0,
			Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)),
		);
		best = Math.min(best, Math.hypot(a.x + t * dx - x, a.y + t * dy - y));
	}
	return best;
}

// Centro en pantalla de una celda de cualquier nivel (para rutas).
export function cellCenter(level, index) {
	if (level === "barrio") {
		const r = barrioRect(index);
		return project(r.x + r.w / 2, r.y + r.h / 2);
	}
	if (level === "manzana") {
		const r = blockRect(index);
		return project(r.x + r.w / 2, r.y + r.h / 2);
	}
	const t = buildingTile(index);
	return project(t.x + 0.5, t.y + 0.5, 18);
}
export const routeLevel = (level) =>
	level === 0 ? "barrio" : level === 1 ? "manzana" : "edificio";

// Colores y formas de cada capa. Forma y etiqueta además del color.
export const LAYERS = {
	residentes: { label: "Residentes", color: "#6b7f78", shape: "casa" },
	alcance: { label: "Alcanzados", color: "#0b6b61", shape: "círculo", key: "reached" },
	entregas: { label: "Entregas sociales", color: "#2f5d9e", shape: "flecha", key: "deliveries" },
	voces: { label: "Voces (publicaron)", color: "#b8641a", shape: "burbuja", key: "authors" },
	apoyo: { label: "Apoyo", color: "#3d8a3a", shape: "triángulo", key: "support" },
	critica: { label: "Crítica", color: "#b23a3a", shape: "rombo", key: "criticism" },
	intencion: { label: "Intención", color: "#7a3fa0", shape: "estrella", key: "intent" },
	silencio: { label: "Silencio (alcanzados sin participar)", color: "#8c8c84", shape: "cuadro hueco", key: "silent" },
};
export function rate(t, layer) {
	const k = LAYERS[layer]?.key;
	if (!k || !t?.residents) return 0;
	return t[k] / t.residents;
}

// Estado de una vivienda para dibujo y filtros independientes.
export function homeState(status) {
	if (!status?.exposed) return "sin";
	if (status.posted) return "voz";
	if (status.direct && !status.social) return "directo";
	return "recibio";
}
export const HOME_STATES = {
	sin: { label: "Sin exposición", color: "#d9d5c7" },
	directo: { label: "Alcanzado por el anuncio, sin publicar", color: "#7fb7ad" },
	recibio: { label: "Recibió de otro Min, sin publicar", color: "#2f5d9e" },
	voz: { label: "Publicó", color: "#b8641a" },
};

// Lugar bajo una baldosa: barrio, manzana y edificio, o calle/plaza/parque.
export function placeAt(tx, ty) {
	const x = Math.floor(tx),
		y = Math.floor(ty);
	if (x < 0 || y < 0 || x >= CITY.w || y >= CITY.h) return null;
	const bc = Math.floor(x / RW),
		br = Math.floor(y / RH);
	const barrio = br * SCHEME.cols + bc;
	const lx = x - bc * RW,
		ly = y - br * RH;
	if (barrio >= 10) return { kind: barrio === PLAZA ? "plaza-ciudad" : "parque-ciudad", barrio };
	if (lx >= SCHEME.cols * BW - 1 || ly >= SCHEME.rows * BH - 1) return { kind: "avenida", barrio };
	const mc = Math.floor(lx / BW),
		mr = Math.floor(ly / BH);
	const m = mr * SCHEME.cols + mc;
	const ix = lx - mc * BW,
		iy = ly - mr * BH;
	if (ix >= SCHEME.cols || iy >= SCHEME.rows) return { kind: "calle", barrio };
	if (m >= 10) return { kind: m === PLAZA ? "plaza-barrio" : "parque-barrio", barrio };
	const block = barrio * 10 + m;
	const e = iy * SCHEME.cols + ix;
	if (e >= 10) return { kind: e === PLAZA ? "plaza-manzana" : "jardin", barrio, block };
	return { kind: "edificio", barrio, block, building: block * 10 + e };
}
// Rectángulo que contiene las plazas ocupadas (para encuadrar casos pequeños).
export function occupiedRect(population) {
	if (population >= 1000) {
		const n = Math.ceil(population / 1000);
		if (n > 4) return { x: -1, y: -1, w: CITY.w + 1, h: CITY.h + 1 };
		const last = barrioRect(n - 1);
		const first = barrioRect(0);
		return { x: first.x - 1, y: first.y - 1, w: last.x + last.w - first.x + 2, h: last.h + 2 };
	}
	if (population > 100) {
		const blocks = Math.ceil(population / 100);
		const rows = Math.ceil(Math.min(blocks, 12) / SCHEME.cols);
		return { x: -1, y: -1, w: SCHEME.cols * BW + 1, h: rows * BH + 1 };
	}
	const buildings = Math.ceil(population / 10);
	const rows = Math.ceil(buildings / SCHEME.cols);
	return { x: -1, y: -1, w: SCHEME.cols + 2, h: Math.max(rows, 1) + 2 };
}

// ---- T11 · Caso de un run bundle (/city?run=<id>) -----------------------
// Capas del bundle: las mismas claves del recuento (residents, reached, …), con su propio nombre.
// No se agregan a LAYERS: las ocho capas de las campañas no cambian.
export const BUNDLE_LAYERS = {
	llegada: { label: "How it arrived", draw: "alcance" },
	contacto: { label: "Through a contact", draw: "entregas" },
	voces: { label: "Commented or shared in public", draw: "voces" },
	apoyo: { label: "Shares or supports", draw: "apoyo" },
	critica: { label: "Criticises in public", draw: "critica" },
	intencion: { label: "Would adopt (intent at least 50%)", draw: "intencion" },
	silencio: { label: "Reached, said nothing", draw: "silencio" },
};
// city-draw.js colorea con LAYERS: cada capa del bundle se dibuja con la capa equivalente (misma clave del recuento).
for (const v of Object.values(BUNDLE_LAYERS)) Object.assign(v, { color: LAYERS[v.draw].color, shape: LAYERS[v.draw].shape, key: LAYERS[v.draw].key });
Object.freeze(BUNDLE_LAYERS);
// «How it arrived» en dos colores y el resto en gris (las viviendas ya se pintan así desde la manzana).
export const ARRIVED_COLORS = { ad: "#7fb7ad", contact: "#2f5d9e", none: "#d9d5c7" };
// Lo que el informe (T08) y la ciudad acuerdan: «dimensión:valor», con el valor tal como lo escribió el pipeline.
export function segmentParam(raw) {
	if (typeof raw !== "string") return null;
	const cut = raw.indexOf(":");
	if (cut < 1 || cut === raw.length - 1) return null;
	return { dim: raw.slice(0, cut), value: raw.slice(cut + 1), id: raw };
}
// Una cadena: de 2 a 50 códigos de Min separados por comas; cualquier otra cosa se ignora.
export function chainParam(raw) {
	if (typeof raw !== "string" || !raw) return null;
	const ids = raw.split(",").map((s) => s.trim());
	return ids.length >= 2 && ids.length <= 50 && ids.every((x) => /^MIN-\d{4}-\d{5}$/.test(x)) ? ids : null;
}
// Parámetros de lectura del caso del bundle: «segment» viaja tal cual a la API.
export function bundleQuery(run, segment) {
	return { run, ...(segment ? { segment } : {}) };
}
// «Abrir en el informe»: la misma corrida y el mismo segmento (forma que acordó T08).
export function reportLink(run, segment) {
	const q = new URLSearchParams({ run });
	if (segment) q.set("segment", segment);
	return `/report?${q}`;
}
