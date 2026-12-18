import { setData, dialog, saveFile, registerCampaign, notify, NETWORK_ERROR } from "./app.js";
import { icon } from "./icons.js";
import {
	showReport,
	campaignSummary,
	checkCampaign,
} from "./campaign-report.js";
import { targetSummary } from "./target.js";
import { showMarket } from "./market.js";
import { setupEvaluation } from "./evaluation.js";
import { showLab } from "./lab.js";
import { parse } from "./notebook-core.js";
import {
	fresh,
	completeDraft,
	csvFor,
	csvSegments,
	dailyPlan,
	distribute,
} from "./campaign-form.js";
import {
	PLACES,
	placesValue,
	ROLES,
	EFFECTS_NOTE,
	placesActive,
	rolesActive,
	countryMix,
	setOne,
	presets,
	presetOf,
	minsFor,
	card,
	warnings,
	effects,
} from "./places.js";

const $ = (s) => document.querySelector(s),
	by = (id) => document.getElementById(id);
const esc = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
const numbers = (x) => Number(x).toLocaleString("es-MX");
const today = () => {
	const d = new Date();
	return new Date(+d - d.getTimezoneOffset() * 60000)
		.toISOString()
		.slice(0, 10);
};
const sheet = by("sheet");
const goals = {
	awareness: ["eye", "Dar a conocer", "Llegar a más Mins"],
	engagement: ["talk", "Conversación", "Provocar reacciones"],
	intent: ["flag", "Intención", "Explorar la compra"],
};
const kpis = {
	reach: "Alcance",
	attention: "Atención",
	engagement: "Interacción",
	intent: "Intención",
};
const labels = { clarity: "Claridad", proof: "Respaldo", pressure: "Presión" };
const names = ["Proyecto", "Audiencia", "Campaña", "Evaluación"];
const titles = [
	"¿Qué quieres poner a prueba?",
	"¿Quiénes vivirán en tu sociedad?",
	"¿Cómo circulará el mensaje?",
	"¿Qué contará como éxito?",
];
const get = (obj, path) => path.split(".").reduce((r, k) => r?.[k], obj);
const set = (obj, path, v) => {
	const fields = path.split("."),
		k = fields.pop();
	fields.reduce((r, x) => r[x], obj)[k] = v;
};
const amount = (n, title, d) =>
	`<div class="cw-stat"><small>${title}</small><strong>${n}</strong><span>${d}</span></div>`;
const button = (id, title, kind = "textLink") =>
	`<button type="button" class="${kind}" id="${id}">${title}</button>`;
const pct = (val) => val + " %";
const hiddenFile = (id, accept) =>
	`<input type="file" hidden id="${id}" accept="${accept}">`;
const sprite = (family, pose = "idle") =>
	`<img src="/sprites/${family}/${pose}.svg" alt="">`;
const chip = (k, txt) => `<span class="cw-chip">${icon(k, 15)} ${txt}</span>`;
let draft = null,
	step = 0,
	basis = "",
	revision = 0,
	job,
	archived;
// Lee un JSON estático; sin servidor avisa en español.
function getStatic(path, missing) {
	return fetch(path).then(
		(r) => {
			if (!r.ok) throw Error(missing);
			return r.json();
		},
		(error) => {
			throw error.name === "AbortError" ? error : Error(NETWORK_ERROR);
		},
	);
}
function getExample() {
	return getStatic("/campaign-example.json", "No se encontró la campaña de ejemplo.");
}
function demo() {
	return archived
		? Promise.resolve(archived)
		: getStatic("/campaign-demo.json", "No se encontró el ensayo de referencia.")
				.then((data) => {
					archived = data;
					return data;
				});
}
const field = (path, label, opt = {}) => {
	const x = get(draft, path),
		val = esc(Array.isArray(x) ? x.join(", ") : x),
		type = opt.type ?? (opt.min !== undefined ? "number" : "text");
	const attrs = `name="${path}" aria-label="${esc(opt.aria || label)}" value="${val}" ${opt.readonly ? "readonly" : ""} ${opt.min !== undefined ? `min="${opt.min}" max="${opt.max ?? 100}" step="${opt.step ?? 1}"` : ""} ${opt.limit ? `maxlength="${opt.limit}"` : ""} placeholder="${esc(opt.hint)}" ${opt.required === false ? "" : "required"}`;
	const el = opt.lines
		? `<textarea rows="${opt.lines}" ${attrs}>${val}</textarea>`
		: `<input type="${type}" ${attrs}>`;
	return `<label class="field">${label}${el}</label>`;
};
function switcher(path, a = "Sugerido", b = "Manual") {
	return `<div class="cw-policy">${[
		["auto", a],
		["manual", b],
	]
		.map(
			([v, label]) =>
				`<button type="button" data-policy="${path}" data-value="${v}" aria-pressed="${draft[path] === v}">${label}</button>`,
		)
		.join("")}</div>`;
}
const top = (label, right) =>
	`<div class="cw-line"><b>${label}</b>${right}</div>`;
