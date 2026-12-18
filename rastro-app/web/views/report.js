// T08 · Sala del informe (/report). Números exactos por script; lectura de Savant solo con las afirmaciones que
// pasaron report:check. Cada cita abre la ficha del Min y «verla en la Ciudad»; cada cita del proyecto abre la línea.
// Funciones puras (reportHTML, compareHTML) para la prueba y para el HTML autónomo; mount() para el shell (T06).

const h = (v) =>
	String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (x) => (typeof x === "number" && Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : "—");
const pp = (x) => (typeof x === "number" && Number.isFinite(x) ? `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(1)} pts` : "—");
const ci = (c) => (Array.isArray(c) && c.every(Number.isFinite) ? `${(c[0] * 100).toFixed(1)}–${(c[1] * 100).toFixed(1)}` : "");
const num = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");
const TABLE_METRICS = ["adoption", "can_afford", "critique", "reached_by_network"];

const ES = {
	"Sector report": "Informe por sector",
	"What to change": "Qué cambiar",
	"Rare cases": "Casos raros",
	"How it travelled": "Cómo viajó",
	"Other verified findings": "Otros hallazgos verificados",
	"Exact numbers by type of person": "Números exactos por tipo de persona",
	"No reading for this run": "No hay lectura para esta corrida",
	"Withheld claims": "Afirmaciones retenidas",
	"Why should I believe this?": "¿Por qué creerlo?",
	"See in the City": "Ver en la Ciudad",
	"Open the Min card": "Abrir la ficha del Min",
	"What is not proven": "Lo que no está probado",
	"Synthetic people. Not validated against real people.": "Personas sintéticas. No validado contra personas reales.",
	Because: "Porque",
	Segment: "Segmento",
	Mins: "Mins",
	"Main gap": "Hueco principal",
	"Main change": "Cambio que más pide",
	"Export as one HTML file": "Exportar como un archivo HTML",
	"Included example": "Ejemplo incluido",
	"The gap and change list is the included example, not a read of this run": "La lista de huecos y cambios es el ejemplo incluido, no una lectura de esta corrida",
	"Full report (print to PDF)": "Informe completo (imprimir a PDF)",
	"Overall adoption": "Adopción general",
	repeatable: "repetible",
	"price never lowers": "el precio nunca baja",
	"money lock": "el dinero bloquea",
	pass: "pasa",
	"small n": "n pequeña",
	"Fewer than 30 Mins": "Menos de 30 Mins",
	"Values are age-weighted shares computed by script from every row. Small grey numbers are the bootstrap 95% interval. ▲▼ marks a difference from the rest of the population that passes the noise test. Rows with fewer than 30 Mins are marked “small n”.": "Los valores son proporciones ponderadas por edad, calculadas por script a partir de todas las filas. Los números grises pequeños son el intervalo bootstrap del 95%. ▲▼ marca una diferencia con el resto de la población que pasa la prueba de ruido. Las filas con menos de 30 Mins se marcan «n pequeña».",
};
const tr = (lang, s) => (lang === "es" ? (ES[s] ?? s) : s);

function labelOf(room, kind, id) {
	return room.labels?.[kind]?.[id] ?? id;
}
function segInfo(room) {
	const map = new Map();
	for (const t of room.tables) for (const r of t.rows) map.set(r.id, { ...r, dim: t.dim, dimLabel: t.label, official: t.official });
	return map;
}
function segName(seg, id) {
	const s = seg.get(id);
	if (!s) return h(id);
	return `<span class="rp-seg" title="${h(s.dimLabel)}"><span class="rp-seg-off" lang="es">${h(s.value)}</span>${s.en && s.en !== s.value ? ` <span class="rp-seg-en">(${h(s.en)})</span>` : ""}</span>`;
}
function minLink(ctx, id) {
	const run = encodeURIComponent(ctx.run);
	return `<a class="rp-min" href="/api/runs/${run}/min/${encodeURIComponent(id)}" data-min="${h(id)}">${h(id)}</a> <a class="rp-city" href="/city?run=${run}&amp;min=${encodeURIComponent(id)}" title="See in the City">↗</a>`;
}
function quoteLink(ctx, q) {
	return `<a class="rp-quote" href="/project?run=${encodeURIComponent(ctx.run)}&amp;file=${encodeURIComponent(q.file)}&amp;line=${q.line}" data-file="${h(q.file)}" data-line="${q.line}"><q lang="es">${h(q.text)}</q> <span class="rp-at">${h(q.file)}:${q.line}</span></a>`;
}

