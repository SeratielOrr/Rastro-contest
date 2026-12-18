// T13 · Simulate panel: the part of /start that T10 embeds. Mode, size, estimate, start, progress, resume, cancel.
// Pure helpers (estimateLine, progressLine, healthRows, panelHTML) are tested in tests/jobs-web.mjs.
//   import { mountSimulate } from "/views/simulate-panel.js";
//   mountSimulate(el, { proposal: { project: "<id>" } | { example: "bolsillo" }, replay: "bolsillo-a-1.1c", onDone(job) {} });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");

export const MODES = [
	{ id: "replay", label: "Replay", help: "A bundled run. No key, no model, no cost." },
	{ id: "formula", label: "Formula only", help: "No model: intention from rules only. No gaps or changes." },
	{ id: "quick", label: "Quick · 300 Mins", help: "A sample stratified by place and income. A few minutes." },
	{ id: "full", label: "Full · 10,000 Mins", help: "Every Min. About an hour at the measured rate, less if answers are cached." },
];
const STAGE = { world: "Building the world", fichas: "Writing the profiles", calls: "Asking the decider", decisions: "Decisions", diffusion: "Who told whom", exact: "Exact numbers", health: "Health checks", bundle: "Packing the run", "sector-read": "Sector read", done: "Done" };
const STATE = { estimating: "Estimating", running: "Running", done: "Done", failed: "Failed", cancelled: "Cancelled", stopped_cap: "Stopped at the call cap", interrupted: "Interrupted (server stopped)" };

