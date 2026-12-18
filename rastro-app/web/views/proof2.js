// T12 · Sala de la prueba Savant (/proof): qué leyó Savant en una petición, qué recibieron los lectores de contexto corto
// y cómo se calificó cada uno. Todo sale de /api/proof (evidence/lc2/proof.json, armado por scripts/proof-pack.mjs).
// Cada número se pinta con num(): lleva data-at con el archivo y campo de donde se copió (la prueba los compara todos).
// Funciones puras (proofHTML, itemHTML) para las pruebas; mount() para el shell (T06). La sala está en inglés.

const h = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const COND = ["L", "S", "R", "M", "R+"];
const COND_NAME = { L: "Long read", S: "Sample", R: "Retrieval", M: "Map-reduce", "R+": "Filter" };
const STATE = { ok: "valid", truncado: "truncated", fallo_llamada: "call failed", no_json: "not JSON", invalido: "invalid", sin_respuesta: "no answer", "no answer": "no answer" };

// Formatos. La prueba de igualdad usa los mismos.
export const FMT = {
	n: (v) => v.toLocaleString("en-US"),
	pct: (v) => `${(v * 100).toFixed(1)}%`,
	err: (v) => v.toFixed(3),
	usd: (v) => `$${v.toFixed(2)}`,
	s: (v) => `${Math.round(v).toLocaleString("en-US")} s`,
	raw: (v) => String(v),
	hash: (v) => String(v).slice(0, 12),
	time: (v) => String(v).replace("T", " ").replace(/\.\d+Z$/, "Z"),
};
const ptr = (node) => node?.at ?? (node?.sum ? `sum:${JSON.stringify(node.sum)}` : node?.count ? `count:${JSON.stringify(node.count)}` : node?.formula ? `formula:${node.formula}` : node?.rebuilt ? "rebuilt" : node?.git ? `git:${node.git}` : "");
export function num(node, f = "n", cls = "") {
	if (!node || node.v === null || node.v === undefined) return `<span class="pv pv-none${cls ? ` ${cls}` : ""}" data-at="${h(ptr(node))}" data-f="none">—</span>`;
	const text = f === "raw" || f === "hash" || f === "time" || typeof node.v === "number" ? FMT[f](node.v) : String(node.v);
	return `<span class="pv${cls ? ` ${cls}` : ""}" data-at="${h(ptr(node))}" data-f="${f}" data-v="${h(JSON.stringify(node.v))}">${h(text)}</span>`;
}
// Texto copiado de un archivo (protocolo, clave): lleva su puntero y es texto de origen (no se traduce ni cuenta como fuga).
const txt = (node, attrs = "") => (node?.v === null || node?.v === undefined ? "—" : `<span class="pt" data-source-text data-at="${h(node.at ?? "")}"${attrs.replace(" data-source-text", "")}>${h(node.v)}</span>`);
const yes = (node, a = "passes", b = "does not pass") => `<span class="pf ${node?.v ? "pf-yes" : "pf-no"}" data-at="${h(node?.at ?? "")}" data-v="${h(JSON.stringify(node?.v ?? null))}">${node?.v ? a : b}</span>`;
const fmtOf = (m) => (m.kind === "error" ? "err" : "pct");
const minLink = (run, id) => `<a class="pr-min" href="/city?run=${encodeURIComponent(run)}&amp;min=${encodeURIComponent(id)}" title="See this Min in the City">${h(id)}</a>`;

// ---- Arriba -------------------------------------------------------------------------------------
function headlineHTML(proof) {
	const hd = proof.headline;
	if (!hd) return "";
	const run = proof.lc2.find((r) => r.id === hd.run) ?? proof.lc2.find((r) => r.tasks.K3);
	const k3 = run?.tasks.K3?.conditions.L;
	const k3i = k3 ? k3.tokens.findIndex((t, i) => t.v && k3.states[i].v === "ok") : -1;
	if (hd.contains === "project")
		return `<p class="pr-headline">Savant read ${num(hd.tokens)} tokens in one request: your project, ${num(hd.rows)} people and who told whom.</p><p class="pr-sub">From the usage field of the ${h(hd.source)}. The LC-2 control below measures the long read against short-context readers on separate requests.</p>`;
	return `<p class="pr-headline">Savant read ${num(hd.tokens)} tokens in one request: ${num(hd.rows)} synthetic people and who told whom.</p>
<p class="pr-sub">From the usage field of the receipt (${h(hd.source)}).${k3i >= 0 ? ` In another single request it read the whole project pack: ${num(k3.tokens[k3i])} tokens.` : ""} The project and the people were not in the same request in this test.</p>`;
}