// Línea de valores exactos que el script pone junto a cada afirmación (nunca los escribe el modelo).
function facts(room, seg, c) {
	const e = c.evidence ?? {};
	const m = (k) => room.labels.metrics[k] ?? k;
	switch (c.type) {
		case "level":
			return `${m(c.metric)} ${pct(e.value)} (95% CI ${ci(e.ci)}), ${pp(e.diff_vs_rest)} vs the rest; n = ${num(e.n)}`;
		case "compare":
			return `${m(c.metric)}: ${pct(e.value_a)} vs ${pct(e.value_b)}, difference ${pp(e.diff)} (95% CI ${ci(e.ci)}), Holm p ${e.p_holm}`;
		case "gap":
			return `${pct(e.share)} of ${num(e.n)} Mins name “${h(labelOf(room, "gap", c.objection))}”`;
		case "change":
			return `${pct(e.share)} of ${num(e.n)} Mins ask for “${h(labelOf(room, "change", c.change))}”`;
		case "rare":
			return `${num(e.n)} Mins in this cell; ${pct(e.share)} name “${h(labelOf(room, "gap", c.objection))}”`;
		case "link":
			return Object.entries(e.shares ?? {})
				.map(([s, v]) => `${pct(v)} in ${h(seg.get(s)?.en ?? seg.get(s)?.value ?? s)}`)
				.join(" · ");
		case "chain":
			return `${(c.min_ids ?? []).length} people, links: ${(e.layers ?? []).map((l) => h(labelOf(room, "layer", l))).join(" → ")}`;
		case "advice":
			return (e.segments ?? []).map((s) => `${pct(s.change_share)} ask for it in ${h(seg.get(s.id)?.en ?? seg.get(s.id)?.value ?? s.id)}`).join(" · ");
		default:
			return "";
	}
}

function drawer(ctx, c) {
	const rows = c.evidence?.rows ?? [];
	if (!rows.length) return "";
	const body = rows
		.map((r) => `<tr><td>${minLink(ctx, r.min_id)}</td><td lang="es">${h(r.sector ?? "—")}</td><td>${h(r.income_quintile)}</td><td>${h(r.place)}</td><td>${h(r.gap)}</td><td>${h(r.change)}</td><td>${pct(r.intent)}</td></tr>`)
		.join("");
	return `<details class="rp-why"><summary>${tr(ctx.lang, "Why should I believe this?")}</summary><table class="rp-rows"><thead><tr><th>Min</th><th>Sector</th><th>Income</th><th>Place</th><th>Gap</th><th>Change</th><th>Intent</th></tr></thead><tbody>${body}</tbody></table></details>`;
}

function claimCard(room, ctx, seg, c) {
	const segs = [c.segment, c.a, c.b, ...(c.segments ?? [])].filter(Boolean);
	const mins = c.min_ids?.length ? `<p class="rp-cites">${c.min_ids.map((m) => minLink(ctx, m)).join(c.type === "chain" ? " → " : " · ")}</p>` : "";
	const quote = c.quote ? `<p class="rp-cites">${quoteLink(ctx, c.quote)}</p>` : "";
	const because = c.because?.length ? `<p class="rp-because">${tr(ctx.lang, "Because")}: ${c.because.map((b) => `<a href="#claim-${h(b)}">${h(b)}</a>`).join(", ")}</p>` : "";
	return `<article class="rp-claim rp-${h(c.type)}" id="claim-${h(c.id)}" data-claim="${h(c.id)}">
<header><span class="rp-type">${h(c.type)}</span> <span class="rp-id">${h(c.id)}</span> <span class="rp-ok" title="Passed report:check">verified</span></header>
<p class="rp-say">${h(c.say)}</p>
<p class="rp-facts">${facts(room, seg, c)}</p>
${segs.length ? `<p class="rp-segs">${segs.map((s) => segName(seg, s)).join(" · ")}</p>` : ""}${quote}${mins}${because}${drawer(ctx, c)}
</article>`;
}

