// Room /project (T09): load a project, let the reader fill the proposal, edit it, check every quote.
// The model panel (modelPanel) is exported so other rooms (T10 onboarding) can reuse it.
// Corrida de un proyecto simulada por /start: sim-<proyecto>-<modo> → <proyecto>.
export function projectOfRun(run) {
	const m = /^sim-(.+)-(?:replay|formula|quick|full)$/.exec(String(run ?? ""));
	return m?.[1] ?? null;
}
const esc = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
const fmt = (n) => Number(n).toLocaleString("en");

export async function api(path, body) {
	const r = await fetch(
		path,
		body === undefined
			? {}
			: {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(body),
				},
	);
	const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
	if (!r.ok)
		throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), {
			status: r.status,
			code: j.code,
		});
	return j;
}

// Pure helpers (tested in tests/intake-web.mjs).
export function fitMessage(load) {
	if (load.fits)
		return `About ${fmt(load.tokens_estimate)} tokens. It fits in one request to ${load.reader.model} (${fmt(load.reader.contextTokens)} tokens of context).`;
	return `About ${fmt(load.tokens_estimate)} tokens: larger than the reader's context (${fmt(load.reader.contextTokens)}). A sampled read would leave out: ${load.plan.left_out.join(", ")}.`;
}
export function verifiedLine(p) {
	const v = p.verification;
	return `${v.verified} quotes verified, ${v.dropped.length} dropped`;
}
export function modeLabel(p) {
	const r = p.reader;
	if (r.mode === "manual") return "Manual form · no model";
	const base =
		r.mode === "replay"
			? "Replay · recorded read"
			: r.mode === "fixture"
				? "Fixture"
				: "Live read";
	return `${base} · ${r.model ?? "?"} · ${r.read === "sampled" ? "sampled read" : "whole project in one request"}`;
}
export function lineLink(e) {
	return e ? `${e.file}:${e.line}` : "";
}
// Collects the browser's File objects (files, a folder or a zip) into the load request.
export async function filesPayload(list) {
	const out = [];
	for (const f of list) {
		const name = f.webkitRelativePath || f.name;
		if (/\.zip$/i.test(name)) {
			const buf = new Uint8Array(await f.arrayBuffer());
			let bin = "";
			for (let i = 0; i < buf.length; i += 0x8000)
				bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
			out.push({ name, base64: btoa(bin) });
		} else out.push({ name, text: await f.text() });
	}
	return out;
}

export function modelPanel(host, { onChange } = {}) {
	const roles = {
		reader: "Reader (reads the whole project)",
		decider: "Decider (decides for each Min)",
	};
	async function render(msg = {}) {
		const s = await api("/api/model");
		host.innerHTML = `<section class="pj-models" aria-labelledby="pj-models-h"><h2 id="pj-models-h">Model settings</h2>
<p class="pj-note">Any compatible chat-completions endpoint works. The key stays in this server's memory for the session. It is never written to disk, logs, receipts or the bundle.</p>
${Object.entries(roles)
	.map(
		([r, title]) => `<fieldset data-role="${r}"><legend>${title}</legend>
<label>Base URL <input name="baseUrl" value="${esc(s[r].baseUrl)}" spellcheck="false"></label>
<label>Model <input name="model" value="${esc(s[r].model)}" spellcheck="false"></label>
<label>Context (tokens) <input name="contextTokens" type="number" min="1000" value="${s[r].contextTokens}"></label>
<label>Key <input name="key" type="password" autocomplete="off" placeholder="${s[r].keySource === "typed" ? "set (hidden)" : "type a key"}"></label>
<label>or environment variable <input name="envName" value="${esc(s[r].envName ?? "")}" placeholder="SUBQ_API_KEY" spellcheck="false"></label>
<p class="pj-status" role="status">${s[r].hasKey ? "Key available." : "No key: manual form and Replay still work."} ${esc(msg[r] ?? "")}</p>
<div class="pj-row"><button type="button" data-act="save">Save</button><button type="button" data-act="test">Test connection</button><button type="button" data-act="reset">Defaults</button></div>
</fieldset>`,
	)
	.join("")}</section>`;
		for (const fs of host.querySelectorAll("fieldset")) {
			const role = fs.dataset.role;
			fs.addEventListener("click", async (ev) => {
				const act = ev.target?.dataset?.act;
				if (!act) return;
				const v = (n) => fs.querySelector(`[name=${n}]`).value.trim();
				try {
					if (act === "save") {
						await api("/api/model", {
							role,
							baseUrl: v("baseUrl"),
							model: v("model"),
							contextTokens: Number(v("contextTokens")),
							...(v("key") ? { key: v("key") } : {}),
							...(v("envName") ? { envName: v("envName") } : {}),
						});
						await render({ [role]: "Saved." });
					} else if (act === "test") {
						const t = await api("/api/model/test", { role });
						await render({ [role]: t.message });
					} else {
						await api("/api/model/reset", { role });
						await render({ [role]: "Back to defaults." });
					}
					onChange?.();
				} catch (e) {
					await render({ [role]: e.message });
				}
			});
		}
	}
	render();
	return { refresh: () => render() };
}

