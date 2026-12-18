// Parque central. La distribución es exclusivamente visual. Solo los eventos
// determinan quién recibió, leyó o transmitió un mensaje.
const INK = "#0b6b61";
const MAX_SEATS = 12;
const paths = {
	wave: "M4 10v4M9 5v14M14 8v8M19 7v10",
	ear: "M5 9a7 7 0 1 1 12 5q-2 2-3 5a4 4 0 0 1-7-1M9 9a3 3 0 1 1 5 2q-3 2-3 4",
	eye: "M2 12Q12-3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
	exit: "M10 3H4v18h6M9 12h12m-5-5 5 5-5 5",
	pin: "M12 22C8 17 4 13 4 9a8 8 0 0 1 16 0c0 4-4 8-8 13ZM9 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
	people:
		"M2 20q0-6 7-6t7 6M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M17 4q6 3 0 7M18 15q4 1 4 5",
	thread: "M3 4h18v13H10l-5 4v-4H3ZM7 8h9m-9 5h5",
	shift: "M3 7h18l-4-4m4 14H3l4 4",
	route:
		"M4 17V8q0-4 4-4h5m-3-3 3 3-3 3M4 17a3 3 0 1 0 0 6a3 3 0 1 0 0-6M20 7v9q0 4-4 4h-5m3-3-3 3 3 3M20 1a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
	fest: "M3 20V4q9 6 18 0v16M3 5l3 7 3-5 3 7 3-7 3 5 3-7",
	foto: "M2 7h5l2-3h6l2 3h5v13H2ZM8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
	org: "M2 9l10-6 10 6ZM3 21h18m-16-3h14M6 12v3m6-3v3m6-3v3",
	left: "M15 5l-7 7 7 7",
	right: "M9 5l7 7-7 7",
};
const verbs = {
	expose: "recibe el mensaje",
	read: "lee",
	observe: "observa",
	ignore: "pasa de largo",
	leave: "se retira",
	shift: "cambia de postura",
	comment: "comenta",
	share: "comparte",
	ask: "pregunta",
	reply: "responde",
	criticize: "critica",
	defend: "defiende",
	recommend: "recomienda",
	like: "reacciona a favor",
	dislike: "reacciona en contra",
};
const verb = (e) => (e ? verbs[e.action] || "interviene" : "sin actividad");
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const num = (i) => String(i + 1).padStart(2, "0");
const speaks = (event) => Boolean((event?.text || event?.label)?.trim());
const walking = (event) => ["ignore", "leave"].includes(event?.action);
const pose = (e) =>
	speaks(e)
		? "talk-b"
		: walking(e)
			? "walk-a"
			: { read: "thinking", shift: "surprise", observe: "idle-up" }[
					e?.action
				] || "idle";
export const family = (p) =>
	["teo", "brote", "nube", "chispa", "jefe", "luna"].includes(p.sprite)
		? p.sprite
		: "brote";
const src = (p, state) => `/sprites/${family(p)}/${state}.svg`;

