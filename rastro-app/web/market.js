import { family } from "./map.js";
import { market } from "./target.js";
import { icon } from "./icons.js";

const dimensions = {
	segment: "Segmento",
	age: "Edad",
	interest: "Gustos",
	mindset: "Mentalidad",
	wealth: "Nivel económico",
	profile: "Perfil combinado",
};
const conditions = {
	all: "Todos los Mins",
	qualified: "Respuesta favorable",
	exposed: "Recibieron el titular",
	read: "Leyeron",
	canPay: "Cubren el precio",
	support: "Apoyaron",
	criticism: "Criticaron",
	intent: "Mostraron intención",
};
const escape = (value) =>
	String(value ?? "").replace(
		/[&<>"']/g,
		(char) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				char
			],
	);
const normalize = (text) =>
	text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
const number = (value) => value.toLocaleString("es-MX");
const money = (value) => "$" + number(value) + " MXN";
const decimal = (n) =>
	n == null ? "—" : n > 0 && n < 0.05 ? "<0.1" : n.toFixed(1);
const percentage = (n) => (n == null ? "—" : escape(decimal(n)) + " %");
const options = (pairs) =>
	pairs
		.map(
			([id, label]) =>
				`<option value="${escape(id)}">${escape(label)}</option>`,
		)
		.join("");
const pageSize = 5;

function dayLabels(campaign) {
	const format = new Intl.DateTimeFormat("es-MX", {
		day: "numeric",
		month: "short",
		timeZone: "UTC",
	});
	const start = Date.parse(campaign.start + "T00:00:00Z");
	return Array.from({ length: campaign.days }, (_, index) => [
		index + 1,
		`Día ${index + 1} · ${format.format(start + index * 86400000)}`,
	]);
}

function rankedRow(row, index, current) {
	const status = row.eligible ? "" : " · Exploratorio";
	return `<button type="button" class="market-row market-grid" aria-pressed="${current}" data-market-row="${index}" aria-controls="marketDetail">
		<span class="market-cohort"><strong>${escape(row.label)}</strong>
			<span>${number(row.population)} ${row.population === 1 ? "Min" : "Mins"}${status}</span></span>
		<span class="market-volume">${number(row.qualified)} <span>de</span> ${number(row.reach)}</span>
		<span class="market-rate"><span class="market-track" aria-hidden="true"><i style="width:${row.rate ?? 0}%"></i></span>${percentage(row.rate)}</span>
		<span class="market-rank">${row.reach ? escape(decimal(row.rank)) : "—"}</span>
		${icon("right", 16)}
	</button>`;
}

function minRow(member) {
	const {
		person: p,
		qualified,
		exposed,
		read,
		canPay,
		criticism,
		intent,
		support,
	} = member;
	const m = p.min;
	const status = !exposed
		? "Sin exposición"
		: qualified
			? "Favorable"
			: criticism
				? "Crítica"
				: intent
					? "Intención"
					: support
						? "Apoyo"
						: read
							? "Leyó"
							: "Sin lectura";
	return `<button type="button" data-market-min="${escape(p.id)}" class="market-min">
		<img src="/sprites/${escape(family(p))}/idle.svg" alt="">
		<span class="market-person"><strong>${escape(p.alias)}</strong><span>${escape(m.code)}</span></span>
		<span class="market-tastes">${m.age} años · ${escape(m.mindset)}<span>${m.interests.map(escape).join(" · ")}</span></span>
		<span class="market-budget">${money(m.availableMXN)}<span>${canPay ? "Cubre el precio" : "No lo cubre"}</span></span>
		<span class="market-result${qualified ? " market-good" : ""}">${status}</span>
		${icon("right", 16)}
	</button>`;
}

