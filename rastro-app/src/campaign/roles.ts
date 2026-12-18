import { worldDraw } from "../world/random.ts";
import {
	EARNERS_PER_HOME,
	placesData,
	type CoupleCategory,
	type PlaceId,
} from "./places.ts";

// Roles de género y cuidado en la pareja de cada Min (solo con `places`).
// Porta mins/scripts/roles-genero.mjs. Cifras: ENIGH 2024 en mx-2024-lugares.json
// (parejas jefe(a)-cónyuge de distinto sexo, ella menor de 60). Lo marcado
// SUPUESTO no sale de datos.
//   mexico : en pareja cuida (o trabaja menos) la mujer con las probabilidades del dato.
//   neutral: el sexo no se lee; quien cuida se sortea entre los dos.
export type RolesMode = "mexico" | "neutral";
export type Sex = "mujer" | "hombre";
export type Arrangement = "los_dos" | "uno_y_medio" | "solo_uno" | "ninguno";
export type Role =
	| "trabaja_y_cuida"
	| "trabaja"
	| "cuida_y_trabaja_poco"
	| "provee"
	| "cuida"
	| "sin_empleo";
export const roleNames = [
	"trabaja_y_cuida",
	"trabaja",
	"cuida_y_trabaja_poco",
	"provee",
	"cuida",
	"sin_empleo",
	"sin_pareja",
] as const;
export type RoleName = (typeof roleNames)[number];
export type Cover = "otro_adulto" | "pagado" | "nadie" | "no_aplica";

export type MinRoles = {
	mode: RolesMode;
	sex: Sex;
	couple: boolean;
	arrangement: Arrangement | null;
	role: RoleName;
	cover: Cover;
	// Parte por perceptor del cuidado pagado que sale del disponible del Min.
	coverCostMXN: number;
	incomeFactor: number;
	// Suma a state.tiempo y state.energia (la doble jornada o el tiempo libre).
	tiempo: number;
	energia: number;
};

// Lee el modo de la campaña. Sin `places` no hay roles: undefined y nada cambia.
// "comparar" corre el modo mexico como principal; el neutral va aparte.
export function rolesMode(campaign: object): RolesMode | undefined {
	const { places, roles } = campaign as { places?: unknown; roles?: string };
	if (!places) return undefined;
	return roles === "neutral" ? "neutral" : "mexico";
}

// SUPUESTO: el JSON no trae la proporción que vive en pareja por edad.
// 0.55 de 25 a 59 años; menos fuera de ese tramo.
export function coupleShare(age: number) {
	return age < 25 ? 0.2 : age < 60 ? 0.55 : 0.45;
}

const CATS: CoupleCategory[] = ["los_dos", "solo_el", "solo_ella", "ninguno"];
const PAPELES: Record<Arrangement, { cuida: Role; otro: Role }> = {
	los_dos: { cuida: "trabaja_y_cuida", otro: "trabaja" },
	uno_y_medio: { cuida: "cuida_y_trabaja_poco", otro: "provee" },
	solo_uno: { cuida: "cuida", otro: "provee" },
	ninguno: { cuida: "cuida", otro: "sin_empleo" },
};
// SUPUESTO: las horas pagadas de ella en «los dos trabajan» mezclan jornada
// completa y poca; f = (completo - media) / (completo - poco), con tope.
const UNO_Y_MEDIO = { horasCompleto: 45, horasPoco: 15, fMax: 0.75 };
// tiempo = tiempoPorHora x (horasRef - horas totales del papel); energía baja
// con las horas sobre horasRef. horasRef = 55.5 h (él cuando los dos trabajan).
// tiempoPorHora hace que quien solo cuida (37 h) tenga +0.15. energiaPorHora
// y nivelNinguno son SUPUESTOS sin calibrar.
const EFECTOS = {
	horasRef: 55.5,
	tiempoPorHora: 0.0081,
	energiaPorHora: 0.01,
	nivelNinguno: 0.6,
};
// Supuesto de Alan para quien cuida sin empleo (+0.15 de tiempo, +0.05 de energía).
const FIJOS: Partial<Record<string, { tiempo: number; energia: number }>> = {
	"solo_uno/cuida": { tiempo: 0.15, energia: 0.05 },
	"ninguno/cuida": { tiempo: 0.15, energia: 0.05 },
	"ninguno/sin_empleo": { tiempo: 0, energia: 0 },
};
// SUPUESTO sin dato: sin quien cuide, cada adulto pierde tiempo y energía.
const NADIE = { tiempo: -0.03, energia: -0.02 };