function el(parent, kind, cls, text) {
	const node = document.createElement(kind);
	node.className = "rm-" + cls;
	if (text != null) node.textContent = text;
	parent.append(node);
	return node;
}
function style(node, values) {
	for (const [k, v] of Object.entries(values))
		node.style.setProperty(k, typeof v === "number" ? v + "px" : v);
	return node;
}
function at(node, x, y) {
	return style(node, { left: x, top: y });
}
function graphic(parent, name, markup) {
	const holder = el(parent, "span", name);
	holder.setAttribute("aria-hidden", "true");
	// El SVG solo contiene trazados estáticos y coordenadas calculadas.
	holder.innerHTML = markup;
	return holder;
}
function icon(parent, name) {
	return graphic(
		parent,
		"icon",
		`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name] || paths.people}"/></svg>`,
	);
}
function horn(parent) {
	graphic(
		parent,
		"horn",
		`<svg viewBox="0 0 62 58"><g transform="rotate(-14 30 25)" stroke-linejoin="round" stroke-linecap="round" stroke="#583921" stroke-width="2.7">
    <path d="M15 31L16 46Q22 51 26 46L23 32Z" fill="#0b6b61"/><rect x="4" y="18" width="20" height="16" rx="5" fill="#ffaf36"/>
    <path d="M16 18L40 8V44L16 34Z" fill="#fff8df"/><ellipse cx="40" cy="26" rx="7.5" ry="18.5" fill="#ff8641"/>
    <ellipse cx="40" cy="26" rx="3" ry="10" fill="#bc501d" stroke="none"/><path d="M52 17L57 13M53 25H60M52 34L57 38" stroke="#fff9e8" stroke-width="4.5"/></g></svg>`,
	);
}
function dots(parent, n) {
	let circles = "";
	const rings = Math.min(4, Math.ceil(n / 30));
	const step = 29 / rings;
	const radius = Math.min(8, step * 0.43, (150 * rings) / n);
	for (let row = 0; row < rings; row++) {
		const count = Math.ceil((n - row) / rings);
		const rx = 99 - radius - row * step * 1.45,
			ry = 53 - radius - row * step;
		for (let i = 0; i < count; i++) {
			const a = ((i - (count - 1) / 2) * Math.PI * 2) / (count + 0.5);
			circles += `<circle cx="${100 + rx * Math.sin(a)}" cy="${54 + ry * Math.cos(a)}" r="${radius}"/>`;
		}
	}
	graphic(
		parent,
		"dots",
		`<svg viewBox="0 0 200 108" stroke="#fffef7" stroke-width="${radius * 0.24}" fill="currentColor">${circles}</svg>`,
	);
}
function sprite(parent, p, event, playing) {
	const body = el(parent, "span", "body");
	const pic = el(body, "img", "face");
	pic.alt = "";
	pic.draggable = false;
	pic.src = src(p, pose(event));
	pic.onerror = () => {
		body.textContent = p.alias || p.id;
	};
	if (playing && (speaks(event) || walking(event))) {
		const next = el(body, "img", "face rm-next");
		next.alt = "";
		next.draggable = false;
		next.src = src(p, speaks(event) ? "talk-a" : "walk-c");
		body.classList.add("rm-sequence");
		if (walking(event)) body.classList.add("rm-walk");
	}
	if (speaks(event)) horn(body);
}

// Cada identidad ocupa un solo asiento en su barrio, independientemente de
// sus afiliaciones secundarias, del brazo, del zoom y de la ronda.
function snapshot(view) {
	const ids = new Map(view.people.map((p) => [p.id, p]));
	const groups = view.groups.map((g) => ({
		...g,
		people: [],
		threads: new Set(),
	}));
	const homes = new Map(groups.map((g) => [g.id, g]));
	for (const p of ids.values()) homes.get(p.home)?.people.push(p);
	const home =
		homes.get(view.group) ||
		homes.get(ids.get(view.selected)?.home) ||
		groups[0];
	const events = new Map(),
		last = new Map(),
		firstVoice = new Map();
	for (const e of view.events) {
		if (e.round > view.round) continue;
		events.set(e.id, e);
		last.set(e.person, e);
		if (speaks(e)) {
			if (!firstVoice.has(e.person)) firstVoice.set(e.person, e);
			if (e.thread) homes.get(e.community)?.threads.add(e.thread);
		}
	}
	const focus = events.get(view.focus);
	function representative(people) {
		const chosen = people.find((p) => p.id === view.selected);
		if (chosen) return chosen;
		return people.reduce(
			(best, p) =>
				(firstVoice.get(p.id)?.seq ?? Infinity) <
				(firstVoice.get(best.id)?.seq ?? Infinity)
					? p
					: best,
			people[0],
		);
	}
	const small = ids.size === 6 && !view.campaign;
	const selected =
		representative(home.people) || ids.get(view.selected) || view.people[0];
	const circles = [];
	for (let i = 0; i < home.people.length; i += MAX_SEATS)
		circles.push(home.people.slice(i, i + MAX_SEATS));
	const index = Math.max(
		0,
		circles.findIndex((c) => c.includes(selected)),
	);
	const seats = small ? [...ids.values()] : circles[index] || [];
	function actionOf(p) {
		if (view.tab !== "profile" && focus?.person === p.id) return focus;
		return last.get(p.id);
	}
	function select(p, level, e = actionOf(p)) {
		return { level, group: p.home, selected: p.id, focus: e?.id || null };
	}
	return {
		...view,
		selected,
		small,
		home,
		groups,
		focus,
		events,
		seats,
		circles,
		index,
		firstVoice,
		last,
		actionOf,
		select,
		representative,
	};
}

