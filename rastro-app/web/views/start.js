// Sala /start (T10): el recorrido para alguien nuevo, en seis pasos y tres modos (PLAN §3).
// Incrusta los paneles de T07 (whoPreview), T09 (modelPanel) y T13 (simulate-panel) sin copiarlos.
// El estado vive en runs/user/<id>/start.json cuando el servidor tiene /api/start; si no, en localStorage.
// Las funciones puras (STEPS, costLine, problem, resumeStep, …) se prueban en tests/start.mjs.

export const STEPS = [
	{ id: "project", title: "Drop your project" },
	{ id: "check", title: "Check what Savant understood" },
	{ id: "people", title: "Choose your people" },
	{ id: "model", title: "Connect your model" },
	{ id: "simulate", title: "Simulate" },
	{ id: "report", title: "Read the report" },
];

export const MODES = {
	replay: { label: "See an example", size: 10000, run: "bolsillo-a-1.1c", blurb: "Replay of a finished run (Bolsillo, a savings app). No key, no calls. The report opens in under a minute." },
	quick: { label: "Try your own idea, quick", size: 300, blurb: "Your idea, 300 synthetic people. A few minutes and about 600 model calls." },
	full: { label: "Run the full city", size: 10000, blurb: "Your project, 10,000 synthetic people. About an hour and about 20,000 model calls." },
};
// Contest rules are 1.1c: the example replays the 1.1c run. 1.1 and 1.0 stay in the run selector.
export const EXAMPLE_RUN = "bolsillo-a-1.1c";
// Snap decide dos veces por Min (reacción con la ficha P4 e intención con la P3), más una lectura del sector.
export const CALLS_PER_MIN = 2;
// Ritmo medido de Snap (mins/1.0/BITACORA.md, tanda 7: ~580 llamadas por minuto).
export const DEFAULT_CALLS_PER_MINUTE = 580;
const TIMING_KEY = "rastro.start.timing";
const STATE_KEY = "rastro.start";

// ---- Texto ------------------------------------------------------------------
// La sala se escribe en inglés; el español sale de ES cuando ?lang=es (docs/SHELL.md).
const ES = {
	Start: "Inicio",
	"Drop your project": "Deja tu proyecto",
	"Check what Savant understood": "Revisa lo que entendió Savant",
	"Choose your people": "Elige a tu gente",
	"Connect your model": "Conecta tu modelo",
	Simulate: "Simula",
	"Read the report": "Lee el informe",
	"See an example": "Ver un ejemplo",
	"Try your own idea, quick": "Prueba tu idea, rápido",
	"Run the full city": "Corre la ciudad completa",
	"Step {n} of {m}": "Paso {n} de {m}",
	Steps: "Pasos",
	Back: "Atrás",
	Next: "Siguiente",
	"Start again": "Empezar de nuevo",
	"Rastro tells you how a society of synthetic people would react to your product, and why.": "Rastro te dice cómo reaccionaría a tu producto una sociedad de personas sintéticas, y por qué.",
	"Give it your project. It builds a sector report: who would try it, who would not, what stops them and what to change.": "Dale tu proyecto. Arma un informe por sector: quién lo probaría, quién no, qué lo frena y qué cambiar.",
	"These are synthetic people calibrated to public statistics, not real people. This is not a forecast.": "Son personas sintéticas calibradas con estadística pública, no personas reales. Esto no es un pronóstico.",
	"What is not proven": "Lo que no está probado",
	"Choose how to start": "Elige cómo empezar",
	"Model calls use the key you add in step 4. Without a key, the example is free.": "Las llamadas a modelos usan la llave que pongas en el paso 4. Sin llave, el ejemplo es gratis.",
	"Accepted: one sentence and a price, pasted text, or files / a folder / a zip.": "Se acepta: una frase y un precio, texto pegado, o archivos / una carpeta / un zip.",
	"Step 4 adds your key (optional): with it Rastro reads your project and simulates; without it, fill the card by hand and replay the example.": "El paso 4 pone tu llave (opcional): con ella Rastro lee tu proyecto y simula; sin ella, llena la ficha a mano y repite el ejemplo.",
	"One sentence and a price": "Una frase y un precio",
	"What is your idea, in one sentence?": "¿Cuál es tu idea, en una frase?",
	Price: "Precio",
	"Continue with this": "Seguir con esto",
	"Or the whole project": "O el proyecto completo",
	"Paste text": "Pega texto",
	"Files or a zip": "Archivos o un zip",
	"A folder": "Una carpeta",
	Load: "Cargar",
	"Loading is local: no model calls, nothing leaves this computer.": "Cargar es local: no hay llamadas a modelos y nada sale de esta computadora.",
	"Example project": "Proyecto de ejemplo",
	"Bolsillo, a savings app at 149 MXN. Recorded read and finished run included.": "Bolsillo, una app de ahorro de 149 MXN. Incluye la lectura grabada y la corrida terminada.",
	"Loading…": "Cargando…",
	"Reading…": "Leyendo…",
	"{f} files read, {k} skipped.": "{f} archivos leídos, {k} omitidos.",
	Skipped: "Omitidos",
	"Read it with the model": "Leerlo con el modelo",
	"Fill it by hand (no model)": "Llenarlo a mano (sin modelo)",
	"Replay the recorded read": "Repetir la lectura grabada",
	"Read it sampled: the reader sees only part of the project and the report says so.": "Leerlo por muestra: el lector ve solo una parte del proyecto y el informe lo dice.",
	Name: "Nombre",
	Promise: "Promesa",
	Message: "Mensaje",
	"What it asks of the person": "Lo que le pide a la persona",
	"Contradictions found": "Contradicciones encontradas",
	"Reasons people may say no": "Razones por las que la gente puede decir que no",
	"Edit everything in the Project room": "Edita todo en la sala Proyecto",
	"Recorded example: the reading Savant made of Bolsillo.": "Ejemplo grabado: la lectura que hizo Savant de Bolsillo.",
	"Where the people live": "Dónde vive la gente",
	"As the country": "Como el país",
	"My own mix": "Mi propia mezcla",
	"Roles at home": "Papeles en el hogar",
	"Neutral: who cares for the home is drawn without reading sex.": "Neutral: quién cuida la casa se sortea sin leer el sexo.",
	"How many people": "Cuántas personas",
	"Quick · 300": "Rápido · 300",
	"Full · 10,000": "Completo · 10,000",
	"Who the people are, next to the country": "Quiénes son, junto al país",
	"{p} of {c} calibration checks pass.": "Pasan {p} de {c} pruebas de calibración.",
	"See every check": "Ver cada prueba",
	"Shares must add up to 100. Now: {n}.": "Las partes deben sumar 100. Ahora: {n}.",
	"Replay needs no model and no key.": "Repetir no necesita modelo ni llave.",
	"Your key stays in this server's memory for this session. It is never written to disk or sent anywhere except the endpoint you set.": "Tu llave queda en la memoria de este servidor durante la sesión. Nunca se escribe en disco ni se manda a otro lado que no sea el endpoint que pongas.",
	"Replay the example run": "Repetir la corrida de ejemplo",
	"Run the simulation": "Correr la simulación",
	"Report ready.": "Informe listo.",
	"Open the report": "Abrir el informe",
	"Example run, not your project.": "Corrida de ejemplo, no tu proyecto.",
	"Change the message and run again": "Cambia el mensaje y vuelve a correr",
	"Try your own idea": "Prueba tu idea",
	"Stopped at step {n}. You can resume where you left off.": "Te quedaste en el paso {n}. Puedes seguir donde ibas.",
	Resume: "Seguir",
	"Saved.": "Guardado.",
};
export function tr(lang, en, vars) {
	const s = lang === "es" ? (ES[en] ?? en) : en;
	return vars ? s.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all)) : s;
}
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => Number(n).toLocaleString("en-US");

