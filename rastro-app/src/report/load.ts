// T08 · Carga de una corrida (contrato run-bundle-1 de T05) para el informe: filas, entregas, exacto, propuesta y proyecto.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Exact, Row } from "./segments.ts";

export interface Event {
	round: number;
	from: string | null;
	to: string;
	layer: string | null;
}
export interface ProjectFile {
	path: string;
	lines: string[];
}
export interface Proposal {
	format?: string;
	fixture?: boolean;
	card?: { name?: string; brief?: string; price_mxn?: number; cta?: string; promise?: string | null };
	messages?: { id: string; text: string }[];
	objections?: { id: string; label?: string; quote?: { file: string; line: number; text: string } }[];
	changes?: { id: string; label?: string }[];
}
export interface RunData {
	id: string;
	dir: string;
	manifest: Record<string, unknown> & { id: string; seed?: number; size?: number; mode?: string; title?: string };
	rows: Row[];
	events: Event[];
	exact: Exact;
	proposal: Proposal;
	project: ProjectFile[];
	projectSource: string;
}

export const FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url));
const readJSON = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const readJSONL = (p: string) =>
	readFileSync(p, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));

export function readProject(dir: string): ProjectFile[] {
	const out: ProjectFile[] = [];
	const walk = (d: string) => {
		for (const n of readdirSync(d).sort()) {
			const p = join(d, n);
			if (statSync(p).isDirectory()) walk(p);
			else if (n !== "FIXTURE.md")
				out.push({ path: relative(dir, p).split(sep).join("/"), lines: readFileSync(p, "utf8").replace(/\r\n/g, "\n").split("\n") });
		}
	};
	walk(dir);
	return out;
}

// Proyecto: --project, o <run>/project/, o el paquete de prueba de Bolsillo (marcado como fixture).
export function projectFor(runDir: string, proposal: Proposal, override?: string) {
	const candidates: [string, string][] = [];
	if (override) candidates.push([resolve(override), "given"]);
	candidates.push([join(runDir, "project"), "run"]);
	if (/bolsillo/i.test(proposal.card?.name ?? "")) candidates.push([join(FIXTURES, "bolsillo", "project"), "fixture"]);
	for (const [dir, kind] of candidates) if (existsSync(dir)) return { files: readProject(dir), source: kind === "fixture" ? "fixture: src/report/fixtures/bolsillo/project" : relative(process.cwd(), dir) || "." };
	return { files: [], source: "none" };
}

export function proposalFor(runDir: string, override?: string): Proposal {
	if (override) return readJSON(override);
	const own = join(runDir, "proposal.json");
	const p: Proposal = existsSync(own) ? readJSON(own) : {};
	// Hasta que T09 escriba proposal.json con catálogo de objeciones y citas, Bolsillo usa el de prueba.
	const fx = join(FIXTURES, "bolsillo", "proposal.json");
	if (!p.objections?.some((o) => o.quote) && /bolsillo/i.test(p.card?.name ?? "") && existsSync(fx)) {
		// The fixture fills the objection/change catalogue only: the card and the message are always the run's own.
		const f: Proposal = readJSON(fx);
		return { ...f, card: p.card ?? f.card, messages: p.messages?.length ? p.messages : f.messages };
	}
	return p;
}

export function loadRun(runDir: string, opts: { proposal?: string; project?: string } = {}): RunData {
	const dir = resolve(runDir);
	const need = ["bundle.json", "decisions.jsonl", "diffusion.jsonl", "exact.json"];
	for (const f of need) if (!existsSync(join(dir, f))) throw new Error(`Not a run bundle: ${f} missing in ${dir}`);
	const manifest = readJSON(join(dir, "bundle.json"));
	const rows = (readJSONL(join(dir, "decisions.jsonl")) as Row[]).sort((a, b) => (a.min_id < b.min_id ? -1 : a.min_id > b.min_id ? 1 : 0));
	const proposal = proposalFor(dir, opts.proposal);
	const project = projectFor(dir, proposal, opts.project);
	return {
		id: manifest.id,
		dir,
		manifest,
		rows,
		events: readJSONL(join(dir, "diffusion.jsonl")),
		exact: readJSON(join(dir, "exact.json")),
		proposal,
		project: project.files,
		projectSource: project.source,
	};
}