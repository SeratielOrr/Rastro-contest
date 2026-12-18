// Sala /data: datos del país, Mins frente al dato oficial, pruebas de calibración y supuestos.
// Todo número que se muestra sale de runs/_country/<paquete>/<versión>/population.json (scripts/country-pack.mjs).
// Módulo sin dependencias: render() es puro (cadena HTML) y mount() lo conecta al DOM.

export const LANGS = ["en", "es"];
// Pares de color de texto (frente, fondo) que usa country.css. La prueba verifica contraste WCAG ≥ 4.5.
export const PALETTE = {
	ink: ["#182e2b", "#faf9f3"],
	dim: ["#4b625b", "#faf9f3"],
	teal: ["#08695f", "#faf9f3"],
	pass: ["#0b5a2e", "#e3f3e8"],
	fail: ["#8f1d1d", "#fbe4e1"],
	warn: ["#7a4300", "#f8ecd2"],
	head: ["#08695f", "#e1f0e8"],
	redRowInk: ["#182e2b", "#fbe4e1"],
	redRowDim: ["#4b625b", "#fbe4e1"],
	redRowFail: ["#8f1d1d", "#fbe4e1"],
	warnOnPaper: ["#7a4300", "#faf9f3"],
	tealOnWhite: ["#08695f", "#ffffff"],
};

const T = {
	en: {
		title: "Country data",
		lead: "Which official data the Mins are built from, how close the simulated people are to the country, what fails and what is only an assumption.",
		rules: "Rules version",
		pack: "Country pack",
		lang: "Language",
		format: "Format",
		addCountry: "Another country can be added with the same format; see",
		distance: "Distance from the country",
		distanceNote: "Mean absolute error against official data, in points (comparative report §4). Lower is closer.",
		inherited: "same population as",
		checksSummary: (n, f) => `${n} checks · ${f} red`,
		sources: "Sources",
		who: "Who the Mins are",
		checks: "Calibration checks",
		safety: "Insecurity, channels, links",
		assumptions: "Not calibrated",
		assumptionsLead: "These values are declared assumptions in the rules file. No official figure backs them.",
		name: "Source",
		year: "Year",
		read: "Date read",
		licence: "Licence",
		checkedAgainst: "Checked against (verbatim from the origin file)",
		rows: "Rows",
		official: "Official",
		simulated: "Mins",
		diff: "Difference",
		tolerance: "Tolerance",
		state: "Check",
		pass: "pass",
		fail: "fail",
		none: "no check",
		cases: "Cases",
		unreliable: "unreliable",
		unreliableTitle: (n) => `Fewer than ${n} cases: treat as unreliable`,
		informative: "informative",
		outputEs: "Script output (Spanish, verbatim)",
		why: "Why",
		from: "from",
		groups: {
			age: "Age (Census weight)",
			place: "Place",
			household: "Household size",
			occupation: "Occupation by age",
			position: "Job position",
			sector: "Sector of paid workers",
			income: "Household income by decile and place (MXN a month)",
			margin: "Margin by decile and place ((cash income − spending) / income)",
			negative: "Households that spend more than they earn",
			top1: "The top 1 %",
			home: "Home ownership",
			politics: "Vote share by place (PREP 2024)",
			minwage: "Minimum wage",
			unsafe: "Feel their neighbourhood is unsafe",
			habits: "Habits dropped out of fear",
			"unsafe-zone": "Unsafe neighbourhood by place and zone",
			zone: "Households by zone within each place",
			channels: "Channel use by zone and age (official in brackets)",
			links: "Network links (no official figure)",
		},
		legendOfficial: "official",
		legendSim: "Mins",
		noLayer: "This rules version has no work, insecurity or zone layer (it starts in 1.0 and 1.1).",
		value: "Value",
		how: "How computed",
		fromTable: "from the tables",
		param: "Rules field",
		attribution: "Attribution",
		footer: "Works offline. Built by scripts/country-pack.mjs from the calibration files and the medir-* outputs; no figure is typed by hand.",
		loading: "Loading the country pack…",
		error: "The country pack could not be read. Run node scripts/country-pack.mjs.",
	},
	es: {
		title: "Datos del país",
		lead: "De qué datos oficiales salen los Mins, qué tan cerca están del país, qué falla y qué es solo un supuesto.",
		rules: "Versión de reglas",
		pack: "Paquete de país",
		lang: "Idioma",
		format: "Formato",
		addCountry: "Se puede agregar otro país con el mismo formato; ver",
		distance: "Distancia al país",
		distanceNote: "Error absoluto medio frente al dato oficial, en puntos (informe comparativo §4). Menos es más cerca.",
		inherited: "misma población que",
		checksSummary: (n, f) => `${n} pruebas · ${f} en rojo`,
		sources: "Fuentes",
		who: "Quiénes son los Mins",
		checks: "Pruebas de calibración",
		safety: "Inseguridad, canales, conexiones",
		assumptions: "Sin calibrar",
		assumptionsLead: "Estos valores son supuestos declarados en el archivo de reglas. Ninguna cifra oficial los respalda.",
		name: "Fuente",
		year: "Año",
		read: "Fecha de lectura",
		licence: "Licencia",
		checkedAgainst: "Comprobado contra (textual del archivo de origen)",
		rows: "Filas",
		official: "Oficial",
		simulated: "Mins",
		diff: "Diferencia",
		tolerance: "Tolerancia",
		state: "Prueba",
		pass: "pasa",
		fail: "falla",
		none: "sin prueba",
		cases: "Casos",
		unreliable: "poco confiable",
		unreliableTitle: (n) => `Menos de ${n} casos: poco confiable`,
		informative: "informativa",
		outputEs: "Salida del script",
		why: "Por qué",
		from: "de",
		groups: {
			age: "Edad (peso del Censo)",
			place: "Lugar",
			household: "Tamaño del hogar",
			occupation: "Ocupación por edad",
			position: "Posición en el trabajo",
			sector: "Sector de los ocupados",
			income: "Ingreso del hogar por decil y lugar (MXN al mes)",
			margin: "Margen por decil y lugar ((monetario − gasto) / ingreso)",
			negative: "Hogares que gastan más de lo que reciben",
			top1: "El 1 % de arriba",
			home: "Vivienda propia",
			politics: "Voto por lugar (PREP 2024)",
			minwage: "Salario mínimo",
			unsafe: "Sienten insegura su colonia",
			habits: "Hábitos que dejaron por miedo",
			"unsafe-zone": "Colonia insegura por lugar y zona",
			zone: "Hogares por zona dentro de cada lugar",
			channels: "Uso de canales por zona y edad (oficial entre corchetes)",
			links: "Aristas de la red (sin cifra oficial)",
		},
		legendOfficial: "oficial",
		legendSim: "Mins",
		noLayer: "Esta versión no tiene capa de trabajo, inseguridad ni zona (empiezan en 1.0 y 1.1).",
		value: "Valor",
		how: "Cómo se calcula",
		fromTable: "según las tablas",
		param: "Campo de reglas",
		attribution: "Atribución",
		footer: "Funciona sin red. Lo arma scripts/country-pack.mjs con los archivos de calibración y las salidas de medir-*; ninguna cifra se escribe a mano.",
		loading: "Leyendo el paquete de país…",
		error: "No se pudo leer el paquete de país. Corre node scripts/country-pack.mjs.",
	},
};
export const strings = (lang) => T[lang] ?? T.en;