function verdictHTML(run) {
	const t = run.tier;
	const tier = t.tier.v;
	const valid = t.valid.v;
	const passing = ["K1", "K2", "K3"].filter((k) => run.tasks[k]?.pass.v);
	const failed = ["K1", "K2", "K3"].filter((k) => run.tasks[k] && !run.tasks[k].pass.v);
	const cls = `pr-verdict pr-tier-${h(tier ?? "none")}${valid ? "" : " pr-invalid"}`;
	const what = tier === "C" ? "The long read passed none of the three tasks. This is a null result and we publish it." : tier === "B" ? `The long read passed one of three tasks (${passing.join(", ")}).` : tier === "A" ? `The long read passed ${passing.length} of three tasks (${passing.join(", ")}).` : "Not all tasks were measured.";
	return `<section class="${cls}" aria-labelledby="pr-v-${h(run.id)}">
<h2 id="pr-v-${h(run.id)}">${h(run.protocol)} result: Tier ${num(t.tier, "raw")}${valid ? "" : ' · <span class="pr-notvalid">not valid</span>'}</h2>
<p class="pr-what">${h(what)} ${num(t.passing)} of 3 tasks pass.</p>
${failed.length && tier !== "C" ? `<p class="pr-fails">Did not pass: ${failed.map((k) => `${k} (${txt(run.tasks[k].name)})`).join(", ")}. See "Where L loses" below.</p>` : ""}
${valid ? "" : `<p class="pr-why">Why not valid: ${txt(t.reason)}. ${txt(t.condition)}</p>`}
<p class="pr-allowed">What this tier lets us say: <q>${txt(t.sentence)}</q></p>
<p class="pr-meta">Protocol ${num(run.prereg.protocol, "raw")} · held-out run ${txt(run.data.run, ' data-source-text')} · ${num(run.repeats)} repeats per condition · same model in every condition, only the context changes.</p>
</section>`;
}

// ---- Tira a escala: qué ve cada condición del total ---------------------------------------------
function stripHTML(run, t) {
	const c = run.tasks[t].conditions;
	const all = c.L?.given?.v;
	if (!all) return "";
	const unit = t === "K3" ? "lines of the project" : "rows of the ledger";
	const bars = COND.filter((k) => c[k])
		.map((k) => {
			const x = c[k];
			if (k === "M") {
				const parts = x.parts?.v ?? 0;
				const segs = Array.from({ length: parts }, () => `<i></i>`).join("");
				return `<div class="pr-bar"><span class="pr-bar-k">${k}</span><span class="pr-track pr-track-m" style="--parts:${parts}">${segs}</span><span class="pr-bar-t">all ${num(c.L.given)} ${unit}, cut into ${num(x.parts)} pieces read one at a time; never together</span></div>`;
			}
			const share = Math.min(1, (x.given?.v ?? 0) / all);
			return `<div class="pr-bar"><span class="pr-bar-k">${k}</span><span class="pr-track"><span class="pr-fill" style="width:${(share * 100).toFixed(3)}%"></span></span><span class="pr-bar-t">${num(x.given)} of ${num(c.L.given)} ${unit}</span></div>`;
		})
		.join("");
	return `<figure class="pr-strip"><figcaption>What each reader was given, to scale. Short readers get at most ${num(run.budget)} input tokens.</figcaption>${bars}</figure>`;
}