// ---- Funciones puras ----------------------------------------------------------

// Minutos legibles: "under a minute", "about 4 minutes", "about 1 hour 10 minutes".
export function duration(ms) {
	const min = ms / 60000;
	if (min < 1) return "under a minute";
	if (min < 60) return `about ${Math.round(min)} minute${Math.round(min) === 1 ? "" : "s"}`;
	const h = Math.floor(min / 60);
	const m = Math.round(min - h * 60);
	return `about ${h} hour${h === 1 ? "" : "s"}${m ? ` ${m} minutes` : ""}`;
}

// Línea de costo antes de cada acción que gasta tiempo o dinero (brief T10 §2).
// action: "load" | "read" | "simulate" | "replay" | "test"
export function costLine({ action, mode = "quick", tokens = 0, size, hasKey = false, model = "the model", measured = {} } = {}) {
	if (action === "load") return { time: "a few seconds", calls: 0, cost: "free", nokey: "works without a key", text: "A few seconds · 0 model calls · free · works without a key. Nothing leaves this computer." };
	if (action === "replay")
		return { time: "under a minute", calls: 0, cost: "free", nokey: "works without a key", text: "Under a minute · 0 model calls · free · works without a key: it replays a finished run." };
	if (action === "test")
		return { time: "a few seconds", calls: 1, cost: "about nothing", nokey: "needs a key", text: "A few seconds · 1 tiny call (lists the endpoint's models) · costs about nothing · needs a key." };
	if (action === "read") {
		const time = measured.read ? `${duration(measured.read)} (measured on this computer)` : "1 to 3 minutes";
		const t = Math.max(1, Math.round(tokens));
		const text = `${time[0].toUpperCase()}${time.slice(1)} · 1 call to ${model} with about ${fmt(t)} input tokens · cost: your provider's price for about ${fmt(t)} tokens · ${hasKey ? "uses your key" : "without a key: fill the form by hand or replay the example"}.`;
		return { time, calls: 1, cost: `about ${fmt(t)} input tokens`, nokey: hasKey ? null : "manual form or example", text };
	}
	// simulate
	const n = size ?? MODES[mode]?.size ?? 300;
	const calls = n * CALLS_PER_MIN + 1;
	const ms = measured[mode] ?? (calls / DEFAULT_CALLS_PER_MINUTE) * 60000 + (mode === "full" ? 45 : 3) * 60000;
	const time = `${duration(ms)}${measured[mode] ? " (measured on this computer)" : ""}`;
	const text = `${time[0].toUpperCase()}${time.slice(1)} · about ${fmt(calls)} model calls (${fmt(n)} people × ${CALLS_PER_MIN}, plus 1 sector read) · cost: your provider's price for those calls · ${hasKey ? "uses your key; you can close the tab, it resumes" : "without a key: replay the example run instead"}.`;
	return { time, calls, cost: `about ${fmt(calls)} calls`, nokey: hasKey ? null : "replay the example", text };
}