const h = (v) =>
	String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const loc = (lang) => (lang === "es" ? "es-MX" : "en-US");
export function fmt(v, unit, lang = "en") {
	if (v === null || v === undefined || !Number.isFinite(v)) return "—";
	const n = (d) => v.toLocaleString(loc(lang), { minimumFractionDigits: d, maximumFractionDigits: d });
	if (unit === "MXN") return `$${Math.round(v).toLocaleString(loc(lang))}`;
	if (unit === "%") return `${n(1)} %`;
	if (unit === "points") return `${v > 0 ? "+" : ""}${n(1)}`;
	if (unit === "ratio" || unit === "share") return n(3);
	if (unit === "count") return Math.round(v).toLocaleString(loc(lang));
	return n(1);
}
const diffText = (r, lang) => {
	if (r.diff === null || r.diff === undefined) return "—";
	if (r.diff_unit === "%") return `${r.diff > 0 ? "+" : ""}${fmt(r.diff, "x", lang)} %`;
	if (r.diff_unit === "points") return `${fmt(r.diff, "points", lang)} pts`;
	return `${r.diff > 0 ? "+" : ""}${fmt(r.diff, r.diff_unit, lang)}`;
};
const label = (o, lang) => (lang === "es" ? (o.label_es ?? o.label) : (o.label ?? o.label_es));
const checkName = (c, lang) => (lang === "es" ? c.name_es : (c.name ?? c.name_es));
const state = (pass, s) =>
	pass === true
		? `<span class="cd-state cd-pass" data-state="pass">● ${s.pass}</span>`
		: pass === false
			? `<span class="cd-state cd-fail" data-state="fail">✕ ${s.fail}</span>`
			: `<span class="cd-state cd-none" data-state="none">${s.none}</span>`;