function intro() {
	const c = draft;
	return `<div class="cw-banner"><div><b>De tu idea al parque</b><p>Prueba dos mensajes con los mismos Mins. Empieza con una descripción o recupera tu archivo.</p></div><div>${sprite("teo", "thinking")}${sprite("nube", "talk-b")}${sprite("chispa")}</div></div>
 <div class="cw-tools">${button("cwExample", "Usar ejemplo")}${button("cwImport", icon("book", 15) + " Cargar TXT, MD o JSON")}${hiddenFile("cwFile", ".txt,.md,.json")}${button("cwReset", "Limpiar")}</div>
 ${field("brief", "¿Qué ofreces y a quién?", { lines: 3, limit: 8000, hint: "Ej. Una app que ayuda a estudiantes a practicar un presupuesto semanal. Evita datos personales." })}
 <div class="cw-grid cw-project">${field("name", "Nombre del proyecto", { limit: 60, hint: "Opcional · Se sugiere al avanzar", required: false })}${field("priceMXN", "Precio del producto · MXN", { min: 0, max: 1000000, step: 0.01 })}</div>
 ${field("promise", "Promesa que deben entender", { limit: 180, hint: "Si la dejas vacía, usamos la primera frase del proyecto.", required: false })}
 <fieldset class="cw-goals"><legend>Objetivo de la campaña</legend>${Object.entries(
		goals,
 )
		.map(
			([key, [ico, title, sub]]) =>
				`<label class="cw-goal"><input type="radio" name="goal" value="${key}" ${c.goal === key ? "checked" : ""}>${icon(ico, 20)}<span><b>${title}</b><small>${sub}</small></span></label>`,
		)
		.join("")}</fieldset>
 <div class="cw-demo">${icon("spark", 18)}<span><b>Bolsillo · 10 000 Mins</b> · Campaña de 14 días con lectura guardada de Savant.</span>${button("cwDemo", "Ver ensayo →")}</div>`;
}
let lugares = null,
	lugaresLoad = null;
