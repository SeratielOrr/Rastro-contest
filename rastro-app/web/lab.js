import { campaignSummary } from "./campaign-report.js";
import { icon } from "./icons.js";

const options = {
	priceMXN: [
		"Precio de la oferta",
		"MXN",
		"El precio se revela al llegar a esa etapa. Observa si cambia la intención cuando más Mins pueden pagarlo.",
		0,
		1000000,
		0.01,
	],
	coverage: [
		"Cobertura directa",
		"%",
		"Es la parte de la población que recibe el mensaje directamente. La difusión entre Mins puede ampliar ese alcance.",
		10,
		100,
		1,
	],
	income: [
		"Ingreso mensual de referencia",
		"MXN",
		"Aplica el mismo ingreso de referencia a los segmentos activos. Cada Min conserva su variación individual y su margen de gasto.",
		0,
		1000000,
		1,
	],
	fit: [
		"Afinidad de los segmentos",
		"/ 100",
		"Asigna la misma afinidad base a los segmentos activos. Los intereses y el intervalo de edad se conservan.",
		0,
		100,
		1,
	],
	clarity: [
		"Claridad",
		"/ 100",
		"Cambia la claridad supuesta en ambos titulares sin reescribirlos. Observa la lectura del mensaje.",
		0,
		100,
		1,
	],
	proof: [
		"Respaldo",
		"/ 100",
		"Cambia cuánto respaldo suponemos que perciben los Mins en ambos titulares. Contrasta apoyo y crítica con alcance.",
		0,
		100,
		1,
	],
	pressure: [
		"Presión",
		"/ 100",
		"Aplica el mismo nivel de presión a ambos titulares. Comprueba si cambia la respuesta al mensaje.",
		0,
		100,
		1,
	],
};
const labels = {
	reach: "Alcance",
	attention: "Atención",
	engagement: "Participación",
	support: "Apoyo",
	criticism: "Crítica",
	silent: "Silencio",
	intent: "Intención",
	affordable: "Pueden pagar",
};
const arms = ["A", "B"];
const segment = (k) => k === "fit" || k === "income";
const cue = (k) => ["clarity", "pressure", "proof"].includes(k);
const direct = (c) => c.segments.reduce((sum, s) => sum + s.direct, 0);
const number = (x) => x.toLocaleString("es-MX", { maximumFractionDigits: 2 });
const html = (v) =>
	String(v).replace(
		/[&<>"']/g,
		(x) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				x
			],
	);
function original(c, k) {
	if (segment(k))
		return c.segments.filter((s) => s.count).map((s) => [s.name, s[k]]);
	if (cue(k)) return arms.map((arm) => [arm, c.signals[arm][k]]);
	return [
		["", k === "coverage" ? (100 * direct(c)) / c.population : c.priceMXN],
	];
}
function suggestion(c, k) {
	const v = original(c, k)[0][1];
	if (k === "priceMXN")
		return v === 0
			? 149
			: v > 500000
				? Math.round(v / 2)
				: Math.round(v * 200) / 100;
	if (k === "income") return v > 10000 ? 5000 : 18000;
	return v > 50 ? 25 : 85;
}
export function labConfig(c, key, value) {
	if (!Object.hasOwn(options, key)) throw Error("Selecciona un supuesto.");
	const [, , , min, max, step] = options[key];
	if (
		!Number.isFinite(value) ||
		value < min ||
		value > max ||
		(step === 1
			? !Number.isInteger(value)
			: value !== Math.round(value * 100) / 100)
	)
		throw Error(
			`Usa un valor de ${number(min)} a ${number(max)}${step === 1 ? " sin decimales" : " con hasta dos decimales"}.`,
		);
	const next = structuredClone(c);
	if (key === "coverage") {
		if (Math.round((c.population * value) / 100) === direct(c))
			throw Error(
				"Elige otra cobertura para cambiar el número de entregas directas.",
			);
		next.delivery = "coverage";
		next.budgetMXN = 0;
		next.coverage = value;
	} else {
		if (original(c, key).every(([, n]) => n === value))
			throw Error("Prueba un valor diferente del actual.");
		if (segment(key)) {
			next.mode = "manual";
			for (const s of next.segments) if (s.count) s[key] = value;
		} else if (cue(key)) {
			next.signalMode = "manual";
			for (const a of arms) next.signals[a][key] = value;
		} else next.priceMXN = value;
	}
	return next;
}