export function estimateLine(e) {
	if (!e) return "";
	if (e.mode === "replay") return "Replay: a bundled run, no model, no calls.";
	if (e.mode === "formula") return `${e.mode_label}. ${fmt(e.mins)} Mins, no calls.`;
	const c = e.calls;
	// Si la estimación falló (p. ej. falta el archivo de datos), se muestra el mensaje, no «NaN% hit rate».
	if (!c || c.to_make === undefined || e.hit_rate === undefined) return e.mode_label;
	const cost =
		e.cost?.usd == null
			? e.cost?.usd_if_savant_input_price != null
				? `cost unknown (about USD ${e.cost.usd_if_savant_input_price} if Snap cost Savant's input price)`
				: "cost unknown"
			: `about USD ${e.cost.usd}`;
	return `${e.mode_label}. ${fmt(c.to_make)} new model calls (${fmt(c.cached)} already cached, ${Math.round(e.hit_rate * 100)}% hit rate; ${fmt(c.health)} are health checks). About ${fmt(e.minutes_estimate)} min; ${cost}.`;
}
export function progressLine(j) {
	if (!j) return "";
	const st = STATE[j.state] ?? j.state;
	const stage = j.stage ? ` · ${STAGE[j.stage] ?? j.stage}` : "";
	const calls = j.calls?.total || j.calls?.cap ? ` · calls ${fmt(j.calls.done)} of ${fmt(j.calls.total)}${j.calls.cap !== null && j.calls.cap !== undefined ? ` (cap ${fmt(j.calls.cap)})` : ""}` : "";
	const time = ` · ${fmt(j.elapsed_s)} s elapsed${j.state === "running" && j.estimate_s ? `, about ${fmt(Math.ceil(j.estimate_s / 60))} min left` : ""}`;
	return `${st}${stage}${calls}${time}`;
}
export function healthRows(h) {
	if (!h) return [];
	const name = { repeatable: "Repeatable from the cache", price_never_lowers: "A 10% lower price never lowers intention (each Min)", price_mean_not_lower: "A 10% lower price does not lower mean intention (new)", money_lock: "Money lock holds", invalid_answers: "Invalid model answers" };
	return Object.entries(h).map(([k, v]) => ({ key: k, name: name[k] ?? k, status: v.status, detail: v.detail ?? "" }));
}
export function panelHTML({ mode = "quick", size = 300, estimate = null, job = null, cap = null } = {}) {
	const running = job && (job.state === "running" || job.state === "estimating");
	// Sin llave (la estimación ya falló con su motivo), Quick y Full no se pueden lanzar.
	const blocked = estimate?.blocked && (mode === "quick" || mode === "full");
	const canResume = job && ["stopped_cap", "interrupted", "cancelled", "failed"].includes(job.state);
	const modes = MODES.map((m) => `<label class="sim-mode"><input type="radio" name="sim-mode" value="${m.id}"${m.id === mode ? " checked" : ""}${running ? " disabled" : ""}> <b>${esc(m.label)}</b> <span>${esc(m.help)}</span></label>`).join("");
	const sizeInput = mode === "quick" || mode === "full" ? `<label>Mins <input id="sim-size" type="number" min="1" max="10000" value="${esc(size)}"${running ? " disabled" : ""}></label> <label>Call cap <input id="sim-cap" type="number" min="0" value="${esc(cap ?? estimate?.calls?.to_make ?? "")}"${running ? " disabled" : ""}></label>` : "";
	const health = healthRows(job?.health).map((r) => `<li class="sim-h sim-h-${esc(r.status)}"><b>${esc(r.status === "pass" ? "✓" : r.status === "fail" ? "✗" : "–")} ${esc(r.name)}</b> <span>${esc(r.detail)}</span></li>`).join("");
	return `<section class="sim" aria-label="Simulate">
<h2>Simulate</h2>
<fieldset class="sim-modes"><legend>Mode</legend>${modes}</fieldset>
<div class="sim-size">${sizeInput}</div>
<p class="sim-est" role="status">${esc(estimateLine(estimate))}</p>
<div class="sim-actions">
<button id="sim-start" type="button"${running || blocked ? " disabled" : ""}>Run</button>
<button id="sim-cancel" type="button"${running ? "" : " hidden"}>Cancel</button>
<button id="sim-resume" type="button"${canResume ? "" : " hidden"}>Resume from the cache</button>
</div>
${job ? `<p class="sim-progress" role="status" aria-live="polite">${esc(progressLine(job))}</p>` : ""}
${job?.calls?.total ? `<progress max="${esc(job.calls.total)}" value="${esc(job.calls.done)}"></progress>` : ""}
${job?.error ? `<p class="sim-error" role="alert">${esc(job.error)}</p>` : ""}
${health ? `<ul class="sim-health">${health}</ul>` : ""}
${(job?.notes ?? []).map((n) => `<p class="sim-note-health">${esc(n)}</p>`).join("")}
${job?.report_url ? `<p><a class="sim-report" href="${esc(job.report_url)}">Read the sector report</a></p>` : ""}
<p class="sim-note">You can close this tab: the run continues and resumes from the cache after a restart. Synthetic people; nothing here is validated against real people.</p>
</section>`;
}

async function api(path, body) {
	const r = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
	const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
	if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
	return j;
}

