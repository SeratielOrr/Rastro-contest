import { shape } from "../contracts/verify.ts";
import { runWorld, type RunResult } from "../engine/rounds.ts";
import { cascades } from "../metrics/cascades.ts";
import { summarize } from "../metrics/funnel.ts";
import { eventHash, fingerprint } from "../runs/compare.ts";
import { identify } from "../server/data.ts";
import { cloneWorlds, makeWorld } from "../world/index.ts";
import { ranked, worldDraw } from "../world/random.ts";
import { seal, type WorldData } from "../world/snapshot.ts";
import type { Campaign } from "./standard.ts";
import { minProfile } from "./min.ts";
import { campaignPlaces, placeIds } from "./places.ts";
import { applyTime, rolesMode, roleNames, type RolesMode } from "./roles.ts";
type Min = ReturnType<typeof minProfile>;

const topics = ["calidad", "utilidad", "ahorro", "confianza", "facilidad"];

function prepare(campaign: Campaign, mode?: RolesMode) {
	const { days, seed, population, bridges } = campaign;
	const active = campaign.segments.filter((s) => s.count > 0);
	const exposed = active.reduce((n, s) => n + s.direct, 0);
	if (!Number.isInteger(days) || days < 1 || days > 30)
		throw new RangeError("Duración de campaña inválida");
	const generated = makeWorld(
		{
			population,
			exposed,
			budget: 700,
			communities: active.map(({ id, name, count }) => ({
				id,
				name,
				count,
				topics,
			})),
		},
		seed,
		{ bridges },
	);
	// structuredClone conserva los rasgos, identificadores y conexiones del
	// mundo. La instantánea se vuelve a sellar tras aplicar el contexto y cupos.
	const data = structuredClone(generated) as unknown as WorldData;
	const directDays = new Map<string, number>();
	const minProfiles = new Map<string, Min>();
	const places = campaignPlaces(campaign);
	const offlineSkipped = new Map<string, number>();
	const cohorts: [string, string[]][] = [];
	data.direct = [];
	for (const segment of active) {
		const { id, direct, count, description } = segment;
		if (!Number.isInteger(direct) || direct < 0 || direct > count)
			throw new RangeError("Cupo directo inválido");
		const members = data.people.filter((p) => p.home === id);
		for (const person of members) {
			const context = person.context;
			context.need =
				Array.from(description.trim()).slice(0, 180).join("") ||
				"Evaluar si la oferta cubre su necesidad.";
			context.activity = "Compara opciones antes de decidir.";
			context.experience = "Ha consultado otras ofertas.";
			const min = minProfile(person, seed, segment, campaign, mode);
			minProfiles.set(person.id, min);
			// Doble jornada: el tiempo y la energia del Min entran en availability(),
			// que gobierna atencion, continuacion e intencion (engine/rules.ts).
			if (min.roles) applyTime(person.state, min.roles);
		}
		// El presupuesto de cada segmento ya se distribuyó en la configuración.
		// El primer sorteo coincide con makeWorld cuando coinciden los cupos.
		// Con lugares, la entrega directa es digital: solo se elige entre quienes
		// usan internet y, si no alcanzan, el cupo se recorta (offlineSkipped).
		const reachable = places
			? members.filter((p) => minProfiles.get(p.id)?.online)
			: members;
		const cohort = ranked(
			reachable.map((p) => p.id),
			(p) => worldDraw(seed, p, "direct", id),
		).slice(0, direct);
		if (cohort.length < direct) offlineSkipped.set(id, direct - cohort.length);
		cohorts.push([id, cohort]);
	}
	const scheduled = cohorts.reduce((n, [, c]) => n + c.length, 0);
	for (const [id, cohort] of cohorts) {
		for (const person of ranked(cohort, (p) =>
			worldDraw(seed, p, "campaign.day", id),
		)) {
			// Ciclo continuo entre segmentos. La diferencia diaria es como máximo
			// una persona, tanto en cada segmento como en el conjunto.
			const slot = data.direct.length;
			const day =
				scheduled < days && scheduled > 1
					? Math.floor((slot * (days - 1)) / (scheduled - 1)) + 1
					: (slot % days) + 1;
			directDays.set(person, day);
			data.direct.push(person);
		}
	}
	return { world: seal(data), directDays, minProfiles, offlineSkipped };
}