function button(scene, cls, key, label, x, y, action) {
	const b = at(el(scene.stage, "button", cls), x, y);
	b.type = "button";
	b.dataset.key = key;
	b.setAttribute("aria-label", label);
	b.title = label;
	b.onclick = (event) => {
		event.stopPropagation();
		scene.send(action);
	};
	return b;
}
function legend(scene, text) {
	const node = el(scene.root, "div", "legend");
	el(node, "span", "dot");
	el(node, "span", "label", text);
}
function bubble(scene, p, event, x, y, width, level, open = true) {
	const { v } = scene;
	// La etiqueta llega como plantilla ("Lo comparte con {quien}") con sus vars: se traduce y se llena.
	const said = event.text || (event.label ? translateLabel(event.label, event.vars) : "");
	const desc = `${p.alias} ${verb(event)} · ${v.campaign || v.story ? "Día " : "R"}${event.round} · ${said}`;
	const b = button(
		scene,
		open ? "bubble" : "fold",
		"voice:" + event.id,
		desc,
		x,
		y,
		v.select(p, level, event),
	);
	b.dataset.event = event.id;
	if (!open) {
		icon(b, "thread");
		return;
	}
	b.style.maxWidth = width + "px";
	if (v.level >= 2) {
		const head = el(b, "span", "says");
		icon(head, "wave");
		el(head, "span", "label", `${p.alias} ${verb(event)}`);
		el(head, "span", "round", (v.campaign || v.story ? "Día " : "R") + event.round);
	}
	el(
		b,
		"span",
		"quote",
		event.text ? (v.level === 1 ? event.text : "«" + event.text + "»") : said,
	);
}