// Estados vacíos y de error en lenguaje llano, cada uno con la siguiente acción (brief T10 §6).
export const PROBLEMS = {
	"no-key": { title: "No key yet", body: "Live reading and simulating need a key for your model. You can still fill the proposal by hand and replay the example run.", action: "Add a key in step 4, or continue without one" },
	"key-rejected": { title: "The key was rejected", body: "The endpoint answered that this key is not valid. Check that you copied all of it and that it belongs to this endpoint.", action: "Type the key again and press Test connection" },
	"too-big": { title: "The project is too big", body: "Rastro takes up to 2,000 files, 2 MB per file and 24 MB in total. Images, PDFs and Word files are skipped anyway.", action: "Load the text files only (pitch, landing, pricing, FAQ, terms), or a smaller zip" },
	interrupted: { title: "The run was interrupted", body: "The simulation stopped before the end. Everything already decided is kept, so resuming does not repeat those calls.", action: "Resume" },
	"context-small": { title: "The reader's context is too small for this project", body: "The model you set cannot read all of it at once. Rastro can read a sample and say so in the report, or you can choose a model with a larger context.", action: "Read it sampled, or change the reader in step 4" },
	"no-project": { title: "Nothing loaded yet", body: "Write one sentence and a price, paste text, or add files.", action: "Write your idea above" },
	unavailable: { title: "Not available on this server yet", body: "The example still works end to end.", action: "Replay the example run below" },
};
// De un error del servidor (status, mensaje) al estado que se muestra.
export function problem(err) {
	const msg = String(err?.message ?? err ?? "");
	const status = err?.status ?? 0;
	if (status === 413 || /too many files|too large|more than \d+ (entries|MB)|expands to more|maxTotal/i.test(msg)) return "too-big";
	if (/rejected the key|AUTH|HTTP 40[13]\b/i.test(msg)) return "key-rejected";
	if (/No key|key is empty|not set/i.test(msg)) return "no-key";
	if (status === 409 || /larger than the reader's context/i.test(msg)) return "context-small";
	if (/interrupted|cancelled|canceled/i.test(msg)) return "interrupted";
	if (/Paste some text or add files/i.test(msg)) return "no-project";
	if (status === 404 || status === 405) return "unavailable";
	return null;
}

export function freshState(sid) {
	return { format: "start-state-1", sid, mode: null, step: 1, reached: 1, project: null, proposal: null, people: { where: "country", mix: null, roles: "neutral", size: null }, run: null, job: null, updated: null };
}
// Paso al recargar: el de la URL si ya se alcanzó; si no, el último alcanzado.
export function resumeStep(state, asked) {
	const reached = Math.min(6, Math.max(1, state?.reached ?? 1));
	const n = Number(asked);
	if (Number.isInteger(n) && n >= 1 && n <= 6) return Math.min(n, reached);
	return Math.min(state?.step ?? 1, reached);
}
// Lo que hace falta para pasar del paso n al siguiente.
export function canAdvance(state, n) {
	if (!state.mode) return false;
	if (n === 1) return state.mode === "replay" || !!state.project;
	if (n === 2) return !!state.proposal;
	if (n === 3) return state.people.where === "country" || mixTotal(state.people.mix) === 100;
	if (n === 4) return true;
	if (n === 5) return reportReady(state);
	return false;
}
export const mixTotal = (mix) => Math.round(Object.values(mix ?? {}).reduce((a, b) => a + (Number(b) || 0), 0));

// Una frase y un precio → el texto que se carga (el camino de tres clics).
export function sentenceProject(sentence, price) {
	const s = String(sentence ?? "").trim();
	const p = String(price ?? "").trim();
	if (!s) return "";
	return `# My idea\n\n${s}\n${p ? `\n## Price\n\n${p}\n` : ""}`;
}

export function checksLine(pop) {
	const c = pop?.summary?.checks ?? 0;
	const f = pop?.summary?.failed ?? 0;
	return { pass: c - f, total: c, failed: pop?.summary?.failed_names ?? [] };
}

// Mezcla del país por lugar, a partir de las filas "place" de T07 (porcentaje simulado).
export function countryMix(pop) {
	const rows = (pop?.sections?.who ?? []).filter((r) => r.group === "place");
	const out = {};
	for (const r of rows) out[r.id.replace(/^place-/, "")] = Math.round(r.simulated ?? r.official ?? 0);
	return { mix: out, labels: Object.fromEntries(rows.map((r) => [r.id.replace(/^place-/, ""), r.label])) };
}

// Tiempos medidos en esta máquina (nota proactiva: después de la primera corrida se muestra lo medido).
export function learnTiming(store, kind, ms) {
	const prev = store[kind];
	return { ...store, [kind]: prev ? Math.round(prev * 0.5 + ms * 0.5) : Math.round(ms) };
}

// ---- Navegador ------------------------------------------------------------------

async function api(path, body) {
	const r = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
	const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
	if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { status: r.status, code: j.code });
	return j;
}
const exists = (path) => fetch(path, { method: "GET" }).then((r) => r.ok, () => false);
const store = {
	get(k, d = null) {
		try {
			return JSON.parse(localStorage.getItem(k)) ?? d;
		} catch {
			return d;
		}
	},
	set(k, v) {
		try {
			localStorage.setItem(k, JSON.stringify(v));
		} catch {}
	},
};
// Los paneles incrustados traen su propia hoja de estilo (el shell solo carga start.css en esta sala).
function css(name) {
	if (typeof document === "undefined" || document.querySelector(`link[data-st-css="${name}"]`)) return;
	const l = document.createElement("link");
	l.rel = "stylesheet";
	l.href = `/views/${name}.css`;
	l.dataset.stCss = name;
	document.head.append(l);
}
const newSid = () => `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// El informe solo está listo si el trabajo actual terminó bien: una corrida anterior no cuenta tras un fallo.
export const reportReady = (state) => !!(state?.run && state?.job?.status === "done");

export async function mount(root, ctx = {}) {
	const lang = ctx.lang === "es" ? "es" : "en";
	const T = (en, vars) => tr(lang, en, vars);
	const params = ctx.params ?? new URLSearchParams(location.search);
	// Rutas que dependen de otros dueños: se prueban una vez y la sala se adapta.
	const caps = { intake: false, model: false, server: false, simulate: false };
	const [intakeOk, modelOk, serverOk, simOk] = await Promise.all([exists("/api/intake/examples"), exists("/api/model"), exists("/api/start"), fetch("/views/simulate-panel.js", { method: "HEAD" }).then((r) => r.ok, () => false)]);
	Object.assign(caps, { intake: intakeOk, model: modelOk, server: serverOk, simulate: simOk });

	let sid = params.get("sid") || store.get(`${STATE_KEY}.last`);
	let state = (sid && store.get(`${STATE_KEY}.${sid}`)) || null;
	if (sid && caps.server && !state) state = await api(`/api/start/${encodeURIComponent(sid)}`).catch(() => null);
	if (!state) {
		// Un sid de la URL que no se conoce se conserva (enlace compartido o pruebas); si no hay, uno nuevo.
		sid = params.get("sid") && /^[\w-]{1,64}$/.test(params.get("sid")) ? params.get("sid") : newSid();
		state = freshState(sid);
	}
	let timing = store.get(TIMING_KEY, {});
	let model = null; // ajustes del lector y del decisor, sin llaves
	let loaded = null; // respuesta de /api/intake/load
	let modelChecked = null; // resultado de Test connection

	async function save() {
		state.updated = new Date().toISOString();
		store.set(`${STATE_KEY}.${sid}`, state);
		store.set(`${STATE_KEY}.last`, sid);
		if (caps.server) await api(`/api/start/${encodeURIComponent(sid)}`, state).catch(() => {});
	}
	function url(step) {
		const q = new URLSearchParams(location.search);
		q.set("step", String(step));
		q.set("sid", sid);
		if (state.run) q.set("run", state.run);
		return `${location.pathname}?${q}`;
	}
	async function go(step, { push = true } = {}) {
		state.step = step;
		state.reached = Math.max(state.reached, step);
		await save();
		if (push) history.pushState({ step }, "", url(step));
		else history.replaceState({ step }, "", url(step));
		await render(true);
	}
	addEventListener("popstate", () => {
		state.step = resumeStep(state, new URLSearchParams(location.search).get("step"));
		render(true);
	});

	const box = (kind, extra = "") => {
		const p = PROBLEMS[kind];
		const info = kind === "unavailable";
		return `<div class="${info ? "st-info" : "st-problem"}" role="${info ? "status" : "alert"}" data-problem="${kind}"><strong>${esc(p.title)}.</strong> ${esc(p.body)}${extra} <span class="st-next">→ ${esc(p.action)}</span></div>`;
	};
	const cost = (c) => `<p class="st-cost" data-cost><span class="st-cost-k">Before you click:</span> ${esc(c.text)}</p>`;
	const framing = () =>
		`<p class="st-frame" data-framing>${esc(T("These are synthetic people calibrated to public statistics, not real people. This is not a forecast."))} <a href="/report?run=${EXAMPLE_RUN}#not-proven">${esc(T("What is not proven"))}</a></p>`;

	function stepper() {
		const items = STEPS.map((s, i) => {
			const n = i + 1;
			const cur = n === state.step;
			const can = n <= state.reached && state.mode;
			const label = `<span class="st-n" aria-hidden="true">${n}</span><span class="st-t">${esc(T(s.title))}</span>`;
			return `<li class="st-item${cur ? " st-cur" : ""}${n < state.step ? " st-done" : ""}" data-step="${n}">${can && !cur ? `<a href="${esc(url(n))}" data-go="${n}">${label}</a>` : `<span${cur ? ' aria-current="step"' : ""}>${label}</span>`}</li>`;
		}).join("");
		return `<nav class="st-steps" aria-label="${esc(T("Steps"))}"><ol>${items}</ol></nav><p class="st-where" data-where="${state.step}">${esc(T("Step {n} of {m}", { n: state.step, m: 6 }))} · ${esc(T(STEPS[state.step - 1].title))}</p>`;
	}
	function nav(n, { next = true, nextLabel = "Next" } = {}) {
		const ok = canAdvance(state, n);
		return `<div class="st-nav">${n > 1 ? `<button type="button" class="st-back" data-go="${n - 1}">${esc(T("Back"))}</button>` : "<span></span>"}${next && n < 6 ? `<button type="button" class="st-primary st-nextbtn" data-go="${n + 1}"${ok ? "" : " disabled"}>${esc(T(nextLabel))}</button>` : ""}</div>`;
	}
	const modeTag = () => (state.mode ? `<p class="st-mode" data-mode="${state.mode}">${esc(T(MODES[state.mode].label))} · ${state.mode === "replay" ? "Replay" : state.mode === "quick" ? "Quick" : "Full"}</p>` : "");

	// ---- Paso 1 ----
	function doors() {
		return `<section class="st-doors" aria-labelledby="st-doors-h"><h2 id="st-doors-h">${esc(T("Choose how to start"))}</h2><div class="st-door-row">${Object.entries(MODES)
			.map(([id, m]) => `<button type="button" class="st-door" data-mode="${id}"><strong>${esc(T(m.label))}</strong><span>${esc(m.blurb)}</span></button>`)
			.join("")}</div><ul class="st-notes"><li>${esc(T("Model calls use the key you add in step 4. Without a key, the example is free."))}</li><li>${esc(T("Accepted: one sentence and a price, pasted text, or files / a folder / a zip."))}</li><li>${esc(T("Step 4 adds your key (optional): with it Rastro reads your project and simulates; without it, fill the card by hand and replay the example."))}</li></ul></section>`;
	}
	function step1() {
		const intro = `<header class="st-hero"><h1>${esc(T("Rastro tells you how a society of synthetic people would react to your product, and why."))}</h1><p>${esc(T("Give it your project. It builds a sector report: who would try it, who would not, what stops them and what to change."))}</p>${framing()}</header>`;
		if (!state.mode) return `${intro}${doors()}`;
		if (state.mode === "replay")
			return `${intro}${modeTag()}<section class="st-card"><h2>${esc(T("Example project"))}</h2><p>${esc(T("Bolsillo, a savings app at 149 MXN. Recorded read and finished run included."))}</p></section>${nav(1)}`;
		const loadedHTML = loaded
			? `<div class="st-loaded" role="status"><p><strong>${esc(T("{f} files read, {k} skipped.", { f: loaded.files.length, k: loaded.skipped.length }))}</strong> ${esc(loaded.fitText ?? "")}</p>${loaded.skipped.length ? `<details><summary>${esc(T("Skipped"))}</summary><ul>${loaded.skipped.map((k) => `<li>${esc(k.name)}: ${esc(k.reason)}</li>`).join("")}</ul></details>` : ""}${loaded.fits === false ? box("context-small") : ""}</div>`
			: state.project
				? `<p class="st-loaded" role="status">${esc(T("{f} files read, {k} skipped.", { f: state.project.files, k: state.project.skipped }))}</p>`
				: "";
		const form = caps.intake
			? `<form class="st-sentence" data-form="sentence"><h2>${esc(T("One sentence and a price"))}</h2>
