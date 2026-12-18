// T20 · Informe completo imprimible (/report/full?run=<id>). Estructura fija R·A·S·T·R·O para todo
// proyecto; el análisis y las recomendaciones cambian por corrida porque salen de sus tablas y de su
// lectura verificada. Sin scripts dentro del documento: se imprime a PDF tal cual.

const h = (v) =>
	String(v ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
const pct = (x) =>
	typeof x === "number" && Number.isFinite(x)
		? (x * 100).toFixed(1) + "%"
		: "—";
const num = (n) =>
	typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—";
const PALETTE = [
	"#2f6f4e",
	"#b4582a",
	"#8a6d3b",
	"#41618f",
	"#7d4d7a",
	"#4e7a78",
];

// La estructura fija: mismo orden y mismos nombres para todo proyecto.
export const SECTIONS = [
	{
		key: "read",
		letter: "R",
		title: "Read",
		subtitle:
			"What Savant read: your whole project, every answer and the network, in one request.",
	},
	{
		key: "audience",
		letter: "A",
		title: "Audience",
		subtitle:
			"Who reacted, and how many of them could afford it, recommend it or share it.",
	},
	{
		key: "segments",
		letter: "S",
		title: "Segments",
		subtitle: "Every type of person, side by side, and who reacts first.",
	},
	{
		key: "triggers",
		letter: "T",
		title: "Triggers",
		subtitle:
			"What would change each segment's mind: the seven levers, the gaps and the product fixes.",
	},
	{
		key: "reach",
		letter: "R",
		title: "Reach",
		subtitle:
			"Where word of mouth travels in the simulation: channels, rounds and cascades.",
	},
	{
		key: "opportunities",
		letter: "O",
		title: "Opportunities",
		subtitle:
			"What to change next, concrete steps, and the data that is still missing.",
	},
];
export const acrostic = () => SECTIONS.map((s) => s.letter).join("·");

const ES = {
	"Full report": "Informe completo",
	"Print or save as PDF": "Imprimir o guardar como PDF",
	"Back to the Report room": "Volver a la sala del informe",
	"No Savant reading for this run.":
		"No hay lectura de Savant para esta corrida.",
	"Missing data": "Dato que falta",
	"Withheld claims": "Afirmaciones retenidas",
	verified: "verificado",
};
const tr = (lang, s) => (lang === "es" ? (ES[s] ?? s) : s);

function pie(rows) {
	const total = rows.reduce((a, r) => a + (r.value || 0), 0) || 1;
	let angle = -Math.PI / 2;
	const arcs = rows
		.map((r, i) => {
			const a = (r.value / total) * 2 * Math.PI;
			const x1 = 90 + 80 * Math.cos(angle),
				y1 = 90 + 80 * Math.sin(angle);
			angle += a;
			const x2 = 90 + 80 * Math.cos(angle),
				y2 = 90 + 80 * Math.sin(angle);
			const large = a > Math.PI ? 1 : 0;
			const d =
				rows.length === 1
					? "M90 10 A80 80 0 1 1 89.9 10 Z"
					: `M90 90 L${x1.toFixed(2)} ${y1.toFixed(2)} A80 80 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
			return `<path d="${d}" fill="${PALETTE[i % PALETTE.length]}"><title>${h(r.label)}: ${num(r.value)}</title></path>`;
		})
		.join("");
	const legend = rows
		.map(
			(r, i) =>
				`<li><i style="background:${PALETTE[i % PALETTE.length]}"></i>${h(r.label)} <b>${num(r.value)}</b></li>`,
		)
		.join("");
	// width/height explícitos: sin la hoja de estilos el SVG de un viewBox crece a todo el ancho.
	return `<figure class="if-fig"><svg viewBox="0 0 180 180" width="160" height="160" role="img" aria-label="Pie chart">${arcs}</svg><figcaption><ul class="if-legend">${legend}</ul></figcaption></figure>`;
}

function bars(rows) {
	const max = Math.max(...rows.map((r) => Math.abs(r.value) || 0), 0.0001);
	return `<ol class="if-bar-list">${rows.map((r) => `<li><span class="if-blabel">${h(r.label)}</span><span class="if-btrack"><span class="if-bfill" style="width:${((Math.abs(r.value) / max) * 100).toFixed(1)}%"></span></span><b>${pct(r.value)}</b>${r.n !== undefined ? `<small>n=${num(r.n)}</small>` : ""}${r.note ? `<small>${h(r.note)}</small>` : ""}</li>`).join("")}</ol>`;
}

const hist = (rows) =>
	bars(rows.map((r) => ({ label: r.label, value: r.share, n: r.n })));

function claimHTML(c, lang) {
	return `<article class="if-claim" data-claim="${h(c.id)}"><header><span class="if-ctype">${h(c.type)}</span> <span class="if-cid">${h(c.id)}</span> <span class="if-ok">${h(tr(lang, "verified"))}</span></header><p class="if-say">${h(c.say)}</p>${c.facts ? `<p class="if-facts">${h(c.facts)}</p>` : ""}${c.segments.length ? `<p class="if-segs">${c.segments.map(h).join(" · ")}</p>` : ""}${c.minIds.length ? `<p class="if-mins">${c.minIds.map(h).join(" · ")}</p>` : ""}</article>`;
}

function kv(items) {
	return `<dl class="if-kv">${items
		.filter(([, v]) => v !== undefined && v !== null)
		.map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`)
		.join("")}</dl>`;
}

function table(title, head, rows) {
	return `<section class="if-block"><h3>${h(title)}</h3><div class="if-scroll"><table><thead><tr>${head.map((x) => `<th scope="col">${h(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${h(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
}

function missingBox(title, items) {
	return `<section class="if-block if-missingbox"><h3>${h(title)}</h3><ul>${items.map((x) => `<li>${h(x)}</li>`).join("")}</ul></section>`;
}

function claimsBlock(title, list, lang) {
	return list.length
		? `<section class="if-block if-claims"><h3>${h(title)}</h3>${list.map((c) => claimHTML(c, lang)).join("")}</section>`
		: "";
}

export function informeHTML(model, ctx = {}) {
	const lang = ctx.lang === "es" ? "es" : "en";
	const run = model.run ?? {};
	const reading = model.read;
	const claimsOf = (key) => model.claims.filter((c) => c.section === key);
	// Sin lectura: se ofrece generarla (llama a Savant desde la app) en vez de quedarse en "No Savant reading".
	const noReading = () =>
		!model.read.claims
			? `<div class="if-noreading" role="status"><p>${h(tr(lang, "No Savant reading for this run."))} ${lang === "es" ? "Las tablas exactas de abajo sí son completas." : "The exact tables below are still complete."}</p><button type="button" class="if-gen">${lang === "es" ? "Generar la lectura con Savant" : "Generate the Savant reading"}</button> <span class="if-gen-msg" aria-live="polite"></span></div>`
			: "";
	// Resumen ejecutivo de la portada: cifras exactas del run y las recomendaciones verificadas (nunca texto libre).
	const auT = model.audience;
	const at = (id) => auT.totals.find((t) => t.id === id);
	const advice = (model.opportunities?.advice ?? []).slice(0, 3);
	const exec = `<section class="if-exec" aria-labelledby="if-exec-h"><h2 id="if-exec-h">${lang === "es" ? "Resumen ejecutivo" : "Executive summary"}</h2>
<dl class="if-exec-kv">
<div><dt>${lang === "es" ? "Personas" : "People"}</dt><dd>${num(run.size)}</dd></div>
<div><dt>${lang === "es" ? "Adoptarían" : "Would adopt"}</dt><dd>${pct(at("adoption")?.share)}</dd></div>
<div><dt>${lang === "es" ? "Les alcanza" : "Can afford it"}</dt><dd>${pct(at("can_afford")?.share)}</dd></div>
<div><dt>${lang === "es" ? "Recomendarían" : "Would recommend"}</dt><dd>${pct(at("recommend")?.share)}</dd></div>
<div><dt>${lang === "es" ? "Llegaron por un contacto" : "Reached by a contact"}</dt><dd>${pct(at("reached")?.share)}</dd></div>
<div><dt>${lang === "es" ? "Tokens en una petición" : "Tokens in one request"}</dt><dd>${reading?.tokens_in === null || reading?.tokens_in === undefined ? (lang === "es" ? "dato que falta" : "missing data") : num(reading.tokens_in)}</dd></div>
</dl>
<h3>${lang === "es" ? "Las tres recomendaciones principales (verificadas)" : "Top three recommendations (verified)"}</h3>
${
	advice.length
		? `<ol class="if-exec-advice">${advice.map((a) => `<li><b>${h(a.change ?? "")}</b>${a.segments?.length ? " · " + h(a.segments.join(", ")) : ""}<br>${h(a.say)}${a.facts ? `<br><small>${h(a.facts)}</small>` : ""}</li>`).join("")}</ol>`
		: reading?.claims
			? `<p class="if-muted">${lang === "es" ? `La lectura existe, pero ninguna recomendación pasó la comprobación (${reading.verified} de ${reading.claims} afirmaciones verificadas).` : `The reading exists, but no recommendation passed the checker (${reading.verified} of ${reading.claims} claims verified).`}</p><button type="button" class="if-gen" data-again="1">${lang === "es" ? "Reintentar" : "Try again"}</button> <span class="if-gen-msg" aria-live="polite"></span>`
			: `<p class="if-muted">${lang === "es" ? "Aún no hay recomendaciones verificadas." : "No verified recommendations yet."}</p><button type="button" class="if-gen">${lang === "es" ? "Generar la lectura con Savant" : "Generate the Savant reading"}</button> <span class="if-gen-msg" aria-live="polite"></span>`
}
</section>`;
	const head = `<header class="if-head"><p class="if-eyebrow">Rastro · ${lang === "es" ? "informe completo" : "full report"}</p>
<h1>${h(model.proposal?.card?.name ?? run.title ?? run.id ?? "Rastro")}</h1>
<p class="if-run">${h(run.title ?? "")}</p>
<dl class="if-meta"><div><dt>Run</dt><dd>${h(run.id ?? "—")}</dd></div><div><dt>People</dt><dd>${num(run.size)}</dd></div><div><dt>Mode</dt><dd>${h(run.mode ?? "—")}</dd></div><div><dt>Rules</dt><dd>${h(run.rules ?? "—")}</dd></div><div><dt>Seed</dt><dd>${h(run.seed ?? "—")}</dd></div></dl>
<p class="if-synth"><b>${lang === "es" ? "Personas sintéticas. No validado contra personas reales." : "Synthetic people. Not validated against real people."}</b></p>
<p class="if-note">${lang === "es" ? "Todo proyecto recibe la misma estructura (R·A·S·T·R·O); el análisis y las recomendaciones cambian con la corrida." : "Every project gets the same structure (R·A·S·T·R·O); the analysis and the recommendations change with the run."}</p>
<nav class="if-acrostic" aria-label="Sections">${SECTIONS.map((s) => `<a href="#sec-${s.key}"><b>${s.letter}</b> ${h(s.title)}</a>`).join('<span aria-hidden="true">·</span>')}</nav>
<p class="if-reading">${reading ? (lang === "es" ? `Lectura de Savant: ${reading.verified} de ${reading.claims} afirmaciones verificadas, ${reading.withheld} retenidas.` : `Savant reading: ${reading.verified} of ${reading.claims} claims verified, ${reading.withheld} withheld.`) : h(tr(lang, "No Savant reading for this run."))}</p>
${exec}</header>`;

	const rf = model.read;
	const read = `<section class="if-sec" id="sec-read" data-section="read" data-letter="R"><h2><span class="if-letter" aria-hidden="true">R</span> Read</h2><p class="if-q">${h(SECTIONS[0].subtitle)}</p>
${kv([
	[
		"Project",
		model.project_source + " · " + rf.project_files.length + " files",
	],
	[
		"One request",
		rf.tokens_in === null
			? "missing data: no receipt in this run"
			: num(rf.tokens_in) + " input tokens",
	],
	["Finish reason", rf.finish ?? "missing data"],
	["Model", rf.model ?? "missing data"],
	[
		"What it read",
		num(rf.rows) +
			" Mins, their decisions, " +
			num(rf.events) +
			" deliveries (who told whom), the exact aggregates and the project files",
	],
	[
		"Savant reading",
		rf.claims
			? rf.verified +
				" of " +
				rf.claims +
				" claims verified · " +
				model.withheld.length +
				" withheld"
			: "none for this run",
	],
])}
<p class="if-text">Savant reads the whole context in one request. Every number in this report is printed by script from the run tables; the model only writes the sentences next to them, and only sentences that passed the checker are shown.</p>
${table(
	"Project files read",
	["File", "Lines"],
	rf.project_files.map((f) => [f.path, f.lines]),
)}
${table(
	"Exact totals (script)",
	["Measure", "Value", "Mins"],
	model.audience.totals.map((t) => [t.label, pct(t.share), num(t.n)]),
)}
${noReading()}
${model.read.claims > 0 && model.read.verified === 0 ? `<div class="if-noreading"><p>The reading answered ${model.read.claims} claims but none passed the checker; all are withheld (listed below).</p><button type="button" class="if-gen" data-again="1">Try again</button> <span class="if-gen-msg" aria-live="polite"></span></div>` : ""}
${model.withheld.length ? `<details class="if-withheld"><summary>${h(tr(lang, "Withheld claims"))}: ${model.withheld.length}</summary><ul>${model.withheld.map((w) => `<li><b>${h(w.id)}</b> ${h(w.type)} — ${h(w.reasons.join("; "))}</li>`).join("")}</ul></details>` : ""}
</section>`;

	const au = model.audience;
	const audience = `<section class="if-sec" id="sec-audience" data-section="audience" data-letter="A"><h2><span class="if-letter" aria-hidden="true">A</span> Audience</h2><p class="if-q">${h(SECTIONS[1].subtitle)}</p>
${kv(au.totals.map((t) => [t.label, pct(t.share) + " of " + num(t.n)]))}
<section class="if-block"><h3>Reaction of each Min</h3>${pie(au.reactions.map((r) => ({ label: r.label, value: r.n })))}</section>
<section class="if-block"><h3>Intent (adoption) of each Min, in five bands</h3>${hist(au.intent)}</section>
<section class="if-block"><h3>Main objection named by the Mins</h3>${bars(au.gaps.map((g) => ({ label: g.label, value: g.share })))}</section>
${claimsBlock("What Savant found about who reacts", claimsOf("audience"), lang)}
${noReading()}
</section>`;

	const sg = model.segments;
	const dimRow = (r) => [
		r.value +
			(r.en && r.en !== r.value ? " (" + r.en + ")" : "") +
			(r.small ? " · small n" : ""),
		num(r.n),
		pct(r.adoption) +
			(r.ci
				? " (" + r.ci.map((x) => (x * 100).toFixed(1)).join("–") + ")"
				: ""),
		pct(r.afford),
		pct(r.recommend),
		r.main_gap ?? "—",
		r.main_change ?? "—",
		r.noise ? (r.diff > 0 ? "▲" : "▼") : "",
	];
	const dimTable = (d) =>
		table(
			d.label + (d.official ? " · " + d.official : ""),
			[
				"Segment",
				"Mins",
				"Adoption (95% CI)",
				"Can afford",
				"Recommends",
				"Main gap",
				"Main change",
				"vs rest",
			],
			d.rows.map(dimRow),
		);
	const why = sg.first.length
		? `<p class="if-text"><b>Why:</b> ${sg.first.map((s) => h(s.value) + " names “" + h(s.main_gap ?? "—") + "” as its main gap and asks for “" + h(s.main_change ?? "—") + "”; adoption " + pct(s.adoption) + (s.noise ? " (differs from the rest beyond noise)" : " (within noise of the rest)")).join("; ")}.</p>`
		: `<p class="if-text">No segment of at least 30 Mins differs from the rest beyond noise in this run, so no one is named as going first.</p>`;
	const segments = `<section class="if-sec" id="sec-segments" data-section="segments" data-letter="S"><h2><span class="if-letter" aria-hidden="true">S</span> Segments</h2><p class="if-q">${h(SECTIONS[2].subtitle)}</p>
<section class="if-block"><h3>Who reacts first (adoption, segments of at least 30 Mins)</h3>${bars(sg.first.map((s) => ({ label: s.value + " (" + s.dimLabel + ")", value: s.adoption, n: s.n })))}${why}</section>
${sg.dims.map(dimTable).join("")}
${claimsBlock("What Savant found by segment", claimsOf("segments"), lang)}
${noReading()}
</section>`;

	const tg = model.triggers;
	const triggers = `<section class="if-sec" id="sec-triggers" data-section="triggers" data-letter="T"><h2><span class="if-letter" aria-hidden="true">T</span> Triggers</h2><p class="if-q">${h(SECTIONS[3].subtitle)}</p>
<section class="if-block"><h3>The seven levers: share of Mins who ask for each change</h3>${bars(tg.levers.map((l) => ({ label: l.label, value: l.share })))}</section>
${table(
	"The seven levers",
	["Lever", "Share of all Mins", "Segments that ask for it most"],
	tg.levers.map((l) => [
		l.label,
		pct(l.share),
		l.top.join(" · ") || "no segment names it as its main change",
	]),
)}
${table(
	"What stops them (main objection)",
	["Objection", "Share of all Mins"],
	tg.objections.map((g) => [g.label, pct(g.share)]),
)}
${claimsBlock("What would change their mind (Savant, verified)", claimsOf("triggers"), lang)}
${noReading()}
</section>`;

	const rc = model.reach;
	const reach = `<section class="if-sec" id="sec-reach" data-section="reach" data-letter="R"><h2><span class="if-letter" aria-hidden="true">R</span> Reach</h2><p class="if-q">${h(SECTIONS[4].subtitle)}</p>
${kv([
	[
		"Deliveries",
		num(rc.events) + " · " + num(rc.seeds) + " direct (saw the ad)",
	],
	[
		"Adopters",
		num(rc.adopters) +
			" · " +
			num(rc.adopters_network) +
			" reached through a contact (" +
			pct(rc.adopters ? rc.adopters_network / rc.adopters : 0) +
			" of adopters) · " +
			num(rc.adopters_direct) +
			" direct",
	],
	[
		"Cascade length",
		"min " +
			rc.chain_min +
			" · median " +
			rc.chain_median +
			" · max " +
			rc.chain_max +
			" steps",
	],
	[
		"Recommends",
		pct(rc.recommend_share) + " · shares or supports " + pct(rc.share_share),
	],
])}
<section class="if-block"><h3>Deliveries by round (round 0 is the ad itself)</h3>${hist(rc.rounds)}</section>
<section class="if-block"><h3>Channel of each delivery (the layer that carried it)</h3>${bars(rc.layers.map((l) => ({ label: l.label, value: l.share })))}</section>
${table(
	"Longest cascades",
	["Ends at", "Steps from the ad", "Intent"],
	rc.top_cascades.map((c) => [c.min, c.steps, pct(c.end_intent)]),
)}
${claimsBlock("Chains Savant followed (verified)", claimsOf("reach"), lang)}
${missingBox("What groups to look for", ["Missing data: the simulation has no real social network, follower list or account names, so this report names no group or account.", "What is measured: the delivery layers above (household, school, work, health, shops, social group, boss) and the Mins themselves; all Mins are synthetic.", "To extend this section a real project would need its own community list or network export."])}
</section>`;

	const op = model.opportunities;
	const top = op.changes[0];
	const firstSeg = tg.levers[0]?.top[0];
	const opportunities = `<section class="if-sec" id="sec-opportunities" data-section="opportunities" data-letter="O"><h2><span class="if-letter" aria-hidden="true">O</span> Opportunities</h2><p class="if-q">${h(SECTIONS[5].subtitle)}</p>
<section class="if-block"><h3>Concrete recommendations</h3>${op.advice.length ? `<ul class="if-advice">${op.advice.map((a) => `<li><b>${h(a.change ?? "")}</b> for ${h((a.segments ?? []).join(", "))}.<br><span>${h(a.say)}</span></li>`).join("")}</ul>` : reading?.claims ? `<div class="if-noreading"><p>The reading exists, but no recommendation passed the checker (${reading.verified} of ${reading.claims} claims verified). The levers below are the exact numbers.</p><button type="button" class="if-gen" data-again="1">Try again</button> <span class="if-gen-msg" aria-live="polite"></span></div>` : `<div class="if-noreading"><p>${h(tr(lang, "No Savant reading for this run."))} The levers below are the exact numbers.</p><button type="button" class="if-gen">Generate the Savant reading</button> <span class="if-gen-msg" aria-live="polite"></span></div>`}</section>
<section class="if-block"><h3>What the Mins ask for</h3>${bars(op.changes.map((g) => ({ label: g.label, value: g.share })))}</section>
<section class="if-block"><h3>Next steps</h3><ol class="if-steps">
<li>${top ? `Fix “${h(top.label)}” first: ${pct(top.share)} of the Mins ask for it.` : "No change was requested."} ${firstSeg ? `Start with ${h(firstSeg)}.` : ""}</li>
<li>Open the Segments table in the Report room and click a claim to open the person behind it.</li>
<li>Change one thing in the project (message or price) and run again with the same seed; the A/B view shows the two runs side by side.</li>
<li>Add the data listed below before treating any number as a forecast.</li>
</ol></section>
${missingBox(tr(lang, "Missing data"), model.missing)}
${claimsBlock("What Savant advises (verified)", claimsOf("opportunities"), lang)}
</section>`;

	const footer = `<footer class="if-foot"><h2>What is not proven</h2><ul>${model.not_proven.map((x) => `<li>${h(x)}</li>`).join("")}</ul><p class="if-synth">${lang === "es" ? "Personas sintéticas. No validado contra personas reales." : "Synthetic people. Not validated against real people."}</p></footer>`;
	return `<div class="if" lang="${lang === "es" ? "es-MX" : "en"}">${head}${read}${audience}${segments}${triggers}${reach}${opportunities}${footer}</div>`;
}

export function standaloneInformeHTML(model, css, ctx = {}) {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rastro · ${h(model.run?.id ?? "")} · full report</title><style>${css}</style></head><body class="if-standalone">${informeHTML(model, ctx)}</body></html>\n`;
}

async function getJSON(url) {
	const r = await fetch(url);
	if (!r.ok)
		throw new Error(
			(await r.json().catch(() => ({}))).error ?? "HTTP " + r.status,
		);
	return r.json();
}

// El shell carga /views/report.css para la sala Informe, no la hoja de /report/full: sin esta,
// el SVG del pastel y las barras se estiran a todo el ancho de la pantalla (en A4 el papel ya los ajustaba).
function loadCSS() {
	if (typeof document === "undefined") return;
	const href = "/views/informe.css";
	if (document.querySelector(`link[href="${href}"]`)) return;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = href;
	document.head.append(link);
}

export async function mount(root, ctx = {}) {
	loadCSS();
	const lang = ctx.lang === "es" ? "es" : "en";
	let run = ctx.run;
	if (!run) {
		const list = await getJSON("/api/runs").catch(() => ({ runs: [] }));
		run =
			list.runs?.find((r) => r.id === "bolsillo-a-1.1c")?.id ??
			list.runs?.[0]?.id ??
			null;
	}
	if (!run) {
		root.innerHTML = '<p class="if-muted">No run selected.</p>';
		return;
	}
	root.innerHTML = `<p class="if-loading" role="status">${lang === "es" ? "Armando el informe…" : "Building the full report…"}</p>`;
	let model;
	try {
		model = await getJSON(`/api/report/${encodeURIComponent(run)}/full`);
	} catch (e) {
		root.innerHTML = `<p class="if-error" role="alert">${h(String(e.message ?? e))}</p>`;
		return;
	}
	root.innerHTML = `<div class="if-toolbar"><button type="button" class="if-print">${h(tr(lang, "Print or save as PDF"))}</button><a href="/report?run=${encodeURIComponent(run)}">${h(tr(lang, "Back to the Report room"))}</a></div>${informeHTML(model, { ...ctx, lang })}`;
	root
		.querySelector(".if-print")
		?.addEventListener("click", () => window.print());
	// Generar la lectura: POST a la ruta del servidor y luego consultar el informe hasta que exista.
	for (const b of root.querySelectorAll(".if-gen")) {
		// La cuenta de la máquina no se usa en silencio: casilla explícita, apagada por defecto.
		const box = document.createElement("label");
		box.className = "if-machine";
		box.innerHTML = `<input type="checkbox"> ${lang === "es" ? "Usar la cuenta SubQ de esta máquina (sin llave en el paso 4)" : "Use the SubQ account of this machine (no key in step 4)"}`;
		b.after(box);
		b.addEventListener("click", async () => {
			const msg = b.parentElement?.querySelector(".if-gen-msg");
			b.disabled = true;
			if (msg)
				msg.textContent =
					lang === "es"
						? "Preguntando a Savant; puede tardar un minuto…"
						: "Asking Savant; this can take a minute…";
			try {
				const res = await fetch(
					`/api/report/${encodeURIComponent(run)}/read${box.querySelector("input")?.checked ? "?machine=1" : ""}`,
					{ method: "POST" },
				);
				const body = await res.json().catch(() => ({}));
				if (!res.ok) throw new Error(body.error ?? "HTTP " + res.status);
				for (let i = 0; i < 240; i++) {
					await new Promise((ok) => setTimeout(ok, 5000));
					const m = await getJSON(
						`/api/report/${encodeURIComponent(run)}/full`,
					);
					if (m.read.claims > 0) {
						location.reload();
						return;
					}
					if (m.read_job?.status === "failed")
						throw new Error(
							lang === "es"
								? "La lectura falló; se puede reintentar."
								: "The reading failed; you can try again.",
						);
				}
				throw new Error(
					lang === "es"
						? "Sigue corriendo: recarga en un minuto."
						: "Still running: reload in a minute.",
				);
			} catch (e) {
				b.disabled = false;
				b.textContent = lang === "es" ? "Reintentar" : "Try again";
				if (msg) msg.textContent = String(e.message ?? e);
			}
		});
	}
}
