// T13 · De una propuesta (proposal.json de T09, o «bolsillo») a la especificación del runner (runner-spec-1). Sin red y sin reglas:
// no importa comun.mjs, así que las pruebas y el servidor pueden leerla sin fijar MINS_REGLAS.
import { createHash } from "node:crypto";

export const FORMAT = "runner-spec-1";
// [A] Tipo de cambio fijo para mostrar a los Mins un precio en pesos cuando el proyecto cobra en otra moneda. Se declara en
// cada corrida (spec.price.rate) y se puede cambiar con --usd-mxn. No es un dato oficial.
export const RATES_MXN = { MXN: 1, USD: 18, EUR: 19.5 };
// Ejes de la fórmula (lectura de fenotipo.mjs) que el intake de T09 todavía no llena: los de Bolsillo escritos a mano
// (mins/propuestas/bolsillo.json), con el precio de la propuesta. Sigue siendo específico de Bolsillo; ver SIMULATE.md.
export const DEFAULT_AXES = {
	ofrece: { dinero: 0.5, tiempo: 0, energia: 0.1, estatus: 0 },
	pide: { tiempoMin: 30, energia: 0.4, riesgo: 0.2 },
	mensaje: { claridad: 0.8, prueba: 0.85, presion: 0, temas: [] },
};
// Texto del llamado a la acción cuando la tarjeta no trae uno (la tarjeta de T09 no tiene CTA).
export const DEFAULT_CTA = "Probarlo";
export const BOLSILLO_GAPS = ["precio", "ingreso_irregular", "desconfianza_fraude", "promesa_exagerada", "sin_tarjeta_efectivo", "no_lo_necesita", "sin_tiempo", "complicado", "ninguno"];
export const BOLSILLO_CHANGES = ["mas_barato", "prueba_sin_tarjeta", "pago_efectivo", "recomendacion", "promesa_honesta", "version_negocio", "mas_simple", "ninguno_no", "ya_probaria"];
// Ítems que no cuentan como «principal» en el informe exacto (los mismos papeles que en informe-sector-10.mjs).
export const NOT_MAIN_GAP = ["ninguno", "none"];
export const NOT_MAIN_CHANGE = ["ninguno_no", "ya_probaria", "no-change", "as-is"];
export const NO_MODEL = "sin_modelo";

const sha = (s) => createHash("sha256").update(s).digest("hex");
const slug = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "proposal";

export class SpecError extends Error {}

export function bolsilloSpec(message = "A") {
	if (message !== "A" && message !== "B") throw new SpecError("message must be A or B");
	return { format: FORMAT, id: `bolsillo-${message.toLowerCase()}`, kind: "bolsillo", name: "Bolsillo", message, source: "mins/corridas-contest/protocolo-contest.json",
		price: { amount: 149, currency: "MXN", mxn: 149, rate: 1, asks_money: true }, warnings: [] };
}

// Precio en pesos: cantidad × tipo de cambio. Sin cantidad, la propuesta no pide dinero (el candado no aplica) y se avisa.
export function priceOf(card, rates = RATES_MXN) {
	const p = card?.price ?? {};
	const amount = typeof p.amount === "number" && Number.isFinite(p.amount) && p.amount >= 0 ? p.amount : null;
	const currency = (p.currency || "MXN").toUpperCase();
	if (amount === null) return { amount: null, currency, mxn: 0, rate: null, asks_money: false, text: p.text ?? "" };
	const rate = rates[currency];
	if (rate === undefined) throw new SpecError(`No exchange rate for ${currency}. Give one with --rate ${currency}=<MXN per unit>.`);
	const mxn = Math.round(amount * rate * 100) / 100;
	return { amount, currency, mxn, rate, asks_money: mxn > 0, text: p.text ?? "" };
}

const item = (o) => ({ id: o.id, label: o.label, ...(o.evidence ? { quote: { file: o.evidence.file, line: o.evidence.line, text: o.evidence.quote } } : {}) });

// proposal.json (proposal-1, T09) → runner-spec-1
export function specFromProposal(p, { message = "A", source = null, rates = RATES_MXN, axes = null } = {}) {
	if (p?.format === FORMAT) return p;
	if (p?.version !== "proposal-1") throw new SpecError("Not a proposal.json from the intake (version proposal-1) nor a runner spec.");
	if (p.reader?.invalid) throw new SpecError(`The proposal is marked invalid (${p.reader.invalid}). Fix it in the project room first.`);
	const card = p.card;
	const name = card.name?.text?.trim() || p.project?.id || "Proposal";
	const texto = card.messages?.[message]?.text?.trim();
	if (!texto) throw new SpecError(`The proposal has no message ${message}.`);
	const objections = (p.objections ?? []).map(item), changes = (p.changes ?? []).map(item);
	if (objections.length < 3 || changes.length < 3) throw new SpecError("The proposal needs at least 3 objections and 3 changes in its catalogues.");
	for (const list of [objections, changes]) {
		const ids = new Set();
		for (const o of list) { if (ids.has(o.id)) throw new SpecError(`Duplicate catalogue id ${o.id}.`); ids.add(o.id); }
	}
	const price = priceOf(card, rates);
	const warnings = [];
	if (price.amount === null) warnings.push("No price amount in the proposal: it is treated as free, so the money lock does not apply.");
	if (price.currency !== "MXN" && price.amount !== null) warnings.push(`Price converted to MXN at a fixed rate of ${price.rate} per ${price.currency} (an assumption, not an official rate).`);
	if (!axes) warnings.push("The formula axes (what the offer gives and asks: time, effort, risk, clarity, proof) are Bolsillo's hand-written values with this proposal's price.");
	const ax = axes ?? DEFAULT_AXES;
	const id = `${slug(name)}-${message.toLowerCase()}`;
	return {
		format: FORMAT, id, kind: "generic", name, message, source,
		oferta: { nombre: name, brief: card.promise?.text?.trim() || name, precioMXN: price.mxn, cta: DEFAULT_CTA },
		mensaje: { id: `sim_${sha(`${name}|${texto}`).slice(0, 10)}`, tipo: "anuncio", autor: `Anuncio patrocinado de ${name}`, texto },
		prop: { nombre: name, ofrece: { ...ax.ofrece }, pide: { dineroMXN: price.mxn, ...ax.pide }, mensaje: { ...ax.mensaje } },
		price, objections, changes, warnings,
		card: { name, promise: card.promise?.text ?? "", price_text: price.text, messages: { A: card.messages?.A?.text ?? "", B: card.messages?.B?.text ?? "" } },
	};
}

export function gapIds(spec) { return spec.kind === "bolsillo" ? BOLSILLO_GAPS : spec.objections.map((o) => o.id); }
export function changeIds(spec) { return spec.kind === "bolsillo" ? BOLSILLO_CHANGES : spec.changes.map((o) => o.id); }

export const MODES = {
	replay: "Replay: a bundled run, no model",
	formula: "Formula: no model, intention from rules only",
	quick: "Quick: 300 Mins",
	full: "Full: 10,000 Mins",
};
export function modeLabel(mode, n) {
	if (mode === "quick") return `Quick: ${n ?? 300} Mins`;
	if (mode === "full") return `Full: ${(n ?? 10000).toLocaleString("en-US")} Mins`;
	return MODES[mode];
}