<label for="st-idea">${esc(T("What is your idea, in one sentence?"))}</label><input id="st-idea" name="idea" autocomplete="off" placeholder="A weekly box of local vegetables, delivered by bike">
<label for="st-price">${esc(T("Price"))}</label><input id="st-price" name="price" autocomplete="off" placeholder="199 MXN a week">
<button type="submit" class="st-primary">${esc(T("Continue with this"))}</button></form>
<details class="st-whole"${state.mode === "full" ? " open" : ""}><summary>${esc(T("Or the whole project"))}</summary>
<label for="st-text">${esc(T("Paste text"))}</label><textarea id="st-text" rows="6" placeholder="Pitch, landing copy, pricing, FAQ, terms…"></textarea>
<div class="st-row"><label class="st-file">${esc(T("Files or a zip"))} <input id="st-files" type="file" multiple></label><label class="st-file">${esc(T("A folder"))} <input id="st-folder" type="file" webkitdirectory multiple></label></div>
<button type="button" id="st-load">${esc(T("Load"))}</button></details>
${cost(costLine({ action: "load" }))}<div id="st-load-msg" aria-live="polite"></div>`
			: box("unavailable", " Loading your own project needs the Project room on the server.");
		return `${intro}${modeTag()}${form}${loadedHTML}${nav(1)}`;
	}

	// ---- Paso 2 ----
	function cardHTML(p, editable) {
		const c = p.card ?? {};
		const f = (key, label, value) => `<label class="st-field">${esc(T(label))}${editable ? `<input data-edit="${key}" value="${esc(value)}">` : `<span data-source-text>${esc(value || "—")}</span>`}</label>`;
		const asks = c.asks ? ["money", "time", "data", "risk"].map((k) => c.asks[k]?.text).filter(Boolean) : [];
		return `<div class="st-card st-proposal">${f("name", "Name", c.name?.text ?? "")}${f("promise", "Promise", c.promise?.text ?? "")}${f("price", "Price", c.price?.text ?? "")}${f("message", "Message", c.messages?.A?.text ?? "")}