function explanations(
	log: RunResult,
	profiles: Map<string, Min>,
	price: number,
) {
	// Una reexposición revisa la postura, pero no simula otra lectura ni
	// reemplaza el sorteo de la primera exposición que explica esta ficha.
	const first = log.trace.filter((t) => t.key[5] === "atencion");
	const latest = new Map(log.trace.map((t) => [t.key[3], t]));
	const read = new Map(
		log.events.filter((e) => e.action === "read").map((e) => [e.person, e]),
	);
	const draws = new Map(
		log.socialTrace.filter((t) => t.choice).map((t) => [t.person, t.choice]),
	);
	return Object.fromEntries(
		first.map((t) => {
			const id = t.key[3],
				last = latest.get(id) ?? t,
				stage = read.get(id),
				choice = draws.get(id);
			const { F, E, Q, N, L } = last.signals;
			const total = choice?.weights.reduce((sum, [, w]) => sum + w, 0) ?? 0;
			const probability = (...actions: string[]) =>
				choice
					? choice.weights.reduce(
							(n, [action, w]) => n + (actions.includes(action) ? w : 0),
							0,
						) / total
					: null;
			const intent = last.key[5] === "intencion";
			const min = profiles.get(id);
			if (!min) throw Error("Perfil desconocido");
			const budgetBlocked =
				stage?.stage === "price" || intent ? price > min.availableMXN : null;
			return [
				id,
				{
					day: t.key[2],
					attention: t.probability,
					draw: t.u,
					read: t.passed,
					stage: stage?.stage ?? null,
					stance: stage?.stance ?? null,
					action: choice?.action ?? null,
					criticize: probability("criticize"),
					support: probability("defend", "recommend"),
					socialDraw: choice?.u ?? null,
					intent: intent ? last.probability : null,
					intentDraw: intent ? last.u : null,
					initialE: t.signals.E,
					budgetBlocked,
					F,
					E,
					Q,
					N,
					L,
				},
			];
		}),
	);
}

// Desglose por lugar (solo con `places`): población, alcanzados, intención y
// bloqueados por precio (Mins del lugar a quienes el precio supera lo disponible).
function byPlace(
	campaign: Campaign,
	profiles: Map<string, Min>,
	arm: { events: { action: string; person: string }[] },
) {
	const reached = new Set(
		arm.events.filter((e) => e.action === "expose").map((e) => e.person),
	);
	const intent = new Set(
		arm.events.filter((e) => e.action === "intent").map((e) => e.person),
	);
	return Object.fromEntries(
		placeIds.map((place) => {
			const own = [...profiles].filter(([, m]) => m.place === place);
			const count = (ids: Set<string>) =>
				own.filter(([id]) => ids.has(id)).length;
			return [
				place,
				{
					population: own.length,
					online: own.filter(([, m]) => m.online).length,
					reached: count(reached),
					intent: count(intent),
					priceBlocked: own.filter(
						([, m]) => campaign.priceMXN > m.availableMXN,
					).length,
					priceBlockedReached: own.filter(
						([id, m]) => reached.has(id) && campaign.priceMXN > m.availableMXN,
					).length,
				},
			];
		}),
	);
}

// Desglose por papel en la pareja (solo con `places`): poblacion, alcanzados,
// intencion y bloqueados por precio. Los Mins sin pareja van en «sin_pareja».
function byRole(
	campaign: Campaign,
	profiles: Map<string, Min>,
	arm: { events: { action: string; person: string }[] },
) {
	const reached = new Set(
		arm.events.filter((e) => e.action === "expose").map((e) => e.person),
	);
	const intent = new Set(
		arm.events.filter((e) => e.action === "intent").map((e) => e.person),
	);
	return Object.fromEntries(
		roleNames.map((role) => {
			const own = [...profiles].filter(
				([, m]) => (m.roles?.role ?? "sin_pareja") === role,
			);
			const count = (ids: Set<string>) =>
				own.filter(([id]) => ids.has(id)).length;
			return [
				role,
				{
					population: own.length,
					reached: count(reached),
					intent: count(intent),
					priceBlocked: own.filter(
						([, m]) => campaign.priceMXN > m.availableMXN,
					).length,
				},
			];
		}),
	);
}

// Resumen de un brazo para comparar los dos modos de roles.
function armSummary(
	campaign: Campaign,
	profiles: Map<string, Min>,
	arm: { events: { action: string; person: string }[] },
) {
	const unique = (action: string) =>
		new Set(arm.events.filter((e) => e.action === action).map((e) => e.person))
			.size;
	const reach = unique("expose");
	return {
		population: profiles.size,
		reach,
		reached: reach,
		intent: unique("intent"),
		priceBlocked: [...profiles.values()].filter(
			(m) => campaign.priceMXN > m.availableMXN,
		).length,
	};
}

type ArmSummary = ReturnType<typeof armSummary>;
type RolesSummary = { A: ArmSummary; B: ArmSummary };
export type CampaignResult = ReturnType<typeof execute>["data"] & {
	rolesCompare?: { mexico: RolesSummary; neutral: RolesSummary };
};