const clip = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mean = (v: number[]) => v.reduce((n, x) => n + x, 0) / v.length;
const memo = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
	if (!memo.has(key)) memo.set(key, make());
	return memo.get(key) as T;
}
const table = (place: PlaceId) => placesData().por_lugar[place].parejas.todas;

// Decil nacional (0-9) de un decil del lugar: se compara el ingreso corriente
// del decil con los puntos medios (geométricos) de los deciles nacionales.
export function nationalDecile(place: PlaceId, decile: number) {
	const national = placesData().deciles_nacionales.ingreso_corriente_mes;
	const own =
		placesData().por_lugar[place].deciles.ingreso_corriente_mes[decile] ?? 0;
	let d = 0;
	for (let i = 0; i < national.length - 1; i++)
		if (own >= Math.sqrt((national[i] ?? 0) * (national[i + 1] ?? 0))) d = i + 1;
	return d;
}

function splitFraction(place: PlaceId) {
	const U = UNO_Y_MEDIO;
	return clip(
		(U.horasCompleto - table(place).los_dos.horas_pagadas_ella) /
			(U.horasCompleto - U.horasPoco),
		0,
		U.fMax,
	);
}

// Probabilidad de cada arreglo: tabla del lugar x razón del decil nacional por
// arreglo (parejas con menores por decil), dividida entre su media sobre los
// deciles del lugar para conservar la tabla del lugar, y renormalizada.
// Sin dato de menores en el Min se usa «todas» (aproximación declarada).
export function arrangementProbabilities(place: PlaceId, decile: number) {
	return once(`p/${place}/${decile}`, () => {
		const rows = placesData().parejas_con_menores_por_decil_nacional;
		const ratio = (c: CoupleCategory, nd: number) =>
			(rows[nd]?.[c] ?? 0) / mean(rows.map((r) => r[c]));
		const t = table(place);
		const nd = nationalDecile(place, decile);
		const p = Object.fromEntries(
			CATS.map((c) => {
				const over = mean(
					Array.from({ length: 10 }, (_, k) =>
						ratio(c, nationalDecile(place, k)),
					),
				);
				return [c, (t[c].p * ratio(c, nd)) / over];
			}),
		) as Record<CoupleCategory, number>;
		const sum = CATS.reduce((n, c) => n + p[c], 0);
		for (const c of CATS) p[c] /= sum;
		const f = splitFraction(place);
		return {
			los_dos: p.los_dos * (1 - f),
			uno_y_medio: p.los_dos * f,
			solo_el: p.solo_el,
			solo_ella: p.solo_ella,
			ninguno: p.ninguno,
		};
	});
}

// Odds (ingreso de quien cuida / ingreso del otro) con los que el aporte medio
// en «los dos trabajan» (los_dos + uno_y_medio) da aporte_ella del dato.
function odds(place: PlaceId) {
	return once(`odds/${place}`, () => {
		const t = table(place),
			a = t.los_dos.aporte_ella,
			f = splitFraction(place),
			r = UNO_Y_MEDIO.horasPoco / UNO_Y_MEDIO.horasCompleto;
		const avg = (o: number) =>
			(1 - f) * (o / (1 + o)) + f * ((o * r) / (1 + o * r));
		let lo = 1e-9,
			hi = 1e9;
		for (let i = 0; i < 200; i++) {
			const m = Math.sqrt(lo * hi);
			if (avg(m) < a) lo = m;
			else hi = m;
		}
		const o = Math.sqrt(lo * hi),
			ratio = (x: number) => x / (1 - x);
		return {
			ld: o,
			uyh: o * r,
			ninguno: ratio(t.ninguno.aporte_ella),
			// Quien solo cuida gana ≈ 0.04 del ingreso completo (aporte_ella de solo_el).
			solo: ratio(t.solo_el.aporte_ella),
		};
	});
}

