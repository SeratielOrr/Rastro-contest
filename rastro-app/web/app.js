import { threadFor, guidedTitle } from "./thread.js";
import { family, mountMap } from "./map.js";
import { icon } from "./icons.js";
import { pulse } from "./pulse.js";
import { differences } from "./contrast.js";
import { notebook } from "./notes.js";
import { evidenceSheet } from "./proof.js";
import { t } from "./shell.js";

const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const esc = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
const num = (n) => n.toLocaleString("es-MX");
const post = (e) =>
	e &&
	[
		"comment",
		"reply",
		"ask",
		"criticize",
		"defend",
		"share",
		"recommend",
	].includes(e.action);
const action = {
	expose: "Recibe",
	read: "Lee",
	ignore: "Ignora",
	observe: "Observa",
	leave: "Se retira",
	like: "Aprueba",
	dislike: "Desaprueba",
	comment: "Comenta",
	criticize: "Critica",
	ask: "Pregunta",
	defend: "Defiende",
	reply: "Responde",
	share: "Comparte",
	recommend: "Recomienda",
	shift: "Cambia de postura",
	intent: "Muestra intención",
};
const stages = {
	headline: "el titular",
	value: "la propuesta de valor",
	price: "el precio",
	cta: "la invitación",
	solution: "la solución",
};
let names, parks;
const defaultParks = {
	fest: "Plaza de la Música",
	foto: "Parque del Álbum",
	org: "Patio de los Oficios",
};
export { setData, dialog, saveFile, load, notify };
let campaignActions = {};
export function registerCampaign(actions) {
	campaignActions = actions;
}
const campaign = () => (db?.mode === "campaign" ? db.campaign : null);
// Item 240: la lente Historia sobre una corrida empaquetada (/api/runs/<id>/story).
const story = () => db?.mode === "run" && db?.story === true;
// Sin cadena social: cuántos Mins vieron el anuncio directo y cuántos muestra el recorrido.
const chainlessNotice = () => {
	const c = db?.[s.arm]?.chainless;
	return c
		? t(
				"No hubo reenvíos entre Mins: se muestran {n} de {total} Mins que vieron el anuncio directo, con su reacción.",
				{ n: num(c.shown), total: num(c.total) },
			)
		: "";
};
const duration = () => campaign()?.days ?? (story() ? (db?.days ?? 4) : 4);
const moment = (round) => (campaign() || story() ? "Día " + round : "R" + round);
const unit = (n) =>
	campaign() || story() ? (n === 1 ? "Min" : "Mins") : n === 1 ? "persona" : "personas";
const percent = (v) =>
	Number.isFinite(v)
		? (v * 100).toLocaleString("es-MX", { maximumFractionDigits: 2 }) + " %"
		: "—";
const money = (v) =>
	v.toLocaleString("es-MX", {
		style: "currency",
		currency: "MXN",
		maximumFractionDigits: 2,
	}) + " MXN";
const calendar = new Intl.DateTimeFormat("es-MX", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});
function dateFor(round) {
	const date = new Date(campaign().start + "T00:00:00Z");
	date.setUTCDate(date.getUTCDate() + round - 1);
	return Number.isFinite(date.getTime()) ? calendar.format(date) : "";
}
const period = () =>
	campaign()
		? `Día ${s.round} de ${duration()} · ${dateFor(s.round)}`
		: story()
			? `Día ${s.round} de ${duration()}`
			: "Ronda " + s.round;
function campaignLink(action) {
	stop();
	campaignActions[action]?.(db, { ...s });
}
const avatar = (p, pose = "idle") =>
	`<img class="portrait" src="/sprites/${family(p)}/${pose}.svg" alt="">`;
const s = {
	arm: "A",
	round: 2,
	level: 2,
	selected: "p3",
	focus: "ae13",
	group: "foto",
	tab: "thread",
	playing: false,
	speed: 1,
	expanded: true,
	query: "",
	limit: 36,
};
let db,
	byId,
	events,
	publicRows,
	activeThread,
	timer,
	noticeId,
	job,
	previousRun,
	defaults,
	comparisonRows = [];
const panel = $("#detail"),
	sheet = $("#sheet");
const map = mountMap($("#map"), (upd) => {
	if (!db) return;
	if (upd.selected) {
		if (!byId.has(upd.selected)) return;
		s.tab = upd.level === 3 ? "profile" : "thread";
		s.expanded = true;
		if (!("focus" in upd))
			s.focus =
				[...publicRows].reverse().find((e) => e.person === upd.selected)?.id ??
				null;
		s.group = byId.get(upd.selected).home;
	}
	if (upd.level !== undefined && upd.level < 3 && s.tab === "profile")
		s.tab = "thread";
	if (upd.level === 3) s.tab = "profile";
	if (upd.group && !upd.selected && upd.group !== s.group) {
		const first = publicRows.find((e) => e.community === upd.group);
		s.selected =
			first?.person ?? db.people.find((p) => p.home === upd.group).id;
		s.focus = first?.id ?? null;
	}
	Object.assign(s, upd);
	stop();
	render();
	if (
		upd.selected &&
		upd.level === 3 &&
		matchMedia("(max-width:840px)").matches
	)
		$("#panel").scrollIntoView({ block: "start" });
}, t);
for (const elem of all("[data-i]")) elem.innerHTML = icon(elem.dataset.i);
const savantLabel = $(".savant").innerHTML;
const btn = (a, text, ic = "arrow") =>
	`<button class="go" data-act="${a}">${text} ${icon(ic)}</button>`;
function notify(t) {
	clearTimeout(noticeId);
	$("#notice").textContent = t;
	$("#notice").hidden = false;
	noticeId = setTimeout(() => ($("#notice").hidden = true), 4200);
}
function stop() {
	clearInterval(timer);
	s.playing = false;
}
export const NETWORK_ERROR =
	"No hay conexión con el servidor local. Comprueba que «npm start» siga abierto y vuelve a intentarlo.";