export function runCampaign(campaign: Campaign): CampaignResult {
	if (campaign.roles !== "comparar" || !campaignPlaces(campaign))
		return execute(campaign, rolesMode(campaign)).data;
	// Misma campana y semilla dos veces; el resultado principal es el de «mexico».
	const mexico = execute(campaign, "mexico");
	const neutral = execute(campaign, "neutral");
	const summary = (r: typeof mexico) => ({
		A: armSummary(campaign, r.minProfiles, r.data.A),
		B: armSummary(campaign, r.minProfiles, r.data.B),
	});
	return {
		...mexico.data,
		rolesCompare: { mexico: summary(mexico), neutral: summary(neutral) },
	};
}

function execute(campaign: Campaign, mode?: RolesMode) {
	const { world, directDays, minProfiles, offlineSkipped } = prepare(
		campaign,
		mode,
	);
	const twins = cloneWorlds(world);
	const { seed, days, headlines, promise, brief, priceMXN, cta } = campaign;
	// Sin places los roles no existen: no entran en la huella (mismo run de siempre).
	const { roles: _roles, ...plain } = campaign;
	const run = `c${seed}-${fingerprint({ world: world.hash, campaign: campaignPlaces(campaign) ? campaign : plain }).slice(0, 16)}`;
	const shared = {
		value: promise,
		solution:
			Array.from(brief.replace(/\s+/gu, " ").trim()).slice(0, 180).join("") ||
			promise,
		price: `${priceMXN} MXN`,
		cta,
	};
	const message = (side: "A" | "B") => {
		const { clarity, proof, pressure } = campaign.signals?.[side] ?? {
			clarity: 50,
			proof: 50,
			pressure: 0,
		};
		return {
			clarity: clarity / 100,
			proof: proof / 100,
			pressure: pressure / 100,
		};
	};
	function arm(side: "A" | "B") {
		const log = runWorld(twins[side], {
			run,
			rounds: days,
			headlines,
			shared,
			priceMXN,
			directDays,
			individuals: minProfiles,
			message: message(side),
		});
		const { events, threads } = log;
		// El verificador de Nimbo exige toda la cohorte en la primera ronda.
		// En campañas se cotejan los turnos con el calendario explícito.
		const due = new Map(directDays);
		for (const event of events) {
			shape("evento", event);
			if (event.action !== "expose") continue;
			if (event.reason === "direct") {
				if (due.get(event.person) !== event.round)
					throw Error("Entrega directa fuera del calendario");
				due.delete(event.person);
			} else if (due.has(event.person)) {
				throw Error("Entrega social antes de la directa");
			}
		}
		for (const thread of threads) shape("hilo", thread);
		const metrics = summarize(events, world.people.length);
		const diffusion = cascades(events);
		if (
			due.size ||
			metrics.initial !== directDays.size ||
			metrics.missing_first ||
			diffusion.roots !== threads.length ||
			diffusion.socialImpressions !== metrics.impressions - metrics.initial
		)
			throw Error("Inconsistencia en el recuento de campaña");
		const traces = explanations(log, minProfiles, priceMXN);
		if (Object.keys(traces).length !== metrics.unique_exposed)
			throw Error("Faltan trazas de exposición");
		return { events, threads, metrics, traces };
	}
	const A = arm("A"),
		B = arm("B");
	if (
		headlines.A === headlines.B &&
		fingerprint(message("A")) === fingerprint(message("B")) &&
		eventHash(A.events) !== eventHash(B.events)
	)
		throw Error("Divergencia en el control A/A de campaña");
	const data = {
		mode: "campaign" as const,
		campaign,
		run,
		seed,
		headlines,
		facts: [{ id: "f2", text: promise }],
		people: world.people.map((p, i) => {
			const min = minProfiles.get(p.id);
			if (!min) throw Error("Perfil desconocido");
			return { ...identify(p, i), min };
		}),
		groups: world.groups.map(({ id, name }) => ({ id, name })),
		A,
		B,
		...(campaignPlaces(campaign)
			? {
					offlineSkipped: {
						total: [...offlineSkipped.values()].reduce((n, v) => n + v, 0),
						bySegment: Object.fromEntries(offlineSkipped),
					},
					byPlace: {
						A: byPlace(campaign, minProfiles, A),
						B: byPlace(campaign, minProfiles, B),
					},
					byRole: {
						A: byRole(campaign, minProfiles, A),
						B: byRole(campaign, minProfiles, B),
					},
				}
			: {}),
	};
	return { data, minProfiles };
}