function loadLugares() {
	lugaresLoad ??= fetch("/mx-indicadores-lugar.json")
		.then((r) => {
			if (!r.ok) throw Error("Sin ficha por lugar.");
			return r.json();
		})
		.then((data) => {
			lugares = data;
			return data;
		})
		.catch(() => {
			lugaresLoad = null;
		});
	return lugaresLoad;
}
const currentMix = () => draft.places ?? countryMix(lugares);
// Sin «places» la campaña simula como antes (sin lugares ni roles). Con la mezcla del país
// solo se guarda «places» si la persona activa la casilla o cambia la mezcla.
const placesOn = () => Boolean(draft.places);
function placesBlock() {
	const roles = draft.roles ?? "mexico";
	const active = placesActive
		? "La mezcla de lugares cambia el dinero y el acceso a internet de los Mins."
		: "Todavía no afecta a la simulación.";
	return `<section class="cw-places" aria-labelledby="cwPlacesTitle">
 <h3 id="cwPlacesTitle">¿Dónde vive tu población?</h3>
 <p class="cw-note">El lugar dice cómo vive la gente (dinero, tiempo, internet). El segmento dice qué le interesa. Cada Min tiene las dos cosas.</p>
 <p class="cw-placeflag ${placesActive ? "on" : ""}" id="cwPlaceFlag">${icon("eye", 15)} ${active}</p>
 <div class="cw-presets" id="cwPresets" role="group" aria-label="Mezclas de lugares"></div>
 <div class="cw-placerows">${PLACES.map(
		(p, i) => `<div class="cw-place"><label for="cwPlace-${p.key}"><i class="p${i}"></i>${esc(p.label)}</label><input type="range" id="cwPlace-${p.key}" min="0" max="100" step="1" data-place="${p.key}" aria-label="Porcentaje de población · ${esc(p.label)}"><b data-pct="${p.key}"></b><span class="cw-mins" data-mins="${p.key}"></span></div>`,
	).join("")}</div>
 <div class="cw-placebar" id="cwPlaceBar" aria-hidden="true"></div>
 <div id="cwPlaceWarn" aria-live="polite"></div>
 <div class="cw-table"><table class="metrics cw-ficha"><caption>Cómo es esta población, contra el país</caption><thead><tr><th scope="col">Indicador</th><th scope="col">Tu mezcla</th><th scope="col">País</th><th scope="col">Diferencia</th></tr></thead><tbody id="cwFicha"></tbody></table></div>
 <p class="cw-note">Cada cifra es el promedio de los lugares, ponderado por tu mezcla. La mediana del ingreso es aproximada. El voto es contexto: los Mins no votan.</p>
 <details class="cw-explain" id="cwEffects"><summary>¿Cómo afecta esto?</summary><ul id="cwEffectList"></ul><p class="cw-note">Son direcciones esperadas, no resultados. El número sale de correr la simulación.</p></details>
 <label class="check cw-placeson"><input type="checkbox" id="cwPlacesOn" ${placesOn() ? "checked" : ""}> Usar lugares y roles en la simulación</label>
 <label class="field cw-roles">Roles en el hogar<select name="roles" aria-label="Roles en el hogar" ${placesOn() ? "" : "disabled"}>${ROLES.map(([v, t]) => `<option value="${v}" ${v === roles ? "selected" : ""}>${t}</option>`).join("")}</select></label>
 <p class="cw-note" id="cwRolesNote"></p>
</section>`;
}
function paintPlaces() {
	const root = by("cwPresets");
	if (!root || !draft) return;
	const mix = currentMix(),
		mins = minsFor(mix, draft.population),
		kind = presetOf(lugares, mix);
	root.innerHTML =
		presets(lugares)
			.map(
				(p) =>
					`<button type="button" data-preset="${p.id}" aria-pressed="${kind === p.id}">${esc(p.label)}</button>`,
			)
			.join("") +
		`<button type="button" data-preset="custom" aria-pressed="${kind === "custom"}">Personalizar</button>`;
	PLACES.forEach((p) => {
		const range = by("cwPlace-" + p.key);
		if (+range.value !== mix[p.key]) range.value = mix[p.key];
		range.setAttribute("aria-valuetext", mix[p.key] + " %");
		$(`[data-pct="${p.key}"]`).textContent = pct(mix[p.key]);
		$(`[data-mins="${p.key}"]`).textContent = numbers(mins[p.key]) + " Mins";
	});
	const on = placesOn();
	by("cwPlacesOn").checked = on;
	$('.cw-places select[name="roles"]').disabled = !on;
	by("cwRolesNote").textContent = !on
		? "Sin la casilla, la simulación no usa lugares ni roles: queda igual que antes. Al cambiar la mezcla, la casilla se activa sola."
		: rolesActive
			? "Define quién decide y quién cuida en el hogar de cada Min."
			: "Se guarda con la campaña. Todavía no afecta a la simulación.";
	by("cwPlaceBar").innerHTML = PLACES.map(
		(p, i) => `<span class="p${i}" style="width:${mix[p.key]}%"></span>`,
	).join("");
	by("cwPlaceWarn").innerHTML = warnings(mix, draft.population)
		.map((w) => `<div class="cw-warn ${w.kind}">${esc(w.text)}</div>`)
		.join("");
	if (!lugares) {
		by("cwFicha").innerHTML =
			'<tr><td colspan="4">Cargando la ficha por lugar…</td></tr>';
		by("cwEffectList").innerHTML = "";
		return;
	}
	by("cwFicha").innerHTML = card(lugares, mix)
		.map(
			(r) =>
				`<tr title="Fuente: ${esc(r.source)}"><th scope="row">${esc(r.label)}</th><td>${r.valueText}</td><td>${r.countryText}</td><td class="cw-${r.tone}">${r.diffText}</td></tr>`,
		)
		.join("");
	by("cwEffectList").innerHTML =
		effects(lugares, mix)
			.map((t) => {
				const cut = t.indexOf(". ");
				return cut > 0 && cut < 60
					? `<li><b>${esc(t.slice(0, cut + 1))}</b> ${esc(t.slice(cut + 2))}</li>`
					: `<li>${esc(t)}</li>`;
			})
			.join("") + `<li class="cw-note">${EFFECTS_NOTE}</li>`;
}
function setPlaces(mix, keep = placesOn()) {
	const value = placesValue(mix, countryMix(lugares), keep);
	if (value) draft.places = value;
	else delete draft.places;
	paintPlaces();
}
function setupPlaces() {
	const root = $(".cw-places");
	if (!root) return;
	root.addEventListener("click", (e) => {
		const id = e.target.closest("[data-preset]")?.dataset.preset;
		if (!id) return;
		if (id === "custom") by("cwPlace-" + PLACES[0].key).focus();
		else setPlaces({ ...presets(lugares).find((p) => p.id === id).mix });
	});
	root.addEventListener("change", (e) => {
		if (e.target.id !== "cwPlacesOn") return;
		if (e.target.checked) setPlaces(currentMix(), true);
		else {
			delete draft.places;
			paintPlaces();
		}
	});
	root.addEventListener("input", (e) => {
		const key = e.target.dataset?.place;
		if (key) setPlaces(setOne(currentMix(), key, e.target.value));
	});
	paintPlaces();
	if (!lugares)
		loadLugares().then(() => {
			if (by("cwPresets")) paintPlaces();
		});
}
function audience() {
	const c = draft,
		manual = c.mode === "manual";
	return `${top("Segmentos de la sociedad", switcher("mode", "Sugeridos", "Personalizar"))}
 <p class="cw-note">${manual ? "Edita los perfiles y reparte el 100 % de la población." : "Plantilla local · " + esc(basis) + ". El objetivo propone el reparto. Desmarca un grupo para redistribuir su peso."} Son hipótesis sintéticas.</p>
 <div class="cw-tools">${button("cwCsv", "Importar CSV")}${button("cwSample", "Plantilla CSV")}${hiddenFile("cwAudienceFile", ".csv")}</div>
 <div id="cwMix"></div>
 <div class="cw-segments">${c.segments
		.map((g, i) => {
			const path = `segments.${i}.`;
			const number = (key, label, min, max = 100) =>
				field(path + key, label, {
					min,
					max,
					readonly: !manual,
					aria: label + " · " + g.name,
				});
			return `<article class="cw-seg" data-index="${i}">
 <div class="cw-line"><label class="cw-enabled"><input type="checkbox" data-toggle="${i}" ${g.weight ? "checked" : ""} aria-label="Incluir ${esc(g.name)}">${sprite(["nube", "teo", "jefe"][i])}<b>${esc(g.name)}</b></label>
 <label class="cw-pct"><input type="number" name="${path}weight" min="0" max="100" value="${g.weight}" required aria-label="Peso · ${esc(g.name)}" ${manual ? "" : "readonly"}> %</label></div>
 <div class="cw-note">${esc(g.description)} · Afinidad ${g.fit} %</div>
 <details><summary>${manual ? "Editar" : "Ver"} perfil · ${g.minAge}–${g.maxAge} años</summary>
 ${field(path + "name", "Nombre", { limit: 40, readonly: !manual })}
 ${field(path + "description", "Necesidad", { limit: 160, readonly: !manual })}
 ${field(path + "interests", "Gustos, separados por comas", { readonly: !manual })}
 <div class="cw-grid four">${number("minAge", "Desde · años", 18, 90)}${number("maxAge", "Hasta · años", 18, 90)}${number("fit", "Afinidad %", 0)}${number("openness", "Apertura %", 0)}</div>
 <div class="cw-grid">${number("income", "Ingreso mensual de referencia · MXN", 0, 1000000)}${number("margin", "Margen disponible %", 0)}</div>
 <p class="cw-note">Cada Min recibe un ingreso y margen propios alrededor de estas referencias. El precio puede bloquear la intención, sin provocar rechazo automático.</p></details></article>`;
		})
		.join("")}</div>
 <div class="cw-grid cw-focus">${field("topics", "Temas del producto", { hint: "Ahorro, hábitos" })}${field("ageFocus.0", "Foco desde", { min: 18, max: 90 })}${field("ageFocus.1", "Hasta", { min: 18, max: 90 })}</div>
 <p class="cw-note">La edad agrupa a los Mins. Acotar el foco resta 15 puntos de afinidad fuera del rango. Para descubrir el mercado sin esa preferencia, conserva 18–90. En modo sugerido los temas orientan los gustos propuestos.</p>
 ${placesBlock()}
 <details class="cw-explain"><summary>¿Cómo se crea un Min?</summary><p>La semilla genera su código, edad, gustos, ingreso, genotipo, apertura y estado. La afinidad declarada aporta 70 % del encaje y los gustos compartidos, 30 %. El grupo no determina por sí solo la decisión. El mapa permite revisar el sorteo individual.</p></details>`;
}
function schedule() {
	const c = draft,
		manual = c.signalMode === "manual";
	return `${top("Dos titulares, una misma oferta", switcher("signalMode", "Reglas locales", "Ajustar señales"))}
 <div class="cw-grid cw-copy">${["A", "B"]
		.map(
			(a) =>
				`<div>${field("headlines." + a, "Titular " + a, { lines: 2, limit: 180 })}<div class="cw-signal">${Object.entries(
					labels,
				)
					.map(([k, n]) =>
						field("signals." + a + "." + k, n, {
							min: 0,
							readonly: !manual,
							aria: n + " " + a,
						}),
					)
					.join("")}</div></div>`,
		)
		.join("")}</div>
 <p class="cw-note">Escala de 0 a 100. La claridad reduce esfuerzo, el respaldo favorece la confianza y la presión pesa más en Mins escépticos. Las reglas estiman señales por longitud, cifras y palabras. No comprueban promesas.</p>
 ${field("cta", "Invitación a actuar", { limit: 120 })}
 <div class="cw-grid three">${field("start", "Inicio", { type: "date" })}${field("days", "Duración · días", { min: 1, max: 30 })}<label class="field">Población<select name="population">${[90, 300, 1000, 10000].map((n) => `<option value="${n}" ${n === c.population ? "selected" : ""}>${numbers(n)} Mins</option>`).join("")}</select></label></div>
 ${top("Entrega del mensaje", `<div class="cw-policy">${["coverage", "budget"].map((v, i) => `<button type="button" data-policy="delivery" data-value="${v}" aria-pressed="${c.delivery === v}">${i ? "Presupuesto" : "Cobertura"}</button>`).join("")}</div>`)}
 <div class="cw-grid ${c.delivery === "budget" ? "three" : ""}">${c.delivery === "budget" ? field("budgetMXN", "Presupuesto por brazo · MXN", { min: 0.01, max: 1000000, step: 0.01 }) + field("unitCostMXN", "MXN por contacto directo", { min: 0.01, max: 1000000, step: 0.01 }) : field("coverage", "Cobertura directa %", { min: 10 })}${field("seed", "Semilla", { min: 0, max: 2147483647 })}</div>
 <label class="check"><input type="checkbox" name="bridges" ${c.bridges ? "checked" : ""}> Permitir que la conversación cruce a otros segmentos</label>
 <p class="cw-note" id="cwDelivery"></p>`;
}
function review() {
	const c = draft,
		calendar = dailyPlan(c),
		n = calendar.reduce((a, b) => a + b, 0),
		manual = c.scoring === "manual";
	const end = new Date(c.start + "T12:00:00Z");
	end.setUTCDate(end.getUTCDate() + c.days - 1);
	const fmt = (date) =>
		date.toLocaleDateString("es-MX", {
			day: "numeric",
			month: "short",
			timeZone: "UTC",
		});
	return `<div class="cw-line"><b>${esc(c.name)}</b>${chip(goals[c.goal][0], goals[c.goal][1])}</div>
 <div class="cw-stats">${amount(numbers(c.population), "Mins", "por variante")}${amount(numbers(n), "Contactos", "entrega directa")}${amount(c.days, "Días", fmt(new Date(c.start)) + " – " + fmt(end))}</div>
 <div class="cw-calendar" aria-label="Contactos directos al día">${calendar.map((v, i) => `<div title="Día ${i + 1} · ${v} contactos" style="--h:${(100 * v) / Math.max(...calendar)}%"><i></i></div>`).join("")}</div>
 <p class="cw-note">Entre ${Math.min(...calendar)} y ${Math.max(...calendar)} entregas directas al día. Cada Min seleccionado recibe una. Después, los contactos sociales dependen de sus decisiones.</p>
 <div class="cw-table"><table class="metrics"><thead><tr><th>Segmento</th><th>Peso</th><th>Mins</th><th>Directos</th></tr></thead><tbody>${c.segments
		.filter((g) => g.count)
		.map(
			(g) =>
				`<tr><th>${esc(g.name)}</th><td>${pct(g.weight)}</td><td>${numbers(g.count)}</td><td>${numbers(g.direct)}</td></tr>`,
		)
		.join("")}</tbody></table></div>
 ${top("Pesos de la nota", switcher("scoring", "Por objetivo", "Manuales"))}
 <div class="cw-grid four">${Object.entries(kpis)
		.map(([k, n]) =>
			field("weights." + k, n + " %", { min: 0, readonly: !manual }),
		)
		.join("")}</div><div id="cwMix"></div>
 <div class="fact"><b>${icon("eye", 16)} Leer la nota</b>Cada indicador cuenta Mins únicos sobre la población. La suma ponderada da de 0 a 100. La interacción incluye críticas. Revisa apoyo, objeciones y capacidad de pago por separado.</div>
 <details><summary>Revisar la oferta y las señales</summary><p>${esc(c.promise)} · ${numbers(c.priceMXN)} MXN</p>${["A", "B"].map((a) => `<p><b>${a}</b> · ${esc(c.headlines[a])}<br>Claridad ${c.signals[a].clarity} · Respaldo ${c.signals[a].proof} · Presión ${c.signals[a].pressure}</p>`).join("")}<p>${esc(c.cta)} · Semilla ${c.seed} · ${c.bridges ? "Con puentes" : "Sin puentes"}</p></details>
 <div class="cw-tools">${button("cwSave", icon("download", 15) + " Guardar campaña JSON")}${button("cwSame", "Control A/A")}</div>`;
}
function write() {
	const nav = names
		.map(
			(label, i) =>
				`<button type="button" data-step="${i}" ${i > step ? "disabled" : ""} aria-current="${step === i ? "step" : "false"}"><b>${i + 1}</b><span>${label}</span></button>`,
		)
		.join("");
	dialog(
		"Rastro · Campaña · " + (step + 1) + " de 4",
		titles[step],
		`<form id="cwForm" class="cw-form" novalidate>
 <nav class="cw-nav" aria-label="Pasos de la campaña">${nav}</nav>
 <div class="cw-body">${[intro, audience, schedule, review][step]()}</div>
 <div class="cw-footer"><p id="cwError" role="status"></p><div class="cw-line">${button("cwBack", step ? icon("left", 15) + " Atrás" : "Volver al parque")}<button class="go" id="cwNext" type="submit">${["Preparar audiencia", "Definir campaña", "Revisar evaluación", "Lanzar simulación"][step]} ${icon(step === 3 ? "play" : "arrow", 16)}</button></div></div></form>`,
		true,
	);
	const form = by("cwForm");
	form.addEventListener("input", handleInput);
	form.addEventListener("submit", (e) => {
		e.preventDefault();
		advance();
	});
	form.addEventListener("click", handleClick);
	if (step === 1) setupPlaces();
	for (const [id, fn] of [
		["cwFile", importFile],
		["cwAudienceFile", importAudience],
	]) {
		const item = by(id);
		if (item)
			item.onchange = () => {
				const file = item.files[0];
				item.value = "";
				if (file) guard(() => fn(file));
			};
	}
	refresh();
}
function refresh() {
	const meter = by("cwMix");
	if (meter) {
		const weights =
			step === 1
				? draft.segments.map((s) => s.weight)
				: Object.values(draft.weights);
		const total = weights.reduce((a, b) => a + b, 0);
		meter.innerHTML = `<div class="cw-meter">${weights.map((w, i) => `<span style="width:${Math.max(0, Math.min(100, +w || 0))}%"></span>`).join("")}</div><b class="${total === 100 ? "" : "cw-bad"}">${total} / 100 %</b>`;
	}
	if (by("cwDelivery")) {
		const c = draft;
		const n =
			c.delivery === "coverage"
				? Math.round((c.population * c.coverage) / 100)
				: Math.min(
						c.population,
						Math.floor(
							Math.round(c.budgetMXN * 100) / Math.round(c.unitCostMXN * 100),
						),
					);
		by("cwDelivery").textContent =
			`${Number.isFinite(n) ? numbers(n) : "—"} de ${numbers(c.population)} Mins con entrega directa. Un día es un turno. El calendario es simulado y no publica anuncios.`;
	}
}
let debounce;
function handleInput(e) {
	const n = e.target;
	if (!n.name) return;
	const path = n.name;
	let v =
		n.type === "checkbox"
			? n.checked
			: n.type === "number" || path === "population"
				? Number(n.value)
				: n.value;
	if (path === "topics" || path.endsWith(".interests"))
		v = v
			.split(",")
			.map((x) => x.trim())
			.filter(Boolean);
	if (
		step === 0 &&
		path === "brief" &&
		draft.mode === "auto" &&
		v !== draft.brief
	) {
		if (draft.headlines.A === draft.promise) draft.headlines = { A: "", B: "" };
		delete draft.topics;
	}
	set(draft, path, v);
	if (path.endsWith(".weight"))
		n.closest(".cw-seg").querySelector("[data-toggle]").checked = !!v;
	by("cwError").textContent = "";
	refresh();
	if (path.startsWith("headlines.") && draft.signalMode === "auto") {
		clearTimeout(debounce);
		const before = JSON.stringify(draft.headlines),
			form = by("cwForm");
		debounce = setTimeout(async () => {
			try {
				const { campaign } = await request(draft, true);
				if (
					form !== by("cwForm") ||
					JSON.stringify(draft.headlines) !== before ||
					draft.signalMode !== "auto"
				)
					return;
				draft.signals = campaign.signals;
				for (const a of ["A", "B"])
					for (const k of Object.keys(labels))
						form.elements.namedItem("signals." + a + "." + k).value =
							draft.signals[a][k];
			} catch {}
		}, 220);
	}
}
function validateStep() {
	const form = by("cwForm");
	for (const field of form.elements) {
		if (
			!field.willValidate ||
			(field.checkValidity() && (!field.required || field.value.trim()))
		)
			continue;
		const section = field.closest("details");
		if (section) section.open = true;
		field.focus();
		field.reportValidity();
		throw Error("Revisa el campo marcado antes de continuar.");
	}
}
async function request(c, preview = false, signal) {
	let res, data;
	try {
		res = await fetch("/api/campaign" + (preview ? "/plan" : ""), {
			signal,
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(c),
		});
		data = await res.json();
	} catch (error) {
		if (error.name === "AbortError") throw error;
		// Sin servidor, fetch falla con un texto del navegador en inglés («Failed to fetch»).
		throw Error(res ? "La respuesta del servidor no es válida." : NETWORK_ERROR);
	}
	if (!res.ok) throw Error(data.error || "No se pudo calcular la campaña.");
	return data;
}
async function guard(fn) {
	if (job) return;
	const form = by("cwForm"),
		id = ++revision;
	job = new AbortController();
	if (form) {
		form.setAttribute("aria-busy", "true");
		by("cwNext").disabled = true;
		by("cwError").textContent = "";
	}
	try {
		await fn(job.signal);
	} catch (e) {
		if (id === revision && e.name !== "AbortError") {
			const el = by("cwError");
			if (el) {
				el.textContent = e.message;
				el.scrollIntoView({ block: "nearest" });
			} else notify(e.message);
		}
	} finally {
		if (id === revision) {
			job = null;
			if (form === by("cwForm") && form) {
				form.removeAttribute("aria-busy");
				by("cwNext").disabled = false;
			}
		}
	}
}
function start(c = null, n = 0) {
	draft = c ? structuredClone(c) : fresh(today());
	basis = "Segmentación sugerida";
	step = n;
	write();
}
async function setPlan(value, next, signal) {
	const result = await request(value, true, signal);
	if (!signal?.aborted && by("cwForm") && sheet.open) {
		draft = result.campaign;
		basis = result.basis;
		step = next;
		write();
	}
}
async function launch(c, signal, report = false) {
	if (by("cwError"))
		by("cwError").textContent =
			`Creando dos mundos de ${numbers(c.population)} Mins durante ${c.days} días…`;
	const data = await request(c, false, signal);
	if (signal?.aborted) return;
	draft = null;
	step = 0;
	sheet.close();
	setData(data);
	window.scrollTo(0, 0);
	if (report) {
		openReport(data, { round: data.campaign.days, arm: "A", fromCity: report === "mercado" });
		// Regreso desde la ciudad: /?bolsillo&mercado&arm=B&dia=3&segmento=fest abre Mercado objetivo con ese corte (H-13).
		if (report === "mercado") by("crMarket")?.click();
	}
}
function advance() {
	// Tras lanzar, el formulario se cierra y el borrador se descarta: un segundo envío no hace nada.
	if (!draft || !sheet.open) return;
	guard(async (signal) => {
		validateStep();
		if (!step) completeDraft(draft);
		if (step === 3) await launch(draft, signal);
		else await setPlan(draft, step + 1, signal);
	});
}
async function handleClick(e) {
	const b = e.target.closest("button,[data-toggle]");
	if (!b || b.disabled || job) return;
	const { step: n, policy, value, toggle } = b.dataset;
	if (n !== undefined && +n < step) {
		guard((signal) => {
			validateStep();
			return setPlan(draft, +n, signal);
		});
		return;
	}
	if (policy) {
		if (draft[policy] === value) return;
		if (policy === "delivery" && value === "budget" && !draft.budgetMXN)
			draft.budgetMXN =
				Math.round((draft.population * draft.coverage) / 100) *
				draft.unitCostMXN;
		if (value === "auto")
			guard((signal) => setPlan({ ...draft, [policy]: value }, step, signal));
		else {
			draft[policy] = value;
			write();
		}
		return;
	}
	if (toggle !== undefined) {
		const i = +toggle,
			chosen = draft.segments.map((s, j) =>
				j === i ? b.checked : s.weight > 0,
			);
		if (!chosen.some(Boolean)) {
			b.checked = true;
			by("cwError").textContent = "Selecciona al menos un segmento.";
			return;
		}
		const list = structuredClone(draft.segments);
		const pct = distribute(
			list.map((s, j) =>
				j === i && b.checked
					? Math.round(100 / chosen.filter(Boolean).length)
					: s.weight,
			),
			chosen,
		);
		list.forEach((s, j) => (s.weight = pct[j]));
		if (draft.mode === "auto")
			guard((signal) => setPlan({ ...draft, segments: list }, step, signal));
		else {
			draft.segments = list;
			write();
		}
		return;
	}
	switch (b.id) {
		case "cwBack":
			if (step) {
				guard((signal) => {
					validateStep();
					return setPlan(draft, step - 1, signal);
				});
			} else sheet.close();
			break;
		case "cwReset":
			start();
			break;
		case "cwExample":
			guard(async (signal) => setPlan(await getExample(), 0, signal));
			break;
		case "cwImport":
			by("cwFile").click();
			break;
		case "cwCsv":
			by("cwAudienceFile").click();
			break;
		case "cwSample":
			saveFile(csvFor(draft.segments), "rastro-segmentos.csv");
			break;
		case "cwSave":
			guard(async (signal) => {
				validateStep();
				const { campaign } = await request(draft, true, signal);
				saveFile(campaign, "rastro-campana.json");
			});
			break;
		case "cwSame":
			draft.headlines.B = draft.headlines.A;
			draft.signals.B = { ...draft.signals.A };
			write();
			by("cwError").textContent =
				"Control A/A preparado con el mismo texto y señales. Vuelve al paso 3 para editarlo.";
			break;
		case "cwDemo":
			guard(async (signal) =>
				launch((await demo()).campaign, signal, url.has("mercado") ? "mercado" : true),
			);
			break;
	}
}
async function read(file) {
	if (file.size > 65536)
		throw Error(
			"El archivo supera 64 KiB. Usa un texto de hasta 8 000 caracteres.",
		);
	return new Uint8Array(await file.arrayBuffer());
}
async function importFile(file) {
	const bytes = await read(file);
	if (job?.signal.aborted || !sheet.open) return;
	if (/\.json$/i.test(file.name)) {
		let parsed;
		try {
			parsed = parse(bytes);
		} catch {
			throw Error("El JSON no es válido o contiene claves duplicadas.");
		}
		await setPlan(parsed, 0, job?.signal);
	} else {
		const brief = new TextDecoder("utf-8", { fatal: true })
			.decode(bytes)
			.trim();
		if (!brief || [...brief].length > 8000)
			throw Error("El texto debe tener de 1 a 8 000 caracteres.");
		draft = { ...fresh(today()), brief };
		write();
	}
}
async function importAudience(file) {
	const bytes = await read(file);
	if (job?.signal.aborted || !sheet.open) return;
	await setPlan(
		{
			...draft,
			mode: "manual",
			segments: csvSegments(
				new TextDecoder("utf-8", { fatal: true }).decode(bytes),
			),
		},
		1,
		job?.signal,
	);
}
function jump(data, arm, id) {
	const e = data[arm].events.find((row) => row.id === id);
	if (e) {
		sheet.close();
		setData(data, {
			arm,
			round: e.round,
			selected: e.person,
			focus: e.id,
			tab: "thread",
			level: 2,
		});
		window.scrollTo(0, 0);
	}
}
function openReport(data, state = {}) {
	data.targetSummary ??= targetSummary(data);
	showReport(
		data,
		{
			dialog,
			saveFile,
			goTo: (a, id) => jump(data, a, id),
			edit: () => start(data.campaign),
			close: () => sheet.close(),
			notify,
			compare: async () => {
				await loadLugares();
				return request({ ...data.campaign, places: countryMix(lugares) });
			},
		},
		state,
	);
	const button = by("crMarket");
	by("crLab").onclick = () =>
		showLab(data, {
			dialog,
			back: () => openReport(data, state),
			saveFile,
			play: (updated) => {
				sheet.close();
				setData(updated);
				window.scrollTo(0, 0);
			},
		});
	by("crConfig").onclick = () => saveFile(data.campaign, "rastro-campana.json");
	// Solo la primera apertura desde la ciudad usa el corte de la URL.
	let back = state.fromCity ? new URLSearchParams(location.search) : null;
	if (button)
		button.onclick = () => {
			const from = back;
			back = null;
			return showMarket(
				data,
				{
					dialog,
					back: () => openReport(data, state),
					openMin: (arm, selected, day) => {
						sheet.close();
						setData(data, {
							arm,
							round: day,
							selected,
							focus: null,
							tab: "profile",
							level: 3,
						});
						window.scrollTo(0, 0);
					},
					saveFile,
				},
				from
					? {
							arm: from.get("arm") === "B" ? "B" : "A",
							day: Number(from.get("dia")) || data.campaign.days,
							segment: from.get("segmento") || "",
						}
					: {
							arm: state.arm || "A",
							day: Number(button.dataset.crDay) || data.campaign.days,
							segment: button.dataset.crSegment || "",
						},
			);
		};
	const reportBox = by("sheetBody");
	demo()
		.then((example) => {
			if (example.run !== data.run || !button?.isConnected) return;
			const model = campaignSummary(data);
			checkCampaign(model, JSON.stringify(example.report));
			const link = document.createElement("button");
			link.className = "cw-saved";
			link.id = "cwSaved";
			link.innerHTML =
				icon("spark", 18) +
				" Ver lectura real de Savant · " +
				example.posts.toLocaleString("es-MX") +
				" mensajes " +
				icon("right", 17);
			link.onclick = () => {
				by("crToReader").click();
				const answer = by("crAnswer");
				answer.value = JSON.stringify(example.report, null, 2);
				answer.dispatchEvent(new Event("input", { bubbles: true }));
				by("crCheck").click();
				const disclaimer = document.createElement("div");
				disclaimer.className = "fact";
				disclaimer.innerHTML =
					"<b>Lectura guardada · Savant 1.4</b>«Convierte» alude a intención simulada. No hay compras registradas. Al revisar las edades de A encontramos un error en la lectura. El rango elegible es 0.26–0.39 %. El 0.17 % citado corresponde a un grupo con solo dos casos favorables, fuera del umbral.";
				by("crReview").prepend(disclaimer);
				by("crReview").scrollIntoView({ block: "start" });
			};
			const panel = setupEvaluation(model, saveFile, url.has("lectores"));
			reportBox.prepend(link, panel);
		})
		.catch(() => {
			if (button?.isConnected)
				notify("No se pudieron verificar las lecturas guardadas.");
		});
}
registerCampaign({ edit: (data) => start(data.campaign), report: openReport });
by("newCampaign").onclick = () => {
	const selected = new URLSearchParams(location.search).get("run");
	if (selected) {
		location.href = "/start?run=" + encodeURIComponent(selected);
		return;
	}
	return draft ? write() : start();
};
sheet.addEventListener("close", () => {
	if (!sheet.open) {
		revision++;
		job?.abort();
		job = null;
	}
});
const url = new URLSearchParams(location.search);
if (url.has("campana")) start();
if (url.has("bolsillo") || url.has("lectores")) {
	start();
	by("cwDemo").click();
}
