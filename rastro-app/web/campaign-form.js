export const segments = ["fest", "foto", "org"];
export const columns = [
	"nombre",
	"descripcion",
	"peso",
	"afinidad",
	"edad_min",
	"edad_max",
	"intereses",
	"apertura",
	"ingreso_mxn",
	"margen",
];
export const fresh = (start) => ({
	version: "camp-1",
	name: "",
	brief: "",
	start,
	goal: "engagement",
	mode: "auto",
	scoring: "auto",
	signalMode: "auto",
	delivery: "coverage",
	budgetMXN: 0,
	unitCostMXN: 2,
	days: 14,
	population: 1000,
	seed: 419,
	coverage: 60,
	bridges: true,
	priceMXN: 0,
	cta: "Conocer la propuesta",
	headlines: { A: "", B: "" },
	promise: "",
	ageFocus: [18, 90],
});
export function completeDraft(c) {
	const first = c.brief
		.replace(/\s+/gu, " ")
		.trim()
		.split(/(?<=[.!?])\s/)[0];
	const cut = (v, n) => Array.from(v).slice(0, n).join("").trim();
	if (!first)
		throw Error("Escribe de qué trata el proyecto o carga un archivo.");
	if (!c.name.trim()) c.name = cut(first, 36);
	if (!c.promise.trim()) c.promise = cut(first, 145);
	if (!c.headlines.A.trim()) c.headlines.A = cut(c.promise, 180);
	if (!c.headlines.B.trim())
		c.headlines.B = cut("Descubre cómo funciona. " + c.promise, 180);
	return c;
}
export function distribute(values, active) {
	const base = values.map((v, i) => (active[i] ? v : 0)),
		sum = base.reduce((n, v) => n + v, 0);
	if (!active.some(Boolean)) throw Error("Mantén por lo menos un segmento.");
	if (!sum) return distribute(active.map(Number), active);
	const result = base.map((v) => Math.floor((v * 100) / sum));
	const rest = 100 - result.reduce((a, b) => a + b, 0);
	base
		.map((v, i) => ({ i, r: (v * 100) % sum }))
		.sort((a, b) => b.r - a.r || a.i - b.i)
		.slice(0, rest)
		.forEach((x) => result[x.i]++);
	return result;
}
export function csvFor(rows) {
	const quote = (v) =>
		'"' +
		String(v)
			.replace(/^[=+\-@\t\r]/u, (s) => "'" + s)
			.replaceAll('"', '""') +
		'"';
	return (
		"\uFEFF" +
		[
			columns.join(","),
			...rows.map((s) =>
				[
					s.name,
					s.description,
					s.weight,
					s.fit,
					s.minAge,
					s.maxAge,
					s.interests.join("|"),
					s.openness,
					s.income,
					s.margin,
				]
					.map(quote)
					.join(","),
			),
		].join("\r\n") +
		"\r\n"
	);
}
function parseLine(line, sep) {
	const values = [];
	let field = "",
		inside = false,
		closed = false;
	for (let i = 0; i < line.length; i++) {
		const ch = line[i];
		if (inside) {
			if (ch === '"' && line[i + 1] === '"') {
				field += '"';
				i++;
			} else if (ch === '"') {
				inside = false;
				closed = true;
			} else field += ch;
		} else if (ch === sep) {
			values.push(field.trim());
			field = "";
			closed = false;
		} else if (ch === '"' && !field && !closed) inside = true;
		else if (closed || ch === '"')
			throw Error("Revisa las comillas de tu CSV.");
		else field += ch;
	}
	if (inside) throw Error("Hay una comilla abierta en el CSV.");
	values.push(field.trim());
	return values;
}
export function csvSegments(raw) {
	const lines = raw
		.replace(/^\uFEFF/, "")
		.trim()
		.split(/\r\n|\n|\r/u);
	const sep = lines[0].includes(";") ? ";" : ",";
	if (
		lines[0].trim().toLowerCase() !== columns.join(sep) ||
		lines.length < 2 ||
		lines.length > 4
	)
		throw Error("Usa los encabezados de la plantilla y de una a tres filas.");
	return segments.map((id, i) => {
		if (i + 1 >= lines.length)
			return {
				id,
				name: "Reserva " + (i + 1),
				description: "Segmento excluido",
				weight: 0,
				fit: 50,
				openness: 50,
				minAge: 18,
				maxAge: 75,
				interests: ["otros"],
				income: 18000,
				margin: 5,
			};
		const values = parseLine(lines[i + 1], sep);
		if (
			values.length !== columns.length ||
			values.some((v) => !v) ||
			[2, 3, 4, 5, 7, 8, 9].some((k) => !/^\d+$/.test(values[k]))
		)
			throw Error(
				`Revisa la fila ${i + 2}. Completa todos los campos y usa números enteros.`,
			);
		const [
			name,
			description,
			weight,
			fit,
			minAge,
			maxAge,
			interests,
			openness,
			income,
			margin,
		] = values;
		return {
			id,
			name,
			description,
			weight: +weight,
			fit: +fit,
			minAge: +minAge,
			maxAge: +maxAge,
			interests: interests.split("|").map((s) => s.trim()),
			openness: +openness,
			income: +income,
			margin: +margin,
		};
	});
}
export function dailyPlan(c) {
	const n = c.segments.reduce((a, s) => a + s.direct, 0);
	const days = Array(c.days).fill(0);
	for (let i = 0; i < n; i++)
		days[
			n < c.days && n > 1
				? Math.floor((i * (c.days - 1)) / (n - 1))
				: i % c.days
		]++;
	return days;
}