// ---- Tabla de condiciones -----------------------------------------------------------------------
function better(m, a, b) {
	if (a === null || b === null || a === undefined || b === undefined) return false;
	return m.better === "lower" ? b < a : b > a;
}
function taskHTML(run, t) {
	const T = run.tasks[t];
	if (!T) return "";
	const C = T.conditions;
	const cols = COND.filter((k) => C[k]);
	const head = `<tr><th scope="col">Measure</th>${cols.map((k) => `<th scope="col" class="pr-c pr-c-${k === "R+" ? "rp" : k}"><b>${k}</b><small>${COND_NAME[k]}</small></th>`).join("")}</tr>`;
	const rows = [];
	rows.push(`<tr><th scope="row">Valid answers</th>${cols.map((k) => `<td>${num(C[k].valid)} of ${num(C[k].repeats)}</td>`).join("")}</tr>`);
	for (const m of T.measures) {
		rows.push(
			`<tr data-measure="${m.id}"><th scope="row">${h(m.label)}</th>${cols
				.map((k) => {
					const per = C[k].per_repeat?.[m.id];
					const reps = per ? `<span class="pr-reps" title="Each repeat">${per.map((p) => num(p, fmtOf(m), "pr-rep")).join(" ")}</span>` : "";
					return `<td>${num(C[k].measures[m.id], fmtOf(m), "pr-main")}${reps}</td>`;
				})
				.join("")}</tr>`,
		);
	}
	rows.push(`<tr><th scope="row">Answer per repeat</th>${cols.map((k) => `<td class="pr-states">${C[k].states.map((s) => `<span class="pr-st pr-st-${h(s.v)}" data-at="${h(s.at)}" title="${h(STATE[s.v] ?? s.v)}">${h(STATE[s.v] ?? s.v)}</span>`).join("")}</td>`).join("")}</tr>`);
	// Dónde pierde L: cada medida principal en la que otra condición queda mejor.
	const lost = [];
	for (const m of T.measures) {
		const l = C.L?.measures[m.id]?.v;
		const beat = cols.filter((k) => k !== "L" && better(m, l, C[k].measures[m.id]?.v));
		if (beat.length) lost.push(`<li>${h(m.label)}: ${beat.map((k) => `${k} ${num(C[k].measures[m.id], fmtOf(m))}`).join(", ")} against L ${num(C.L.measures[m.id], fmtOf(m))}.</li>`);
	}
	if (t === "K1" && run.baselines) {
		const l = C.L?.measures.b?.v;
		if (l !== null && l !== undefined && run.baselines.mean.mae.v < l) lost.push(`<li>The overall-mean baseline (no model) has adoption error ${num(run.baselines.mean.mae, "err")}, lower than L ${num(C.L.measures.b, "err")}.</li>`);
	}
	const ci = Object.entries(T.ci)
		.filter(([, x]) => x)
		.map(([name, x]) => {
			const vs = name === "b" ? T.compare.b : name === "a" ? T.compare.a : T.compare.main;
			return `<li>L − ${num(vs, "raw")}${name !== "main" ? ` (${name})` : ""}: ${num(x.diff, "err")}, 95% interval ${num(x.lo, "err")} to ${num(x.hi, "err")} (paired bootstrap over items).</li>`;
		})
		.join("");
	const thr = t === "K1" ? `<li>(a) ${txt(T.threshold.a)}</li><li>(b) ${txt(T.threshold.b)}</li><li>${txt(T.threshold.rule)}</li>` : `<li>${txt(T.threshold.rule)}</li>`;
	const pass = t === "K1" ? `(a) ${yes(T.parts.a, "holds", "does not hold")}, (b) ${yes(T.parts.b, "holds", "does not hold")}: K1 ${yes(T.pass)}.` : `${t} ${yes(T.pass)}.`;
	const given = `<tr><th scope="row">Given</th>${cols
		.map((k) => {
			const x = C[k];
			const unit = t === "K3" ? "lines" : "rows";
			if (k === "M") return x.parts ? `<td>${num(C.L.given)} ${unit} in ${num(x.parts)} pieces</td>` : "<td>all, in short pieces</td>";
			const tk = x.tokens.find((y) => y.v);
			return `<td>${num(x.given)} ${unit}${tk ? `<small>${num(tk)} tokens</small>` : ""}</td>`;
		})
		.join("")}</tr>`;
	return `<section class="pr-task" id="pr-${h(run.id)}-${t}" aria-labelledby="pr-h-${h(run.id)}-${t}">
<h3 id="pr-h-${h(run.id)}-${t}">${t} · ${txt(T.name)}</h3>
${stripHTML(run, t)}
<div class="pr-scroll"><table class="pr-table"><thead>${head}</thead><tbody>${given}${rows.join("")}</tbody></table></div>
<div class="pr-cols">
<div><h4>Pass mark, fixed before the run</h4><ul class="pr-thr">${thr}</ul><p class="pr-pass">${pass}</p></div>
<div><h4>Intervals</h4><ul>${ci}</ul>${lost.length ? `<h4>Where L loses</h4><ul class="pr-lost">${lost.join("")}</ul>` : `<h4>Where L loses</h4><p>No condition scored better than L on these measures.</p>`}</div>
</div>
${costHTML(run, t)}
</section>`;
}

function costHTML(run, t) {
	const C = run.tasks[t].conditions;
	const cols = COND.filter((k) => C[k]?.cost);
	if (!cols.length) return "";
	const r = (label, key, f) => `<tr><th scope="row">${label}</th>${cols.map((k) => `<td>${num(C[k].cost[key], f)}</td>`).join("")}</tr>`;
	return `<details class="pr-cost"><summary>Cost and time per condition (five repeats)</summary>
<div class="pr-scroll"><table class="pr-table pr-small"><thead><tr><th scope="col"></th>${cols.map((k) => `<th scope="col">${k}</th>`).join("")}</tr></thead><tbody>
${r("Calls", "calls")}${r("Calls with a reply", "answered")}${r("Input tokens", "prompt")}${r("of them cached", "cached")}${r("Output tokens", "output")}${r("Seconds waiting (sum)", "seconds", "s")}${r("USD at the list price", "usd", "usd")}
</tbody></table></div>
<p class="pr-note">Sums over the receipts in respuestas.jsonl. USD uses the price after the free promotion (uncached input 0.10, cached 0.01, output 0.50 per million tokens); these calls were made during the promotion.</p></details>`;
}

// ---- Líneas base, controles, nivel, registro previo ----------------------------------------------
function baselinesHTML(run, labels) {
	const b = run.baselines;
	if (!b) return "";
	return `<section class="pr-sec" aria-labelledby="pr-b-${h(run.id)}"><h3 id="pr-b-${h(run.id)}">Baselines that need no model</h3>
<ul><li><b>Overall mean</b> (${txt(b.mean.what)}): predicts ${num(b.mean.value, "err")} for every rare cell; adoption error ${num(b.mean.mae, "err")}.</li>
<li><b>Most common gap</b> (${txt(b.gap.what)}): «${h(labels?.gap?.[b.gap.value.v] ?? b.gap.value.v)}» for every cell; correct in ${num(b.gap.accuracy, "pct")} of cells.</li></ul>
<p class="pr-note">Any accuracy claim must beat both. Averages are a script's job: no reader beat the overall mean on adoption error except the purpose-built filter.</p></section>`;
}