function city(scene) {
	const { w, h, v, compact } = scene;
	const positions =
		v.groups.length === 1
			? [[0.5, 0.455]]
			: v.groups.length === 2
				? [
						[0.245, 0.42],
						[0.755, 0.5],
					]
				: v.groups.length === 4
					? compact
						? [
								[0.2, 0.3],
								[0.5, 0.64],
								[0.8, 0.3],
								[0.5, 0.16],
							]
						: [
								[0.17, 0.36],
								[0.5, 0.6],
								[0.83, 0.36],
								[0.5, 0.17],
							]
					: compact
						? [
								[0.24, 0.33],
								[0.53, 0.659],
								[0.76, 0.33],
							]
						: [
								[0.18, 0.425],
								[0.5, 0.53],
								[0.82, 0.398],
							];
	const size = Math.min(w * (compact ? 0.32 : 0.215), h * 0.39, 260);
	// Solo una entrega social verificada puede trazar la ruta entre distritos.
	const dest = v.focus;
	const delivery =
		dest &&
		[...v.events.values()].find(
			(e) =>
				e.action === "expose" &&
				e.reason === "social" &&
				e.person === dest.person &&
				e.round === dest.round &&
				(e.id === dest.id || e.parent === dest.parent),
		);
	const origin = delivery && v.events.get(delivery.parent);
	if (origin && origin.community !== delivery.community) {
		const [from, to] = [origin, delivery].map(
			(e) => positions[v.groups.findIndex((g) => g.id === e.community)],
		);
		if (from && to) {
			const x = from[0] * w,
				y = from[1] * h,
				u = to[0] * w,
				z = to[1] * h;
			const bend = Math.min(y, z) - h * 0.23;
			const path = `M${x} ${y} Q${(x + u) / 2} ${bend} ${u} ${z}`;
			const t = compact ? 0.74 : 0.69;
			const ax = x + (u - x) * t,
				ay = y * (1 - t) ** 2 + 2 * bend * t * (1 - t) + z * t * t;
			const angle =
				(Math.atan2(2 * ((bend - y) * (1 - t) + (z - bend) * t), u - x) * 180) /
				Math.PI;
			graphic(
				scene.stage,
				"route",
				`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <path d="${path}" fill="none" stroke="#fffceb" stroke-width="10"/>
        <path d="${path}" fill="none" stroke="${INK}" stroke-width="4" stroke-dasharray="8 6" stroke-linecap="round"/>
        <g transform="translate(${ax} ${ay}) rotate(${angle})" stroke-linejoin="round" stroke-linecap="round" fill="none">
          <path d="M-6 -8 L6 0 -6 8" stroke="#fffceb" stroke-width="10"/>
          <path d="M-6 -8 L6 0 -6 8" stroke="${INK}" stroke-width="4"/>
        </g></svg>`,
			);
			if (!compact) {
				const label = at(
					el(scene.stage, "span", "trace"),
					(x + u) / 2,
					(y + z + 2 * bend) / 4 - 25,
				);
				icon(label, "route");
				el(
					label,
					"span",
					"label",
					"Hilo de " + v.people.find((p) => p.id === delivery.person).alias,
				);
			}
		}
	}
	v.groups.forEach((g, i) => {
		if (!positions[i] || !g.people.length) return;
		const [x, y] = positions[i],
			n = g.threads.size,
			shown = g.total ?? g.people.length;
		const person = v.representative(g.people);
		const b = button(
			scene,
			"hub",
			"home:" + g.id,
			`${g.name}, ${shown} ${v.campaign ? "Mins" : "personas"}, ${n} hilos`,
			x * w,
			y * h,
			v.select(person, 1),
		);
		b.dataset.group = g.id;
		b.classList.toggle("rm-current", g.id === v.home.id);
		style(b, { width: size });
		dots(b, n);
		const count = el(b, "span", "threads");
		icon(count, "thread");
		el(count, "span", "num", n);
		const tag = el(b, "span", "tag");
		if (!compact) icon(tag, v.campaign ? "people" : g.id);
		el(tag, "span", "label", g.name);
		el(tag, "span", "num", shown);
	});
	legend(
		scene,
		v.campaign
			? "1 punto por hilo del segmento"
			: "1 punto por hilo del distrito",
	);
}