const unreliable = (r, s, min) =>
	r.unreliable ? ` <span class="cd-unreliable" data-unreliable title="${h(s.unreliableTitle(min))}">${s.unreliable}</span>` : "";
const cases = (r) => [r.n, r.n_official].filter((x) => x !== null && x !== undefined).map((x) => x.toLocaleString("en-US")).join(" / ") || "—";

// Pares oficial / Mins en el estilo de las gráficas del repo (SVG con currentColor).
export function pairs(rows, lang = "en", s = strings(lang)) {
	const vals = rows.flatMap((r) => [r.official, r.simulated]).filter(Number.isFinite);
	const max = Math.max(...vals, 0) || 1, W = 240, x = (v) => 6 + (228 * v) / max;
	return rows
		.map((r) => {
			const o = Number.isFinite(r.official) ? x(r.official) : null, m = Number.isFinite(r.simulated) ? x(r.simulated) : null;
			const aria = `${label(r, lang)}: ${s.legendOfficial} ${fmt(r.official, r.unit, lang)}, ${s.legendSim} ${fmt(r.simulated, r.unit, lang)}`;
			return `<li class="cd-pair${r.pass === false ? " cd-red" : ""}" data-row="${h(r.id)}">
	<span class="cd-pl">${h(label(r, lang))}${unreliable(r, s, 30)}</span>
	<svg viewBox="0 0 ${W} 18" role="img" aria-label="${h(aria)}"><path d="M6 9H234" stroke="currentColor" opacity=".15"/>${o !== null && m !== null ? `<path d="M${o} 9H${m}" stroke="currentColor" stroke-width="2" opacity=".35"/>` : ""}${o !== null ? `<circle class="cd-off" cx="${o}" cy="9" r="5" fill="none" stroke="currentColor" stroke-width="2"/>` : ""}${m !== null ? `<circle class="cd-sim" cx="${m}" cy="9" r="4" fill="currentColor"/>` : ""}</svg>
	<span class="cd-pv">${fmt(r.official, r.unit, lang)} · <b>${fmt(r.simulated, r.unit, lang)}</b></span>
</li>`;
		})
		.join("");
}

function rowTable(rows, lang, s, min) {
	return `<table class="cd-table"><thead><tr><th>${s.name === "Fuente" ? "" : ""}</th><th>${s.official}</th><th>${s.simulated}</th><th>${s.diff}</th><th>${s.tolerance}</th><th>${s.state}</th><th>${s.cases}</th></tr></thead><tbody>${rows
		.map(
			(r) => `<tr data-row="${h(r.id)}"${r.pass === false ? ' class="cd-red"' : ""}><th scope="row">${h(label(r, lang))}${unreliable(r, s, min)}</th><td>${fmt(r.official, r.unit, lang)}</td><td>${fmt(r.simulated, r.unit, lang)}</td><td>${diffText(r, lang)}</td><td>${h(r.tolerance ?? "—")}</td><td>${state(r.pass, s)}</td><td>${cases(r)}</td></tr>`,
		)
		.join("")}</tbody></table>`;
}

// Nota «cómo se calcula» para las definiciones que no son obvias (texto en population.json, inglés y español).
const how = (pop, g, lang, s) => {
	const n = pop.how?.[g];
	return n ? `<p class="cd-how" data-how="${h(g)}"><b>${s.how}:</b> ${h(lang === "es" ? n.es : n.en)}</p>` : "";
};
const block = (id, title, body) => `<div class="cd-block" data-group="${h(id)}"><h3>${h(title)}</h3>${body}</div>`;
// Posición frente a la ENIGH: el valor oficial (literal de medir-10) y, al lado, la cifra recalculada de las tablas.
function tableFigures(rows, lang, s) {
	const rs = rows.filter((r) => Number.isFinite(r.official_from_table));
	if (!rs.length) return "";
	return `<p class="cd-how" data-table-figures>${rs.map((r) => `<span data-row-table="${h(r.id)}">${h(label(r, lang))}: ${s.official} ${fmt(r.official, r.unit, lang)} · ${s.fromTable} <b>${fmt(r.official_from_table, r.unit, lang)}</b></span>`).join("; ")}. ${h(lang === "es" ? rs[0].official_note_es : rs[0].official_note)}</p>`;
}
const by = (rows, g) => rows.filter((r) => r.group === g);

