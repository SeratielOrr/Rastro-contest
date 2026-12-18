import { describe, expect, it } from "vitest";
import { fixture, shape } from "../../src/contracts/verify.ts";
import { runWorld, type WorldConfig } from "../../src/engine/rounds.ts";
import {
	chooseSocial,
	remember,
	socialWeights,
	template,
} from "../../src/engine/social.ts";
import { measureAudience } from "../../src/metrics/audience.ts";
import { runPair } from "../../src/runs/compare.ts";
import {
	cloneWorlds,
	type DrawKey,
	makeWorld,
	type World,
} from "../../src/world/index.ts";

const spec = fixture("nimbo");
const config: WorldConfig = { ...spec, run: "nimbo419" };
const initial = makeWorld(spec, 419);
const worlds = () => cloneWorlds(initial);
const withActivity = (key: DrawKey) =>
	key[5] === "accion" || key[5] === "continuar" ? 0.999999 : 0.00001;
function crossings(world: World) {
	const result = runWorld(world, config);
	const index = new Map(result.events.map((e) => [e.id, e]));
	const external = result.events.filter(
		(e) =>
			e.action === "expose" &&
			e.parent &&
			index.get(e.parent)?.community !== e.community,
	);
	return {
		external,
		total: result.events.length,
		hash: result.hash,
		first: measureAudience(result.events).cross_first,
	};
}