${asks.length ? `<p><b>${esc(T("What it asks of the person"))}:</b> <span data-source-text>${esc(asks.join(" · "))}</span></p>` : ""}
<p><b>${esc(T("Contradictions found"))}:</b> ${p.contradictions?.length ?? 0}</p>
<details><summary>${esc(T("Reasons people may say no"))} (${p.objections?.length ?? 0})</summary><ul data-source-text>${(p.objections ?? []).map((o) => `<li>${esc(o.label)}</li>`).join("")}</ul></details></div>`;
	}
	function step2() {
		const head = `<h1>${esc(T("Check what Savant understood"))}</h1>${modeTag()}`;
		const p = state.proposal;
		if (state.mode === "replay") {
			const body = p?.card
				? `<p class="st-note">${esc(T("Recorded example: the reading Savant made of Bolsillo."))} ${esc(p.line ?? "")}</p>${cardHTML(p, false)}`
				: `<p class="st-note">${esc(T("Recorded example: the reading Savant made of Bolsillo."))}</p><div class="st-card"><p><b>${esc(T("Name"))}:</b> Bolsillo</p><p><b>${esc(T("Message"))}:</b> <span data-source-text>${esc(p?.message ?? "")}</span></p><p><b>${esc(T("Price"))}:</b> 149 MXN</p></div>`;
			return `${head}${body}${nav(2)}`;
		}
		if (!state.project) return `${head}${box("no-project")}${nav(2)}`;
		const hasKey = !!model?.reader?.hasKey;
		const tokens = state.project.tokens ?? 0;
		const actions = `<div class="st-row">${hasKey ? `<button type="button" class="st-primary" data-read="live">${esc(T("Read it with the model"))}</button>` : ""}${state.project.replay ? `<button type="button" data-read="replay">${esc(T("Replay the recorded read"))}</button>` : ""}<button type="button" data-read="manual">${esc(T("Fill it by hand (no model)"))}</button></div>
${state.project.fits === false ? `${box("context-small")}<label class="st-check"><input type="checkbox" id="st-sampled"> ${esc(T("Read it sampled: the reader sees only part of the project and the report says so."))}</label>` : ""}
${cost(costLine({ action: "read", tokens, hasKey, model: model?.reader?.model ?? "the reader", measured: timing }))}${hasKey ? "" : box("no-key")}`;
		const out = p
			? `<p class="st-note" data-verified>${esc(p.line ?? "")}</p>${(p.warnings ?? []).map((w) => `<p class="st-warn">${esc(w)}</p>`).join("")}${cardHTML(p, true)}<p><a href="/project?id=${encodeURIComponent(state.project.id)}">${esc(T("Edit everything in the Project room"))}</a></p><p id="st-saved" role="status"></p>`
			: "";
		return `${head}${actions}<div id="st-read-msg" aria-live="polite"></div>${out}${nav(2)}`;
	}

	// ---- Paso 3 ----
	let pop = null;
	async function loadPop() {
		if (pop) return pop;
		const index = await api("/api/country");
		pop = await api(`/api/country/${encodeURIComponent(index.default_pack)}/${encodeURIComponent(index.default_version)}`);
		return pop;
	}
	function step3() {
		const ppl = state.people;
		const size = ppl.size ?? MODES[state.mode]?.size ?? 300;
		const cm = pop ? countryMix(pop) : { mix: {}, labels: {} };
		const mix = ppl.mix ?? cm.mix;
		const total = mixTotal(mix);
		const chk = pop ? checksLine(pop) : null;
		const mixInputs = Object.keys(cm.mix)
			.map((k) => `<label class="st-mix-i">${esc(cm.labels[k] ?? k)} <input type="number" min="0" max="100" step="1" data-mix="${esc(k)}" value="${mix[k] ?? 0}"> %</label>`)
			.join("");
		return `<h1>${esc(T("Choose your people"))}</h1>${modeTag()}