// Multiplicador de ingreso y suma de tiempo y energía de un papel.
export function roleEffects(
	place: PlaceId,
	arrangement: Arrangement,
	role: Role,
) {
	const t = table(place),
		o = odds(place),
		L = t.los_dos,
		U = UNO_Y_MEDIO,
		N = EFECTOS.nivelNinguno;
	const rows: Record<string, [number, number, number]> = {
		"los_dos/trabaja_y_cuida": [o.ld, U.horasCompleto, L.horas_no_pagadas_ella],
		"los_dos/trabaja": [1, L.horas_pagadas_el, L.horas_no_pagadas_el],
		"uno_y_medio/cuida_y_trabaja_poco": [
			o.uyh,
			U.horasPoco,
			L.horas_no_pagadas_ella,
		],
		"uno_y_medio/provee": [1, L.horas_pagadas_el, L.horas_no_pagadas_el],
		"solo_uno/provee": [
			1,
			t.solo_el.horas_pagadas_el,
			t.solo_el.horas_no_pagadas_el,
		],
		"solo_uno/cuida": [
			o.solo,
			t.solo_el.horas_pagadas_ella,
			t.solo_el.horas_no_pagadas_ella,
		],
		"ninguno/cuida": [
			N * o.ninguno,
			t.ninguno.horas_pagadas_ella,
			t.ninguno.horas_no_pagadas_ella,
		],
		"ninguno/sin_empleo": [
			N,
			t.ninguno.horas_pagadas_el,
			t.ninguno.horas_no_pagadas_el,
		],
	};
	const key = `${arrangement}/${role}`,
		row = rows[key];
	if (!row) throw new Error(`Papel «${role}» no existe en «${arrangement}»`);
	const [income, paid, unpaid] = row,
		hours = paid + unpaid,
		fixed = FIJOS[key];
	return {
		income,
		tiempo: fixed
			? fixed.tiempo
			: EFECTOS.tiempoPorHora * (EFECTOS.horasRef - hours),
		energia: fixed
			? fixed.energia
			: -EFECTOS.energiaPorHora * Math.max(0, hours - EFECTOS.horasRef),
		hours,
	};
}

// Sexo del Min según p_mujer de su edad en el lugar. Clave propia «min.sex».
export function drawSex(
	seed: number,
	id: string,
	place: PlaceId,
	age: number,
): Sex {
	const { tramos, p_mujer } = placesData().por_lugar[place].edad;
	let i = tramos.findIndex(([lo, hi]) => age >= lo && age <= hi);
	if (i < 0) i = age < (tramos[0]?.[0] ?? 0) ? 0 : tramos.length - 1;
	return worldDraw(seed, id, "min.sex") < (p_mujer[i] ?? 0.5)
		? "mujer"
		: "hombre";
}

function drawArrangement(
	seed: number,
	id: string,
	p: ReturnType<typeof arrangementProbabilities>,
): Arrangement {
	const dual = p.los_dos + p.uno_y_medio,
		single = p.solo_el + p.solo_ella;
	const u = worldDraw(seed, id, "min.arrangement");
	if (u < dual)
		return worldDraw(seed, id, "min.arrangement", "profile", 1) <
			p.uno_y_medio / dual
			? "uno_y_medio"
			: "los_dos";
	return u < dual + single ? "solo_uno" : "ninguno";
}

// ¿Este Min es quien cuida? Pareja de distinto sexo en «mexico»; en «neutral» el
// sexo no se lee: se sortea entre los dos con la clave «min.carer».
function isCarer(
	mode: RolesMode,
	arrangement: Arrangement,
	u: number,
	sex: Sex,
	p: ReturnType<typeof arrangementProbabilities>,
) {
	if (mode === "neutral") return u < 0.5;
	if (arrangement === "solo_uno") {
		// Probabilidad de que cuide él: solo_ella / (solo_el + solo_ella).
		const heCares = u < p.solo_ella / (p.solo_el + p.solo_ella);
		return sex === "hombre" ? heCares : !heCares;
	}
	return sex === "mujer";
}