function park(scene) {
	const { v, w, h, compact, stacked } = scene;
	const single = v.circles.length === 1;
	const head = stacked ? 50 : 68;
	const area = h - head - (stacked ? 45 : 117);
	const slots = single
		? [[0.5, 0.54]]
		: compact
			? [
					[0.5, 0.49],
					[0.17, 0.196],
					[0.83, 0.196],
					[0.16, 0.48],
					[0.84, 0.48],
					[0.24, 0.755],
					[0.84, 0.755],
					[0.5, 0.19],
					[0.55, 0.755],
				]
			: [
					[0.5, 0.525],
					[0.19, 0.21],
					[0.81, 0.21],
					[0.16, 0.5],
					[0.84, 0.5],
					[0.205, 0.797],
					[0.795, 0.797],
					[0.5, 0.195],
					[0.5, 0.797],
				];
	const size = single
		? Math.min(w * 0.43, h * 0.42, 260)
		: Math.min(
				w * (compact ? 0.244 : 0.176),
				area * (compact ? 0.19 : 0.239),
				193,
			);
	// Se limita el dibujo al sector de la selección. Los otros corrillos
	// permanecen identificables y se pueden recorrer sin cambiar de ronda.
	const page = Math.floor(v.index / slots.length);
	const start = page * slots.length;
	const list = v.circles.slice(start, start + slots.length).map((c, slot) => {
		const i = start + slot;
		const p =
			v.representative(c.filter((p) => v.firstVoice.has(p.id))) ||
			(v.index === i ? v.selected : c[i % c.length]);
		const e = v.actionOf(p);
		const talk = speaks(e) ? e : v.firstVoice.get(p.id);
		return { c, i, p, e, talk, slot };
	});
	// Los lugares permanecen fijos cuando se selecciona otro corrillo.
	const order = list
		.filter((a) => a.talk)
		.sort(
			(a, b) =>
				Number(b.i === v.index) - Number(a.i === v.index) ||
				a.talk.seq - b.talk.seq,
		);
	const open = new Set(order.slice(0, compact ? 1 : 3));
	list.forEach((item) => {
		const { p, i, c, e, talk, slot } = item;
		const [sx, sy] = slots[slot];
		const x = w * sx,
			y = single ? h * sy : head + area * sy;
		const main = i === v.index;
		const d = size * (main ? 1.08 : 0.92);
		const b = button(
			scene,
			"hub rm-cluster",
			"circle:" + i,
			`Corrillo ${num(i)}, ${c.length} ${v.campaign ? "Mins" : "personas"}. Acercar a ${p.alias}`,
			x,
			y,
			v.select(p, 2, talk || e),
		);
		b.dataset.circle = num(i);
		b.classList.toggle("rm-current", main);
		style(b, { width: d });
		dots(b, c.length - 1);
		sprite(b, p, talk || e, v.playing && (talk || e)?.round === v.round);
		const tag = el(b, "span", "tag");
		el(tag, "span", "num", num(i));
		icon(tag, "people");
		el(tag, "span", "num", c.length);
		if (talk) {
			const free = single || area > 313 || (compact && area > 235);
			bubble(
				scene,
				p,
				talk,
				x,
				y - d * 0.3 - 5,
				single ? w * 0.72 : Math.min(272, x * 1.8, (w - x) * 1.8, w * 0.28),
				2,
				open.has(item) && free,
			);
		}
	});
	const pages = Math.ceil(v.circles.length / slots.length);
	if (pages > 1) {
		const pager = el(scene.root, "div", "legend rm-pager");
		function turn(delta) {
			const b = el(pager, "button", "turn");
			b.type = "button";
			b.setAttribute(
				"aria-label",
				delta < 0 ? "Sector anterior" : "Sector siguiente",
			);
			b.dataset.key = "sector:" + delta;
			icon(b, delta < 0 ? "left" : "right");
			b.onclick = (event) => {
				event.stopPropagation();
				const next = (page + delta + pages) % pages;
				const group = v.circles[next * slots.length];
				scene.send(v.select(v.representative(group), 1));
			};
		}
		turn(-1);
		el(
			pager,
			"span",
			"label",
			`Sector ${page + 1} de ${pages}${compact ? "" : v.campaign ? " · 1 Min por punto" : " · 1 persona por punto"}`,
		);
		turn(1);
	} else
		legend(
			scene,
			compact
				? v.campaign
					? "1 Min por punto"
					: "1 persona por punto"
				: v.campaign
					? "1 Min al centro + 1 Min por punto"
					: "1 figura al centro + 1 persona por punto",
		);
}