function controlsHTML(run) {
	const { aa, shuffled } = run.controls;
	const aaHTML = aa
		? `<div class="pr-ctl"><h4>${txt(aa.name)}</h4><p>The same ledger twice, as A and B. A perfect reader reports no differences. Rule: ${txt(aa.rule)}</p>
<p>Differences per repeat: ${aa.differences.map((d, i) => `${num(d)} <small>(${h(STATE[aa.states[i].v] ?? aa.states[i].v)})</small>`).join(" · ")}. Valid answers ${num(aa.valid)} of ${num(aa.repeats)}. Total ${num(aa.total)}.</p>
<p>A/A ${yes(aa.pass, "passes", "is not complete: not measured")}. ${txt(aa.validity)}</p></div>`
		: "";
	const shHTML = shuffled
		? `<div class="pr-ctl"><h4>${txt(shuffled.name)}</h4><p>The outcome columns permuted across people. If the grader rewarded guessing, the scores would stay high. Rule: ${txt(shuffled.rule)}</p>
<p>Main gap equal to the original key: ${num(shuffled.gap, "pct")} (chance ${num(shuffled.chance_gap[0], "pct")} to ${num(shuffled.chance_gap[1], "pct")}). Gap-linked citations: ${num(shuffled.linked, "pct")} (chance ${num(shuffled.chance_linked[0], "pct")} to ${num(shuffled.chance_linked[1], "pct")}), ${num(shuffled.permutations)} permutations. Valid answers ${num(shuffled.valid)}.</p>
<p>Shuffled control ${yes(shuffled.pass)}.</p></div>`
		: "";
	return `<section class="pr-sec" aria-labelledby="pr-k-${h(run.id)}"><h3 id="pr-k-${h(run.id)}">Controls</h3><div class="pr-cols">${aaHTML}${shHTML}</div></section>`;
}

function tierHTML(run) {
	const t = run.tier;
	return `<section class="pr-sec" aria-labelledby="pr-t-${h(run.id)}"><h3 id="pr-t-${h(run.id)}">The tier rule</h3>
<p>${txt(t.rule)} ${txt(t.condition)}</p>
<p>This run: Tier ${num(t.tier, "raw")}, valid: ${yes(t.valid, "yes", "no")} (${txt(t.reason)}). The tier combines the K1–K3 tests against S and R without correction for multiple tests.</p>
<p>Allowed sentence: <q>${txt(t.sentence)}</q></p></section>`;
}

function preregHTML(run) {
	const p = run.prereg;
	const changes = p.changes_after_freeze.map((c) => `<li>${txt(c.what)}</li>`).join("");
	return `<section class="pr-sec" aria-labelledby="pr-p-${h(run.id)}"><h3 id="pr-p-${h(run.id)}">Pre-registration</h3>
<dl class="pr-dl">
<dt>Protocol</dt><dd>${num(p.protocol, "raw")} · sha256 ${num(p.protocol_sha256, "hash")}…</dd>
<dt>Frozen in commit</dt><dd><code>${num(p.commit, "raw")}</code> at ${num(p.commit_time, "raw")}</dd>
<dt>Key sha256 (before any call)</dt><dd>${num(p.key_sha256, "hash")}…</dd>
<dt>First confirm call</dt><dd>${num(p.first_call, "time")}</dd>
${p.controls_written ? `<dt>Controls graded</dt><dd>${num(p.controls_written, "time")} (before the task results)</dd>` : ""}
<dt>Last call</dt><dd>${num(p.last_call, "time")}</dd>
<dt>New calls</dt><dd>${num(p.long_calls)} long, ${num(p.short_calls)} short</dd>
<dt>Inputs</dt><dd>${p.inputs.map((i) => `${h(i.file)} ${num(i.sha256, "hash")}…`).join(" · ")}</dd>
</dl>
${changes ? `<h4>Changes after the freeze</h4><ul>${changes}</ul>` : ""}
<p class="pr-note">Re-run the grading offline: <code>npm run proof:check</code> (and <code>npm run lc2:check</code>). See docs/SAVANT-PROOF.md.</p></section>`;
}