function distance(pop, lang, s) {
	const hist = pop.distance.history, max = Math.max(...hist.map((d) => d.points), 1);
	const bars = hist
		.map((d) => {
			const cur = d.version === pop.rules.version;
			return `<li class="cd-dist${cur ? " cd-current" : ""}" data-version="${h(d.version)}"><span>${h(d.version)}</span><svg viewBox="0 0 200 14" role="img" aria-label="${h(`${d.version}: ${fmt(d.points, "x", lang)}`)}"><rect x="0" y="2" height="10" rx="3" width="${Math.max(2, (200 * d.points) / max).toFixed(1)}" fill="currentColor" opacity="${cur ? 1 : 0.35}"/></svg><b>${fmt(d.points, "x", lang)}</b>${d.inherited_from ? `<small>${s.inherited} ${h(d.inherited_from)}</small>` : ""}</li>`;
		})
		.join("");
	return `<section class="cd-distance" aria-labelledby="cd-dist-h"><h2 id="cd-dist-h">${s.distance}</h2><p class="cd-muted">${s.distanceNote}</p><ol class="cd-dists">${bars}</ol></section>`;
}

function sources(pop, lang, s) {
	const rows = [...pop.sections.who, ...pop.sections.safety];
	return `<table class="cd-table cd-sources"><thead><tr><th>${s.name}</th><th>${s.year}</th><th>${s.read}</th><th>${s.licence}</th><th>${s.checkedAgainst}</th><th>${s.rows}</th></tr></thead><tbody>${pop.sources
		.map(
			(x) => `<tr data-source="${h(x.id)}"><th scope="row">${x.url ? `<a href="${h(x.url)}" rel="noreferrer">${h(x.name)}</a>` : h(x.name)}<span>${h(x.id)}</span></th><td>${h(x.year)}</td><td>${h(x.read ?? "—")}</td><td>${h(x.licence)}</td><td lang="es">${x.checked_against_es.length ? x.checked_against_es.map((l) => `<span>${h(l)}</span>`).join("") : "—"}</td><td>${rows.filter((r) => r.source === x.id).length}</td></tr>`,
		)
		.join("")}</tbody></table>`;
}

function who(pop, lang, s) {
	const R = pop.sections.who, out = [];
	for (const g of ["age", "place", "household", "occupation", "negative", "top1", "home", "position", "sector"]) {
		const rows = by(R, g);
		if (rows.length) out.push(block(g, s.groups[g], `${how(pop, g, lang, s)}<ul class="cd-pairs">${pairs(rows, lang, s)}</ul>${g === "position" ? tableFigures(rows, lang, s) : ""}`));
	}
	const inc = by(R, "income");
	if (inc.length) {
		const places = [...new Set(inc.map((r) => r.id.replace(/^income-|-\d+$/g, "")))];
		out.push(block("income", s.groups.income, `<div class="cd-multi">${places.map((p) => { const rs = inc.filter((r) => r.id.startsWith(`income-${p}-`)); return `<div><h4>${h(label(rs[0], lang).replace(/,.*$/, ""))}</h4><ul class="cd-pairs">${pairs(rs.map((r) => ({ ...r, label: r.label.replace(/^.*, /, ""), label_es: r.label_es.replace(/^.*, /, "") })), lang, s)}</ul></div>`; }).join("")}</div>`));
	}
	for (const g of ["margin", "politics", "minwage"]) {
		const rows = by(R, g);
		if (rows.length) out.push(`<details class="cd-block" data-group="${g}"><summary>${h(s.groups[g])}</summary>${how(pop, g, lang, s)}${rowTable(rows, lang, s, pop.min_cases)}</details>`);
	}
	return `<p class="cd-legend"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="2"/></svg> ${s.legendOfficial} <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4" fill="currentColor"/></svg> ${s.legendSim}</p>${out.join("")}`;
}

function checks(pop, lang, s) {
	return `<table class="cd-table cd-checks"><thead><tr><th>${s.state}</th><th>${s.checks}</th></tr></thead><tbody>${pop.checks
		.map(
			(c) => `<tr data-check="${h(c.id)}" data-check-state="${c.pass ? "pass" : "fail"}"${c.pass ? "" : ' class="cd-red"'}><td>${state(c.pass, s)}</td><th scope="row">${h(checkName(c, lang))}${c.informative ? ` <small>(${s.informative})</small>` : ""}<span class="cd-script">${h(c.script)} · ${h(c.output)}</span>${c.reason ? `<span class="cd-why"><b>${s.why}:</b> ${h(c.reason.text)} <small>(${s.from} ${h(c.reason.from)})</small></span>` : ""}<details><summary>${s.outputEs}</summary><p lang="es">${h(c.detail_es)}</p></details></th></tr>`,
		)
		.join("")}</tbody></table>`;
}