// Coordenadas de los pies. En la mesa los cinco asientos exteriores tienen
// nombre permanente. En corrillos densos los nombres aparecen al enfocar.
const mesaSeats = [
	[0.224, 0.414],
	[0.176, 0.68],
	[0.776, 0.414],
	[0.5, 0.823],
	[0.824, 0.68],
];
const fullSeats = [
	[0.19, 0.38],
	[0.81, 0.38],
	[0.12, 0.556],
	[0.88, 0.556],
	[0.2, 0.71],
	[0.8, 0.71],
	[0.348, 0.782],
	[0.652, 0.782],
	[0.5, 0.834],
	[0.307, 0.565],
	[0.693, 0.565],
];
const smallMesa = [
	[0.122, 0.427],
	[0.239, 0.692],
	[0.878, 0.427],
	[0.5, 0.867],
	[0.816, 0.692],
];
const smallCircle = [
	[0.125, 0.355],
	[0.875, 0.355],
	[0.095, 0.515],
	[0.905, 0.515],
	[0.243, 0.727],
	[0.792, 0.727],
	[0.35, 0.846],
	[0.65, 0.846],
	[0.5, 0.917],
	[0.26, 0.557],
	[0.74, 0.557],
];

function circle(scene) {
	const { w, h, v, compact, stacked } = scene;
	const zoom = v.level === 3 ? 1.52 : 1;
	const cx = w * 0.5;
	const cy = h * (compact && stacked ? (zoom > 1 ? 0.64 : 0.578) : 0.535);
	const sparse = v.seats.length <= 6;
	const hero =
		Math.min(
			w * (compact ? 0.207 : 0.161),
			h * (zoom > 1 ? 0.205 : 0.235),
			185,
		) * zoom;
	const other =
		Math.min(
			w * (sparse ? (compact ? 0.142 : 0.112) : 0.108),
			h * (sparse ? 0.17 : 0.14),
			138,
		) * zoom;
	const ring = at(el(scene.stage, "div", "ring"), cx, h * 0.558);
	style(ring, { width: w * 0.745 * zoom, height: h * 0.57 * zoom });
	const places =
		compact && zoom === 1
			? sparse
				? smallMesa
				: smallCircle
			: sparse
				? mesaSeats
				: fullSeats;
	const actors = v.seats
		.filter((p) => p !== v.selected)
		.map((p, i) => {
			const [x, y] = places[i];
			let foot = y * h + (y - 0.535) * h * (zoom - 1);
			if (zoom === 1 && !stacked)
				foot = Math.min(foot, h - (sparse ? 103 : 83));
			return { p, x: cx + (x - 0.5) * w * zoom, y: foot, d: other };
		});
	actors.push({ p: v.selected, x: cx, y: cy, d: hero, main: true });
	actors.sort((a, b) => a.y - b.y || a.p.id.localeCompare(b.p.id));
	for (const [i, { p, x, y, d, main }] of actors.entries()) {
		const event = v.actionOf(p);
		const info = `${p.alias} · ${p.id} · ${verb(event)}${event ? (v.campaign || v.story ? " · Día " : " · R") + event.round : ""}`;
		const b = button(
			scene,
			"person",
			"person:" + p.id,
			info,
			x,
			y,
			v.select(p, 3),
		);
		b.dataset.person = p.id;
		b.classList.toggle("rm-hero", !!main);
		b.classList.toggle("rm-named", sparse || !!main);
		style(b, { width: d, height: d * 0.88, "--delay": -i * 0.17 + "s" });
		if (main) el(b, "span", "halo");
		sprite(b, p, event, v.playing && event?.round === v.round);
		const tag = el(b, "span", "name");
		if (main) icon(tag, "pin");
		el(
			tag,
			"span",
			"label",
			main ? p.alias + " · " + (p.min?.code ?? p.id) : p.alias,
		);
		if (main && speaks(event)) {
			const maxWidth = Math.min(
				w * (compact ? 0.55 : 0.395),
				v.level === 3 ? 470 : 410,
			);
			bubble(scene, p, event, x, y - d * 0.785 - 9, maxWidth, v.level);
		} else if (!main && speaks(event)) {
			bubble(scene, p, event, x + d * 0.375, y - d * 0.74, 0, 2, false);
		} else if (event) {
			const badge = el(b, "span", "badge");
			if (walking(event)) {
				badge.classList.add("rm-amber");
				el(b, "span", "trail");
			}
			icon(
				badge,
				walking(event)
					? "exit"
					: { shift: "shift", expose: "eye", like: "wave", dislike: "wave" }[
							event.action
						] || "ear",
			);
			if (main) el(badge, "span", "label", verb(event));
		}
	}
}