describe("R06 · entregas a la ronda siguiente", () => {
	it.each([
		[8, "p109"],
		[419, "p244"],
	] as const)(
		"registra todas las fuentes antes de aplicar la señal en %i (%s)",
		(seed, person) => {
			const log = runPair(spec, seed).A;
			const events = log.events.filter(
				(e) => e.person === person && e.round === 2,
			);
			const turn = log.socialTrace.find(
				(t) => t.person === person && t.round === 2,
			);
			const visible = turn?.visible ?? [];
			expect(visible).toHaveLength(2);
			const exposures = events.slice(0, visible.length);
			expect(exposures.map((e) => e.parent)).toEqual(visible);
			expect(exposures.every((e) => e.action === "expose")).toBe(true);
			for (const e of exposures) {
				const source = log.events.find((p) => p.id === e.parent);
				expect(source?.round).toBe(1);
				expect(source?.thread).toBe(e.thread);
			}
			const receipt = events[2];
			expect(receipt?.reason).toBe("joint_signal");
			expect(receipt?.parent).toBe(exposures[1]?.id);
			expect(events[3]?.parent).toBe(exposures[0]?.id);
			if (seed === 8) {
				expect(events[3]?.action).toBe("read");
				expect(events[4]?.action).toBe("leave");
				expect(events[4]?.parent).toBe(events[3]?.id);
			} else {
				expect(events.at(-1)?.reason).toBe("reexposure");
			}
			for (const event of log.events) {
				expect(event.id).toBe(`a${event.seq}`);
				if (event.parent)
					expect(Number(event.parent.slice(1))).toBeLessThan(event.seq);
			}
			const aa = runPair(
				{ ...spec, headlines: { A: spec.headlines.A, B: spec.headlines.A } },
				seed,
			);
			expect(aa.A.digest).toBe(aa.B.digest);
			expect(aa.A.metrics).toEqual(aa.B.metrics);
		},
	);

	it("verifica eventos, hilos, padres anteriores, enlaces reales y recuerdos", () => {
		const { A } = cloneWorlds(makeWorld(spec, 911));
		const result = runWorld(A, { ...config, run: "nimbo911" });
		const index = new Map(result.events.map((e) => [e.id, e]));
		const published = new Set(result.threads.flatMap((t) => t.posts));
		const edges = new Set(A.edges.map((e) => `${e.src}/${e.dst}`));
		expect(result.threads.some((t) => t.posts.length > 1)).toBe(true);
		for (const t of result.threads) {
			shape("hilo", t);
			expect(t.root).toBe(t.posts[0]);
			expect(index.get(t.root)?.community).toBe(t.community);
			for (const id of t.posts) {
				const post = index.get(id);
				expect(post?.thread).toBe(t.id);
				expect(post?.origin).toBe("template");
				if (post && post.id !== t.root) expect(t.posts).toContain(post.parent);
			}
		}
		for (const [i, e] of result.events.entries()) {
			shape("evento", e);
			expect(e.seq).toBe(i + 1);
			if (e.action !== "expose" || !e.parent) continue;
			const parent = index.get(e.parent);
			expect(parent?.round).toBeLessThan(e.round);
			expect(parent?.person).not.toBe(e.person);
			expect(published.has(e.parent)).toBe(true);
			expect(edges.has(`${parent?.person}/${e.person}`)).toBe(true);
		}
		for (const person of A.people) shape("persona", person);
		expect(measureAudience(result.events).initial).toBe(spec.exposed);
		expect(result.blocks.reduce((n, b) => n + b.count, 0)).toBe(
			result.events.length,
		);
		expect(result.hash).toBe(result.blocks.at(-1)?.hash);
		expect(Object.isFrozen(result.events[0])).toBe(true);
	});

	it("mantiene la misma huella al invertir actores, aristas y lote inicial", () => {
		const a = worlds().A,
			b = worlds().A;
		b.people.reverse();
		b.edges.reverse();
		b.direct.reverse();
		const first = runWorld(a, config),
			other = runWorld(b, config);
		expect(first.hash).toBe(other.hash);
		expect(first.events).toEqual(other.events);
		expect(first.blocks).toEqual(other.blocks);
		expect(first.socialTrace).toEqual(other.socialTrace);
	});

	it("distingue entregas externas de primeras exposiciones y aísla comunidades al retirar puentes", () => {
		const connected = crossings(worlds().A);
		const isolated = crossings(
			cloneWorlds(makeWorld(spec, 419, { bridges: false })).A,
		);
		expect(connected.external.length).toBeGreaterThan(0);
		expect(connected.first).toBeLessThanOrEqual(connected.external.length);
		expect(isolated.external).toEqual([]);
		expect(isolated.first).toBe(0);
		expect(isolated.hash).not.toBe(connected.hash);
	});

	it("acota el buzón por origen, conserva padres y evalúa una sola vez la señal conjunta", () => {
		const { A } = worlds();
		const actors = A.people.slice(0, 6);
		const receiver = actors[5];
		if (!receiver) throw new Error("Falta receptor de prueba");
		A.people = actors;
		A.direct = actors.slice(0, 5).map((p) => p.id);
		actors.forEach((p, i) => {
			p.home = `g${i % 4}`;
		});
		A.edges = A.direct.map((src) => ({ src, dst: receiver.id, weight: 1 }));
		const result = runWorld(A, { ...config, random: withActivity });
		const received = result.events.filter(
			(e) => e.person === receiver.id && e.action === "expose",
		);
		const origins = received.map(
			(e) => result.threads.find((t) => t.id === e.thread)?.community,
		);
		expect(received).toHaveLength(3);
		const turnEvents = result.events.filter((e) => e.person === receiver.id);
		expect(turnEvents.slice(0, 3)).toEqual(received);
		expect(turnEvents.slice(3, 5).map((e) => e.reason)).toEqual([
			"joint_signal",
			"joint_signal",
		]);
		expect(turnEvents.slice(3, 5).map((e) => e.parent)).toEqual(
			received.slice(1).map((e) => e.id),
		);
		expect(turnEvents[5]?.parent).toBe(received[0]?.id);
		expect(new Set(origins).size).toBe(3);
		const turn = result.socialTrace.filter((t) => t.person === receiver.id);
		expect(turn).toHaveLength(1);
		expect(turn[0]?.visible).toHaveLength(3);
		expect(
			result.events.filter(
				(e) => e.person === receiver.id && e.action === "read",
			),
		).toHaveLength(1);
		expect(receiver.memory.contacts).toHaveLength(3);
		expect(receiver.memory.seen).toHaveLength(3);
	});

	it("una repetición cambia la evaluación sin reabrir el recorrido", () => {
		const { A } = worlds();
		const [src, dst] = A.direct;
		if (!src || !dst) throw new Error("Faltan actores");
		A.direct = [src, dst];
		A.edges = [{ src, dst, weight: 1 }];
		const r = runWorld(A, { ...config, random: withActivity });
		expect(
			r.events.filter((e) => e.person === dst && e.action === "expose"),
		).toHaveLength(2);
		expect(
			r.events.filter((e) => e.person === dst && e.action === "read"),
		).toHaveLength(1);
		expect(r.events.some((e) => e.round > 1 && e.action === "read")).toBe(
			false,
		);
	});

	it("cierra sin inventar actividad y respeta máximo, cancelación y presupuesto", () => {
		const quiet = runWorld(worlds().A, { ...config, random: () => 0.001 });
		expect(quiet.threads).toHaveLength(0);
		expect(quiet.stopReason).toBe("inactive");
		expect(quiet.blocks).toHaveLength(2);
		const max = runWorld(worlds().A, { ...config, rounds: 1 });
		expect(max.stopReason).toBe("max_rounds");
		expect(max.blocks).toHaveLength(1);
		const interrupted = runWorld(worlds().A, {
			...config,
			shouldStop: (r) => (r === 2 ? "budget" : undefined),
		});
		expect(interrupted.stopReason).toBe("budget");
		expect(interrupted.blocks).toEqual(max.blocks);
		expect(interrupted.threads.every((t) => !t.closed)).toBe(true);
		const cancelled = runWorld(worlds().A, {
			...config,
			signal: AbortSignal.abort(),
		});
		expect(cancelled.stopReason).toBe("cancelled");
		expect(cancelled.events).toHaveLength(0);
	});

	it("no permite autorreenvíos ni destinos desconocidos", () => {
		const { A } = worlds();
		const src = A.direct[0] ?? "p001";
		A.edges = [{ src, dst: src, weight: 1 }];
		expect(() => runWorld(A, config)).toThrow(/Arista/);
		A.edges = [{ src, dst: "ausente", weight: 1 }];
		expect(() => runWorld(A, config)).toThrow(/Arista/);
	});

	it("omite respuestas sin antecedente, respeta intervalos y limita memorias por recencia", () => {
		const person = worlds().A.people[0];
		if (!person) throw new Error("Falta actor");
		person.memory.stance = 0.5;
		const first = socialWeights(person, false).map(([key]) => key);
		expect(first).not.toContain("reply");
		expect(first).not.toContain("defend");
		expect(first).not.toContain("dislike");
		expect(first).not.toContain("criticize");
		expect(socialWeights(person, true).map(([k]) => k)).toContain("reply");
		expect(
			chooseSocial(
				[
					["silence", 3],
					["like", 1],
				],
				0.75,
			),
		).toBe("like");
		const recent = ["a", "b", "c"];
		remember(recent, "a", 3);
		remember(recent, "d", 3);
		expect(recent).toEqual(["c", "a", "d"]);
		expect(Array.from(template("ask", "🍃".repeat(400)))).toHaveLength(240);
	});
});