function table(room, ctx, t) {
	const head = TABLE_METRICS.map((k) => `<th scope="col">${h(room.labels.metrics[k])}</th>`).join("");
	const rows = t.rows
		.map((r) => {
			const cells = TABLE_METRICS.map((k) => {
				const m = r.metrics[k];
				const mark = m.noise_passed ? ` <span class="rp-sig" title="Differs from the rest beyond noise: bootstrap 95% interval excludes 0 and Holm-corrected permutation p &lt; 0.05">${m.diff > 0 ? "▲" : "▼"}</span>` : "";
				return `<td data-metric="${k}"><span class="rp-v">${pct(m.value)}</span>${mark}<span class="rp-ci">${ci(m.ci)}</span></td>`;
			}).join("");
			return `<tr data-seg="${h(r.id)}"${r.small ? ' class="rp-small"' : ""}><th scope="row"><a href="/city?run=${encodeURIComponent(ctx.run)}&amp;segment=${encodeURIComponent(`${t.dim}:${r.value}`)}">${segName(new Map([[r.id, { ...r, dimLabel: t.label }]]), r.id)}</a>${r.small ? ` <span class="rp-smalln" title="${h(tr(ctx.lang, "Fewer than 30 Mins"))}">${tr(ctx.lang, "small n")}</span>` : ""}</th><td>${num(r.n)}</td>${cells}<td>${h(labelOf(room, "gap", r.main_gap))}</td><td>${h(labelOf(room, "change", r.main_change))}</td></tr>`;
		})
		.join("");
	return `<section class="rp-table" data-dim="${h(t.dim)}"><h3>${h(t.label)}${t.official ? ` <span class="rp-official">${h(t.official)}</span>` : ""}</h3>
<div class="rp-scroll"><table><thead><tr><th scope="col">${tr(ctx.lang, "Segment")}</th><th scope="col">${tr(ctx.lang, "Mins")}</th>${head}<th scope="col">${tr(ctx.lang, "Main gap")}</th><th scope="col">${tr(ctx.lang, "Main change")}</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

export function reportHTML(room, ctx) {
	const L = ctx.lang;
	const seg = segInfo(room);
	const R = room.reading;
	const shown = R?.claims_shown ?? [];
	const of = (types) => shown.filter((c) => types.includes(c.type));
	const health = Object.entries(room.health ?? {})
		.map(([k, v]) => `<li class="rp-h-${h(v.status)}">${h(tr(L, k.replaceAll("_", " ")))}: ${h(tr(L, v.status))}</li>`)
		.join("");
	const sec = (title, list, cls) =>
		list.length ? `<section class="rp-sec ${cls}"><h2>${tr(L, title)}</h2>${list.map((c) => claimCard(room, ctx, seg, c)).join("")}</section>` : "";
	const card = room.proposal?.card ?? {};
	const msg = room.proposal?.messages?.[0]?.text;
	const header = `<header class="rp-head">
<h1>${tr(L, "Sector report")} · ${h(card.name ?? room.run.title)}</h1>
${msg ? `<p class="rp-msg"><q lang="es">${h(msg)}</q>${room.proposal?.fixture ? ` <span class="rp-fixture" title="${h(tr(L, "The gap and change list is the included example, not a read of this run"))}">${tr(L, "Included example")}</span>` : ""}</p>` : ""}
<dl class="rp-meta"><div><dt>Run</dt><dd>${h(room.run.id)}</dd></div><div><dt>Size</dt><dd>${num(room.run.size)} Mins</dd></div><div><dt>Mode</dt><dd>${h(room.run.mode)}</dd></div>
<div><dt>${tr(L, "Overall adoption")}</dt><dd>${pct(room.total.adoption)}</dd></div>
<div><dt>Reading</dt><dd class="rp-verified">${h(room.reading_note)}</dd></div>
${R ? `<div><dt>Tokens read in one request</dt><dd>${R.tokens_in === null ? "—" : num(R.tokens_in)}</dd></div>` : ""}</dl>
${health ? `<ul class="rp-health" aria-label="Health checks">${health}</ul>` : ""}
</header>`;
	const reading = R
		? sec("What to change", of(["advice"]), "rp-advice") +
			sec("Other verified findings", of(["level", "compare", "gap", "change", "link"]), "rp-findings") +
			sec("Rare cases", of(["rare"]), "rp-rare") +
			sec("How it travelled", of(["chain"]), "rp-chains") +
			(R.withheld.length
				? `<details class="rp-withheld"><summary>${tr(L, "Withheld claims")}: ${R.withheld.length}</summary><ul>${R.withheld.map((w) => `<li><b>${h(w.id)}</b> ${h(w.type)} — ${h(w.reasons.join("; "))}</li>`).join("")}</ul></details>`
				: "")
		: `<p class="rp-noreading" role="status">${tr(L, "No reading for this run")}.</p>`;
	const tables = `<section class="rp-sec rp-exact"><h2>${tr(L, "Exact numbers by type of person")}</h2>
<p class="rp-legend">${tr(L, "Values are age-weighted shares computed by script from every row. Small grey numbers are the bootstrap 95% interval. ▲▼ marks a difference from the rest of the population that passes the noise test. Rows with fewer than 30 Mins are marked “small n”.")}</p>
${room.tables.map((t) => table(room, ctx, t)).join("")}</section>`;
	const footer = `<footer class="rp-foot" role="contentinfo"><p><strong>${tr(L, "Synthetic people. Not validated against real people.")}</strong> <a href="#not-proven">${tr(L, "What is not proven")}</a></p>
<section id="not-proven"><h2>${tr(L, "What is not proven")}</h2><ul>${room.not_proven.map((x) => `<li>${h(x)}</li>`).join("")}</ul></section></footer>`;
	return `<div class="rp">${header}${reading}${tables}${footer}</div>`;
}

// A/B: dos corridas del mismo mundo, mismos segmentos; diferencia de adopción con los dos intervalos.
export function compareHTML(a, b, ctx) {
	const rows = [];
	for (const ta of a.tables) {
		const tb = b.tables.find((t) => t.dim === ta.dim);
		if (!tb) continue;
		for (const ra of ta.rows) {
			const rb = tb.rows.find((r) => r.value === ra.value);
			if (!rb) continue;
			const ma = ra.metrics.adoption;
			const mb = rb.metrics.adoption;
			const apart = ma.ci && mb.ci && (ma.ci[0] > mb.ci[1] || mb.ci[0] > ma.ci[1]);
			rows.push(`<tr data-seg="${h(ra.id)}"><th scope="row">${h(ta.label)}: <span lang="es">${h(ra.value)}</span>${ra.en ? ` (${h(ra.en)})` : ""}</th><td>${num(ra.n)}</td><td>${pct(ma.value)} <span class="rp-ci">${ci(ma.ci)}</span></td><td>${pct(mb.value)} <span class="rp-ci">${ci(mb.ci)}</span></td><td>${pp(mb.value - ma.value)}${apart ? ' <span class="rp-sig" title="The two 95% intervals do not overlap">●</span>' : ""}</td></tr>`);
		}
	}
	return `<section class="rp-sec rp-ab"><h2>A/B · ${h(a.run.id)} vs ${h(b.run.id)}</h2><p class="rp-legend">Adoption by segment in two runs of the same world. ● marks segments whose two intervals do not overlap.</p>
<div class="rp-scroll"><table><thead><tr><th scope="col">Segment</th><th scope="col">Mins</th><th scope="col">${h(a.run.id)}</th><th scope="col">${h(b.run.id)}</th><th scope="col">B − A</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>
<p class="rp-foot-note">${tr(ctx.lang, "Synthetic people. Not validated against real people.")}</p></section>`;
}

// Un archivo HTML que se puede mandar a un colega: estilos y datos dentro, sin scripts ni red.
export function standaloneHTML(room, css, ctx) {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rastro · ${h(room.run.id)} · sector report</title><style>${css}</style></head><body>${reportHTML(room, { ...ctx, run: room.run.id })}</body></html>\n`;
}