<div class="st-people">
<fieldset><legend>${esc(T("Where the people live"))}</legend>
<label><input type="radio" name="where" value="country"${ppl.where === "country" ? " checked" : ""}${state.mode === "replay" ? " disabled" : ""}> ${esc(T("As the country"))}</label>
<label><input type="radio" name="where" value="mix"${ppl.where === "mix" ? " checked" : ""}${state.mode === "replay" ? " disabled" : ""}> ${esc(T("My own mix"))}</label>
${ppl.where === "mix" ? `<div class="st-mix">${mixInputs}<p class="${total === 100 ? "st-note" : "st-warn"}" data-mix-total="${total}">${esc(T("Shares must add up to 100. Now: {n}.", { n: total }))}</p></div>` : ""}</fieldset>
<fieldset><legend>${esc(T("Roles at home"))}</legend><p class="st-note" data-roles="neutral">${esc(T("Neutral: who cares for the home is drawn without reading sex."))}</p></fieldset>
<fieldset><legend>${esc(T("How many people"))}</legend>
<label><input type="radio" name="size" value="300"${size === 300 ? " checked" : ""}${state.mode !== "quick" && state.mode !== "full" ? " disabled" : ""}> ${esc(T("Quick · 300"))}</label>
<label><input type="radio" name="size" value="10000"${size === 10000 ? " checked" : ""}${state.mode !== "quick" && state.mode !== "full" ? " disabled" : ""}> ${esc(T("Full · 10,000"))}</label></fieldset>
</div>
<section class="st-preview" aria-labelledby="st-prev-h"><h2 id="st-prev-h">${esc(T("Who the people are, next to the country"))}</h2>
${chk ? `<p class="st-checks" data-checks="${chk.pass}/${chk.total}"><strong>${esc(T("{p} of {c} calibration checks pass.", { p: chk.pass, c: chk.total }))}</strong> <a href="/data#checks">${esc(T("See every check"))}</a></p>` : ""}
<div id="st-who">${pop ? "" : esc(T("Loading…"))}</div></section>${nav(3)}`;
	}

	// ---- Paso 4 ----
	function step4() {
		const head = `<h1>${esc(T("Connect your model"))}</h1>${modeTag()}`;
		if (state.mode === "replay") return `${head}<p class="st-card">${esc(T("Replay needs no model and no key."))}</p>${nav(4)}`;
		if (!caps.model) return `${head}${box("unavailable", " Model settings need the Project room on the server.")}${nav(4)}`;
		const rejected = modelChecked && !modelChecked.ok && /rejected/i.test(modelChecked.message);
		return `${head}<p class="st-note">${esc(T("Your key stays in this server's memory for this session. It is never written to disk or sent anywhere except the endpoint you set."))}</p>
${cost(costLine({ action: "test" }))}${rejected ? box("key-rejected") : model && !model.reader?.hasKey && !model.decider?.hasKey ? box("no-key") : ""}<div id="st-model"></div>${nav(4)}`;
	}

	// ---- Paso 5 ----
	function step5() {
		const head = `<h1>${esc(T("Simulate"))}</h1>${modeTag()}`;
		const interrupted = state.job?.status && !["done", "cancelled"].includes(state.job.status) ? box("interrupted") : "";
		const done = reportReady(state) ? `<p class="st-done-msg" role="status" data-done data-run="${esc(state.run)}"><strong>${esc(T("Report ready."))}</strong>${state.exampleOnly ? ` ${esc(T("Example run, not your project."))}` : ""}</p>` : "";
		const replay = `${cost(costLine({ action: "replay" }))}<button type="button" class="${state.mode === "replay" || !caps.simulate ? "st-primary " : ""}st-replay" data-replay>${esc(T("Replay the example run"))}</button>`;
		if (state.mode === "replay") return `${head}${replay}${done}${nav(5, { nextLabel: "Open the report" })}`;
		const hasKey = !!model?.decider?.hasKey;
		const size = state.people.size ?? MODES[state.mode].size;
		const sim = caps.simulate
			? `${cost(costLine({ action: "simulate", mode: state.mode, size, hasKey, measured: timing }))}<div id="st-sim"></div>`
			: `${cost(costLine({ action: "simulate", mode: state.mode, size, hasKey, measured: timing }))}${box("unavailable", " The simulator for new projects is not installed on this server yet.")}`;
		return `${head}${interrupted}${sim}${hasKey || !caps.simulate ? "" : box("no-key")}<details class="st-alt"${caps.simulate ? "" : " open"}><summary>${esc(T("See an example"))}</summary>${replay}</details>${done}${nav(5, { nextLabel: "Open the report" })}`;
	}

	// ---- Paso 6 ----
	function step6() {
		return `<h1>${esc(T("Read the report"))}</h1>${modeTag()}${framing()}${state.exampleOnly ? `<p class="st-warn">${esc(T("Example run, not your project."))}</p>` : ""}