// Quién cubre el cuidado cuando los dos trabajan. El hogar paga el cuidado
// pagado: se necesita que el disponible del hogar (disponible del Min x
// EARNERS_PER_HOME) alcance; si no, queda en «nadie». SUPUESTO: sin dato de
// menores en el Min, la tabla (de parejas donde los dos trabajan) se aplica a
// los_dos y uno_y_medio.
function drawCover(
	seed: number,
	id: string,
	place: PlaceId,
	nd: number,
	householdAvailable: number,
) {
	const group = nd < 3 ? "I-III" : nd < 7 ? "IV-VII" : "VIII-X",
		tb = placesData().por_lugar[place].quien_cuida_si_los_dos_trabajan[group];
	const total = tb.otro_adulto + tb.pagado + tb.nadie,
		u = worldDraw(seed, id, "min.cover") * total;
	let cover: Exclude<Cover, "no_aplica"> =
		u < tb.otro_adulto
			? "otro_adulto"
			: u < tb.otro_adulto + tb.pagado
				? "pagado"
				: "nadie";
	let cost = 0;
	if (cover === "pagado") {
		const { precios, trabajo_domestico_pagado_por_decil: gasto } = placesData();
		cost = Math.round((gasto[nd]?.gasto_mes ?? 0) * precios.factor);
		if (householdAvailable < cost) {
			cover = "nadie";
			cost = 0;
		}
	}
	return { cover, cost };
}

export type RolesInput = {
	seed: number;
	id: string;
	mode: RolesMode;
	place: PlaceId;
	// Decil dentro del lugar, 0-9.
	decile: number;
	age: number;
	incomeMXN: number;
	// Disponible mensual del Min dado su ingreso (margen del decil y holgura).
	availableFor: (incomeMXN: number) => number;
};

// Roles de un Min: decide si está en pareja ("min.couple"), arreglo
// ("min.arrangement"), quién cuida ("min.carer"), quién cubre ("min.cover") y
// devuelve el ingreso y disponible resultantes junto con el efecto de tiempo.
export function minRoles(input: RolesInput) {
	const { seed, id, mode, place, decile, age } = input;
	// El sexo es un rasgo del Min en ambos modos; solo «mexico» lo lee para repartir papeles.
	const sex = drawSex(seed, id, place, age);
	const none: MinRoles = {
		mode,
		sex,
		couple: false,
		arrangement: null,
		role: "sin_pareja",
		cover: "no_aplica",
		coverCostMXN: 0,
		incomeFactor: 1,
		tiempo: 0,
		energia: 0,
	};
	const alone = {
		roles: none,
		incomeMXN: input.incomeMXN,
		availableMXN: input.availableFor(input.incomeMXN),
	};
	if (!(worldDraw(seed, id, "min.couple") < coupleShare(age))) return alone;
	const p = arrangementProbabilities(place, decile),
		arrangement = drawArrangement(seed, id, p);
	const carer = isCarer(
		mode,
		arrangement,
		worldDraw(seed, id, "min.carer"),
		sex,
		p,
	);
	const P = PAPELES[arrangement],
		role = carer ? P.cuida : P.otro,
		effect = roleEffects(place, arrangement, role);
	const incomeMXN = Math.round(input.incomeMXN * effect.income);
	let availableMXN = input.availableFor(incomeMXN);
	let cover: Cover = "no_aplica",
		coverCostMXN = 0,
		tiempo = effect.tiempo,
		energia = effect.energia;
	if (arrangement === "los_dos" || arrangement === "uno_y_medio") {
		const nd = nationalDecile(place, decile);
		const drawnCover = drawCover(
			seed,
			id,
			place,
			nd,
			availableMXN * EARNERS_PER_HOME,
		);
		cover = drawnCover.cover;
		coverCostMXN = drawnCover.cost / EARNERS_PER_HOME;
		availableMXN = Math.max(0, Math.round(availableMXN - coverCostMXN));
		if (cover === "nadie") {
			tiempo += NADIE.tiempo;
			energia += NADIE.energia;
		}
	}
	return {
		roles: {
			...none,
			couple: true,
			arrangement,
			role,
			cover,
			coverCostMXN,
			incomeFactor: effect.income,
			tiempo,
			energia,
		},
		incomeMXN,
		availableMXN,
	};
}

// La doble jornada llega a la simulación por state.tiempo y state.energia de la
// persona: ambos entran en availability(), que gobierna la atención
// (attention), la continuación y el sorteo de intención.
export function applyTime(
	state: { tiempo: number; energia: number },
	roles: Pick<MinRoles, "tiempo" | "energia">,
) {
	state.tiempo = clip(state.tiempo + roles.tiempo, 0, 1);
	state.energia = clip(state.energia + roles.energia, 0, 1);
}