// Default run: the contest run on rules 1.1c. The 1.1 and 1.0 runs stay in the bar's run selector.
const DEFAULT_RUN = "bolsillo-a-1.1c";

async function getJSON(url) {
	const r = await fetch(url);
	if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
	return r.json();
}

export async function mount(root, ctx) {
	// /report/full es la vista imprimible del mismo informe: se delega en su propia vista.
	if (typeof location !== "undefined" && location.pathname === "/report/full") {
		const { mount: mountFull } = await import("./informe.js");
		return mountFull(root, ctx);
	}
	let run = ctx.run;
	if (!run) {
		const list = await getJSON("/api/runs").catch(() => ({ runs: [] }));
		run = list.runs?.find((r) => r.id === DEFAULT_RUN)?.id ?? list.runs?.[0]?.id ?? null;
	}
	if (!run) {
		root.innerHTML = `<p class="rp-noreading">No runs yet.</p>`;
		return;
	}
	const c = { ...ctx, run };
	const room = await getJSON(`/api/report/${encodeURIComponent(run)}`);
	const other = ctx.params?.get("b");
	let ab = "";
	if (other && other !== run) ab = compareHTML(room, await getJSON(`/api/report/${encodeURIComponent(other)}`), c);
	root.innerHTML = `${reportHTML(room, c)}${ab}<p class="rp-export"><a class="rp-full-btn" href="/report/full?run=${encodeURIComponent(run)}">${tr(c.lang, "Full report (print to PDF)")}</a> <button type="button" class="rp-export-btn">${tr(c.lang, "Export as one HTML file")}</button></p>`;
	root.querySelector(".rp-export-btn")?.addEventListener("click", async () => {
		const css = await fetch("/views/report.css").then((r) => (r.ok ? r.text() : ""));
		const blob = new Blob([standaloneHTML(room, css, c)], { type: "text/html" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `rastro-${room.run.id}-report.html`;
		a.click();
		URL.revokeObjectURL(a.href);
	});
}