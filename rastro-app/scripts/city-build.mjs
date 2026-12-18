// Genera en archivos todos los datos de la ciudad a partir del motor con semilla fija.
// Uso:
//   node scripts/city-build.mjs build [caso...]   escribe .city/<caso>/ y ciudad/datos/manifiesto.json
//   node scripts/city-build.mjs verify [caso...]  genera dos veces y compara con el manifiesto
// Sin casos usa los seis: mesa, bolsillo-90, bolsillo-300, bolsillo-1000, bolsillo y bolsillo-mexico.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { addressCode, addressOf, SCHEME } from "../src/city/address.ts";
import { diffusion, inboxOf } from "../src/city/inbox.ts";
import {
	buildCase,
	CASES,
	routes,
	sourceOf,
	tally,
} from "../src/city/store.ts";

const sha = (s) => createHash("sha256").update(s).digest("hex");
const json = (v) => `${JSON.stringify(v)}\n`;
const FIELDS = [
	"residents",
	"reached",
	"direct",
	"social",
	"readers",
	"authors",
	"support",
	"criticism",
	"intent",
	"engaged",
	"silent",
	"deliveries",
];

// Devuelve { archivo: contenido } para un caso. Función pura del registro del motor.
export function cityFiles(key) {
	const c = buildCase(key, sourceOf(key));
	const files = {};
	files["domicilios.json"] = json({
		version: c.version,
		scheme: SCHEME,
		columns: [
			"id",
			"codigo",
			"plaza",
			"direccion",
			"barrio",
			"manzana",
			"edificio",
			"vivienda",
			"x",
			"y",
			"segmento",
		],
		rows: c.order.map((id, slot) => {
			const a = addressOf(slot);
			return [
				id,
				c.codes.get(id),
				slot,
				addressCode(a),
				a.barrio,
				a.manzana,
				a.edificio,
				a.vivienda,
				a.x,
				a.y,
				c.people[slot].home,
			];
		}),
	});
	for (const arm of ["A", "B"]) {
		const h = c.arms[arm].history;
		const index = { version: c.version, arm, fields: FIELDS, days: [] };
		for (let day = 1; day <= c.days; day++) {
			const row = { day };
			for (const level of ["barrio", "manzana", "edificio"])
				row[level] = tally(c, arm, day, level).cells.map((x) => [
					x.index,
					...FIELDS.map((f) => x[f]),
				]);
			index.days.push(row);
		}
		files[`indice-${arm}.json`] = json(index);
		const inbox = [];
		for (const id of c.order) {
			const i = inboxOf(h, id, { day: c.days });
			inbox.push(
				JSON.stringify({
					id,
					recibio: i.received.map((r) => ({
						entrega: r.exposure.id,
						dia: r.exposure.round,
						causa: r.cause,
						publicacion: r.post?.id ?? null,
						recorrido: r.trail.map((e) => e.id),
						respuestas: r.responses.map((e) => e.id),
						conjunta: r.joint,
					})),
					publico: i.published.map((p) => ({
						publicacion: p.post.id,
						entregas: p.deliveries.map((d) => d.id),
					})),
					reacciones: i.reactions.map((e) => e.id),
					sinRespuesta: i.silent.map((r) => r.exposure.id),
				}),
			);
		}
		files[`bandejas-${arm}.jsonl`] = `${inbox.join("\n")}\n`;
		const threads = [...h.byThread.keys()].sort();
		files[`difusion-${arm}.json`] = json({
			version: c.version,
			arm,
			hilos: threads.map((t) => {
				const d = diffusion(h, t, { day: c.days });
				return {
					hilo: t,
					raiz: d.root?.id ?? null,
					publicaciones: d.posts.map((e) => e.id),
					entregas: d.deliveries.map((e) => e.id),
					destinatarios: d.recipients,
					sinRespuesta: d.unanswered.map((e) => e.id),
					ultimoAutor: d.lastAuthor,
				};
			}),
		});
		files[`rutas-${arm}.json`] = json({
			version: c.version,
			arm,
			barrio: routes(c, arm, { day: c.days }, "barrio"),
			manzana: routes(c, arm, { day: c.days }, "manzana"),
		});
	}
	// Recorrido día por día del hilo de referencia, si existe en el caso.
	const hb = c.arms.B.history;
	if (hb.byThread.has("hb17"))
		files["recorrido-hb17.json"] = json({
			version: c.version,
			dias: Array.from({ length: c.days }, (_, k) => {
				const d = diffusion(hb, "hb17", { day: k + 1 });
				return {
					dia: k + 1,
					publicaciones: d.posts.map((e) => e.id),
					entregas: d.deliveries.map((e) => [e.id, e.person]),
				};
			}),
		});
	return files;
}

const manifestPath = new URL(
	"../../ciudad/datos/manifiesto.json",
	import.meta.url,
);
const outDir = (key) => new URL(`../.city/${key}/`, import.meta.url);
const digest = (files) =>
	Object.fromEntries(
		Object.entries(files).map(([f, s]) => [
			f,
			{ bytes: Buffer.byteLength(s), sha256: sha(s) },
		]),
	);

if (import.meta.main) {
	const [op, ...rest] = process.argv.slice(2);
	const keys = rest.length ? rest : Object.keys(CASES);
	if (op === "build") {
		let manifest = { version: "ciudad-datos-1", cases: {} };
		try {
			manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
		} catch {}
		for (const key of keys) {
			const t = performance.now();
			const files = cityFiles(key);
			mkdirSync(outDir(key), { recursive: true });
			for (const [f, s] of Object.entries(files))
				writeFileSync(new URL(f, outDir(key)), s);
			manifest.cases[key] = digest(files);
			console.log(
				`${key}: ${Object.keys(files).length} archivos en ${Math.round(performance.now() - t)} ms`,
			);
		}
		mkdirSync(new URL(".", manifestPath), { recursive: true });
		writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 1)}\n`);
	} else if (op === "verify") {
		const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
		let bad = 0;
		for (const key of keys) {
			const one = digest(cityFiles(key)),
				two = digest(cityFiles(key));
			const same = JSON.stringify(one) === JSON.stringify(two);
			const saved = JSON.stringify(one) === JSON.stringify(manifest.cases[key]);
			if (!same || !saved) bad++;
			console.log(
				`${key}: dos corridas ${same ? "idénticas" : "DISTINTAS"} · manifiesto ${saved ? "coincide" : "NO coincide"}`,
			);
		}
		if (bad) process.exit(1);
	} else throw Error("Usa build o verify");
}