// ---- Abrir un ítem ------------------------------------------------------------------------------
const rowLine = (run, id) => (run.rows[id] ? `<code class="pr-row" data-source-text>${h(run.rows[id])}</code>` : `<code class="pr-row pr-row-none">${h(id)} · not in the run</code>`);
function rowsBlock(run, ids, label) {
	const list = [...new Set(ids)].filter(Boolean);
	if (!list.length) return "";
	return `<details class="pr-rows"><summary>${label}</summary><p class="pr-hdr"><code>${h(run.header.join("|"))}</code></p>${list.map((id) => rowLine(run, id)).join("")}</details>`;
}
export function itemHTML(run, t, i, labels) {
	const gapName = (g) => labels?.gap?.[g] ?? g;
	if (t === "K1") {
		const it = run.items.K1[i];
		const ans = COND.filter((k) => it.answers[k])
			.map(
				(k) =>
					`<tr><th scope="row">${k}</th>${it.answers[k]
						.map((a) => {
							if (a.state !== "ok") return `<td class="pr-st-${h(a.state)}">${h(STATE[a.state] ?? a.state)}</td>`;
							const v = new Set(a.valid);
							const mem = a.members.length ? a.members.map((m) => `<span class="${v.has(m) ? "pr-ok" : "pr-bad"}" title="${v.has(m) ? "in the cell" : a.invented.includes(m) ? "invented id" : "not in the cell"}">${h(m)}</span>`).join(" ") : "<em>no members</em>";
							return `<td><div>${mem}</div><small>adoption ${a.adoption ? num(a.adoption, "err") : "—"} · gap ${h(gapName(a.gap) ?? "—")}${a.scores.cite2 ? " · ≥ two valid" : ""}</small></td>`;
						})
						.join("")}</tr>`,
			)
			.join("");
		const reps = it.answers.L.map((a) => `<th scope="col">repeat ${a.rep}</th>`).join("");
		const cited = COND.flatMap((k) => (it.answers[k] ?? []).flatMap((a) => a.members));
		return `<div class="pr-item-body"><p><b>Key</b> (computed by script): ${num(it.n)} Mins in the cell; adoption ${num(it.adoption, "err")}; main gap ${it.gap.map((g) => `«${h(gapName(g))}»`).join(" or ")}.</p>
<p class="pr-gaps">${Object.entries(it.gaps).map(([g, n]) => `${h(gapName(g))} ${num(n)}`).join(" · ")}</p>
<div class="pr-scroll"><table class="pr-table pr-small"><thead><tr><th scope="col"></th>${reps}</tr></thead><tbody>${ans}</tbody></table></div>
<p class="pr-legend"><span class="pr-ok">green</span> = belongs to the cell · <span class="pr-bad">red</span> = does not (or invented).</p>
${rowsBlock(run, it.members.slice(0, 12), "Rows of the cell (first twelve members)")}${rowsBlock(run, cited.filter((m) => !it.members.includes(m)), "Rows of cited Mins that are not in the cell")}
${run.bundle ? `<p>See a member in the City: ${it.members.slice(0, 3).map((m) => minLink(run.bundle, m)).join(" · ")}</p>` : ""}</div>`;
	}
	if (t === "K2") {
		const it = run.items.K2[i];
		const ans = COND.filter((k) => it.answers[k])
			.map((k) => `<tr><th scope="row">${k}</th>${it.answers[k].map((a) => (a.state !== "ok" ? `<td class="pr-st-${h(a.state)}">${h(STATE[a.state] ?? a.state)}</td>` : `<td class="${a.exact ? "pr-ok" : "pr-bad"}">${a.path.length ? a.path.map(h).join(" → ") : "<em>no path</em>"}${a.exact ? " ✓" : a.suffix ? " (real suffix)" : ""}</td>`)).join("")}</tr>`)
			.join("");
		const reps = it.answers.L.map((a) => `<th scope="col">repeat ${a.rep}</th>`).join("");
		return `<div class="pr-item-body"><p><b>Key</b>: ${it.path.v.map((m) => (run.bundle ? minLink(run.bundle, m) : h(m))).join(" → ")} (saw the ad → … → target).</p>
<div class="pr-scroll"><table class="pr-table pr-small"><thead><tr><th scope="col"></th>${reps}</tr></thead><tbody>${ans}</tbody></table></div>
${rowsBlock(run, it.path.v, "Rows on the true path")}</div>`;
	}
	const it = run.items.K3[i];
	const ans = COND.filter((k) => it.answers[k])
		.map((k) => `<tr><th scope="row">${k}</th>${it.answers[k].map((a) => (a.state !== "ok" ? `<td class="pr-st-${h(a.state)}">${h(STATE[a.state] ?? a.state)}</td>` : a.found ? `<td class="pr-ok">found<small data-source-text>${h(a.pair.a.file)}: «${h(a.pair.a.quote)}» / ${h(a.pair.b.file)}: «${h(a.pair.b.quote)}»</small></td>` : `<td class="pr-bad">missed</td>`)).join("")}</tr>`)
		.join("");
	const reps = it.answers.L.map((a) => `<th scope="col">repeat ${a.rep}</th>`).join("");
	return `<div class="pr-item-body"><p><b>Planted seam</b> (${txt(it.topic)}):</p>
<blockquote data-source-text>${h(it.a.file)} line ${num(it.a.line)}: «${h(it.a.text)}»</blockquote><blockquote data-source-text>${h(it.b.file)} line ${num(it.b.line)}: «${h(it.b.text)}»</blockquote>
<div class="pr-scroll"><table class="pr-table pr-small"><thead><tr><th scope="col"></th>${reps}</tr></thead><tbody>${ans}</tbody></table></div></div>`;
}

