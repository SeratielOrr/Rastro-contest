// Conjunto isométrico original de Rastro (C09) y dibujo de la ciudad (C10–C11, C14).
// Todo se traza con primitivas propias de Canvas 2D: no usa imágenes de terceros.
import {
	barrioRect,
	blockRect,
	boxOf,
	buildingTile,
	CITY,
	cellCenter,
	cityPlazaRect,
	curve,
	HOME_STATES,
	homeState,
	intersects,
	LAYERS,
	localPlazaRect,
	polylineVisible,
	project,
	rate,
	SCHEME,
	toScreen,
} from "./city-core.js";

export const PALETTE = {
	paper: "#faf9f3",
	avenue: "#d3cbb4",
	street: "#e2dccb",
	lot: "#eef0e2",
	plaza: "#ecdcb8",
	park: "#bcd9c6",
	water: "#9cc6d2",
	trunk: "#7a5a3a",
	leaf: "#2f7a68",
	leafDark: "#1f5b4d",
	wall: "#f6f1e4",
	wallSide: "#ddd4bf",
	roof: "#c7bfa9",
	ink: "#182e2b",
	shadow: "rgba(40,30,10,0.14)",
	awning: "#d0891c",
	skin: "#e9c9a6",
};
export const SEGMENT_COLORS = ["#2f8f83", "#d39a2c", "#6b5aa8", "#8a6d4e"];

// Fichas del conjunto con su ancla (punto del suelo donde se apoyan).
export const ASSETS = {
	casa: { anchor: "centro del lote", roof: "dos aguas desmontable", floors: "1–3 viviendas" },
	departamento: { anchor: "centro del lote", roof: "plano desmontable", floors: "4–7 viviendas" },
	torre: { anchor: "centro del lote", roof: "plano desmontable", floors: "8–10 viviendas" },
	negocio: { anchor: "centro del lote", roof: "plano con toldo", floors: "planta baja comercial" },
	arbol: { anchor: "base del tronco" },
	plaza: { anchor: "centro de la celda", detail: "fuente" },
	figura: { anchor: "pies", poses: ["quieta", "habla", "lee", "recibe", "se retira", "silencio"] },
};
export const kindFor = (edificio, residents) =>
	residents <= 3 ? "casa" : edificio === 9 ? "negocio" : residents <= 7 ? "departamento" : "torre";
export const heightFor = (residents) => 8 + residents * 3.2;

export function mix(a, b, t) {
	const x = hex(a),
		y = hex(b);
	return `rgb(${x.map((v, i) => Math.round(v + ((y[i] ?? 0) - v) * t)).join(",")})`;
}
function hex(c) {
	return [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));
}

function path(ctx, pts) {
	ctx.beginPath();
	for (const [i, p] of pts.entries()) {
		if (i) ctx.lineTo(p.x, p.y);
		else ctx.moveTo(p.x, p.y);
	}
	ctx.closePath();
}
function flat(ctx, S, rect, fill, stroke) {
	path(
		ctx,
		[
			project(rect.x, rect.y),
			project(rect.x + rect.w, rect.y),
			project(rect.x + rect.w, rect.y + rect.h),
			project(rect.x, rect.y + rect.h),
		].map(S),
	);
	ctx.fillStyle = fill;
	ctx.fill();
	if (stroke) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = 2;
		ctx.stroke();
		ctx.lineWidth = 1;
	}
}