export function showMarket(
	data,
	{ dialog, back, openMin, saveFile },
	state = {},
) {
	const c = data.campaign;
	const view = {
		arm: state.arm === "B" ? "B" : "A",
		day: Math.max(1, Math.min(c.days, Number(state.day) || c.days)),
		segment: state.segment || "",
		dimension: state.segment || data.groups.length === 1 ? "age" : "segment",
	};
	const segments = [
		["", "Todos los segmentos"],
		...data.groups.map((g) => [g.id, g.name]),
	];
	dialog(
		c.name,
		"Mercado objetivo",
		`
	<section class="market" id="marketRoot">
		<div class="market-tools">
			<button id="marketBack">${icon("left", 16)} Volver al informe</button>
			<a id="marketCity" class="market-city" href="/ciudad">Ver en la ciudad</a>
			<button id="marketSave">${icon("download", 16)} Descargar comparación</button>
		</div>
		<div class="market-filters">
			<label>Comparar por<select id="marketDimension">${options(Object.entries(dimensions))}</select></label>
			<label>Segmento<select id="marketSegment">${options(segments)}</select></label>
			<label>Acumulado hasta<select id="marketDay">${options(dayLabels(c))}</select></label>
			<div>Titular<div class="market-switch" role="group" aria-label="Elegir titular">
				<button data-market-arm="A">A</button><button data-market-arm="B">B</button>
			</div></div>
		</div>
		<div id="marketFinding" aria-live="polite"></div>
		<details class="market-method"><summary>Cómo se comparan los perfiles</summary>
			<p>Una respuesta favorable requiere haber recibido y leído el titular, poder cubrir el precio y haber mostrado apoyo o intención sin criticar. La tasa divide esos casos entre los Mins alcanzados. Un Min puede apoyar el titular antes de ver el precio. Revisa la intención por separado.</p>
			<p>El índice divide los casos favorables entre el alcance más 30 y multiplica por 100. Este ajuste reduce la influencia de los grupos pequeños. Para proponer un perfil se exigen al menos 30 alcanzados y 3 casos favorables.</p>
			<p>Un Min puede tener varios gustos. El nivel económico se calcula en relación con el ingreso de referencia del segmento. El perfil combinado cruza edad, mentalidad y nivel económico.</p>
		</details>
		<div id="marketTable"></div>
		<div id="marketDetail" tabindex="-1"></div>
	</section>`,
		true,
	);

	const el = (id) => document.getElementById("market" + id);
	let rows = [],
		page = 0,
		picked = 0,
		limit = 8,
		filtered = [];
	const root = el("Root");

	// C16 · Abre la ciudad con el mismo corte: variante, día y segmento.
	function cityLink() {
		const q = new URLSearchParams({ arm: view.arm, dia: String(view.day), run: data.run });
		const pop = data.people?.length;
		q.set("caso", pop === 10000 ? "bolsillo" : `bolsillo-${pop}`);
		if (view.segment) q.set("segmento", view.segment);
		el("City").href = `/ciudad?${q}`;
	}
	function render() {
		cityLink();
		rows = market(data, { ...view });
		const best = rows.find((row) => row.eligible);
		const tied = best
			? rows.filter(
					(row) => row.eligible && Math.abs(row.rank - best.rank) < 1e-9,
				)
			: [];
		picked = Math.max(0, rows.indexOf(best));
		page = Math.floor(picked / pageSize);
		root.querySelectorAll("[data-market-arm]").forEach((b) => {
			b.setAttribute("aria-pressed", String(b.dataset.marketArm === view.arm));
			b.title = data.headlines[b.dataset.marketArm];
		});
		const note =
			{
				interest: "Los gustos se superponen.",
				wealth: "El nivel es relativo a cada segmento.",
				profile: "Se combinan edad, mentalidad y nivel económico.",
			}[view.dimension] || "";
		el("Finding").innerHTML =
			`<div class="market-finding${best ? "" : " market-limited"}">
			<div><small>${best ? "Hipótesis para probar" : "Muestra insuficiente"}</small>
				<h3>${tied.length > 1 ? `${tied.length} grupos comparten el primer puesto` : best ? escape(best.label) : "Aún no hay un perfil con base suficiente"}</h3>
				<p>${
					tied.length > 1
						? "El índice ajustado coincide. Compara el alcance antes de elegir a quién entrevistar."
						: best
							? `${number(best.qualified)} respuestas favorables de ${number(best.reach)} Mins alcanzados. Intenciones en el grupo · ${number(best.intent)}.`
							: "Se requieren 30 Mins alcanzados y 3 respuestas favorables por grupo."
				} Datos ficticios. ${note}</p>
			</div>${tied.length > 1 ? `<div class="market-mainRate">${escape(decimal(best.rank))}<span>Índice común</span></div>` : best ? `<div class="market-mainRate">${percentage(best.rate)}<span>Tasa favorable</span></div>` : ""}
		</div><div class="market-headline"><b>Titular ${view.arm}</b> ${escape(data.headlines[view.arm])}</div>`;
		table();
		detail();
	}

	function table() {
		const from = page * pageSize;
		el("Table").innerHTML = `
		<div class="market-grid market-columns">
			<span>${dimensions[view.dimension]}</span><span>Favorables</span>
			<span>Tasa</span><span>Índice</span>
		</div>
		${rows
			.slice(from, from + pageSize)
			.map((row, i) => rankedRow(row, from + i, picked === from + i))
			.join("")}
		${!rows.length ? "<p>No hay perfiles en este segmento.</p>" : ""}
		${
			rows.length > pageSize
				? `<div class="market-pages">
			<button data-market-page="-1" ${from === 0 ? "disabled" : ""}>${icon("left", 16)} Anterior</button>
			<span>${from + 1}–${Math.min(rows.length, from + pageSize)} de ${rows.length}</span>
			<button data-market-page="1" ${from + pageSize >= rows.length ? "disabled" : ""}>Siguiente ${icon("right", 16)}</button>
		</div>`
				: ""
		}`;
	}

	function detail() {
		const row = rows[picked];
		if (!row) {
			el("Detail").replaceChildren();
			return;
		}
		const metrics = [
			["Alcance", row.reach],
			["Lectura", row.attention],
			["Con presupuesto", row.affordable],
			["Apoyo", row.support],
			["Crítica", row.criticism],
			["Intención", row.intent],
		];
		el("Detail").innerHTML = `
			<div class="market-tools"><h3>${escape(row.label)}</h3><button id="marketTop">Comparar perfiles ↑</button></div>
			<p>Acumulado al día ${view.day} · Titular ${view.arm} · Precio de ${money(c.priceMXN)}</p>
			<div class="market-totals">${metrics.map(([label, n]) => `<span>${label}<b>${number(n)}</b></span>`).join("")}</div>
			<p>El presupuesto se cuenta entre quienes recibieron el titular. Las reacciones pueden coincidir.</p>
			<div class="market-search">
				<label>Explorar Mins<input id="marketSearch" type="search" placeholder="Nombre, código, edad o gusto"></label>
				<label>Filtrar por<select id="marketCondition">${options(Object.entries(conditions))}</select></label>
			</div>
			<div id="marketCount" role="status"></div><div id="marketMembers"></div>`;
		el("Search").oninput = filter;
		el("Condition").onchange = filter;
		el("Top").onclick = () => {
			el("Dimension").focus({ preventScroll: true });
			root.scrollIntoView({ block: "start" });
		};
		filter();
	}
	function filter() {
		const query = normalize(el("Search").value),
			condition = el("Condition").value;
		filtered = rows[picked].members.filter((member) => {
			if (condition === "canPay" && !member.exposed) return false;
			if (condition !== "all" && !member[condition]) return false;
			if (!query) return true;
			const { alias, min } = member.person;
			return normalize(
				[
					alias,
					min.code,
					min.age,
					min.wealth,
					min.mindset,
					...min.interests,
				].join(" "),
			).includes(query);
		});
		limit = 8;
		el("Count").textContent = filtered.length
			? `${number(filtered.length)} ${filtered.length === 1 ? "Min" : "Mins"} · Elige uno para ver su ficha en el mapa.`
			: "Sin coincidencias. Prueba otro código o cambia el filtro.";
		members();
	}
	function members() {
		el("Members").innerHTML =
			filtered.slice(0, limit).map(minRow).join("") +
			(filtered.length > limit
				? `<button id="marketMore">Ver ${Math.min(8, filtered.length - limit)} más ${icon("down", 15)}</button>`
				: "");
	}
	for (const k of ["Day", "Dimension", "Segment"]) {
		const field = k.toLowerCase();
		el(k).value = view[field];
		el(k).onchange = () => {
			view[field] = k === "Day" ? Number(el(k).value) : el(k).value;
			render();
		};
	}
	el("Back").onclick = () => back();
	el("Save").onclick = () =>
		saveFile(
			{
				campaign: c.name,
				run: data.run,
				seed: data.seed,
				...view,
				headline: data.headlines[view.arm],
				synthetic: true,
				rows: rows.map(({ members, ...summary }) => summary),
			},
			`mercado-${view.arm}-dia-${view.day}.json`,
		);
	root.onclick = (e) => {
		const b = e.target.closest("button");
		if (!b) return;
		const d = b.dataset;
		if (d.marketArm) {
			view.arm = d.marketArm;
			render();
		}
		if (d.marketPage) {
			page += Number(d.marketPage);
			picked = page * pageSize;
			table();
			detail();
			el("Table").querySelector("button").focus();
		}
		if (d.marketRow !== undefined) {
			picked = Number(d.marketRow);
			table();
			detail();
			el("Detail").focus({ preventScroll: true });
			el("Detail").scrollIntoView({ block: "start" });
		}
		if (d.marketMin) openMin(view.arm, d.marketMin, view.day);
		if (b.id === "marketMore") {
			const previous = limit;
			limit += 8;
			members();
			el("Members").children[previous]?.focus();
		}
	};
	render();
}