function summaryOf(run, t, i, labels) {
	if (t === "K1") {
		const it = run.items.K1[i];
		const lOk = it.answers.L.filter((a) => a.scores.cite2).length;
		return `<b>${h(it.id)}</b> <span data-source-text>${h(it.text.v)}</span> <small>n ${num(it.n)} · L cited two valid members in ${lOk} of ${it.answers.L.length}</small>`;
	}
	if (t === "K2") {
		const it = run.items.K2[i];
		return `<b>${h(it.id)}</b> <small>path of ${it.path.v.length} Mins · L exact in ${it.answers.L.filter((a) => a.exact).length} of ${it.answers.L.length}</small>`;
	}
	const it = run.items.K3[i];
	return `<b>${h(it.id)}</b> ${txt(it.topic)} <small>${h(it.a.file)} vs ${h(it.b.file)} · L found it in ${it.answers.L.filter((a) => a.found).length} of ${it.answers.L.length}</small>`;
}
function itemsHTML(run, labels, expand) {
	const block = (t, title) =>
		run.items[t]?.length
			? `<div class="pr-items-col"><h4>${title}</h4>${run.items[t]
					.map((_, i) => `<details class="pr-item" data-run="${h(run.id)}" data-task="${t}" data-i="${i}"${expand ? " open" : ""}><summary>${summaryOf(run, t, i, labels)}</summary>${expand ? itemHTML(run, t, i, labels) : ""}</details>`)
					.join("")}</div>`
			: "";
	return `<section class="pr-sec pr-open" aria-labelledby="pr-o-${h(run.id)}"><h3 id="pr-o-${h(run.id)}">Open any item</h3>
<p>Each item shows its key, every condition's answer in every repeat, and the rows or lines behind it.</p>
<div class="pr-items">${block("K1", "Rare cells (K1)")}${block("K2", "Chains (K2)")}${block("K3", "Seams (K3)")}</div></section>`;
}

// «Mira cómo encuentra uno»: la primera celda rara donde L citó miembros válidos; al lado, lo que dio R en la misma celda.
function walkHTML(run, labels) {
	const it = run.items.K1?.find((x) => x.answers.L.some((a) => a.state === "ok" && a.valid.length >= 2));
	if (!it) return "";
	const a = it.answers.L.find((x) => x.state === "ok" && x.valid.length >= 2);
	const r = (it.answers.R ?? []).find((x) => x.rep === a.rep);
	const m = a.valid[0];
	return `<section class="pr-sec pr-walk" aria-labelledby="pr-w-${h(run.id)}"><h3 id="pr-w-${h(run.id)}">Watch it find one</h3>
<ol><li>The key: cell <b>${h(it.id)}</b>, <span data-source-text>${h(it.text.v)}</span>: ${num(it.n)} of ${num(run.data.rows)} Mins.</li>
<li>L, repeat ${a.rep}, named ${a.members.map((x) => `<span class="${a.valid.includes(x) ? "pr-ok" : "pr-bad"}">${h(x)}</span>`).join(" ")}. R in the same repeat: ${r ? (r.state !== "ok" ? h(STATE[r.state]) : r.members.length ? r.members.map((x) => `<span class="${r.valid.includes(x) ? "pr-ok" : "pr-bad"}">${h(x)}</span>`).join(" ") : "no members") : "—"}.</li>
<li>${rowLine(run, m)} ${run.bundle ? minLink(run.bundle, m) + " in the City" : ""}</li></ol>
<p class="pr-note">One item, picked by a fixed rule (the first cell where L cited two valid members). Open the others below, including the ones L missed.</p></section>`;
}

function limitsHTML(run) {
	return `<section class="pr-sec" aria-labelledby="pr-l-${h(run.id)}"><h3 id="pr-l-${h(run.id)}">What this does not show</h3>
<ul>${run.not_tested.map((x) => `<li>${txt(x)}</li>`).join("")}
<li>The message already seen (the pilot) was used only to debug the format; none of its numbers is a result.</li></ul>
<h4>Must be said next to these results</h4><ul>${run.must_say.map((x) => `<li><b>${h(x.id)}</b> ${txt(x.text)}</li>`).join("")}</ul></section>`;
}