export function drawTree(ctx, p, s) {
	ctx.fillStyle = PALETTE.shadow;
	ctx.beginPath();
	ctx.ellipse(p.x + 2 * s, p.y, 6 * s, 2.6 * s, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = PALETTE.trunk;
	ctx.fillRect(p.x - 1 * s, p.y - 6 * s, 2 * s, 6 * s);
	ctx.fillStyle = PALETTE.leafDark;
	ctx.beginPath();
	ctx.arc(p.x, p.y - 10 * s, 5.5 * s, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = PALETTE.leaf;
	ctx.beginPath();
	ctx.arc(p.x - 1.5 * s, p.y - 11.5 * s, 3.8 * s, 0, Math.PI * 2);
	ctx.fill();
}

// Figura propia anclada en los pies. La pose añade forma además del color.
export function drawFigure(ctx, x, y, s, pose, color, focus = false) {
	ctx.save();
	ctx.fillStyle = PALETTE.shadow;
	ctx.beginPath();
	ctx.ellipse(x, y, 4 * s, 1.6 * s, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = PALETTE.ink;
	ctx.fillRect(x - 2.4 * s, y - 5 * s, 1.6 * s, 5 * s);
	ctx.fillRect(x + 0.8 * s, y - 5 * s, 1.6 * s, 5 * s);
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(x - 4 * s, y - 5 * s);
	ctx.lineTo(x + 4 * s, y - 5 * s);
	ctx.lineTo(x + 2.8 * s, y - 12 * s);
	ctx.lineTo(x - 2.8 * s, y - 12 * s);
	ctx.closePath();
	ctx.fill();
	ctx.fillStyle = PALETTE.skin;
	ctx.beginPath();
	ctx.arc(x, y - 14.6 * s, 2.8 * s, 0, Math.PI * 2);
	ctx.fill();
	ctx.lineWidth = Math.max(1, 0.8 * s);
	ctx.strokeStyle = PALETTE.ink;
	if (pose === "habla") {
		ctx.fillStyle = "#fffef8";
		ctx.beginPath();
		ctx.ellipse(x + 6 * s, y - 21 * s, 4.6 * s, 3.2 * s, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(x + 3.4 * s, y - 18.6 * s);
		ctx.lineTo(x + 2 * s, y - 16.4 * s);
		ctx.stroke();
	} else if (pose === "lee") {
		ctx.fillStyle = "#fffef8";
		ctx.fillRect(x - 3 * s, y - 11.5 * s, 6 * s, 4 * s);
		ctx.strokeRect(x - 3 * s, y - 11.5 * s, 6 * s, 4 * s);
	} else if (pose === "recibe") {
		ctx.strokeStyle = "#2f5d9e";
		ctx.beginPath();
		ctx.moveTo(x - 9 * s, y - 18 * s);
		ctx.lineTo(x - 4 * s, y - 18 * s);
		ctx.lineTo(x - 6 * s, y - 20.5 * s);
		ctx.moveTo(x - 4 * s, y - 18 * s);
		ctx.lineTo(x - 6 * s, y - 15.5 * s);
		ctx.stroke();
	} else if (pose === "se retira") {
		ctx.beginPath();
		ctx.moveTo(x + 5 * s, y - 9 * s);
		ctx.lineTo(x + 10 * s, y - 9 * s);
		ctx.lineTo(x + 8 * s, y - 11 * s);
		ctx.moveTo(x + 10 * s, y - 9 * s);
		ctx.lineTo(x + 8 * s, y - 7 * s);
		ctx.stroke();
	} else if (pose === "silencio") {
		ctx.beginPath();
		ctx.arc(x, y - 21 * s, 2.4 * s, 0, Math.PI * 2);
		ctx.stroke();
	}
	if (focus) {
		ctx.strokeStyle = "#d0891c";
		ctx.lineWidth = 2.5;
		ctx.beginPath();
		ctx.ellipse(x, y, 8 * s, 3.4 * s, 0, 0, Math.PI * 2);
		ctx.stroke();
	}
	ctx.restore();
}

export function poseOf(r) {
	if (r.voice) return "habla";
	const a = r.last?.action;
	if (a === "read") return "lee";
	if (a === "leave" || a === "ignore") return "se retira";
	if (r.status?.social) return "recibe";
	if (r.status?.exposed) return "silencio";
	return "quieta";
}

// Símbolo de cada capa para la leyenda.
export function drawShape(ctx, shape, x, y, r, color) {
	ctx.save();
	ctx.fillStyle = color;
	ctx.strokeStyle = color;
	ctx.lineWidth = Math.max(1.5, r / 3);
	ctx.beginPath();
	if (shape === "círculo") ctx.arc(x, y, r, 0, Math.PI * 2);
	else if (shape === "triángulo") {
		ctx.moveTo(x, y - r);
		ctx.lineTo(x + r, y + r * 0.8);
		ctx.lineTo(x - r, y + r * 0.8);
	} else if (shape === "rombo") {
		ctx.moveTo(x, y - r);
		ctx.lineTo(x + r, y);
		ctx.lineTo(x, y + r);
		ctx.lineTo(x - r, y);
	} else if (shape === "estrella") {
		for (let i = 0; i < 10; i++) {
			const a = (i * Math.PI) / 5 - Math.PI / 2,
				d = i % 2 ? r * 0.45 : r;
			ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
		}
	} else if (shape === "burbuja") {
		ctx.ellipse(x, y - r * 0.2, r, r * 0.72, 0, 0, Math.PI * 2);
		ctx.moveTo(x - r * 0.3, y + r * 0.35);
		ctx.lineTo(x - r * 0.7, y + r);
		ctx.lineTo(x + r * 0.1, y + r * 0.45);
	} else if (shape === "flecha") {
		ctx.moveTo(x - r, y);
		ctx.lineTo(x + r, y);
		ctx.moveTo(x + r * 0.2, y - r * 0.7);
		ctx.lineTo(x + r, y);
		ctx.lineTo(x + r * 0.2, y + r * 0.7);
		ctx.stroke();
		ctx.restore();
		return;
	} else if (shape === "cuadro hueco") {
		ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
		ctx.stroke();
		ctx.restore();
		return;
	} else {
		ctx.moveTo(x - r, y + r * 0.8);
		ctx.lineTo(x - r, y - r * 0.1);
		ctx.lineTo(x, y - r);
		ctx.lineTo(x + r, y - r * 0.1);
		ctx.lineTo(x + r, y + r * 0.8);
	}
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

// Edificio con techo desmontable: `open` muestra el interior.
export function drawBuilding(ctx, S, scale, b) {
	const { tx, ty, height, kind, roof, stripes, selected, dim, open } = b;
	const i = 0.13;
	const [t, r, bt, l] = [
		project(tx + i, ty + i),
		project(tx + 1 - i, ty + i),
		project(tx + 1 - i, ty + 1 - i),
		project(tx + i, ty + 1 - i),
	];
	const up = (p, hh) => ({ x: p.x, y: p.y - hh });
	ctx.globalAlpha = dim ? 0.3 : 1;
	path(ctx, [S(r), S(bt), S({ x: bt.x + 7, y: bt.y + 3 }), S({ x: r.x + 7, y: r.y + 3 })]);
	ctx.fillStyle = PALETTE.shadow;
	ctx.fill();
	path(ctx, [S(l), S(bt), S(up(bt, height)), S(up(l, height))]);
	ctx.fillStyle = PALETTE.wall;
	ctx.fill();
	path(ctx, [S(bt), S(r), S(up(r, height)), S(up(bt, height))]);
	ctx.fillStyle = PALETTE.wallSide;
	ctx.fill();
	// Franja de segmentos en la base: proporción real de sus residentes.
	if (stripes?.length) {
		let acc = 0;
		const lerp = (k) => ({ x: l.x + (bt.x - l.x) * k, y: l.y + (bt.y - l.y) * k });
		for (const [frac, color] of stripes) {
			path(ctx, [S(lerp(acc)), S(lerp(acc + frac)), S(up(lerp(acc + frac), 3)), S(up(lerp(acc), 3))]);
			ctx.fillStyle = color;
			ctx.fill();
			acc += frac;
		}
	}
	if (scale > 1.2) {
		ctx.fillStyle = "#b9c9c4";
		const floors = Math.max(1, Math.floor((height - 4) / 7));
		for (let f = 0; f < floors; f++)
			for (const k of [0.25, 0.6]) {
				const a = { x: bt.x + (r.x - bt.x) * k, y: bt.y + (r.y - bt.y) * k };
				const h0 = 4 + f * 7;
				const a2 = { x: a.x + 3, y: a.y - 1.5 };
				path(ctx, [S(up(a, h0)), S(up(a2, h0)), S(up(a2, h0 + 4)), S(up(a, h0 + 4))]);
				ctx.fill();
			}
	}
	if (kind === "negocio") {
		path(ctx, [S(up(bt, 6)), S(up(r, 6)), S(up({ x: r.x + 2, y: r.y + 2 }, 4)), S(up({ x: bt.x + 2, y: bt.y + 2 }, 4))]);
		ctx.fillStyle = PALETTE.awning;
		ctx.fill();
	}
	if (open) {
		path(ctx, [S(up(t, height)), S(up(r, height)), S(up(bt, height)), S(up(l, height))]);
		ctx.fillStyle = "#fbf6e8";
		ctx.fill();
		ctx.strokeStyle = PALETTE.ink;
		ctx.stroke();
	} else if (kind === "casa") {
		const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
		const a = up(mid(t, l), height + 6),
			c = up(mid(r, bt), height + 6);
		path(ctx, [S(up(l, height)), S(up(bt, height)), S(c), S(a)]);
		ctx.fillStyle = mix(roof, "#000000", 0.14);
		ctx.fill();
		path(ctx, [S(up(t, height)), S(up(r, height)), S(c), S(a)]);
		ctx.fillStyle = roof;
		ctx.fill();
	} else {
		path(ctx, [S(up(t, height)), S(up(r, height)), S(up(bt, height)), S(up(l, height))]);
		ctx.fillStyle = roof;
		ctx.fill();
		ctx.strokeStyle = mix(roof, "#000000", 0.2);
		ctx.stroke();
	}
	if (selected) {
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = "#d0891c";
		path(ctx, [S(up(t, height)), S(up(r, height)), S(r), S(bt), S(l), S(up(l, height))]);
		ctx.stroke();
		ctx.lineWidth = 1;
	}
	ctx.globalAlpha = 1;
	return { top: S(up({ x: (t.x + bt.x) / 2, y: (t.y + bt.y) / 2 }, height)) };
}

const segmentIndex = (groups, id) => Math.max(0, groups.findIndex((g) => g.id === id));
export function stripesFor(view, building) {
	const counts = new Map();
	let k = 0;
	for (let s = building * 10; s < Math.min(view.population, building * 10 + 10); s++) {
		const seg = view.locator.segments[s];
		counts.set(seg, (counts.get(seg) ?? 0) + 1);
		k++;
	}
	return [...counts.entries()].map(([seg, c]) => [c / k, SEGMENT_COLORS[segmentIndex(view.groups, seg)] ?? PALETTE.ink]);
}

const FLAG = { reached: "exposed", deliveries: "social", authors: "posted", support: "support", criticism: "criticism", intent: "intent" };

// Dibuja la ciudad. Devuelve estadísticas de recorte y los objetos seleccionables.
export function drawCity(ctx, view) {
	const { cam, W, H, level, population, layer, sel } = view;
	const S = (p) => toScreen(cam, W, H, p);
	const stats = { buildings: 0, culled: 0, figures: 0, dots: 0, routes: 0, routesCulled: 0, hits: [] };
	ctx.clearRect(0, 0, W, H);
	ctx.fillStyle = PALETTE.paper;
	ctx.fillRect(0, 0, W, H);
	flat(ctx, S, { x: -1, y: -1, w: CITY.w + 1, h: CITY.h + 1 }, PALETTE.avenue);
	const layerColor = LAYERS[layer]?.color ?? PALETTE.ink;
	// Plaza y parque de la ciudad: resumen urbano, sin viviendas.
	const cp = cityPlazaRect();
	if (intersects(boxOf(cam, W, H, cp.x, cp.y, cp.w, cp.h), W, H)) {
		flat(ctx, S, { x: cp.x, y: cp.y, w: cp.w / 2, h: cp.h }, PALETTE.plaza, sel.plaza === "plaza-ciudad" ? "#d0891c" : null);
		flat(ctx, S, { x: cp.x + cp.w / 2, y: cp.y, w: cp.w / 2, h: cp.h }, PALETTE.park);
		const f = S(project(cp.x + cp.w / 4, cp.y + cp.h / 2));
		ctx.fillStyle = PALETTE.water;
		ctx.beginPath();
		ctx.ellipse(f.x, f.y, 34 * cam.scale, 17 * cam.scale, 0, 0, Math.PI * 2);
		ctx.fill();
		if (cam.scale > 0.3)
			for (let k = 0; k < 12; k++)
				drawTree(ctx, S(project(cp.x + cp.w / 2 + 2 + (k % 4) * 3.5, cp.y + 2 + Math.floor(k / 4) * 3.5)), cam.scale * 1.5);
		if (level === 0) {
			const p = S(project(cp.x + cp.w / 4, cp.y + cp.h / 2, 30));
			labelAt(ctx, "Plaza central · resumen urbano", p.x, p.y);
		}
	}
	const barrios = Math.ceil(population / 1000);
	for (let b = 0; b < SCHEME.barrios; b++) {
		const r = barrioRect(b);
		if (!intersects(boxOf(cam, W, H, r.x, r.y, r.w, r.h, 60), W, H)) continue;
		const used = b < barrios || (b === 0 && population > 0);
		const t = view.barrios.get(b);
		const k = used && t ? Math.min(0.75, Math.sqrt(rate(t, layer)) * (level === 0 ? 0.9 : 0.35)) : 0;
		flat(ctx, S, { x: r.x - 0.5, y: r.y - 0.5, w: r.w, h: r.h }, mix(PALETTE.street, layerColor, k), sel.barrio === b && sel.block === undefined ? "#d0891c" : null);
		const lp = localPlazaRect(b);
		flat(ctx, S, { x: lp.x, y: lp.y, w: SCHEME.cols, h: lp.h }, PALETTE.plaza, sel.barrio === b && sel.plaza === "plaza-barrio" ? "#d0891c" : null);
		flat(ctx, S, { x: lp.x + SCHEME.cols + 1, y: lp.y, w: SCHEME.cols, h: lp.h }, PALETTE.park);
		if (cam.scale > 0.45) {
			const f = S(project(lp.x + 2, lp.y + 1.5));
			ctx.fillStyle = PALETTE.water;
			ctx.beginPath();
			ctx.ellipse(f.x, f.y, 10 * cam.scale, 5 * cam.scale, 0, 0, Math.PI * 2);
			ctx.fill();
			for (const [dx, dy] of [[1, 0.8], [2.6, 1.2], [3.3, 2.3], [1.6, 2.4]])
				drawTree(ctx, S(project(lp.x + SCHEME.cols + 1 + dx, lp.y + dy)), cam.scale);
		}
		for (let m = 0; m < 10; m++) {
			const block = b * 10 + m;
			const br = blockRect(block);
			if (!intersects(boxOf(cam, W, H, br.x, br.y, br.w, br.h, 50), W, H)) continue;
			const mt = view.manzanas.get(block);
			const lot = mt && level <= 1 ? mix(PALETTE.lot, layerColor, Math.min(0.7, Math.sqrt(rate(mt, layer)) * 0.8)) : PALETTE.lot;
			flat(ctx, S, br, lot, sel.block === block && sel.building === undefined ? "#d0891c" : null);
			flat(ctx, S, { x: br.x + 2, y: br.y + 2, w: 1, h: 1 }, PALETTE.plaza);
			flat(ctx, S, { x: br.x + 3, y: br.y + 2, w: 1, h: 1 }, PALETTE.park);
			if (cam.scale > 0.9) drawTree(ctx, S(project(br.x + 3.5, br.y + 2.5)), cam.scale * 0.8);
		}
	}
	// Edificios por orden de profundidad; los que quedan fuera no se envían a dibujo.
	for (const building of view.buildingOrder) {
		const first = building * 10;
		if (first >= population) continue;
		const residents = Math.min(10, population - first);
		const tile = buildingTile(building);
		const height = heightFor(residents);
		const box = boxOf(cam, W, H, tile.x, tile.y, 1, 1, height + 30);
		if (!intersects(box, W, H)) {
			stats.culled++;
			continue;
		}
		stats.buildings++;
		const block = Math.floor(building / 10);
		const data = view.blocks.get(block);
		const rs = data ? data.residents.slice((building % 10) * 10, (building % 10) * 10 + 10) : null;
		const key = LAYERS[layer]?.key;
		let share = 0;
		if (rs) {
			const hit = rs.filter((x) => (key === "silent" ? x.status.exposed && !x.status.posted : FLAG[key] ? x.status[FLAG[key]] : false)).length;
			share = rs.length ? hit / rs.length : 0;
		} else {
			const mt = view.manzanas.get(block);
			share = mt ? rate(mt, layer) : 0;
		}
		const miss = (list, v) => Boolean(v) && !(list ?? []).slice(first, first + residents).includes(v);
		const dim = miss(view.locator.segments, view.segment) || miss(view.locator.places, view.place) || miss(view.locator.roles, view.role);
		const kind = kindFor(building % 10, residents);
		const roof = layer === "residentes" ? PALETTE.roof : mix(PALETTE.roof, layerColor, Math.min(0.85, Math.sqrt(share)));
		const open = level >= 3 && sel.building === building;
		const { top } = drawBuilding(ctx, S, cam.scale, {
			tx: tile.x,
			ty: tile.y,
			height,
			kind,
			roof,
			stripes: cam.scale > 0.6 ? stripesFor(view, building) : null,
			selected: sel.building === building,
			dim,
			open,
		});
		stats.hits.push({ type: "building", building, box });
		// Viviendas: figuras hasta el tope, puntos después. Solo con datos cargados.
		if (level >= 2 && rs) {
			const s = Math.max(0.6, Math.min(2.2, cam.scale * 0.9));
			const big = open || (level >= 3 && stats.figures < view.maxFigures - 10);
			for (const [k, rr] of rs.entries()) {
				const spread = big ? 1 : 0.6;
				const fx = top.x + ((k % 5) - 2) * 7 * s * spread;
				const fy = top.y + (Math.floor(k / 5) - 0.5) * 6 * s * spread + (big ? 6 * s : 0);
				const st = homeState(rr.status);
				if (view.homeFilter && !view.homeFilter.has(st)) continue;
				const fb = { x0: fx - 10 * s, x1: fx + 10 * s, y0: fy - 26 * s, y1: fy + 3 * s };
				if (!intersects(fb, W, H)) continue;
				const focus = rr.id === sel.person;
				if (big || focus) {
					drawFigure(ctx, fx, fy, s * (big ? 1 : 0.8), poseOf(rr), HOME_STATES[st].color, focus);
					stats.figures++;
				} else {
					ctx.fillStyle = HOME_STATES[st].color;
					ctx.beginPath();
					ctx.arc(fx, fy - 2, 2.2 * s, 0, Math.PI * 2);
					ctx.fill();
					stats.dots++;
				}
				stats.hits.push({ type: "person", id: rr.id, box: fb });
			}
		}
	}
	if (level === 0) {
		for (let b = 0; b < SCHEME.barrios; b++) {
			const t = view.barrios.get(b);
			if (!t) continue;
			const r = barrioRect(b);
			const p = S(project(r.x + r.w / 2, r.y + r.h / 2, 40));
			if (p.x < -80 || p.x > W + 80 || p.y < -20 || p.y > H + 20) continue;
			const key = LAYERS[layer]?.key;
			// En pantallas angostas la etiqueta corta cabe sin taparse con las vecinas (H-15).
			const text = W < 640 ? `B${b + 1} · ${(key ? t[key] : t.residents).toLocaleString("es-MX")}` : `Barrio ${b + 1} · ${t.residents.toLocaleString("es-MX")}${key ? ` · ${LAYERS[layer].label.split(" ")[0].toLowerCase()} ${t[key].toLocaleString("es-MX")}` : ""}`;
			labelAt(ctx, text, p.x, p.y);
		}
	}
	// Rutas agregadas o de un hilo. Se recortan por intersección con la ventana.
	for (const route of view.routes) {
		const lv = view.routeLevel;
		const a = S(cellCenter(lv, route.from)),
			b = S(cellCenter(lv, route.to));
		const rr = 8 + Math.min(14, Math.sqrt(route.count) * 2);
		const pts =
			route.from === route.to
				? Array.from({ length: 17 }, (_, i) => {
						const ang = (i / 16) * Math.PI * 2;
						return { x: a.x + Math.sin(ang) * rr, y: a.y - rr + Math.cos(ang) * rr };
					})
				: curve(a, b);
		if (!polylineVisible(pts, W, H)) {
			stats.routesCulled++;
			continue;
		}
		stats.routes++;
		const width = Math.min(9, 1.2 + Math.log2(1 + route.count) * 1.1);
		ctx.save();
		ctx.globalAlpha = view.selectedRoute && (view.selectedRoute.from !== route.from || view.selectedRoute.to !== route.to) ? 0.3 : 0.85;
		const color = route.cross ? "#7a3fa0" : view.thread ? "#c4701a" : "#2f5d9e";
		ctx.strokeStyle = color;
		ctx.fillStyle = color;
		ctx.lineWidth = width;
		ctx.lineCap = "round";
		if (route.cross) ctx.setLineDash([7, 4]);
		ctx.beginPath();
		for (const [i, p] of pts.entries()) {
			if (i) ctx.lineTo(p.x, p.y);
			else ctx.moveTo(p.x, p.y);
		}
		ctx.stroke();
		ctx.setLineDash([]);
		if (route.from !== route.to) {
			const end = pts.at(-1),
				prev = pts.at(-3);
			const ang = Math.atan2(end.y - prev.y, end.x - prev.x),
				s = 5 + width;
			ctx.beginPath();
			ctx.moveTo(end.x, end.y);
			ctx.lineTo(end.x - Math.cos(ang - 0.45) * s, end.y - Math.sin(ang - 0.45) * s);
			ctx.lineTo(end.x - Math.cos(ang + 0.45) * s, end.y - Math.sin(ang + 0.45) * s);
			ctx.fill();
		}
		if (route.count > 1) {
			const mid = pts[Math.floor(pts.length / 2)];
			ctx.globalAlpha = 1;
			labelAt(ctx, String(route.count), mid.x, mid.y, "600 11px 'IBM Plex Mono', Consolas, monospace");
		}
		ctx.restore();
		stats.hits.push({ type: "route", route, pts });
	}
	return stats;
}

export function labelAt(ctx, text, x, y, font = "600 12px 'Source Sans 3', 'Segoe UI', sans-serif") {
	ctx.save();
	ctx.font = font;
	const w = ctx.measureText(text).width + 10;
	ctx.fillStyle = "rgba(255,254,248,0.94)";
	ctx.fillRect(x - w / 2, y - 9, w, 18);
	ctx.strokeStyle = "#b9c4bd";
	ctx.lineWidth = 1;
	ctx.strokeRect(x - w / 2, y - 9, w, 18);
	ctx.fillStyle = PALETTE.ink;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(text, x, y);
	ctx.restore();
}