// Traductor que pone app.js (shell.js t): las etiquetas llegan como plantilla con vars.
let translateLabel = (s) => s;
export function mountMap(container, onAction, translate) {
	if (translate) translateLabel = translate;
	const root = el(container, "div", "map");
	root.tabIndex = 0;
	root.setAttribute("role", "group");
	root.setAttribute(
		"aria-label",
		"Mapa del parque. Usa las flechas para moverte, más y menos para acercar o alejar e Inicio para centrar.",
	);
	let view,
		frame,
		dx = 0,
		dy = 0,
		moved = false,
		raf = 0,
		wheel = 0,
		lastZoom = 0,
		pinch = 0;
	const fingers = new Map();
	const gap = () => {
		const [a, b] = fingers.values();
		return Math.hypot(a.x - b.x, a.y - b.y);
	};
	function project() {
		if (!frame) return;
		const { stage, w, h, v } = frame;
		const limit = v.level === 3 ? 0.42 : 0.065;
		dx = clamp(dx, -w * limit, w * limit);
		dy = clamp(dy, -h * limit, h * limit);
		stage.style.transform = `translate3d(${dx}px,${dy}px,0)`;
		if (v.level !== 3) return;
		// Medir una vez por encuadre. Al desplazar, excluir del dibujo y del
		// tabulador los elementos enteramente fuera de la ventana.
		for (const { node, left, right, top, bottom } of frame.boxes) {
			node.hidden =
				right + dx <= 0 || left + dx >= w || bottom + dy <= 0 || top + dy >= h;
		}
	}
	function center() {
		dx = 0;
		dy = 0;
		project();
	}
	function draw() {
		const w = root.clientWidth,
			h = root.clientHeight;
		if (!view || !w || !h || !view.people.length) return;
		const prev = document.activeElement;
		const key = root.contains(prev) && prev.dataset.key;
		const v = snapshot(view);
		const stacked = matchMedia("(max-width:840px)").matches;
		const compact = w < 620 || h < 485;
		root.dataset.scale = v.level;
		root.classList.toggle("rm-compact", compact);
		root.classList.toggle("rm-stacked", stacked);
		root.classList.toggle("rm-playing", !!view.playing);
		root.replaceChildren();
		const stage = el(root, "div", "stage");
		stage.style.setProperty(
			"--bg",
			`url("/art/bg${Math.min(v.level + 1, 3)}.png")`,
		);
		frame = {
			root,
			stage,
			w,
			h,
			v,
			compact,
			stacked,
			send: onAction,
			boxes: [],
		};
		[city, park, circle, circle][v.level](frame);
		if (v.level >= 2) {
			const bubble = stage.querySelector(".rm-bubble");
			if (bubble) {
				const quote = bubble.querySelector(".rm-quote");
				const lines = parseInt(getComputedStyle(quote).webkitLineClamp, 10);
				const space =
					bubble.offsetTop -
					(stacked ? 54 : 72) -
					bubble.offsetHeight +
					quote.offsetHeight;
				const fit = Math.floor(
					space / parseFloat(getComputedStyle(quote).lineHeight),
				);
				if (fit < lines) quote.style.webkitLineClamp = String(Math.max(1, fit));
			}
		}
		const nodes = [...root.querySelectorAll("button")];
		if (v.level === 3) {
			const rect = root.getBoundingClientRect();
			for (const node of nodes) {
				const bounds = [
					node,
					...node.querySelectorAll(
						".rm-badge,.rm-name,.rm-horn,.rm-trail,.rm-halo",
					),
				]
					.map((n) => n.getBoundingClientRect())
					.filter((rect) => rect.width && rect.height);
				frame.boxes.push({
					node,
					left: Math.min(...bounds.map((b) => b.left)) - rect.left,
					right: Math.max(...bounds.map((b) => b.right)) - rect.left,
					top: Math.min(...bounds.map((b) => b.top)) - rect.top,
					bottom: Math.max(...bounds.map((b) => b.bottom)) - rect.top,
				});
			}
		}
		project();
		if (key) {
			const next =
				nodes.find((node) => node.dataset.key === key && !node.hidden) ||
				stage.querySelector(".rm-hero,.rm-current") ||
				root;
			next.focus({ preventScroll: true });
		}
	}
	function update(next) {
		if (
			!view ||
			["level", "group", "selected", "recenter"].some(
				(k) => next[k] !== view[k],
			)
		)
			dx = dy = 0;
		view = { ...next };
		draw();
	}
	function zoom(step) {
		if (!view) return;
		const level = clamp(view.level + step, 0, 3);
		if (level !== view.level) onAction({ level });
	}
	const resize = new ResizeObserver(draw);
	resize.observe(root);
	root.addEventListener(
		"wheel",
		(e) => {
			if (e.ctrlKey) return;
			e.preventDefault();
			if (performance.now() - lastZoom < 240) return;
			wheel += e.deltaY * (e.deltaMode ? 32 : 1);
			if (Math.abs(wheel) >= 50) {
				zoom(-Math.sign(wheel));
				wheel = 0;
				lastZoom = performance.now();
			}
		},
		{ passive: false },
	);
	root.addEventListener("pointerdown", (e) => {
		if (e.button !== 0) return;
		if (!fingers.size) moved = false;
		fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (fingers.size === 2) {
			pinch = gap();
			moved = true;
		}
	});
	root.addEventListener("pointermove", (e) => {
		const finger = fingers.get(e.pointerId);
		if (!finger || !e.buttons) return;
		const x = e.clientX - finger.x,
			y = e.clientY - finger.y;
		if (!moved && Math.hypot(x, y) < 6) return;
		moved = true;
		root.setPointerCapture(e.pointerId);
		root.classList.add("rm-drag");
		finger.x = e.clientX;
		finger.y = e.clientY;
		if (fingers.size === 2) {
			const distance = gap();
			if (Math.abs(distance - pinch) > Math.max(32, pinch * 0.27)) {
				zoom(Math.sign(distance - pinch));
				pinch = distance;
			}
			return;
		}
		dx += x;
		dy += y;
		if (!raf)
			raf = requestAnimationFrame(() => {
				raf = 0;
				project();
			});
	});
	function release(e) {
		fingers.delete(e.pointerId);
		if (!fingers.size) root.classList.remove("rm-drag");
	}
	for (const type of ["pointerup", "pointercancel", "pointerleave"])
		root.addEventListener(type, release);
	root.addEventListener(
		"click",
		(e) => {
			if (moved && e.detail) {
				e.preventDefault();
				e.stopPropagation();
			}
		},
		true,
	);
	root.addEventListener("keydown", (e) => {
		const moves = {
			ArrowLeft: [40, 0],
			ArrowRight: [-40, 0],
			ArrowUp: [0, 40],
			ArrowDown: [0, -40],
		};
		if (moves[e.key]) {
			dx += moves[e.key][0];
			dy += moves[e.key][1];
			project();
		} else if (e.key === "Home") center();
		else if (["+", "="].includes(e.key)) zoom(1);
		else if (["-", "Escape"].includes(e.key)) zoom(-1);
		else if (e.key === "Enter" && e.target === root) zoom(1);
		else return;
		e.preventDefault();
		e.stopPropagation();
	});
	return {
		update,
		center,
		destroy() {
			cancelAnimationFrame(raf);
			resize.disconnect();
			root.remove();
			frame = null;
		},
	};
}
