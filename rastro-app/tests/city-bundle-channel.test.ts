import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

// T11-1 · El canal principal por Min (aplicado en bundle.mjs por T19 con el visto bueno del coordinador) en los bundles que se entregan.
// Antes esta prueba aplicaba docs/contest/proposals/T11-1.patch a una copia; ahora que el parche está aplicado, comprueba los bundles:
// channel = «medio» de la capa de zona para cada Min, cuenta igual que exact.por.medio, el resto de la fila igual al bundle sin canal,
// ausente en bolsillo-a-1.0 (1.0 no tiene zona) y reconstruir da el mismo sha256 en cada archivo.
const REPO = fileURLToPath(new URL("../../", import.meta.url));
const APP = join(REPO, "rastro-app");
const RUNS = join(APP, "runs");
const tmp = mkdtempSync(join(tmpdir(), "t11-channel-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const lines = (p: string) =>
	readFileSync(p, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));
const sha = (p: string) =>
	createHash("sha256").update(readFileSync(p)).digest("hex");
const git = (args: string[]) =>
	execFileSync("git", args, {
		cwd: REPO,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
// Misma etiqueta que mins/scripts/informe-sector-10.mjs (dimensión «medio» de exact.json).
const medio = (z: { internet: boolean; canales: Record<string, boolean> }) =>
	!z.internet
		? z.canales.tv
			? "sin internet, ve TV"
			: "sin internet ni TV"
		: z.canales.tiktok
			? "usa TikTok"
			: z.canales.instagram
				? "usa Instagram (sin TikTok)"
				: z.canales.facebook
					? "usa Facebook (sin TikTok ni Instagram)"
					: "internet sin esas redes";
const CON_CANAL = [
	{ id: "bolsillo-a", rules: "1.1", reg: null, msg: "m2_anuncioA", ad: "A" },
	{ id: "bolsillo-b", rules: "1.1", reg: null, msg: "c_anuncioB", ad: "B" },
	{
		id: "bolsillo-a-1.1c",
		rules: "1.1c",
		reg: "mins/corridas-contest/protocolo-contest-1.1c.json",
		msg: "m2_anuncioA",
		ad: "A",
		// R5: la lectura por sector entra en este bundle (bundle.mjs de contest 5e7cdad6).
		readings: "../mins/corridas-contest/r5/lecturas",
		// Item 240: el paquete de la ingesta (proyecto y propuesta con citas) y la verificación de la lectura.
		project: "../mins/corridas-contest/r5-paquete/project",
		proposal: "../mins/corridas-contest/r5-paquete/proposal.json",
		check: "../mins/corridas-contest/r5/sector-check.json",
	},
	{
		id: "bolsillo-b-1.1c",
		rules: "1.1c",
		reg: "mins/corridas-contest/protocolo-contest-1.1c.json",
		msg: "c_anuncioB",
		ad: "B",
	},
];
const walk = (d: string): string[] =>
	readdirSync(d).flatMap((n) =>
		statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)],
	);

describe("T11-1 · channel en decisions.jsonl", () => {
	for (const r of CON_CANAL) {
		it(`${r.id}: channel de cada Min = medio de su zona (reglas ${r.rules}) y cuenta igual que exact.por.medio`, () => {
			const rows = lines(join(RUNS, r.id, "decisions.jsonl"));
			expect(rows.length).toBe(10000);
			const zona = new Map(
				lines(
					join(REPO, `mins/corridas-${r.rules}/bolsillo-10000/zona.jsonl`),
				).map((z) => [z.id, z]),
			);
			const counts: Record<string, number> = {};
			for (const row of rows) {
				expect(typeof row.channel).toBe("string");
				expect(row.channel).toBe(medio(zona.get(row.min_id)));
				counts[row.channel] = (counts[row.channel] ?? 0) + 1;
			}
			const exact = JSON.parse(
				readFileSync(join(RUNS, r.id, "exact.json"), "utf8"),
			);
			expect(counts).toEqual(
				Object.fromEntries(
					Object.entries(exact.por.medio).map(([k, v]) => [
						k,
						(v as { n: number }).n,
					]),
				),
			);
		});
		it(`${r.id}: fuera de channel, cada fila es la del bundle sin canal (decisiones de la corrida sin cambio)`, () => {
			const rows = lines(join(RUNS, r.id, "decisions.jsonl"));
			const dec = lines(
				join(REPO, `mins/corridas-contest/${r.id}/decisiones.jsonl`),
			);
			const byId = new Map(dec.map((d) => [d.min_id, d]));
			for (const row of rows) {
				const d = byId.get(row.min_id);
				expect(d).toBeDefined();
				expect([
					row.intent,
					row.reaction,
					row.gap,
					row.change,
					row.can_afford,
					row.recommend,
				]).toEqual([
					d.intent,
					d.reaction,
					d.hueco,
					d.cambio,
					d.le_alcanza,
					d.recomienda,
				]);
			}
			expect(Object.keys(rows[0]).filter((k) => k === "channel")).toEqual([
				"channel",
			]);
		});
	}
	it("bolsillo-a-1.0: sin channel (1.0 no tiene capa de zona)", () => {
		for (const row of lines(join(RUNS, "bolsillo-a-1.0", "decisions.jsonl")))
			expect(row).not.toHaveProperty("channel");
	});
	for (const r of CON_CANAL.filter(
		(x) => x.id === "bolsillo-a-1.1c" || x.id === "bolsillo-a",
	)) {
		it(`${r.id}: reconstruir desde la fuente da el mismo sha256 en cada archivo`, {
			timeout: 300000,
		}, () => {
			const env = {
				...process.env,
				RASTRO_RUNS_DIR: join(tmp, "runs"),
				...(r.reg ? { MINS_CONTEST_REG: r.reg } : {}),
			};
			if (!r.reg) delete env.MINS_CONTEST_REG;
			execFileSync(
				process.execPath,
				["../mins/corridas-contest/scripts/bundle-fuente.mjs", r.id],
				{ cwd: APP, env, stdio: "pipe" },
			);
			const created = git([
				"log",
				"-1",
				"--format=%cI",
				"--",
				`mins/corridas-contest/${r.id}/decisiones.jsonl`,
			]);
			execFileSync(
				process.execPath,
				[
					"scripts/bundle.mjs",
					"build",
					`../mins/corridas-contest/fuente-${r.id}/corridas-${r.rules}`,
					"--id",
					r.id,
					"--message",
					r.msg,
					"--exact",
					`../mins/corridas-contest/${r.id}/exacto.json`,
					"--readings",
					(r as { readings?: string }).readings ?? "none",
					"--title",
					`Bolsillo · ad ${r.ad} · 10,000 Mins · rules ${r.rules} (contest)`,
					"--created",
					created,
					...[
						["--project", (r as { project?: string }).project],
						["--proposal", (r as { proposal?: string }).proposal],
						["--check", (r as { check?: string }).check],
					].flatMap(([k, v]) => (v ? [k as string, v as string] : [])),
				],
				{ cwd: APP, env, stdio: "pipe" },
			);
			const built = join(tmp, "runs", r.id),
				shipped = join(RUNS, r.id);
			const files = (d: string) =>
				walk(d)
					.map((p) => relative(d, p).replaceAll("\\", "/"))
					.sort();
			expect(files(built)).toEqual(files(shipped));
			for (const f of files(shipped))
				expect([f, sha(join(built, f))]).toEqual([f, sha(join(shipped, f))]);
			expect(existsSync(join(built, "bundle.json"))).toBe(true);
		});
	}
});