function channels(rows, lang, s) {
	const keys = [...new Set(rows.map((r) => r.id.split("-").at(-1)))], cells = [...new Set(rows.map((r) => r.id.replace(/-[a-z]+$/, "")))];
	return `<div class="cd-scroll"><table class="cd-table cd-channels"><thead><tr><th></th>${keys.map((k) => `<th>${h(k)}</th>`).join("")}</tr></thead><tbody>${cells
		.map((c) => {
			const rs = rows.filter((r) => r.id.startsWith(`${c}-`));
			return `<tr><th scope="row">${h(label(rs[0], lang).replace(/ · [a-z]+$/, ""))}</th>${keys
				.map((k) => {
					const r = rs.find((x) => x.id === `${c}-${k}`);
					return r ? `<td data-row="${h(r.id)}"${r.pass === false ? ' class="cd-red" data-state="fail"' : ""}>${fmt(r.simulated, "x", lang)} <small>[${fmt(r.official, "x", lang)}]</small>${unreliable(r, s, 30)}</td>` : "<td>—</td>";
				})
				.join("")}</tr>`;
		})
		.join("")}</tbody></table></div>`;
}

function safety(pop, lang, s) {
	const R = pop.sections.safety;
	if (!R.length) return `<p class="cd-muted">${s.noLayer}</p>`;
	const out = [];
	for (const g of ["unsafe", "habits", "unsafe-zone", "zone"]) {
		const rows = by(R, g);
		if (rows.length) out.push(block(g, s.groups[g], rowTable(rows, lang, s, pop.min_cases)));
	}
	const ch = by(R, "channels");
	if (ch.length) out.push(block("channels", s.groups.channels, channels(ch, lang, s)));
	const ln = by(R, "links");
	if (ln.length) out.push(block("links", s.groups.links, rowTable(ln, lang, s, pop.min_cases)));
	return out.join("");
}

const valueText = (v) => (v && typeof v === "object" ? (Array.isArray(v) ? v.join(", ") : Object.entries(v).map(([k, x]) => `${k} ${x}`).join(" · ")) : String(v));
function assumptions(pop, lang, s) {
	return `<p class="cd-muted">${s.assumptionsLead}</p><ul class="cd-assume">${pop.assumptions
		.map((a) => `<li data-assumption="${h(a.id)}"><b>${h(lang === "es" ? a.title_es : a.title)}</b><p>${h(lang === "es" ? a.text_es : a.text)}</p><small>${s.param}: <code>${h(a.param)}</code> · ${s.value}: <code>${h(valueText(a.value))}</code></small></li>`)
		.join("")}</ul>`;
}

const options = (list, cur) => list.map(([v, t]) => `<option value="${h(v)}"${v === cur ? " selected" : ""}>${h(t)}</option>`).join("");
export function dataLink({ rules, lang, section } = {}) {
	const q = new URLSearchParams();
	if (rules) q.set("rules", rules);
	if (lang && lang !== "en") q.set("lang", lang);
	const qs = q.toString();
	return `/data${qs ? `?${qs}` : ""}${section ? `#${section}` : ""}`;
}

