import { worldDraw, ranked } from "../world/random.ts";
import type { Person } from "../world/person.ts";
import {
	EARNERS_PER_HOME,
	campaignPlaces,
	drawPlace,
	nationalReferenceMXN,
	placeIncome,
	placeOnline,
	type PlaceId,
} from "./places.ts";
import { minRoles, rolesMode, type MinRoles, type RolesMode } from "./roles.ts";
import type { Campaign, Segment } from "./standard.ts";
const normalize = (x: string) =>
	x.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const clip = (v: number) => Math.max(0, Math.min(1, v));
export function minProfile(
	person: Person,
	seed: number,
	segment: Segment,
	campaign: Campaign,
	modeOverride?: RolesMode,
) {
	const u = (key: string) => worldDraw(seed, person.id, `min.${key}`);
	const from = segment.minAge ?? 18,
		to = segment.maxAge ?? 70;
	const age = from + Math.floor(u("age") * (to - from + 1));
	const fields = segment.interests ?? ["aprendizaje", "tecnología", "ocio"];
	const interests = ranked(fields, (t) => u(`interest.${normalize(t)}`)).slice(
		0,
		2,
	);
	const offer = new Set((campaign.topics ?? ["aprendizaje"]).map(normalize));
	const interestFit =
		interests.filter((t) => offer.has(normalize(t))).length / interests.length;
	// Disposición a experimentar. Se combina una hipótesis grupal con el perfil y estado del individuo.
	const readiness = clip(
		(0.4 * (segment.openness ?? 50)) / 100 +
			0.25 * person.modifiers.apertura +
			0.2 * (1 - person.modifiers.escepticismo) +
			0.15 * person.state.receptividad,
	);
	const mindset =
		readiness < 0.4
			? "Cautela"
			: readiness < 0.6
				? "Evaluación"
				: "Exploración";
	// No inferir riqueza por edad ni personalidad. El ingreso de referencia es la mediana sintética.
	// Sin `places`: ingreso individual alrededor de segment.income (original).
	// Con `places`: el lugar ("min.place") y el decil dentro del lugar ("min.decile")
	// fijan el ingreso del hogar; el Min recibe su parte por perceptor
	// (EARNERS_PER_HOME) por el mismo ruido individual de antes, acotado a x0.71-x1.41
	// porque el decil ya trae la dispersion. El margen sale del decil y puede ser
	// negativo (disponible 0). segment.income = 0 sigue siendo "sin ingreso". La
	// riqueza se mide contra el ingreso por perceptor del hogar tipico del pais.
	// Con `places` los roles (roles.ts) corrigen ingreso y disponible segun el papel
	// en la pareja y el costo del cuidado pagado; su efecto de tiempo y energia lo
	// aplica run.ts sobre el estado de la persona.
	const mix = campaignPlaces(campaign);
	let incomeRatio = 2 ** (4 * u("income") - 2);
	let incomeMXN = Math.round((segment.income ?? 18000) * incomeRatio);
	let availableMXN = Math.round(
		((incomeMXN * (segment.margin ?? 5)) / 100) * (0.5 + u("room")),
	);
	let located:
		| { place: PlaceId; decile: number; online: boolean; hoursOnline: number }
		| undefined;
	let roles: MinRoles | undefined;
	if (mix) {
		const place = drawPlace(seed, person.id, mix);
		const { decile, householdMXN, margin } = placeIncome(place, u("decile"));
		const noise = 2 ** (u("income") - 0.5);
		incomeMXN =
			segment.income === 0
				? 0
				: Math.round((householdMXN / EARNERS_PER_HOME) * noise);
		incomeRatio = incomeMXN / nationalReferenceMXN();
		const room = u("room");
		const availableFor = (income: number) =>
			Math.max(0, Math.round(income * margin * (0.5 + room)));
		availableMXN = availableFor(incomeMXN);
		located = { place, decile, ...placeOnline(place, age, u("online")) };
		const mode = modeOverride ?? rolesMode(campaign);
		if (mode && incomeMXN > 0) {
			const drawn = minRoles({
				seed,
				id: person.id,
				mode,
				place,
				decile,
				age,
				incomeMXN,
				availableFor,
			});
			roles = drawn.roles;
			incomeMXN = drawn.incomeMXN;
			availableMXN = drawn.availableMXN;
			incomeRatio = incomeMXN / nationalReferenceMXN();
		}
	}
	const wealth =
		incomeMXN === 0
			? "Sin ingreso"
			: incomeRatio < 0.5
				? "Bajo"
				: incomeRatio < 1
					? "Medio bajo"
					: incomeRatio < 2
						? "Medio alto"
						: "Alto";
	const [lo, hi] = campaign.ageFocus ?? [18, 90];
	const inFocus = age >= lo && age <= hi;
	const match = clip(
		(0.7 * segment.fit) / 100 + 0.3 * interestFit - (inFocus ? 0 : 0.15),
	);
	const code = `MIN-${String(seed).padStart(4, "0")}-${person.id.slice(1).padStart(5, "0")}`;
	return {
		...located,
		...(roles ? { roles } : {}),
		code,
		age,
		inFocus,
		interests,
		mindset,
		incomeMXN,
		availableMXN,
		match,
		readiness,
		wealth,
		interestFit,
	};
}
export type MinProfile = ReturnType<typeof minProfile>;