// Contrato de vista del shell (web/shell.js): mount(root, ctx).
export function mount(root) {
	root.classList.add("pj");
	start(root);
}
// Página independiente (pruebas con projectRoom): arranca sola si existe #project-room.
const room =
	typeof document === "undefined"
		? null
		: document.getElementById("project-room");
if (room) start(room);

function start(root) {
	let load = null,
		proposal = null,
		files = null;
	root.innerHTML = `<header class="pj-head"><h1>Your project</h1><p>Drop one idea or the whole project. The reader reads all of it in one request and fills the proposal. Every quote is checked against your files.</p></header>
<section class="pj-load" aria-labelledby="pj-load-h"><h2 id="pj-load-h">1 · Drop your project</h2>
<label for="pj-text">Paste text</label><textarea id="pj-text" rows="6" placeholder="Pitch, landing copy, pricing, FAQ, terms…"></textarea>
<div class="pj-row"><label class="pj-file">Files or a zip <input id="pj-files" type="file" multiple></label><label class="pj-file">A folder <input id="pj-folder" type="file" webkitdirectory multiple></label></div>
<p class="pj-note">Text formats only: md, txt, html (read as text), json, yaml and source code. Everything else is listed as skipped, with the reason.</p>
<div class="pj-row"><button type="button" id="pj-load-btn">Load</button><span>or load an example:</span><span id="pj-examples"></span></div>
<div id="pj-loaded" role="status"></div></section>
<div id="pj-model"></div>
<section id="pj-out" aria-live="polite"></section>
<dialog id="pj-file-view"><form method="dialog"><button>Close</button></form><pre></pre></dialog>`;
	const panel = modelPanel(root.querySelector("#pj-model"), {
		onChange: () => load && showLoaded(),
	});
	void panel;
	api("/api/intake/examples").then((ex) => {
		const host = root.querySelector("#pj-examples");
		host.innerHTML = ex
			.map(
				(e) =>
					`<button type="button" data-ex="${esc(e.name)}" title="${esc(e.summary)}">${esc(e.title)}</button>`,
			)
			.join(" ");
		host.addEventListener(
			"click",
			(ev) =>
				ev.target.dataset.ex &&
				doLoad(() =>
					api("/api/intake/example", { name: ev.target.dataset.ex }),
				),
		);
	});
	root.querySelector("#pj-load-btn").addEventListener("click", () =>
		doLoad(async () => {
			const list = [
				...root.querySelector("#pj-files").files,
				...root.querySelector("#pj-folder").files,
			];
			return api("/api/intake/load", {
				text: root.querySelector("#pj-text").value,
				files: await filesPayload(list),
			});
		}),
	);
	async function doLoad(fn) {
		const box = root.querySelector("#pj-loaded");
		box.textContent = "Loading…";
		try {
			load = await fn();
			files = null;
			proposal = null;
			root.querySelector("#pj-out").innerHTML = "";
			showLoaded();
		} catch (e) {
			box.innerHTML = `<p class="pj-error">${esc(e.message)}</p>`;
		}
	}
	async function showLoaded() {
		const s = await api("/api/model");
		load.reader = {
			model: s.reader.model,
			contextTokens: s.reader.contextTokens,
			hasKey: s.reader.hasKey,
		};
		const box = root.querySelector("#pj-loaded");
		box.innerHTML = `<p><strong>${load.files.length} files read</strong>, ${load.skipped.length} skipped. ${esc(fitMessage(load))}</p>
<details><summary>Files</summary><ul>${load.files.map((f) => `<li>${esc(f.name)} · ${fmt(f.lines)} lines${f.converted ? " · HTML read as text" : ""}</li>`).join("")}</ul></details>
${load.skipped.length ? `<details open><summary>Skipped</summary><ul>${load.skipped.map((k) => `<li>${esc(k.name)}: ${esc(k.reason)}</li>`).join("")}</ul></details>` : ""}
<h2>2 · Fill the proposal</h2><div class="pj-row">
<button type="button" data-read="live" ${load.reader.hasKey ? "" : "disabled"}>Read with ${esc(load.reader.model)}</button>
${load.replay ? `<button type="button" data-read="replay">Replay the recorded read</button>` : ""}
<button type="button" data-read="manual">Manual form (no model)</button></div>
${load.reader.hasKey ? "" : `<p class="pj-note">No key for the reader, so live reading is off. Use the manual form${load.replay ? " or Replay" : ""}, or add a key in Model settings.</p>`}
${load.fits ? "" : `<label class="pj-warn"><input type="checkbox" id="pj-sampled"> Read it sampled: the reader sees only part of the project and the report will say so.</label>`}`;
		for (const b of box.querySelectorAll("[data-read]"))
			b.addEventListener("click", async () => {
				const mode = b.dataset.read;
				const out = root.querySelector("#pj-out");
				out.innerHTML = `<p role="status">${mode === "live" ? "Reading the whole project. Large projects take several minutes." : "Preparing…"}</p>`;
				try {
					proposal =
						mode === "manual"
							? await api("/api/intake/manual", { id: load.id })
							: await api("/api/intake/read", {
									id: load.id,
									mode,
									allowSampled: !!root.querySelector("#pj-sampled")?.checked,
								});
					showProposal();
				} catch (e) {
					out.innerHTML = `<p class="pj-error">${esc(e.message)}</p><p class="pj-note">You can still use the manual form.</p>`;
				}
			});
	}
	async function view(e) {
		if (!e) return;
		files ??= (
			await api(`/api/intake/project?id=${encodeURIComponent(load.id)}`)
		).files;
		const f = files.find((x) => x.name === e.file);
		const dlg = root.querySelector("#pj-file-view");
		const lines = (f?.text ?? "").split(/\r?\n/);
		const from = Math.max(0, e.line - 6);
		dlg.querySelector("pre").innerHTML =
			`<b>${esc(e.file)}</b>\n` +
			lines
				.slice(from, e.line + 5)
				.map(
					(l, i) =>
						`<span class="${from + i + 1 === e.line ? "pj-hit" : ""}">${String(from + i + 1).padStart(5)}  ${esc(l)}</span>`,
				)
				.join("\n");
		dlg.showModal();
	}
	const cite = (e) =>
		e
			? ` <button type="button" class="pj-cite" data-cite='${esc(JSON.stringify(e))}' title="${esc(e.quote)}">${esc(lineLink(e))}</button>`
			: "";
	const field = (path, f, label) =>
		`<label class="pj-field">${label}<input data-path="${path}" value="${esc(f.text)}">${cite(f.evidence)}</label>`;
	function showProposal() {
		const p = proposal;
		const c = p.card;
		const out = root.querySelector("#pj-out");
		const catalogue = (key, title) =>
			`<h3>${title} (${p[key].length})</h3><table class="pj-cat"><thead><tr><th>Label</th><th>Why</th><th>Quote that triggers it</th><th></th></tr></thead><tbody>${p[
				key
			]
				.map(
					(o, i) =>
						`<tr data-cat="${key}" data-i="${i}"><td><input data-k="label" value="${esc(o.label)}"></td><td><input data-k="why" value="${esc(o.why)}"></td><td>${o.evidence ? `“${esc(o.evidence.quote)}”${cite(o.evidence)}` : `<em>${o.origin}</em>`}</td><td><button type="button" data-del="${key}:${i}" aria-label="Remove">×</button></td></tr>`,
				)
				.join(
					"",
				)}</tbody></table><button type="button" data-add="${key}">Add item</button>`;
		out.innerHTML = `<p class="pj-mode">${esc(modeLabel(p))} · <strong>${esc(verifiedLine(p))}</strong></p>
${p.warnings.map((w) => `<p class="pj-warn">${esc(w)}</p>`).join("")}
<h2>The proposal card</h2><div class="pj-card">
${field("card.name", c.name, "Name")}${field("card.promise", c.promise, "Promise")}
<label class="pj-field">Price<input data-path="card.price.text" value="${esc(c.price.text)}">${cite(c.price.evidence)}</label>
${field("card.asks.money", c.asks.money, "Asks: money")}${field("card.asks.time", c.asks.time, "Asks: time")}${field("card.asks.data", c.asks.data, "Asks: data")}${field("card.asks.risk", c.asks.risk, "Asks: risk")}
${field("card.messages.A", c.messages.A, "Message A")}${field("card.messages.B", c.messages.B, "Message B")}
<p>Audience: ${c.audience.map((a) => esc(a.text) + cite(a.evidence)).join(" · ") || "<em>none</em>"}</p>
<p>Channels: ${c.channels.map((a) => esc(a.text) + cite(a.evidence)).join(" · ") || "<em>none</em>"}</p></div>
<h2>Claims (${p.claims.length})</h2><ol class="pj-claims">${p.claims.map((x) => `<li>${esc(x.claim)} <q>${esc(x.quote)}</q>${cite(x)}</li>`).join("")}</ol>
<h2>Contradictions (${p.contradictions.length})</h2><ul class="pj-contra">${p.contradictions.map((x) => `<li><q>${esc(x.a.quote)}</q>${cite(x.a)} <span>vs</span> <q>${esc(x.b.quote)}</q>${cite(x.b)}<br>${esc(x.why)}</li>`).join("") || "<li><em>None found.</em></li>"}</ul>
<h2>Catalogues</h2>${catalogue("objections", "Objections")}${catalogue("changes", "Changes")}
${p.verification.dropped.length ? `<details><summary>Dropped items (${p.verification.dropped.length})</summary><ul>${p.verification.dropped.map((d) => `<li>${esc(d.kind)} ${esc(d.id)}: ${esc(d.reason)}</li>`).join("")}</ul></details>` : ""}
<p class="pj-note">${esc(p.verification.normalisation)}</p>
<div class="pj-row"><button type="button" id="pj-save">Save proposal.json</button><span id="pj-saved" role="status"></span></div>`;
		for (const inp of out.querySelectorAll("[data-path]"))
			inp.addEventListener("change", () => {
				const keys = inp.dataset.path.split(".");
				let o = proposal;
				for (const k of keys.slice(0, -1)) o = o[k];
				const last = keys.at(-1);
				if (typeof o[last] === "object" && o[last] !== null)
					o[last].text = inp.value;
				else o[last] = inp.value;
			});

		for (const inp of out.querySelectorAll("tr[data-cat] input"))
			inp.addEventListener("change", () => {
				const tr = inp.closest("tr");
				proposal[tr.dataset.cat][Number(tr.dataset.i)][inp.dataset.k] =
					inp.value;
			});

		out.addEventListener("click", (ev) => {
			const t = ev.target;
			if (t.dataset.cite) view(JSON.parse(t.dataset.cite));
			if (t.dataset.del) {
				const [k, i] = t.dataset.del.split(":");
				proposal[k].splice(Number(i), 1);
				showProposal();
			}
			if (t.dataset.add) {
				const list = proposal[t.dataset.add];
				list.push({
					id: `${t.dataset.add[0]}m${list.length + 1}`,
					label: "New item",
					why: "",
					origin: "manual",
					evidence: null,
				});
				showProposal();
			}
		});
		out.querySelector("#pj-save").addEventListener("click", async () => {
			const s = out.querySelector("#pj-saved");
			try {
				await api("/api/intake/save", { id: load.id, proposal });
				s.textContent = "Saved. Every quote still matches its file.";
			} catch (e) {
				s.textContent = e.message;
			}
			});
	}
	// Enlace directo: /project?id=<proyecto> o ?run=<corrida sim-...>: abre ese proyecto
	// (archivos por /api/intake/project y propuesta guardada por /api/intake/proposal).
	// Una corrida empaquetada trae su proyecto dentro del bundle: ?run=<id>&file=<archivo>&line=<n> lo abre en su línea.
	const params = new URLSearchParams(location.search);
	const linked = params.get("id") || projectOfRun(params.get("run"));
	if (linked) loadLinked(linked);
	else if (params.get("run")) showRunFile(params.get("run"), params.get("file"), Number(params.get("line")));
	async function showRunFile(run, file, line) {
		const box = root.querySelector("#pj-loaded");
		try {
			const q = new URLSearchParams();
			if (file) q.set("file", file);
			if (line > 0) q.set("line", String(line));
			const j = await api(`/api/runs/${encodeURIComponent(run)}/project?${q}`);
			const n = j.line > 0 ? j.line : 1;
			const lines = String(j.text ?? "").split(/\r?\n/);
			const from = Math.max(0, n - 6);
			box.innerHTML = `<p><strong>${esc(j.file)}</strong> · run ${esc(run)}</p><p class="pj-note">Read-only: this project ships inside the run bundle.</p>`;
			const dlg = root.querySelector("#pj-file-view");
			dlg.querySelector("pre").innerHTML =
				`<b>${esc(j.file)}</b>\n` +
				lines
					.slice(from, n + 5)
					.map(
						(l, i) =>
							`<span class="${from + i + 1 === n ? "pj-hit" : ""}">${String(from + i + 1).padStart(5)}  ${esc(l)}</span>`,
					)
					.join("\n");
			dlg.showModal();
		} catch (e) {
			if (box) box.innerHTML = `<p class="pj-error">${esc(e.message)}</p>`;
		}
	}
	async function loadLinked(id) {
		const box = root.querySelector("#pj-loaded");
		try {
			const p = await api(`/api/intake/project?id=${encodeURIComponent(id)}`);
			const text = p.files.reduce((n, f) => n + String(f.text ?? "").length, 0);
			load = {
				id: p.id,
				files: p.files,
				skipped: [],
				tokens_estimate: Math.ceil(text / 4),
				fits: true,
				replay: false,
			};
			files = p.files;
			await showLoaded();
			const saved = await api(
				`/api/intake/proposal?id=${encodeURIComponent(id)}`,
			).catch(() => null);
			if (saved) {
				proposal = saved;
				showProposal();
			}
		} catch (e) {
			if (box) box.innerHTML = `<p class="pj-error">${esc(e.message)}</p>`;
		}
	}
}