export function render(pop, { lang = "en", index = null } = {}) {
	const s = strings(lang), packs = index?.packs ?? [{ id: pop.pack.id, country: pop.pack.country, versions: [pop.rules.version] }];
	const versions = packs.find((p) => p.id === pop.pack.id)?.versions ?? [pop.rules.version];
	const sec = (id, title, body) => `<section class="cd-section" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${h(title)}</h2>${body}</section>`;
	return `<div class="cd" lang="${lang}" data-rules="${h(pop.rules.version)}" data-pack="${h(pop.pack.id)}">
<header class="cd-head"><div><h1>${s.title}</h1><p class="cd-muted">${s.lead}</p></div>
<form class="cd-controls">
<label>${s.rules}<select name="rules">${options(versions.map((v) => [v, v]), pop.rules.version)}</select></label>
<label>${s.pack}<select name="pack">${options(packs.map((p) => [p.id, `${p.country} · ${p.id}`]), pop.pack.id)}</select></label>
<label>${s.lang}<select name="lang">${options([["en", "English"], ["es", "Español"]], lang)}</select></label>
</form>
<p class="cd-muted cd-format">${s.format}: <code>${h(pop.pack.format)}</code> · ${s.addCountry} <code>${h(pop.pack.guide)}</code>.</p>
<p class="cd-summary" data-failed="${pop.summary.failed}">${h(s.checksSummary(pop.summary.checks, pop.summary.failed))}${pop.summary.failed ? `: ${pop.checks.filter((c) => !c.pass).map((c) => `<b>${h(checkName(c, lang))}</b>`).join("; ")}` : ""}</p>
</header>
${distance(pop, lang, s)}
${sec("sources", s.sources, sources(pop, lang, s))}
${sec("who", s.who, who(pop, lang, s))}
${sec("checks", s.checks, checks(pop, lang, s))}
${sec("safety", s.safety, safety(pop, lang, s))}
${sec("assumptions", s.assumptions, assumptions(pop, lang, s))}
<footer class="cd-foot"><h2>${s.attribution}</h2><p lang="es">${h(pop.attribution.text.replace(/\*\*/g, ""))}</p><p class="cd-muted">${s.footer}</p></footer>
</div>`;
}

// Lo que T10 incrusta en Start: «quiénes son los Mins», sin el resto de la sala.
export function whoPreview(pop, { lang = "en", groups = ["age", "place", "household"] } = {}) {
	const s = strings(lang), R = pop.sections.who;
	return `<div class="cd cd-preview" lang="${lang}" data-rules="${h(pop.rules.version)}">${groups
		.map((g) => by(R, g))
		.filter((rs) => rs.length)
		.map((rs) => block(rs[0].group, s.groups[rs[0].group], `<ul class="cd-pairs">${pairs(rs, lang, s)}</ul>`))
		.join("")}<p class="cd-muted"><a href="${h(dataLink({ rules: pop.rules.version, lang, section: "who" }))}">${lang === "es" ? "Ver los datos" : "See the data"}</a></p></div>`;
}

const getJSON = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));

// Versión de reglas: ?rules= manda; si no, la de la corrida elegida en la barra (?run=); si no, la del índice.
export async function pickRules(index, { params, run, fetchJSON = getJSON }) {
	const pack = index.packs.find((p) => p.id === (params.get("pack") ?? index.default_pack)) ?? index.packs[0];
	let rules = params.get("rules");
	if (!rules && run) {
		try {
			rules = (await fetchJSON(`/api/runs/${encodeURIComponent(run)}`))?.rules?.version ?? null;
		} catch {
			rules = null;
		}
	}
	return { pack: pack.id, rules: pack.versions.includes(rules) ? rules : index.default_version, fromRun: Boolean(run && !params.get("rules")) };
}

// Contrato del shell (T06, docs/SHELL.md): mount(root, ctx) con ctx = { room, run, lang, t, s, params }.
export async function mount(root, ctx = {}, { fetchJSON = getJSON } = {}) {
	const params = ctx.params ?? new URLSearchParams(globalThis.location?.search ?? "");
	const lang = LANGS.includes(ctx.lang) ? ctx.lang : LANGS.includes(params.get("lang")) ? params.get("lang") : "en";
	root.innerHTML = `<p class="cd-muted">${strings(lang).loading}</p>`;
	try {
		const index = await fetchJSON("/api/country");
		const st = { lang, ...(await pickRules(index, { params, run: ctx.run ?? params.get("run"), fetchJSON })) };
		const draw = async () => {
			const pop = await fetchJSON(`/api/country/${encodeURIComponent(st.pack)}/${encodeURIComponent(st.rules)}`);
			root.innerHTML = render(pop, { lang: st.lang, index });
			root.querySelector(".cd-controls")?.addEventListener("change", (e) => {
				const q = new URLSearchParams(globalThis.location?.search ?? "");
				q.set(e.target.name, e.target.value);
				if (e.target.name === "lang") {
					// El idioma es de toda la página (barra incluida): se recarga con ?lang=.
					if (globalThis.location) globalThis.location.search = q.toString();
					return;
				}
				st[e.target.name] = e.target.value;
				globalThis.history?.replaceState(null, "", `${globalThis.location?.pathname ?? "/data"}?${q}${globalThis.location?.hash ?? ""}`);
				draw();
			});
		};
		await draw();
	} catch {
		root.innerHTML = `<p class="cd-muted">${strings(lang).error}</p>`;
	}
}