function scaleHTML(scale) {
	if (!scale) return "";
	const rows = scale.builds
		.map(
			(b) =>
				`<tr><td>${num(b.n)}${b.prototype.v ? " <small>prototype fix</small>" : ""}</td><td>${b.complete.v ? "built" : `failed at <span data-source-text>${h(b.failure_stage?.v ?? "")}</span>`}</td><td>${num(b.seconds, "s")}</td><td>${num(b.memory)} MB</td><td>${num(b.bytes)}</td></tr>`,
		)
		.join("");
	const sizes = scale.sizes.map((s) => `<tr><td>${num(s.n)}</td><td>${num(s.tokens)}</td><td>${yes(s.fits, "fits", "does not fit")}</td></tr>`).join("");
	return `<section class="pr-sec" id="pr-scale" aria-labelledby="pr-s"><h2 id="pr-s">Scale</h2>
<p class="pr-claim"><b>We do not claim 1,000,000.</b> The contest claims 10,000 synthetic people, fully verified. Below is what the no-network build measured.</p>
<div class="pr-scroll"><table class="pr-table pr-small"><thead><tr><th scope="col">Mins</th><th scope="col">Build</th><th scope="col">Time</th><th scope="col">Peak memory</th><th scope="col">Bytes on disk</th></tr></thead><tbody>${rows}</tbody></table></div>
<p>Ledger rows cost ${num(scale.tokens_per_row, "raw")} tokens each (measured); one request holds about ${num(scale.rows_per_request)} rows.</p>
<div class="pr-scroll"><table class="pr-table pr-small"><thead><tr><th scope="col">Mins</th><th scope="col">Ledger tokens</th><th scope="col">One request</th></tr></thead><tbody>${sizes}</tbody></table></div>
<p class="pr-note">Details: ${h(scale.docs)}.</p></section>`;
}

function reportCheckHTML(checks) {
	if (!checks?.length) return "";
	return `<section class="pr-sec" aria-labelledby="pr-rc"><h2 id="pr-rc">Sector reads checked by script</h2><ul>${checks
		.map(
			(c) =>
				`<li><a href="/report?run=${encodeURIComponent(c.run)}">${h(c.run)}</a>: one request, ${num(c.input_tokens)} input tokens (${num(c.rows)} rows plus the project files and the diffusion), ${num(c.output_tokens)} output tokens, finish ${num(c.finish, "raw")}, ${num(c.seconds, "s")}. ${c.check_file ? `report:check ${num(c.verified)} of ${num(c.claims)} claims verified, ${num(c.withheld)} withheld <small>(${h(c.check_file)})</small>.` : "Not checked yet."}</li>`,
		)
		.join("")}</ul><p class="pr-note">The Report room re-checks the reading against the files shipped in the run; if a claim quotes a project file the run does not ship, it is withheld there.</p></section>`;
}

function runHTML(run, labels, expand) {
	return `<article class="pr-run" data-run="${h(run.id)}" data-tier="${h(run.tier.tier.v ?? "")}">
${verdictHTML(run)}
<section class="pr-sec" aria-labelledby="pr-c-${h(run.id)}"><h2 id="pr-c-${h(run.id)}">The conditions side by side</h2>
<p>${txt(run.question)}</p>
<ul class="pr-conds">${COND.map((k) => `<li><b>${k} · ${COND_NAME[k]}</b>: ${txt(run.conditions_text[k])}</li>`).join("")}</ul>
${["K1", "K2", "K3"].map((t) => taskHTML(run, t)).join("")}</section>
${baselinesHTML(run, labels)}
${controlsHTML(run)}
${tierHTML(run)}
${preregHTML(run)}
${walkHTML(run, labels)}
${itemsHTML(run, labels, expand)}
${limitsHTML(run)}
</article>`;
}

// Subtítulo de la sala y de la barra: qué prueba y que incluye lo que no pasó (lector de T10).
export const SUBTITLE = "Does reading everything in one request find what short-context readers miss? Scored against keys fixed in advance; every result is shown, including the ones that did not pass.";
function pendingHTML(list) {
	if (!list?.length) return "";
	return `<section class="pr-pending" aria-label="Pending versions"><ul>${list
		.map((p) => `<li><b>${h(p.protocol?.v ?? p.protocol ?? "")} · pending</b>: ${h(p.state)}. It will be shown next to the earlier version, never instead of it.${p.rule ? ` <small>${txt(p.rule)}</small>` : ""}</li>`)
		.join("")}</ul></section>`;
}

export function proofHTML(proof, ctx = {}) {
	const expand = !!ctx.expand;
	const nimbo = `<section class="pr-sec pr-nimbo" aria-labelledby="pr-n"><h2 id="pr-n">Built-in example</h2><p><a href="${h(proof.nimbo?.href ?? "/story?savant")}">${h(proof.nimbo?.label ?? "Nimbo case")}</a>: the first long-context tests on the Nimbo case, with their own receipts.</p></section>`;
	const pending = pendingHTML(proof.lc2_pending);
	const head = `<h1>Savant proof</h1><p class="pr-subtitle">${h(SUBTITLE)}</p>`;
	const foot = `<p class="pr-foot">Synthetic people. Not validated against real people. Every number on this page is copied from a saved file; hover a number to see which.</p>`;
	if (!proof.lc2?.length)
		return `<div class="pr-room">${head}<section class="pr-verdict pr-missing"><h2>LC-2 has not run yet</h2><p>The long-context control has no graded results in this copy. When it runs, this room shows the conditions side by side, the controls and the tier.</p></section>${pending}${scaleHTML(proof.scale)}${nimbo}${foot}</div>`;
	const versions = proof.lc2.length > 1 ? `<nav class="pr-versions" aria-label="Protocol versions">Versions, the valid result first and both kept: ${proof.lc2.map((r) => `<a href="#pr-v-${h(r.id)}">${num(r.prereg.protocol, "raw")}</a>`).join(" · ")}</nav>` : "";
	// El resultado válido primero; la corrida no válida se queda visible debajo, nunca se esconde.
	const runs = [...proof.lc2].sort((a, b) => Number(b.tier.valid.v) - Number(a.tier.valid.v));
	return `<div class="pr-room">${head}
${headlineHTML(proof)}
${versions}${pending}
${runs.map((r) => runHTML(r, proof.labels, expand)).join("")}
${reportCheckHTML(proof.report_check)}
${scaleHTML(proof.scale)}
${nimbo}
${foot}</div>`;
}