<div id="st-report" class="st-report">${esc(T("Loading…"))}</div>
<div class="st-after">${state.mode === "replay" ? `<button type="button" data-mode-switch="quick">${esc(T("Try your own idea"))}</button>` : `<button type="button" data-go="2">${esc(T("Change the message and run again"))}</button>`}<button type="button" data-restart>${esc(T("Start again"))}</button></div>${nav(6, { next: false })}`;
	}

const VIEWS = [step1, step2, step3, step4, step5, step6];
	async function render(focus = false) {
		const n = state.step;
		document.title = `${T(STEPS[n - 1].title)} · ${T("Start")} · Rastro`;
		const resume = n === 1 && state.reached > 1 && state.mode ? `<p class="st-resume" role="status">${esc(T("Stopped at step {n}. You can resume where you left off.", { n: state.reached }))} <button type="button" data-go="${state.reached}">${esc(T("Resume"))}</button></p>` : "";
		root.innerHTML = `<div class="st" data-step="${n}" data-mode="${state.mode ?? ""}">${stepper()}${resume}<div class="st-body" tabindex="-1">${VIEWS[n - 1]()}</div></div>`;
		root.querySelector(".st").dataset.reached = String(state.reached);
		await after(n);
		if (focus) {
			const h = root.querySelector(".st-body h1, .st-body h2");
			h?.setAttribute("tabindex", "-1");
			h?.focus();
		}
		syncRun();
		root.dataset.stepReady = String(n);
	}
	// La corrida de este recorrido queda elegida en el selector de la barra y en la URL
	// (carry() copia ?run= en cada enlace del shell: una sola corrida para todas las salas).
	function syncRun(tries = 0) {
		const sel = document.querySelector("#sh-run");
		if (!sel || !state.run) return;
		if (sel.dataset.count === undefined) {
			if (tries < 50) setTimeout(() => syncRun(tries + 1), 100);
			return;
		}
		if (![...sel.options].some((o) => o.value === state.run))
			sel.insertAdjacentHTML(
				"beforeend",
				`<option value="${esc(state.run)}">${esc(state.run)}</option>`,
			);
		sel.value = state.run;
		const q = new URLSearchParams(location.search);
		if (q.get("run") !== state.run) {
			q.set("run", state.run);
			history.replaceState(history.state, "", `${location.pathname}?${q}`);
		}
	}

	async function refreshModel() {
		if (caps.model) model = await api("/api/model").catch(() => null);
	}

	async function after(n) {
		if (n === 3) {
			try {
				await loadPop();
				const who = root.querySelector("#st-who");
				if (who && !who.innerHTML.trim().startsWith("<div")) {
					css("country");
					const { whoPreview } = await import("/views/country.js");
					who.innerHTML = whoPreview(pop, { lang, groups: ["place", "age", "household"] });
					if (!root.querySelector(".st-checks")) render();
				}
			} catch {
				const who = root.querySelector("#st-who");
				if (who) who.innerHTML = box("unavailable");
			}
		}
		if (n === 4 && caps.model && state.mode !== "replay") {
			const host = root.querySelector("#st-model");
			if (host) {
				css("project");
				const { modelPanel } = await import("/views/project.js");
				modelPanel(host, {
					onChange: async () => {
						await refreshModel();
						const msg = host.querySelector(".pj-status")?.textContent ?? "";
						modelChecked = { ok: !/rejected/i.test(msg), message: msg };
						const flag = root.querySelector('[data-problem="key-rejected"]');
						if (/rejected/i.test(msg) && !flag) host.insertAdjacentHTML("beforebegin", box("key-rejected"));
						if (!/rejected/i.test(msg) && flag) flag.remove();
					},
				});
			}
		}
		if (n === 5 && caps.simulate && state.mode !== "replay") {
			const host = root.querySelector("#st-sim");
			try {
				const mod = await import("/views/simulate-panel.js");
				const fn = mod.mount ?? mod.simulatePanel ?? mod.default;
				await fn(host, {
					lang,
					project: state.project?.id,
					proposal: state.project?.id,
					mode: state.mode,
					n: state.people.size ?? MODES[state.mode].size,
					people: state.people,
					onProgress: async (job) => {
						state.job = job;
						await save();
						// Un fallo borra el «Report ready» y el botón de abrir el informe de la corrida anterior:
						// el panel se redibuja solo, pero el resto del paso no.
						if (["failed", "stopped_cap", "cancelled", "interrupted"].includes(job?.state)) {
							root.querySelector("[data-done]")?.remove();
							const next = root.querySelector(".st-nextbtn");
							if (next) next.disabled = true;
						}
					},
					onDone: async (runId, ms) => {
						state.run = runId;
						state.exampleOnly = false;
						state.job = { status: "done" };
						if (ms) {
							timing = learnTiming(timing, state.mode, ms);
							store.set(TIMING_KEY, timing);
						}
						await go(6);
					},
				});
			} catch (e) {
				if (host) host.innerHTML = box("unavailable", ` ${esc(e.message)}`);
			}
		}
		if (n === 6) {
			const host = root.querySelector("#st-report");
			const run = state.run ?? EXAMPLE_RUN;
			try {
				css("report");
				const rep = await import("/views/report.js");
				await rep.mount(host, { ...ctx, lang, run, params: new URLSearchParams(`run=${run}`) });
				host.dataset.rendered = "1";
			} catch (e) {
				host.innerHTML = box("unavailable", ` ${esc(e.message)}`);
			}
		}
	}

	// ---- Acciones ----
	async function chooseMode(mode) {
		Object.assign(state, freshState(sid), { mode, people: { where: "country", mix: null, roles: "neutral", size: MODES[mode].size } });
		if (mode === "replay") {
			state.run = null;
			state.reached = 2;
			await loadExample();
			return go(2);
		}
		await save();
		history.replaceState({ step: 1 }, "", url(1));
		await render(true);
		root.querySelector("#st-idea")?.focus();
	}
	async function loadExample() {
		// Lectura grabada de Bolsillo por la ruta de T09 si está montada; si no, lo que dice la corrida empaquetada.
		if (caps.intake) {
			try {
				const ex = await api("/api/intake/example", { name: "bolsillo" });
				const p = await api("/api/intake/read", { id: ex.id, mode: "replay" });
				const { verifiedLine, modeLabel } = await import("/views/project.js");
				state.proposal = { card: p.card, objections: p.objections, contradictions: p.contradictions, warnings: p.warnings, line: `${modeLabel(p)} · ${verifiedLine(p)}` };
				return;
			} catch {}
		}
		const b = await api(`/api/runs/${EXAMPLE_RUN}`).catch(() => null);
		state.proposal = { message: b?.messages?.[0]?.text ?? "", run: EXAMPLE_RUN };
	}
	async function doLoad(payload) {
		const msg = root.querySelector("#st-load-msg");
		if (msg) msg.textContent = T("Loading…");
		const t0 = performance.now();
		try {
			const r = await api("/api/intake/load", payload);
			const { fitMessage } = await import("/views/project.js");
			loaded = { ...r, fitText: fitMessage(r) };
			state.project = { id: r.id, files: r.files.length, skipped: r.skipped.length, tokens: r.tokens_estimate, fits: r.fits, replay: r.replay };
			state.proposal = null;
			timing = store.get(TIMING_KEY, timing);
			void t0;
			await save();
			if (r.fits === false) return render();
			return go(2);
		} catch (e) {
			const kind = problem(e) ?? "no-project";
			if (msg) msg.innerHTML = box(kind, ` <span class="st-detail">${esc(e.message)}</span>`);
		}
	}
	async function doRead(mode) {
		const msg = root.querySelector("#st-read-msg");
		if (msg) msg.textContent = T("Reading…");
		const t0 = performance.now();
		try {
			const p =
				mode === "manual"
					? await api("/api/intake/manual", { id: state.project.id })
					: await api("/api/intake/read", { id: state.project.id, mode, allowSampled: !!root.querySelector("#st-sampled")?.checked });
			if (mode === "live") {
				timing = learnTiming(timing, "read", performance.now() - t0);
				store.set(TIMING_KEY, timing);
			}
			const { verifiedLine, modeLabel } = await import("/views/project.js");
			state.proposal = { full: p, card: p.card, objections: p.objections, contradictions: p.contradictions, warnings: p.warnings, line: `${modeLabel(p)} · ${verifiedLine(p)}` };
			await save();
			await render();
		} catch (e) {
			const kind = problem(e) ?? "no-key";
			if (msg) msg.innerHTML = box(kind, ` <span class="st-detail">${esc(e.message)}</span>`);
		}
	}
	async function saveEdits() {
		const p = state.proposal?.full;
		if (!p || !caps.intake) return;
		let changed = false;
		for (const inp of root.querySelectorAll("[data-edit]")) {
			const k = inp.dataset.edit;
			const target = k === "message" ? p.card.messages.A : k === "price" ? p.card.price : p.card[k];
			if (target && target.text !== inp.value) {
				target.text = inp.value;
				changed = true;
			}
		}
		if (!changed) return;
		state.proposal.card = p.card;
		await api("/api/intake/save", { id: state.project.id, proposal: p });
	}
	async function replayRun() {
		const t0 = performance.now();
		const ok = await api(`/api/runs/${EXAMPLE_RUN}`).then(() => true, () => false);
		if (!ok) {
			root.querySelector("[data-replay]")?.insertAdjacentHTML("afterend", box("unavailable"));
			return;
		}
		state.run = EXAMPLE_RUN;
		state.exampleOnly = state.mode !== "replay";
		state.job = { status: "done", mode: "replay", ms: Math.round(performance.now() - t0) };
		await go(6);
	}

	root.addEventListener("click", async (ev) => {
		const el = ev.target.closest("button, a");
		if (!el || !root.contains(el)) return;
		if (el.dataset.mode && el.classList.contains("st-door")) return chooseMode(el.dataset.mode);
		if (el.dataset.modeSwitch) return chooseMode(el.dataset.modeSwitch).then(() => go(1, { push: false }));
		if (el.dataset.restart !== undefined) {
			sid = newSid();
			state = freshState(sid);
			loaded = null;
			return go(1);
		}
		if (el.dataset.read) return doRead(el.dataset.read);
		if (el.dataset.replay !== undefined) return replayRun();
		if (el.id === "st-load") {
			const { filesPayload } = await import("/views/project.js");
			const list = [...(root.querySelector("#st-files")?.files ?? []), ...(root.querySelector("#st-folder")?.files ?? [])];
			return doLoad({ text: root.querySelector("#st-text")?.value ?? "", files: await filesPayload(list) });
		}
		if (el.dataset.go) {
			ev.preventDefault();
			const to = Number(el.dataset.go);
			if (to === 3 && state.step === 2) {
				try {
					await saveEdits();
				} catch (e) {
					const s = root.querySelector("#st-saved");
					if (s) s.textContent = e.message;
					return;
				}
			}
			if (to === 6 && !state.run) return;
			return go(to);
		}
	});
	root.addEventListener("submit", (ev) => {
		ev.preventDefault();
		const f = ev.target;
		if (f.dataset.form === "sentence") {
			const text = sentenceProject(f.idea.value, f.price.value);
			if (!text) {
				root.querySelector("#st-load-msg").innerHTML = box("no-project");
				return;
			}
			doLoad({ text });
		}
	});
	root.addEventListener("change", async (ev) => {
		const t = ev.target;
		const ppl = state.people;
		if (t.name === "where") {
			ppl.where = t.value;
			if (t.value === "mix" && !ppl.mix && pop) ppl.mix = countryMix(pop).mix;
		} else if (t.name === "size") ppl.size = Number(t.value);
		else if (t.dataset.mix) {
			ppl.mix = { ...(ppl.mix ?? {}), [t.dataset.mix]: Number(t.value) };
			const total = mixTotal(ppl.mix);
			const p = root.querySelector("[data-mix-total]");
			if (p) {
				p.dataset.mixTotal = String(total);
				p.className = total === 100 ? "st-note" : "st-warn";
				p.textContent = T("Shares must add up to 100. Now: {n}.", { n: total });
			}
			const nx = root.querySelector(".st-nextbtn");
			if (nx) nx.disabled = !canAdvance(state, 3);
			return save();
		} else return;
		await save();
		await render();
	});

	await refreshModel();
	state.step = resumeStep(state, params.get("step"));
	history.replaceState({ step: state.step }, "", state.mode ? url(state.step) : location.pathname + location.search);
	await render();
}