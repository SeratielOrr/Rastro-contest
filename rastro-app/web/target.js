const yes = new Set(["like", "recommend", "defend"]);
const no = new Set(["dislike", "criticize"]);
const dimensions = [
	"segment",
	"age",
	"interest",
	"mindset",
	"wealth",
	"profile",
];
const bucket = (n) =>
	n < 25
		? "18–24"
		: n < 35
			? "25–34"
			: n < 45
				? "35–44"
				: n < 55
					? "45–54"
					: n < 65
						? "55–64"
						: "65–90";
const flags = [
	"exposed",
	"read",
	"canPay",
	"support",
	"criticism",
	"intent",
	"qualified",
];
const fields = [
	"reach",
	"attention",
	"affordable",
	"support",
	"criticism",
	"intent",
	"qualified",
];
// Igual que la afinidad del Min. Se conserva la primera grafía visible.
const interestKey = (label) =>
	label.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
function participation(data, arm, day, segment) {
	const result = new Map();
	for (const person of data.people) {
		if (!person.min || (segment && person.home !== segment)) continue;
		const canPay = person.min.availableMXN >= data.campaign.priceMXN;
		result.set(person.id, {
			person,
			canPay,
			exposed: false,
			read: false,
			support: false,
			criticism: false,
			intent: false,
			qualified: false,
		});
	}
	for (const e of data[arm].events) {
		if (e.round > day) continue;
		const m = result.get(e.person);
		if (!m) continue;
		if (e.action === "expose") m.exposed = true;
		else if (e.action === "read" && e.stage === "headline") m.read = true;
		else if (yes.has(e.action)) m.support = true;
		else if (no.has(e.action)) m.criticism = true;
		else if (e.action === "intent") m.intent = true;
	}
	for (const m of result.values())
		m.qualified =
			m.exposed &&
			m.canPay &&
			m.read &&
			(m.intent || m.support) &&
			!m.criticism;
	return [...result.values()];
}
function aggregate(data, members, dimension) {
	const groups = new Map(),
		names = new Map(data.campaign.segments.map((s) => [s.id, s.name]));
	for (const m of members) {
		const p = m.person,
			{ age, interests, mindset, wealth } = p.min;
		const labels = {
			segment: [names.get(p.home)],
			age: [bucket(age)],
			interest: interests,
			mindset: [mindset],
			wealth: [wealth],
			profile: [`${bucket(age)} · ${mindset} · ${wealth}`],
		};
		const seen = new Set();
		for (const label of labels[dimension]) {
			const key = dimension === "interest" ? interestKey(label) : label;
			if (seen.has(key)) continue;
			seen.add(key);
			let row = groups.get(key);
			if (!row) {
				row = {
					label,
					population: 0,
					reach: 0,
					attention: 0,
					affordable: 0,
					support: 0,
					criticism: 0,
					intent: 0,
					qualified: 0,
					members: [],
				};
				groups.set(key, row);
			}
			row.members.push(m);
			row.population++;
			if (m.exposed)
				for (let i = 0; i < fields.length; i++)
					if (m[flags[i]]) row[fields[i]]++;
		}
	}
	for (const row of groups.values()) {
		row.rate = row.reach ? (100 * row.qualified) / row.reach : null;
		row.rank = (100 * row.qualified) / (row.reach + 30);
		row.eligible = row.reach >= 30 && row.qualified >= 3;
	}
	return [...groups.values()].sort(
		(a, b) =>
			Number(b.eligible) - Number(a.eligible) ||
			b.rank - a.rank ||
			b.reach - a.reach ||
			(a.label < b.label ? -1 : a.label > b.label ? 1 : 0),
	);
}
export function market(
	data,
	{
		arm = "A",
		day = data.campaign.days,
		segment = "",
		dimension = "segment",
	} = {},
) {
	if (
		!(arm === "A" || arm === "B") ||
		!dimensions.includes(dimension) ||
		!Number.isInteger(day) ||
		day < 1 ||
		day > data.campaign.days
	)
		throw Error("Filtro de mercado inválido.");
	return aggregate(data, participation(data, arm, day, segment), dimension);
}
export function targetSummary(data) {
	const outputs = {};
	for (const arm of ["A", "B"]) {
		const m = participation(data, arm, data.campaign.days, "");
		outputs[arm] = Object.fromEntries(
			dimensions.map((dim) => [
				dim,
				aggregate(data, m, dim).map(({ members, rate, rank, ...row }) => ({
					...row,
					rate: rate === null ? null : +rate.toFixed(2),
					rank: +rank.toFixed(2),
				})),
			]),
		);
	}
	return {
		method:
			"Fin de campaña por dimensión. Gustos superpuestos. wealth es nivel relativo al ingreso de referencia del segmento. profile cruza edad, disposición y nivel. affordable cuenta expuestos con presupuesto. qualified exige lectura, presupuesto, apoyo o intención y ausencia de crítica. rate=100×qualified/reach; rank=100×qualified/(reach+30). Candidato solo con alcance ≥30 y ≥3 casos cualificados. Son señales sintéticas sensibles a supuestos. Contrasta con el sentido de los mensajes.",
		...outputs,
	};
}