function finalCounts(data) {
	const { all } = campaignSummary(data);
	const affordable = data.people.filter(
		(p) => p.min.availableMXN >= data.campaign.priceMXN,
	).length;
	return Object.fromEntries(
		arms.map((a) => [a, { ...all[a].at(-1), affordable }]),
	);
}
const change = (n) => `${n > 0 ? "+" : ""}${number(n)}`;
function results(report) {
	const { before, after, trial } = report;
	const n = trial.population;
	const block = (a) => {
		const left = before[a],
			right = after[a];
		const rows = Object.entries(labels).map(([key, label]) => {
			const diff = right[key] - left[key];
			return `<tr><th scope="row">${label}</th><td>${number(left[key])}</td><td>${number(right[key])}</td><td>${change(diff)}<span>${change((100 * diff) / n)} pp</span></td></tr>`;
		});
		return `<section><div class="lab-arm"><b>${a}</b><span>${html(trial.headlines[a])}</span></div>
		<table><thead><tr><th>Personas</th><th>Antes</th><th>Después</th><th>Cambio</th></tr></thead><tbody>${rows.join("")}</tbody></table></section>`;
	};
	const caption = arms
		.map((a) => {
			const diff = after[a].intent - before[a].intent;
			return `${a} · ${diff ? change(diff) : "Sin cambio"}`;
		})
		.join("  /  ");
	const [label, unit] = options[report.variable];
	const from = original(report.reference, report.variable)
		.map(([, v]) => number(v))
		.join(" / ");
	return `<div class="lab-reading"><b>${label} · ${from} → ${number(report.value)} ${unit}</b><small>Cambio en personas con intención</small><strong>${caption}</strong><span>${number(n)} Mins por variante · Cierre del día ${trial.days}</span></div>
	<div class="lab-tables">${arms.map(block).join("")}</div>
	<p class="lab-note">Cada columna cuenta personas únicas. El cambio en puntos porcentuales (pp) usa toda la población. «Pueden pagar» incluye a quienes nunca vieron el anuncio. El silencio es alcance sin participación. La participación incluye críticas y la intención no garantiza una compra.</p>
	<div class="lab-links"><button class="outline" id="labSave">${icon("download")} Guardar comparación</button><button class="go" id="labPlay">${icon("play")} Explorar el nuevo mapa</button></div>`;
}
export function showLab(data, { dialog, back, saveFile, play }) {
	const c = data.campaign;
	const select = Object.entries(options)
		.map(([key, [label]]) => `<option value="${key}">${label}</option>`)
		.join("");
	dialog(
		`${c.name} · Laboratorio`,
		"¿Qué pasa si cambias una variable?",
		`
	<section id="labRoot">
	<div class="lab-links"><button class="textLink" id="labBack">${icon("left")} Volver al informe</button><span>Semilla ${c.seed} · ${number(c.population)} Mins</span></div>
	<p>Elige un supuesto y vuelve a simular. Conservamos los dos titulares y comparamos cada uno con su propio resultado original.</p>
	<form id="labForm" novalidate><fieldset id="labInputs">
	<label class="field">Supuesto<select id="labFactor">${select}</select></label>
	<label class="field"><span id="labLabel"></span><input id="labValue" type="number" required inputmode="decimal" aria-describedby="labOriginal labHint"></label>
	<button type="submit" class="go" id="labRun">${icon("compare")} Simular cambio</button></fieldset></form>
	<div id="labOriginal"></div><p id="labHint" class="lab-note"></p>
	<p id="labStatus" role="status"></p>
	<div id="labResult" tabindex="-1"></div>
	<p class="lab-note">Simulación sintética, una semilla. El cálculo se hace en tu servidor local y no se envía a ningún proveedor.</p>
	</section>`,
		true,
	);
	const el = (id) => document.getElementById(`lab${id}`);
	const root = el("Root"),
		factor = el("Factor"),
		value = el("Value"),
		box = el("Result"),
		status = el("Status"),
		fields = el("Inputs");
	const sheet = root.closest("dialog");
	let pending = null;
	function clear() {
		status.textContent = "";
		box.replaceChildren();
	}
	function update() {
		clear();
		const k = factor.value;
		const [, unit, hint, min, max, step] = options[k];
		el("Label").textContent = `Nuevo valor · ${unit}`;
		Object.assign(value, { min, max, step, value: suggestion(c, k) });
		const old = original(c, k)
			.map(([label, n]) => `${label ? `${label} ` : ""}${number(n)}`)
			.join(" · ");
		el("Original").textContent = `Referencia · ${old} ${unit}`;
		el("Hint").textContent =
			hint +
			(k === "coverage" && c.delivery === "budget"
				? " En esta prueba la cuota directa sustituye el cálculo por inversión."
				: "");
	}
	update();
	factor.onchange = update;
	value.oninput = clear;
	el("Back").onclick = () => {
		pending?.abort();
		back();
	};
	el("Form").onsubmit = async (event) => {
		event.preventDefault();
		if (pending) return;
		clear();
		const ctrl = new AbortController();
		const cancel = () => ctrl.abort();
		try {
			const key = factor.value,
				amount = value.valueAsNumber;
			const config = labConfig(c, key, amount);
			if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
				throw Error("Abre el servidor local para repetir la simulación.");
			pending = ctrl;
			sheet?.addEventListener("close", cancel);
			fields.disabled = true;
			status.textContent = "Repitiendo la campaña en tu equipo…";
			const res = await fetch("/api/campaign", {
				method: "POST",
				mode: "same-origin",
				redirect: "error",
				signal: ctrl.signal,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(config),
			});
			const next = await res.json();
			if (!root.isConnected || ctrl.signal.aborted) return;
			if (!res.ok) throw Error(next.error || "No se pudo calcular el cambio.");
			if (
				next.mode !== "campaign" ||
				next.seed !== c.seed ||
				next.campaign.population !== c.population ||
				next.campaign.days !== c.days ||
				arms.some((a) => next.headlines[a] !== c.headlines[a])
			)
				throw Error("La corrida no coincide con la referencia.");
			const report = {
				synthetic: true,
				variable: key,
				value: amount,
				reference: c,
				trial: next.campaign,
				originalRun: data.run,
				trialRun: next.run,
				before: finalCounts(data),
				after: finalCounts(next),
			};
			box.innerHTML = results(report);
			el("Save").onclick = () => saveFile(report, "rastro-sensibilidad.json");
			el("Play").onclick = () => play(next);
			status.textContent = "";
			box.focus({ preventScroll: true });
			box.scrollIntoView({ block: "nearest" });
		} catch (err) {
			if (!ctrl.signal.aborted && root.isConnected)
				status.textContent =
					err instanceof TypeError
						? "No se pudo contactar al servidor local. Revisa que siga abierto."
						: err.message;
		} finally {
			sheet?.removeEventListener("close", cancel);
			fields.disabled = false;
			pending = null;
		}
	};
}