async function fetchData(path, opts) {
	let response, body;
	try {
		response = await fetch(path, opts);
		body = await response.json();
	} catch (error) {
		if (error.name === "AbortError") throw error;
		throw new Error(response ? "La respuesta del servidor no es válida." : NETWORK_ERROR);
	}
	if (!response.ok) throw new Error(body.error || "No se pudo cargar el caso.");
	return body;
}
function setData(data, options = {}) {
	stop();
	db = data;
	names = Object.fromEntries(db.groups.map((g) => [g.id, g.name]));
	const isStory = data.mode === "run" && data.story === true;
	parks = campaign() || isStory ? names : defaultParks;
	document.body.classList.toggle("campaign", !!campaign());
	const name = campaign()?.name || (isStory ? data.card?.name : null) || "Nimbo";
	$(".pick b").innerHTML = `<span>${esc(name)}</span>${icon("down")}`;
	$(".pick").title = name;
	$(".savant").innerHTML = campaign()
		? `${icon("book", 17)}<b>Informe</b>`
		: savantLabel;
	$(".savant").dataset.act = campaign() ? "report" : "proof";
	$('[data-tab="people"]').textContent = campaign() || isStory ? "Mins" : "Personas";
	document.title = name + " · Rastro";
	$(".pick").setAttribute(
		"aria-label",
		campaign()
			? "Editar campaña " + name
			: "Elegir caso o crear una simulación",
	);
	byId = new Map(data.people.map((p) => [p.id, p]));
	s.query = "";
	s.limit = 36;
	const guide = data.mode === "mesa";
	const first = guide
		? null
		: campaign()
			? data.A.events.find((e) => e.round === 1 && post(e))
			: (data.A.events.find(
					(e) =>
						post(e) &&
						data.A.threads.some((h) => h.root === e.id && h.posts.length > 1),
				) ?? data.A.events.find(post));
	const picked = guide
		? "p3"
		: (first?.person ??
			data.A.events.find((e) => e.action === "expose" && e.round === 1)
				?.person ??
			data.people[0]?.id ??
			null);
	Object.assign(s, {
		round: guide ? 2 : campaign() || isStory ? 1 : 4,
		arm: isStory ? (data.defaultArm ?? "A") : "A",
		level: guide || campaign() || isStory ? 2 : 1,
		selected: picked,
		group: picked ? byId.get(picked)?.home : undefined,
		focus: guide ? "ae13" : (first?.id ?? null),
		tab: guide || campaign() || isStory ? "thread" : "data",
		expanded: true,
		...options,
	});
	s.round = Math.max(1, Math.min(duration(), s.round));
	if (guide) defaults = data.headlines;
	if (isStory) {
		// La historia empieza en la primera entrega de la cadena, no en un evento cualquiera.
		s.selected = data.chain?.[s.arm]?.[0] ?? picked;
		s.focus =
			db[s.arm].events.find((e) => e.person === s.selected)?.id ?? s.focus;
	}
	const who = byId.get(s.selected);
	if (who) s.group = who.home;
	// Sin segundo anuncio no hay B ni comparación que mostrar.
	for (const el of all('[data-arm="B"], [data-act="compare"]'))
		el.hidden = isStory && data.hasB === false;
	if (isStory) {
		const identity = $(".identity");
		if (identity) identity.href = `/?run=${encodeURIComponent(data.run)}`;
		const cityLink = $(".cityLink");
		if (cityLink) {
			cityLink.href = `/ciudad?run=${encodeURIComponent(data.run)}`;
			cityLink.textContent = `Ciudad de ${num(data.size)} Mins →`;
		}
		const help = document.querySelector("[data-story-help]");
		if (help)
			help.textContent = t(
				"Historia sigue {n} Mins de esta corrida, día por día, de {total}: quién lo recibió, quién lo pasó y quién cambió de postura.",
				{ n: data.chain?.A?.length ?? 0, total: num(data.size) },
			);
	}
	render();
	map.center?.();
}
let sourceCity;
async function load(path, config, options) {
	const current = new AbortController();
	job?.abort();
	job = current;
	try {
		const data =
			(options?.jump && sourceCity) ||
			(await fetchData(path, {
				signal: current.signal,
				...(config
					? {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify(config),
						}
					: {}),
			}));
		if (current !== job) return;
		if (data.mode === "run" && !options?.jump) previousRun = { data, config };
		if (options?.jump) {
			const ev = data[options.arm].events.find((e) => e.id === options.jump);
			const link = evidence.audit.chains
				.find((c) => c.arm === options.arm)
				?.links.find((l) => l.id === options.jump);
			if (
				!ev ||
				!link ||
				data.run !== evidence.audit.run ||
				ev.text !== link.quote ||
				ev.person !== link.source.person ||
				ev.round !== link.source.round
			)
				throw new Error(
					"La fuente ya no coincide con la simulación. Comprueba la versión del motor.",
				);
			sourceCity = data;
			options = {
				arm: options.arm,
				round: ev.round,
				selected: ev.person,
				focus: ev.id,
				tab: "thread",
				level: 2,
			};
		}
		sheet.close();
		setData(data, options);
		window.scrollTo(0, 0);
	} catch (error) {
		if (error.name !== "AbortError") {
			const warning = $("#submitStatus");
			if (warning) warning.textContent = error.message;
			else notify(error.message);
		}
	} finally {
		if (job === current) {
			job = null;
			$("#sheetBody").classList.remove("load");
			const submit = $("#create");
			if (submit) submit.disabled = false;
		}
	}
}
function sync() {
	events = db[s.arm].events.filter((e) => e.round <= s.round);
	publicRows = events.filter(post);
	const resolved = threadFor(events, publicRows, s.selected, s.focus);
	activeThread = resolved.thread;
	s.focus = resolved.focus;
}
function updateTime() {
	const isCampaign = !!campaign(),
		total = duration();
	const prev = $('[data-act="prev"]'),
		next = $('[data-act="next"]');
	prev.setAttribute(
		"aria-label",
		isCampaign || story() ? "Día anterior" : "Ronda anterior",
	);
	next.setAttribute(
		"aria-label",
		isCampaign || story() ? "Día siguiente" : "Siguiente ronda",
	);
	prev.innerHTML = icon(isCampaign ? "left" : "prev", 16);
	next.innerHTML = icon(isCampaign ? "right" : "next", 16);
	$(".timeline").setAttribute(
		"aria-label",
		isCampaign ? "Calendario de campaña" : "Reproducción por rondas",
	);
	for (const [act, label, edge, ic] of [
		["first", "Primer día", 1, "prev"],
		["lastDay", "Último día", total, "next"],
	]) {
		let button = $(`[data-act="${act}"]`);
		if (!button) {
			button = document.createElement("button");
			button.dataset.act = act;
			button.setAttribute("aria-label", label);
			button.title = label;
			button.innerHTML = icon(ic, 16);
			if (edge === 1 && act === "first") prev.before(button);
			else next.after(button);
		}
		button.hidden = !isCampaign;
		button.disabled = s.round === edge;
	}
	const play = $('[data-act="play"]');
	play.disabled = total === 1;
	play.innerHTML = icon(s.playing ? "pause" : "play", 17);
	play.setAttribute("aria-label", s.playing ? "Pausar" : "Reproducir");
	const ticks = $("#ticks");
	if (isCampaign) {
		$("#clock").innerHTML =
			`Día ${s.round} de ${total}<time>${dateFor(s.round)}</time>`;
		// Conservar el elemento durante el arrastre mantiene el foco y la captura táctil.
		if (!$("#dayRange"))
			ticks.innerHTML =
				'<input id="dayRange" type="range" min="1" step="1" aria-label="Día de campaña">';
		const range = $("#dayRange");
		range.max = total;
		range.value = s.round;
		range.disabled = total === 1;
		range.setAttribute("aria-valuetext", period());
	} else {
		const total = duration();
		$("#clock").textContent = story()
			? `Día ${s.round} de ${total}`
			: `Ronda ${s.round} de ${total}`;
		ticks.innerHTML = Array.from({ length: total }, (_, k) => k + 1)
			.map(
				(i) =>
					`<button data-round="${i}" class="${i === s.round ? "here" : i < s.round ? "past" : ""}" aria-label="${story() ? "Ir al día" : "Ir a ronda"} ${i}" aria-current="${i === s.round ? "step" : "false"}"><span>${i}</span></button>`,
			)
			.join("");
	}
	$('[data-act="speed"]').textContent = s.speed + "×";
	$('[data-act="speed"]').disabled = total === 1;
}
function render() {
	if (!db) return;
	sync();
	$("#scene").classList.toggle("collapsed", !s.expanded);
	$("#panel").hidden = !s.expanded;
	$("#openPanel").hidden = s.expanded;
	$("#mode").textContent = story()
		? t("Historia · {n} Mins de {total}", {
				n: db.chain?.[s.arm]?.length || db.people.length,
				total: num(db.size),
			})
		: (db.mode === "mesa"
				? "Caso guiado"
				: campaign()
					? "Campaña"
					: "Simulación") +
			" · " +
			num(db.people.length) +
			" " +
			unit(db.people.length);
	$("#headline").innerHTML =
		`<small>${story() ? "Anuncio" : "Titular"} ${s.arm}</small><b>${esc(db.headlines[s.arm])}</b>`;
	$("#headline").title = db.headlines[s.arm];
	$("#location").innerHTML =
		`${icon("pin", 16)} ${s.level === 0 ? (campaign() ? "Segmentos" : story() ? "La corrida" : "Parque central") : esc(names[s.group])}${s.level > 1 && !(campaign() && s.level === 2) && !story() ? icon("right", 12) + esc(s.level === 3 ? byId.get(s.selected).alias : parks[s.group]) : ""}`;
	for (const b of all("[data-arm]"))
		b.setAttribute("aria-pressed", String(s.arm === b.dataset.arm));
	for (const b of all("[data-level]"))
		b.setAttribute("aria-pressed", String(s.level === Number(b.dataset.level)));
	for (const b of all("[data-tab]"))
		b.setAttribute(
			"aria-pressed",
			String(b.dataset.tab === (s.tab === "profile" ? "people" : s.tab)),
		);
	for (const [act, off] of Object.entries({
		prev: s.round === 1,
		next: s.round === duration(),
		minus: s.level === 0,
		plus: s.level === 3,
	}))
		$(`[data-act="${act}"]`).disabled = off;
	updateTime();
	map.update({
		...s,
		people: db.people,
		groups: db.groups,
		events,
		campaign: !!campaign(),
		story: story(),
	});
	if (s.expanded) {
		detail();
		if (campaign()) {
			const segments = db.groups
				.map(
					(g) =>
						`<option value="${esc(g.id)}" ${g.id === s.group ? "selected" : ""}>${esc(g.name)}</option>`,
				)
				.join("");
			panel.insertAdjacentHTML(
				"afterbegin",
				`<div class="campaignInfo"><span>${period()}</span>${s.tab === "data" ? "" : db.groups.length > 1 ? `<select id="campaignSegment" aria-label="Cambiar segmento">${segments}</select>` : `<b>${esc(names[s.group])}</b>`}</div>`,
			);
		}
	}
}
function selectSegment(group) {
	stop();
	const first =
		publicRows.filter((e) => e.community === group).at(-1) ??
		events.find((e) => e.community === group && e.action === "expose");
	const selected = first?.person ?? db.people.find((p) => p.home === group)?.id;
	if (!selected) return;
	Object.assign(s, {
		group,
		selected,
		focus: post(first) ? first.id : null,
		level: Math.max(1, s.level),
		query: "",
		limit: 36,
	});
	render();
}
function focusPost(e, level = 2) {
	if (!e) return;
	Object.assign(s, {
		selected: e.person,
		group: e.community,
		focus: e.id,
		level,
		tab: "thread",
		expanded: true,
	});
}
function goRound(value) {
	s.round = Math.min(duration(), Math.max(1, value));
	if (s.tab === "thread") {
		const visible = db[s.arm].events.filter(
			(e) => post(e) && e.round <= s.round,
		);
		const ev =
			visible.filter((e) => e.thread === activeThread[0]?.thread).at(-1) ??
			(activeThread.length
				? visible.find((e) => e.person === s.selected)
				: null);
		if (ev) focusPost(ev, Math.min(s.level, 2));
		if (s.round === 4 && db.mode === "mesa") {
			s.selected = "p3";
			s.group = "foto";
		}
	}
	render();
}
function play() {
	stop();
	if (duration() === 1) return;
	if (s.round === duration()) goRound(1);
	s.playing = true;
	render();
	timer = setInterval(
		() => {
			if (s.round >= duration() - 1) stop();
			goRound(s.round + 1);
		},
		(campaign() ? 1600 : 3400) / s.speed,
	);
}
function person(id) {
	const p = byId.get(id);
	if (!p) return;
	s.selected = id;
	s.group = p.home;
	s.tab = "profile";
	s.expanded = true;
	s.level = 3;
	s.focus =
		db.mode === "mesa" && s.round === 4 && id === "p3"
			? publicRows.at(-1)?.id
			: (publicRows.filter((e) => e.person === id).at(-1)?.id ?? null);
	stop();
	render();
}
function arm(value) {
	const old = publicRows.find((e) => e.id === s.focus);
	s.arm = value;
	const other = db[value].events.filter((e) => post(e) && e.round <= s.round);
	const same = other.find(
		(e) => e.person === old?.person && e.round === old.round,
	);
	s.focus = same?.id ?? null;
	if (!same && old && db.mode !== "mesa" && s.tab === "thread") {
		if (story()) s.focus = other[0]?.id ?? null;
		else {
			s.tab = "profile";
			s.level = 3;
			notify(
				"Esta publicación no existe en la otra variante. Mostramos a la misma persona.",
			);
		}
	}
	stop();
	render();
}
function zoom(level) {
	s.level = Math.max(0, Math.min(level, 3));
	if (s.level === 3) {
		s.expanded = true;
		s.tab = "profile";
	} else if (s.tab === "profile") s.tab = "thread";
	render();
}
function entry(e) {
	const p = byId.get(e.person);
	return `<button class="entry ${s.focus === e.id ? "current" : ""}" data-event="${e.id}">${avatar(p)}
 <span><b>${esc(p.alias)}</b> <small>${moment(e.round)} · ${esc(names[e.community])}${db.mode === "run" ? " · " + esc(e.id) : ""}</small>${e.text ? `<span class="quote">«${esc(e.text)}»</span>` : e.label ? `<span class="quote">${esc(t(e.label, e.vars))}</span>` : ""}</span></button>`;
}
function entryText(e) {
	if (!e) return "Sin acción";
	if (e.label)
		return (
			t(e.label, e.vars) +
			(e.note ? " · " + t(e.note.key, e.note.vars) : "") +
			(e.stop ? " · " + t("La cadena se detiene aquí") : "")
		);
	if (e.action === "expose")
		return e.reason === "direct" ? "Recibe el anuncio" : "Recibe un mensaje";
	if (e.action === "leave")
		return "Sale antes de " + (stages[e.stage] ?? "continuar");
	if (e.reason === "reexposure") return "Reevalúa la información";
	return (
		(action[e.action] ?? e.action) +
		(e.action === "read" ? " " + (stages[e.stage] ?? "") : "")
	);
}
// Cada traza describe únicamente el primer contacto. Una reexposición
// posterior aparece por separado en el historial de eventos visibles.
function traceFor(p, own) {
	if (!campaign()) return "";
	const first = own.find((e) => e.action === "expose");
	if (!first)
		return '<p class="microcopy">Hasta este día no recibió la campaña. Aún no se simuló una reacción.</p>';
	const t = db[s.arm].traces?.[p.id];
	if (!t || t.day > s.round || t.day !== first.round) return "";
	const line = (name, value) =>
		`<div class="line">${name}<b>${value}</b></div>`;
	const decision =
		t.action === "silence" ? "Guarda silencio" : action[t.action];
	const state = Number.isFinite(t.stance)
		? t.stance.toLocaleString("es-MX", {
				maximumFractionDigits: 3,
				signDisplay: "exceptZero",
			})
		: "";
	return `<section class="campaignTrace">
		<small>Primer contacto · Día ${t.day} · Titular ${s.arm}</small>
		<h3>${t.read ? "Leyó el titular" : "No leyó el titular"}</h3>
		${line("Probabilidad de lectura", percent(t.attention))}
		${line("Sorteo de atención", percent(t.draw))}
		<p>Más afinidad aumenta la probabilidad de leer. El esfuerzo del titular la reduce. El Min lee si el sorteo queda por debajo de esa probabilidad.</p>
		${line("Afinidad", percent(t.F))}
		${line("Esfuerzo del titular", percent(t.initialE))}
		${
			t.read
				? `<h3>Al leer ${esc(stages[t.stage] ?? "la oferta")}</h3>
		${state ? line("Postura (−1 a +1)", state) : ""}
		${
			Number.isFinite(t.criticize)
				? `
		${line("Prob. de criticar", percent(t.criticize))}
		${line("Prob. de defender o recomendar", percent(t.support))}
		<p>${t.stance < 0 ? "Una postura negativa permite criticar." : t.stance > 0 ? "Una postura positiva permite recomendar." : "La postura neutra deja sin peso la crítica y la recomendación."} Los rasgos ajustan las probabilidades. El sorteo incluye otras reacciones y el silencio.</p>
		<strong>${esc(decision ?? "Sin reacción registrada")}</strong>`
				: ""
		}
		<p>${t.budgetBlocked === true ? "Vio el precio y su presupuesto no alcanza." : t.budgetBlocked === false ? "Vio el precio y puede cubrirlo." : "No llegó al precio en el primer contacto."}</p>
		${Number.isFinite(t.intent) ? line("Prob. de intención", percent(t.intent)) + line("Sorteo de intención", percent(t.intentDraw)) : ""}
		<details><summary>Más factores de la oferta</summary>
		${line("Respaldo", percent(t.Q))}${line("Necesidad", percent(t.N))}${line("Fricción", percent(t.L))}
		${line("Esfuerzo de la etapa", percent(t.E))}
		${Number.isFinite(t.socialDraw) ? line("Sorteo de reacción", percent(t.socialDraw)) : ""}
		</details>`
				: ""
		}
		<p>Estimaciones de una simulación. No representan opiniones reales.</p>
	</section>`;
}
function minProfile(p, own) {
	const m = p.min;
	if (!campaign() || !m) return "";
	const price = campaign().priceMXN;
	const delta = m.availableMXN - price;
	const last = own.at(-1);
	const group = db.people.filter((o) => o.home === p.home);
	const i = group.findIndex((o) => o.id === p.id);
	const move = (n, label, ic) =>
		`<button data-person="${group[(i + n + group.length) % group.length].id}" aria-label="${label}">${icon(ic, 16)}</button>`;
	return `<div class="minBio">
	<div class="minStep">${group.length > 1 ? move(-1, "Min anterior", "left") : ""}<b>Min ${i + 1} de ${num(group.length)}</b>${group.length > 1 ? move(1, "Siguiente Min", "right") : ""}
	<button class="textLink" data-act="report">Informe ${icon("arrow", 14)}</button></div>
	<p>${esc(m.age)} años · ${esc(m.mindset)}</p>
	<p><b>Gustos</b> · ${esc(m.interests.join(", "))}</p>
	<p><b>Estado</b> · ${last ? moment(last.round) + " · " + esc(entryText(last)) : "Sin exposición hasta este día"}</p>
	<details><summary>Presupuesto · ${delta >= 0 ? "Cubre el precio" : "Faltan " + money(-delta)}</summary>
	<p>Nivel relativo al segmento · ${esc(m.wealth)}</p>
	<div class="line">Ingreso mensual ficticio<b>${money(m.incomeMXN)}</b></div>
	<div class="line">Disponible para comprar<b>${money(m.availableMXN)}</b></div>
	<div class="line">Precio de la oferta<b>${money(price)}</b></div>
	<p>Esta comparación usa el perfil inicial. La decisión depende de lo que llegó a leer.</p>
	</details></div>`;
}
function storyLabel(e) {
	return esc(entryText(e));
}
function runCard(p) {
	const d = p.data ?? {};
	const own = events.filter((e) => e.person === p.id);
	const place = db.labels?.place?.[d.place] ?? d.place;
	const colony = d.colony ? (db.labels?.colony?.[d.colony] ?? d.colony) : null;
	const gap = d.gap && d.gap !== "ninguno" ? (db.labels?.gap?.[d.gap] ?? d.gap) : null;
	const change =
		d.change && d.change !== "ninguno_no"
			? (db.labels?.change?.[d.change] ?? d.change)
			: null;
	const reaction =
		own.find((e) => e.reason === "reaction")?.label ??
		(d.reaction ? String(d.reaction) : null);
	const line = (name, value, source = false) =>
		value === null || value === undefined || value === ""
			? ""
			: `<div class="line">${esc(t(name))}<b${source ? " data-source-text" : ""}>${esc(String(value))}</b></div>`;
	const moneyLine = (name, value) =>
		typeof value === "number" ? line(name, money(value)) : "";
	return `<div class="profileTitle">${avatar(p)}<div><small>${esc(p.id)} · ${esc(t(place))}</small><h2>${esc(p.alias)}</h2></div></div>
 <p class="subtle">${[d.age ? t("{n} años", { n: d.age }) : "", d.occupation, d.sector].filter(Boolean).map((x) => esc(String(x))).join(" · ")}</p>
 <h3>Ficha de la corrida</h3>
 ${line("Edad", d.age)}
 ${line("Lugar", t(place))}
 ${line("Colonia", colony ? t(colony) : null)}
 ${line("Zona", d.zone, true)}
 ${line("Sector", d.sector, true)}
 ${line("Ocupación", d.occupation, true)}
 ${moneyLine("Ingreso mensual", d.income_mxn)}
 ${moneyLine("Disponible para comprar", d.available_mxn)}
 ${line("Quintil de ingreso", d.income_quintile)}
 ${line("Confía en", d.trusts, true)}
 ${line("Canal", d.channel, true)}
 <h3>Qué decidió</h3>
 ${line("Reacción", reaction ? t(reaction) : null)}
 ${line("Objeción principal", gap ? t(gap) : null)}
 ${line("Pide", change ? t(change) : null)}
 ${line("Intención", percent(d.intent))}
 ${line("Recomienda", percent(d.recommend))}
 <h3>Cómo le llegó y qué hizo</h3>
 <ol class="actions">${own
		.map(
			(e) =>
				`<li><small>${moment(e.round)} · ${esc(e.id)}</small><strong>${storyLabel(e)}</strong>${e.layer && db.labels?.layer?.[e.layer] ? `<span class="subtle">${esc(t(db.labels.layer[e.layer]))}</span>` : ""}</li>`,
		)
		.join("") || "<li>Sin actividad en esta cadena.</li>"}</ol>
 <p class="microcopy">${esc(t("Datos de la corrida {run} ({n} Mins). La cadena es una muestra determinista de la red de difusión; los textos no son citas literales.", { run: db.run, n: num(db.size) }))}</p>`;
}
function profile(p) {
	if (story()) return runCard(p);
	const own = events.filter((e) => e.person === p.id);
	const personal = own
		.slice()
		.reverse()
		.map(
			(e) =>
				`<li><small>${moment(e.round)} · ${e.id}</small><strong>${esc(entryText(e))}</strong>${e.text ? `<button class="textLink" data-event="${e.id}">«${esc(e.text)}»</button>` : ""}${e.action === "expose" && e.parent ? `<button class="textLink" data-event="${e.parent}">Mensaje de origen ↗</button>` : ""}</li>`,
		)
		.join("");
	return `<div class="profileTitle">${avatar(p)}<div><small>${p.min ? esc(p.min.code) : esc(p.id) + " · " + esc(names[p.home])}</small><h2>${esc(p.alias)}</h2></div></div>
 ${p.min ? minProfile(p, own) : `<div class="subtle">${esc(p.context.need)}</div>`}
 ${traceFor(p, own)}
 ${campaign() ? "<details><summary>Genotipo sintético y rasgos</summary>" : ""}
 <h3>${icon("dna")} Genotipo sintético <small>${Object.values(p.traits).reduce((a, b) => a + b, 0)} pts</small></h3>
 <div class="traits">${Object.entries(p.traits)
		.map(
			([k, v]) =>
				`<div><label>${esc(k)}<b>${v}</b></label><meter min="0" max="100" value="${v}" aria-label="${esc(k)}"></meter></div>`,
		)
		.join("")}</div>
 <p class="microcopy">Rasgos ficticios de 10 a 100. Ningún dato representa a una persona real.</p>
 ${campaign() ? "</details>" : ""}
 <h3>${icon("time")} Lo que vio e hizo</h3>
 ${personal ? `<ol class="actions">${personal}</ol>` : campaign() ? "<p>Sin actividad hasta este día.</p>" : "<p>Sin actividad hasta esta ronda.</p>"}
 <details><summary>Intereses y estado de partida</summary><p>${esc(p.context.interests.join(", "))}</p>${Object.entries(
		{ ...p.modifiers, ...p.state },
 )
		.filter(([, v]) => typeof v === "number")
		.map(
			([k, v]) =>
				`<div class="line">${esc(k.replaceAll("_", " "))} <b>${Math.round(v * 100)}%</b></div>`,
		)
		.join("")}</details>`;
}
function listPeople() {
	const needle = s.query.trim().toLowerCase();
	const list = db.people.filter(
		(p) =>
			(!campaign() || p.home === s.group || needle.startsWith("min-")) &&
			(p.alias + " " + p.id + " " + names[p.home] + " " + (p.min?.code ?? ""))
				.toLowerCase()
				.includes(needle),
	);
	$("#list").innerHTML =
		list
			.slice(0, s.limit)
			.map(
				(p) =>
					`<button class="personRow" data-person="${p.id}">${avatar(p)}<span><b>${esc(p.alias)}</b><small>${esc(p.min?.code ?? p.id)} · ${esc(names[p.home])}</small></span>${icon("right")}</button>`,
			)
			.join("") +
		(s.limit < list.length
			? `<button class="outline" data-act="more">Ver más · ${num(list.length - s.limit)} pendientes</button>`
			: list.length
				? ""
				: "<p>Nadie coincide. Prueba con otro nombre o ID.</p>");
}
function metricTable(m) {
	return [
		["Alcance único", m.unique],
		["Primer contacto directo", m.initial],
		["Primer contacto social", m.social],
		["Impresiones", m.impressions],
		["Leyeron al recibir", m.attended],
		["Sin acción pública", m.silent],
		["Publicaciones", m.messages],
		["Hilos", m.threads],
		["Cambios de postura", m.reviews],
	]
		.map(([k, v]) => `<div class="line">${k}<b>${num(v)}</b></div>`)
		.join("");
}
function detail() {
	panel.scrollTop = 0;
	const p = byId.get(s.selected),
		m = pulse(events, s.round),
		guide = db.mode === "mesa";
	const cta = $("#foot");
	if (s.tab === "people") {
		const size = campaign()
			? db.people.filter((p) => p.home === s.group).length
			: db.people.length;
		panel.innerHTML = `<small>${story() ? (db[s.arm].chainless ? "La corrida" : "Cadena de la corrida") : "Sociedad sintética"}</small><h2>${num(size)} ${unit(size)}</h2>${story() ? `<p class="subtle">${esc(db.title)} · ${num(db.size)} ${esc(t("Mins en la corrida"))}</p>` : ""}<label class="find">${icon("search")}<input type="search" id="query" placeholder="${campaign() || story() ? "Nombre o código MIN-…" : "Nombre, barrio o ID"}" aria-label="${campaign() || story() ? "Buscar Min" : "Buscar persona"}" value="${esc(s.query)}"></label><div id="list"></div>`;
		listPeople();
		cta.innerHTML = campaign()
			? btn("case", "Editar campaña", "right")
			: btn("case", "Nueva simulación", "plus");
		return;
	}
	if (s.tab === "profile" && p) {
		panel.innerHTML = profile(p);
		cta.innerHTML = btn("back", "Volver al hilo", "left");
		return;
	}
	if (s.tab === "data") {
		const exact = story() && db.exact?.n ? db.exact : null;
		const totals = exact
			? `<h3>La corrida completa</h3><div class="stats">${[
					["Mins", num(exact.n)],
					["Adopción", percent(exact.adopcion)],
					["Crítica", percent(exact.critica)],
					["Comparte o apoya", percent(exact.comparte_o_apoya)],
					["Le alcanza", percent(exact.le_alcanza)],
					["Recomienda", percent(exact.recomienda)],
				].map(([k, v]) => `<div class="line">${k}<b>${v}</b></div>`).join("")}</div><p class="subtle">${esc(t("Objeción principal"))}: ${esc(t(String(db.labels?.gap?.[exact.hueco_principal] ?? exact.hueco_principal ?? "—")))} · ${esc(t("Pide"))}: ${esc(t(String(db.labels?.change?.[exact.cambio_principal] ?? exact.cambio_principal ?? "—")))}</p>`
			: "";
		panel.innerHTML = `<small>${campaign() ? "Todos los segmentos" : (guide ? "Caso guiado" : story() ? "Historia" : "Simulación local") + " · " + period()}</small><h2>${campaign() ? esc(campaign().name) : story() ? esc(db.title) : "Señales del parque"}</h2><p class="subtle">${story() ? "Anuncio" : "Titular"} ${s.arm} · ${num(db.people.length)} ${unit(db.people.length)}${story() ? " " + esc(t(db[s.arm].chainless ? "en la corrida" : "en la cadena")) : ""} · Semilla ${db.seed}</p>
  <div class="stats">${metricTable(m)}</div>${totals}<p class="microcopy">${campaign() ? "Un Min" : "La misma persona"} puede recibir más de una impresión. El silencio incluye a quienes vieron el mensaje sin reaccionar en público.</p><button class="textLink" data-act="export">${icon("download")} Descargar eventos hasta ${moment(s.round)}</button>`;
		cta.innerHTML = story() && db.hasB === false ? "" : btn("compare", "Comparar A y B", "compare");
		return;
	}
	const published = activeThread.length,
		thread = activeThread[0]?.thread;
	// En la Historia el recorrido muestra toda la cadena (entregas incluidas), no solo las publicaciones.
	const journey = story()
		? db[s.arm].events.filter((e) => e.round <= s.round)
		: activeThread;
	const reached = !thread
		? 0
		: new Set(
				events
					.filter((e) => e.action === "expose" && e.thread === thread)
					.map((e) => e.person),
			).size;
	const otherThreads = [
		...new Map(publicRows.map((e) => [e.thread, e])).values(),
	];
	const source =
		db === sourceCity &&
		evidence?.audit?.chains
			.find((c) => c.arm === s.arm)
			?.links.find((l) => l.id === s.focus);
	const status = guide
		? esc(guidedTitle(p, events, s.focus))
		: story()
			? db[s.arm].chainless
				? t("Anuncio directo")
				: "Cadena del mensaje"
			: published
				? "Conversación"
				: "Sin hilo registrado";
	const label =
		guide && s.round >= 2 && s.arm === "A"
			? "Guardar y compartir son acciones distintas. Las fotos llegan al grupo cuando vuelve internet."
			: db.facts.find((f) => f.id === "f2")?.text;
	panel.innerHTML = `${campaign() ? "" : `<small>${icon("pin", 14)} ${esc(parks[s.group])}</small>`}<h2>${status}</h2>
 <div class="inline">${icon("talk", 16)} ${published} ${published === 1 ? "mensaje" : "mensajes"} <span></span> ${icon("group", 17)} ${reached} ${reached === 1 ? "receptor" : "receptores"}</div>
 ${source ? `<button class="textLink checked" data-act="proof">${icon("spark", 15)} Cita verificada · ${esc(source.id)} · Ver prueba</button>` : ""}
 <section class="journey"><h3>${icon("trail", 20)} El recorrido de la frase</h3>
 <div class="trail">${journey.map(entry).join("") || `<p>${campaign() ? "Este Min" : "Esta persona"} aún no ha publicado ni recibido mensajes de un hilo.</p>`}</div>
 ${guide && s.arm === "A" && s.round === 4 ? `<button class="private" data-person="p3">${icon("lock")} R4 · Lía cambia de postura en privado.</button>` : ""}
 </section>
 ${otherThreads.length > (thread ? 1 : 0) ? `<label class="threadPicker">Explorar otro hilo<select id="otherThread">${thread ? "" : `<option value="" disabled selected>Selecciona una publicación</option>`}${otherThreads.map((e) => `<option value="${e.id}" ${e.thread === thread ? "selected" : ""}>${esc(e.thread)} · ${esc(byId.get(e.person).alias)} · ${moment(e.round)}</option>`).join("")}</select></label>` : ""}
 <div class="fact"><b>${icon("book", 16)} Lo que ofrece ${esc(campaign()?.name ?? db.card?.name ?? "Nimbo")}</b>${esc(campaign()?.promise ?? db.card?.promise ?? label)}</div>
 <p class="microcopy">${guide ? "Escena guiada con seis personajes ficticios." : campaign() ? "Las figuras representan al segmento. Los receptores se cuentan por entregas registradas hasta este día." : story() ? (db[s.arm].chainless ? chainlessNotice() : t("Cadena real de la corrida: el mismo mensaje pasando de Min a Min por la red de difusión. Los textos son los de la corrida; la cadena es una muestra determinista.")) : "El mapa agrupa vecinos por barrio. El conteo de receptores usa las entregas del hilo. La simulación emplea reglas y plantillas."} <button data-act="case" class="textLink">${guide || story() ? "Simular con 300 →" : campaign() ? "Editar campaña →" : "Cambiar experimento →"}</button></p>`;
	cta.innerHTML = p ? btn("person", "Abrir ficha de " + esc(p.alias)) : "";
}
function dialog(tag, title, html, wide = false) {
	stop();
	render();
	$("#sheet").dataset.view = title === "¿Dónde cambió la promesa?" ? "proof" : "";
	$("#sheetTitle").textContent = title;
	$("#eyebrow").textContent = tag;
	sheet.classList.toggle("wide", wide);
	$("#sheetBody").innerHTML = html;
	if (!sheet.open) sheet.showModal();
	$("#sheetBody").scrollTop = 0;
}
function configure() {
	const config = previousRun?.config ?? {
		headlines: defaults ?? db.headlines,
		population: 300,
		seed: 419,
		bridges: true,
	};
	dialog(
		story() ? `${db.card.name} · ${t("reglas")} ${db.rules}` : "Nimbo · Álbum para eventos",
		story() ? "Probar dos titulares sobre esta corrida" : "Probar dos titulares",
		`<p>¿Cómo cambia la conversación al cambiar el titular? Cada variante recibe la misma población inicial.</p>
 <button class="textLink" data-act="notes">${icon("book", 15)} Analizar mis propias notas →</button>
 <form id="config">
 ${["A", "B"].map((a) => `<label class="field">Titular ${a}<textarea name="${a}" required maxlength="180" rows="2">${esc(config.headlines[a])}</textarea></label>`).join("")}
 <div class="duet"><label class="field">Población<select name="population">${[90, 300, 1000, 10000].map((n) => `<option value="${n}" ${config.population === n ? "selected" : ""}>${num(n)} personas</option>`).join("")}</select></label>
 <label class="field">Semilla<input name="seed" type="number" min="0" max="2147483647" step="1" required value="${config.seed}"></label></div>
 <label class="check"><input name="bridges" type="checkbox" ${config.bridges ? "checked" : ""}> Permitir contactos entre barrios</label>
 <p class="hint">Las decisiones dependen de reglas y de la longitud del texto. El motor local usa plantillas y no interpreta el significado de tu mensaje.</p>
 <div id="submitStatus" role="status"></div>
 <button id="create" class="go" type="submit">Iniciar simulación ${icon("play")}</button></form>
 <div class="sheetLinks"><button class="textLink" data-act="guide">Caso guiado de 6</button>
 ${previousRun ? `<button class="textLink" data-act="last">Última simulación</button>` : ""}<button class="textLink" data-act="demo">Ejemplo de 300</button></div>`,
	);
	$("#config").onsubmit = async (e) => {
		e.preventDefault();
		const form = new FormData(e.target);
		const config = {
			headlines: { A: form.get("A").trim(), B: form.get("B").trim() },
			seed: Number(form.get("seed")),
			population: Number(form.get("population")),
			bridges: form.has("bridges"),
		};
		if (!config.headlines.A || !config.headlines.B) {
			$("#submitStatus").textContent = "Escribe los dos titulares.";
			return;
		}
		$("#create").disabled = true;
		$("#submitStatus").textContent =
			`Simulando dos mundos de ${num(config.population)} personas…`;
		await load("/api/run", config);
	};
}
function compare() {
	if (story() && db.hasB === false) return;
	const a = pulse(db.A.events, s.round),
		b = pulse(db.B.events, s.round);
	const guide = db.mode === "mesa";
	comparisonRows = differences(db.A.events, db.B.events, s.round);
	const row = (label, x, y) =>
		`<tr><th>${label}</th><td>${num(x)}</td><td>${num(y)}</td><td>${y > x ? "+" : ""}${num(y - x)}</td></tr>`;
	const pair = guide
		? `<div class="duet">${["A", "B"]
				.map(
					(k) =>
						`<div class="speech">${db[k].events
							.filter((e) => post(e) && e.round <= s.round)
							.map(
								(e) =>
									`<button data-viewpost="${k}${e.id}">${avatar(byId.get(e.person))}<span><b>${moment(e.round)} · ${byId.get(e.person).alias}</b> «${esc(e.text)}»</span></button>`,
							)
							.join("")}</div>`,
				)
				.join("")}</div>`
		: "";
	dialog(
		story()
			? `${period()} · ${num(db.size)} Mins en la corrida`
			: `${period()} · ${num(db.people.length)} ${unit(db.people.length)} por variante`,
		campaign()
			? campaign().name + " · Comparar A y B"
			: story()
				? "Dos anuncios, dos cadenas de la misma corrida"
				: "La misma sociedad, dos titulares",
		`<div class="duet">${["A", "B"].map((k) => `<button class="variant" data-choice="${k}"><b>${k}</b> ${esc(db.headlines[k])}</button>`).join("")}</div>
 ${pair}<table class="metrics"><thead><tr><th>Señal</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>
 ${row("Alcance único", a.unique, b.unique)}${row("Atención inicial", a.attended, b.attended)}${row("Sin acción pública", a.silent, b.silent)}${row("Llegadas sociales", a.social, b.social)}${row("Leen el valor · cohorte directa", a.value, b.value)}${row("Publicaciones", a.messages, b.messages)}${row("Cambios de postura", a.reviews, b.reviews)}</tbody></table>
 <h3>${icon("compare")} ${num(comparisonRows.length)} ${unit(comparisonRows.length)} ${comparisonRows.length === 1 ? "cambió" : "cambiaron"} su conducta</h3>
 <p>Se compara la secuencia de acciones hasta ${campaign() || story() ? "el día" : "la ronda"} ${s.round}. Dos ${unit(2)} pueden realizar la misma acción y decir cosas distintas.</p>
 <div class="deltas">${comparisonRows
		.slice(0, 50)
		.map(
			(r, i) =>
				`<button data-delta="${i}">${avatar(byId.get(r.person))}<b>${esc(byId.get(r.person).alias)} <small>${r.person} · ${moment(r.firstRound)}</small></b><span>A · ${esc(entryText(r.left))}</span><span>B · ${esc(entryText(r.right))}</span>${icon("right", 14)}</button>`,
		)
		.join("")}</div>
 ${comparisonRows.length > 50 ? "<p>Se muestran los primeros 50 casos por ID.</p>" : ""}
 <div class="hint">${guide ? "Este caso se escribió a mano para comprobar la trayectoria de una promesa. Compara la frase de Lía con la condición de conexión." : story() ? (db[s.arm].chainless ? chainlessNotice() : t("Cada anuncio de la corrida abre su propia cadena; las cifras de la tabla se refieren solo a los Mins de la cadena. La corrida completa está en Datos.")) : "Es una prueba de difusión sintética. La longitud del titular puede cambiar una decisión. Estas cifras no estiman ventas."}</div>
 <div class="sheetLinks"><button class="outline" data-act="case">Probar otros titulares</button>${campaign() ? btn("report", "Ver informe", "book") : ""}${btn("proof", "Prueba de contexto", "spark")}</div>`,
		true,
	);
}
function saveFile(object, name) {
	const a = document.createElement("a"),
		u = URL.createObjectURL(
			new Blob(
				[typeof object === "string" ? object : JSON.stringify(object, null, 2)],
				{
					type:
						typeof object === "string"
							? "text/plain;charset=utf-8"
							: "application/json",
				},
			),
		);
	a.href = u;
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(u), 5000);
}
let evidence;
async function proof() {
	if (story()) {
		location.href = "/proof?run=" + encodeURIComponent(db.run);
		return;
	}
	dialog(
		"SubQ Savant · Contexto largo",
		"¿Dónde cambió la promesa?",
		"<p>Cargando el expediente…</p>",
		true,
	);
	try {
		evidence ??= await fetchData("/evidence.json");
		if (
			sheet.open &&
			$("#sheet").dataset.view === "proof"
		)
			$("#sheetBody").innerHTML = evidenceSheet(evidence);
	} catch {
		if (sheet.open)
			$("#sheetBody").innerHTML =
				"<p>No se pudo leer el expediente guardado.</p>";
	}
}
function setTab(tab) {
	stop();
	s.tab = tab;
	s.query = "";
	s.limit = 36;
	s.expanded = true;
	if (s.level === 3 && tab === "thread") s.level = 2;
	render();
}
const actions = {
	case: () =>
		campaign() && campaignActions.edit ? campaignLink("edit") : configure(),
	report: () => campaignLink("report"),
	first: () => {
		stop();
		goRound(1);
	},
	lastDay: () => {
		stop();
		goRound(duration());
	},
	compare,
	proof,
	notes: () => notebook(dialog, saveFile),
	guide: () => load("/api/mesa"),
	demo: () => load("/api/demo"),
	last: () => {
		sheet.close();
		setData(previousRun.data);
	},
	close: () => sheet.close(),
	plus: () => zoom(s.level + 1),
	minus: () => zoom(s.level - 1),
	fit: () => map.center?.(),
	play: () => {
		if (s.playing) {
			stop();
			render();
		} else play();
	},
	prev: () => {
		stop();
		goRound(s.round - 1);
	},
	next: () => {
		stop();
		goRound(s.round + 1);
	},
	speed: () => {
		s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 0.5 : 1;
		if (s.playing) play();
		else render();
	},
	collapse: () => {
		s.expanded = false;
		render();
	},
	open: () => {
		s.expanded = true;
		render();
	},
	more: () => {
		s.limit += 36;
		listPeople();
	},
	back: () => {
		s.level = 2;
		setTab("thread");
	},
	person: () => person(s.selected),
	export: () =>
		saveFile(
			{
				mode: db.mode,
				run: db.run,
				seed: db.seed,
				arm: s.arm,
				headline: db.headlines[s.arm],
				round: s.round,
				...(campaign() ? { campaign: campaign(), date: dateFor(s.round) } : {}),
				events,
				counts: pulse(events, s.round),
			},
			`rastro-${db.run}-${s.arm}-r${s.round}.json`,
		),
	receipt: () => saveFile(evidence, "rastro-savant.json"),
};
document.addEventListener("click", (e) => {
	if (e.target === sheet) {
		const r = sheet.getBoundingClientRect();
		if (
			e.clientX < r.left ||
			e.clientX > r.right ||
			e.clientY < r.top ||
			e.clientY > r.bottom
		)
			sheet.close();
		return;
	}
	const b = e.target.closest("button");
	if (!b || b.disabled || !db || b.closest("#map")) return;
	const d = b.dataset;
	if (d.act) actions[d.act]?.();
	else if (d.arm) arm(d.arm);
	else if (d.tab) setTab(d.tab);
	else if (d.level !== undefined) zoom(+d.level);
	else if (d.round) {
		stop();
		goRound(+d.round);
	} else if (d.event) {
		stop();
		focusPost(events.find((e) => e.id === d.event));
		render();
	} else if (d.person) person(d.person);
	else if (d.choice) {
		sheet.close();
		arm(d.choice);
	} else if (d.audit) {
		const [a, id] = d.audit.split("/");
		$("#sheetBody").classList.add("load");
		const message = document.createElement("span");
		message.id = "submitStatus";
		message.setAttribute("role", "status");
		message.textContent = "Reconstruyendo la ciudad…";
		b.replaceChildren(message);
		const cfg = {
			population: evidence.audit.population,
			seed: evidence.audit.seed,
			headlines: evidence.audit.headlines,
			bridges: true,
		};
		load("/api/run", cfg, { arm: a, jump: id });
	} else if (d.delta !== undefined) {
		sheet.close();
		const row = comparisonRows[+d.delta];
		s.arm = row.left ? "A" : "B";
		person(row.person);
	} else if (d.viewpost) {
		sheet.close();
		s.arm = d.viewpost[0];
		focusPost(db[s.arm].events.find((e) => e.id === d.viewpost.slice(1)));
		render();
	} else if (d.citation) {
		const [a, r] = d.citation.split("/");
		const i = +r;
		load("/api/mesa", null, {
			arm: a,
			round: i,
			selected: ["", "p1", "p3", "p5"][i],
			focus: a.toLowerCase() + ["", "e10", "e13", "e18"][i],
		});
	}
});
sheet.addEventListener("cancel", () => job?.abort());
sheet.addEventListener("close", () => job?.abort());
document.addEventListener("input", (e) => {
	if (e.target.id === "dayRange") {
		stop();
		goRound(e.target.valueAsNumber);
	}
	if (e.target.id === "query") {
		s.query = e.target.value;
		s.limit = 36;
		listPeople();
	}
});
document.addEventListener("change", (e) => {
	if (e.target.id === "campaignSegment") selectSegment(e.target.value);
	if (e.target.id === "otherThread") {
		focusPost(publicRows.find((t) => t.id === e.target.value));
		stop();
		render();
	}
});
document.addEventListener("keydown", (e) => {
	if (
		!db ||
		sheet.open ||
		e.defaultPrevented ||
		e.target.closest("button,input,textarea,select,summary") ||
		e.ctrlKey ||
		e.metaKey ||
		e.altKey
	)
		return;
	const key = {
		" ": "play",
		ArrowRight: "next",
		ArrowLeft: "prev",
		"+": "plus",
		"-": "minus",
		Escape: "back",
	}[e.key];
	if (key) {
		e.preventDefault();
		actions[key]();
	}
});
const launch = new URLSearchParams(location.search);
const askedRun = launch.get("run");
await load(
	askedRun
		? `/api/runs/${encodeURIComponent(askedRun)}/story`
		: launch.has("demo")
			? "/api/demo"
			: "/api/mesa",
);
if (askedRun && !db) {
	notify(
		t("No se encontró la corrida {run}. Se muestra el ejemplo incluido.", {
			run: askedRun,
		}),
	);
	await load("/api/mesa");
}
if (db && launch.has("savant")) proof();
else if (db && launch.has("cuaderno")) actions.notes();