// Lectura Savant de una corrida (readings/sector-read.json) o, si no tiene, el ejemplo incluido.
const ES = {
	"Built-in example": "Ejemplo incluido",
	"This run has no reading": "Esta corrida no tiene lectura",
	"The proof below is the included example, not the proof of this run.": "La prueba de abajo es el ejemplo incluido, no la de esta corrida.",
};
const translator = (lang) => (lang === "es" ? (text) => ES[text] ?? text : (text) => text);
export function runOf(value) {
	return /^[a-z0-9][a-z0-9.-]{0,63}$/.test(String(value ?? "")) ? String(value) : null;
}
async function readingOf(run) {
	const res = await fetch(
		`/api/runs/${encodeURIComponent(run)}/readings/sector-read`,
	).catch(() => null);
	if (!res?.ok) return null;
	const data = await res.json().catch(() => null);
	return data && Array.isArray(data.claims) ? data : null;
}
export function readingHTML(reading, run) {
	const claims = Array.isArray(reading?.claims) ? reading.claims : [];
	return `<div class="pr-room"><h1>Savant proof</h1>
<section class="pr-sec pr-reading" aria-labelledby="pr-reading-h">
<h2 id="pr-reading-h">Savant reading of this run</h2>
<p class="pr-subtitle">Run ${h(run)}${reading?.run && reading.run !== run ? ` (the file says ${h(reading.run)})` : ""} · ${claims.length} claims, each checked against the exact numbers of the run.</p>
<ol class="pr-claims">${claims
		.map(
			(c) =>
				`<li><b>${h(c.id)}</b> ${h(c.say)}${c.segment ? ` <a href="/report?run=${encodeURIComponent(run)}&amp;segment=${encodeURIComponent(c.segment)}">${h(c.segment)}</a>` : ""} <small>${h(c.metric)}${c.relative ? ` · ${h(c.relative)}` : ""}${c.type ? ` · ${h(c.type)}` : ""}</small></li>`,
		)
		.join("")}</ol>
</section>
<p class="pr-foot"><a href="/report?run=${encodeURIComponent(run)}">Open the sector report of this run</a> · Synthetic people. Not validated against real people.</p></div>`;
}
export function noReadingHTML(run, T = (text) => text) {
	return `<p class="pr-note" data-no-reading><b class="pr-tag">${T("Built-in example")}</b> ${T("This run has no reading")}: ${h(run)}. ${T("The proof below is the included example, not the proof of this run.")}</p>`;
}
export async function mount(root, ctx) {
	// Explica el nombre de la sala en la barra: title solo en esta sala (la barra es de T06).
	document.querySelector('.sh-room[data-room="proof"]')?.setAttribute("title", SUBTITLE);
	const T = translator(ctx?.lang);
	const run = runOf(ctx?.run);
	const reading = run ? await readingOf(run) : null;
	if (reading) {
		root.innerHTML = readingHTML(reading, run);
		return;
	}
	const res = await fetch("/api/proof");
	if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
	const proof = await res.json();
	root.innerHTML = (run ? noReadingHTML(run, T) : "") + proofHTML(proof, ctx);
	root.addEventListener("toggle", (e) => {
		const d = e.target;
		if (!d.classList?.contains("pr-item") || !d.open || d.dataset.filled) return;
		const run = proof.lc2.find((r) => r.id === d.dataset.run);
		d.insertAdjacentHTML("beforeend", itemHTML(run, d.dataset.task, Number(d.dataset.i), proof.labels));
		d.dataset.filled = "1";
	}, true);
	// Abrir un ítem desde la URL: /proof?item=K1:C03
	const want = ctx.params?.get("item");
	if (want) {
		const [t, id] = want.split(":");
		const run = proof.lc2.find((r) => r.items[t]?.some((x) => x.id === id));
		const i = run?.items[t]?.findIndex((x) => x.id === id) ?? -1;
		const d = i >= 0 ? root.querySelector(`.pr-item[data-task="${t}"][data-i="${i}"]`) : null;
		if (d) {
			d.open = true;
			d.scrollIntoView({ block: "center" });
		}
	}
}