// Para /start (T10): mount(host, { proposal: <project id>, mode, n, onProgress(job), onDone(runId, ms) }).
// Una corrida con el decisor de prueba (sin red) arranca sola; con un modelo real, la persona pulsa Run.
// Si ya hay un trabajo para el mismo proyecto, modo y tamaño, se muestra ese (no se vuelve a correr).
export function mount(root, o = {}) {
	const proposal = typeof o.proposal === "string" ? { project: o.proposal } : (o.proposal ?? (o.project ? { project: o.project } : undefined));
	return mountSimulate(root, {
		...o,
		proposal,
		size: o.n ?? o.size,
		autoStartTest: true,
		onProgress: (job) => o.onProgress?.(job),
		onDone: (job) => o.onDone?.(job.bundle, (job.elapsed_s ?? 0) * 1000),
	});
}
// The body sent to /api/jobs and /api/jobs/estimate. Every non-replay mode carries the chosen size:
// formula used to omit it and the server fell back to 10,000 Mins whatever the panel showed.
export function jobRequest({ mode, size, cap = null, proposal, replay, decider, reader } = {}) {
	const r = { mode, proposal: proposal ?? { example: "bolsillo" } };
	if (mode === "replay") r.replay = replay ?? "bolsillo-a-1.1c";
	else {
		r.size = size;
		if ((mode === "quick" || mode === "full") && cap !== null) r.cap = cap;
	}
	if (decider) r.decider = decider;
	if (reader) r.reader = reader;
	return r;
}
const sameJob = (j, req) => j && j.mode === req.mode && (j.size ?? null) === (req.size ?? null) && (!req.proposal?.project || j.proposal?.source === `project ${req.proposal.project}`);
export function mountSimulate(root, opts = {}) {
	const s = { mode: opts.mode ?? (opts.proposal ? "quick" : "replay"), size: opts.size ?? (opts.mode === "full" ? 10000 : 300), estimate: null, job: null, cap: null, timer: null };
	const request = () => jobRequest({ mode: s.mode, size: s.size, cap: s.cap, proposal: opts.proposal, replay: opts.replay, decider: opts.decider, reader: opts.reader });
	const draw = () => {
		root.innerHTML = panelHTML(s);
		for (const r of root.querySelectorAll("input[name=sim-mode]")) r.addEventListener("change", () => { s.mode = r.value; s.size = s.mode === "full" ? 10000 : 300; s.cap = null; estimate(); });
		root.querySelector("#sim-size")?.addEventListener("change", (e) => { s.size = Number(e.target.value); s.cap = null; estimate(); });
		root.querySelector("#sim-cap")?.addEventListener("change", (e) => { s.cap = e.target.value === "" ? null : Number(e.target.value); });
		root.querySelector("#sim-start").addEventListener("click", start);
		root.querySelector("#sim-cancel").addEventListener("click", async () => { s.job = await api(`/api/jobs/${s.job.id}/cancel`, {}); poll(); });
		root.querySelector("#sim-resume").addEventListener("click", async () => {
			try { s.job = await api(`/api/jobs/${s.job.id}/resume`, s.cap !== null ? { cap: s.cap } : {}); poll(); } catch (e) { s.job = { ...s.job, error: e.message }; draw(); }
		});
	};
	async function estimate() {
		s.estimate = null; draw();
		try { s.estimate = await api("/api/jobs/estimate", request()); } catch (e) { s.estimate = { mode: s.mode, mode_label: e.message, calls: {}, blocked: true }; }
		draw();
		if (opts.autoStartTest && s.estimate?.test_decider && !s.job) await start();
	}
	async function start() {
		try { s.job = await api("/api/jobs", request()); poll(); } catch (e) { s.job = { state: "failed", error: e.message, calls: {} }; opts.onProgress?.(s.job); draw(); }
	}
	function poll() {
		clearTimeout(s.timer);
		draw();
		if (!s.job?.id) return;
		s.timer = setTimeout(async () => {
			try { s.job = await api(`/api/jobs/${s.job.id}`); } catch {}
			opts.onProgress?.(s.job);
			if (s.job.state === "running" || s.job.state === "estimating") poll();
			else { draw(); if (s.job.state === "done") opts.onDone?.(s.job); }
		}, 1000);
	}
	// A job that is already running (another tab, or resumed after a restart) is shown first.
	api("/api/jobs")
		.then((l) => {
			const req = request();
			const mine = [l.current, ...(l.history ?? [])].find((j) => sameJob(j, req));
			if (l.current && (!opts.proposal || sameJob(l.current, req))) { s.job = l.current; s.mode = l.current.mode; poll(); }
			else if (mine) { s.job = mine; draw(); }
			else estimate();
		})
		.catch(() => estimate());
	draw();
	return { stop: () => clearTimeout(s.timer) };
}