// P1 · 05 · Parches de 1.1b sobre dos scripts de mins/ (se aplican SOLO en la copia de laboratorio; los originales no se tocan).
// Cada parche es un reemplazo exacto que debe encontrar una sola coincidencia. Con reglas 1.1 (sin copula ni por_edad) el
// resultado es idéntico al original: el laboratorio lo comprueba (zona.jsonl y genotipos.jsonl de 1.1 con el mismo sha256).
export const PARCHES = {
	"mins/scripts/zona.mjs": [
		["const cuadraDe = (h) => (h.grupo ?? h.id) + \"|\" + h.lugar;",
			"const cuadraDe = (h) => (h.grupo ?? h.id) + \"|\" + h.lugar;\n// 1.1b (P1-1): CDF exacta de c·U1 + (1−c)·U2 (trapezoidal). triUnif solo es exacta con c = 0.5.\nexport function trapUnif(s, c) { const a = Math.min(c, 1 - c), b = Math.max(c, 1 - c); if (a <= 0) return s; if (s <= a) return (s * s) / (2 * a * b); if (s <= b) return (2 * s - a) / (2 * b); return 1 - ((1 - s) * (1 - s)) / (2 * a * b); }"],
		["const k = cuadraDe(h), x = triUnif(c * u(k, ZR.sorteos.zona + \".cuadra\") + (1 - c) * u(h.id, ZR.sorteos.zona + \".hogar\"));",
			"const k = cuadraDe(h), s0 = c * u(k, ZR.sorteos.zona + \".cuadra\") + (1 - c) * u(h.id, ZR.sorteos.zona + \".hogar\"), x = ZR.copula === \"exacta\" ? trapUnif(s0, c) : triUnif(s0);"],
	],
	"mins/scripts/genotipo.mjs": [
		["g.escolaridad = elegir(Object.fromEntries(E.orden.map((k) => [k, calib.escolaridad[g.lugar][k] ?? 0])), u); }",
			"const PE = E.por_edad ? (globalThis.__escEdad ??= leerJSON(E.por_edad.archivo).escolaridad_por_edad)[g.lugar].find((t) => g.edad <= t.hasta).p : calib.escolaridad[g.lugar]; // 1.1b (P1-2)\n\t\tg.escolaridad = elegir(Object.fromEntries(E.orden.map((k) => [k, PE[k] ?? 0])), u); }"],
	],
};
export function aplicar(ruta, texto) {
	let t = texto;
	for (const [a, b] of PARCHES[ruta]) { const n = t.split(a).length - 1; if (n !== 1) throw Error(`parche de ${ruta}: ${n} coincidencias (se espera 1)`); t = t.replace(a, () => b); }
	return t;
}