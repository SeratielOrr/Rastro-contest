import { existsSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Transport } from "../../intake/client.ts";
import {
	examples,
	exampleProject,
	exampleRecords,
} from "../../intake/examples.ts";
import {
	buildProject,
	type Entry,
	IntakeError,
	LIMITS,
	loadStored,
	type Project,
	storeProject,
	userRunsDir,
	validId,
} from "../../intake/files.ts";
import {
	methodIs,
	RouteError,
	readJSON,
	send,
} from "../../intake/http-common.ts";
import {
	createModelStore,
	type ModelStore,
	sessionStore,
} from "../../intake/models.ts";
import type { RouteContext } from "./_loader.ts";
import { localOnly } from "../../intake/http-common.ts";
import { modelRoutes } from "./model.ts";
import {
	manualProposal,
	planRead,
	type Proposal,
	reverify,
	schemaErrors,
} from "../../intake/read.ts";
import {
	IntakeRunError,
	type IntakeMode,
	runIntake,
	writeRun,
} from "../../intake/run.ts";

const MAX_UPLOAD = Math.ceil(LIMITS.maxTotalBytes * 1.4) + 65536;
const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rastro · Your project</title>
<link rel="stylesheet" href="/views/project.css">
</head>
<body>
<main id="project-room" class="pj"></main>
<script type="module" src="/views/project.js"></script>
</body>
</html>
`;

function entries(body: Record<string, unknown>): Entry[] {
	const out: Entry[] = [];
	if (typeof body.text === "string" && body.text.trim())
		out.push({ name: "pasted.md", data: body.text });
	if (body.files !== undefined) {
		if (!Array.isArray(body.files))
			throw new RouteError("files must be a list.");
		for (const f of body.files) {
			if (!f || typeof f !== "object" || typeof f.name !== "string")
				throw new RouteError("Each file needs a name.");
			if (typeof f.text === "string") out.push({ name: f.name, data: f.text });
			else if (typeof f.base64 === "string")
				out.push({
					name: f.name,
					data: new Uint8Array(Buffer.from(f.base64, "base64")),
				});
			else
				throw new RouteError(
					`File ${String(f.name).slice(0, 80)} has no content.`,
				);
		}
	}
	if (!out.length) throw new RouteError("Paste some text or add files.");
	return out;
}

// /project            GET  → la sala
// /views/project.js|css GET
// /api/intake/load     POST {text?, files?:[{name, text|base64}]} → proyecto (sin el texto) y plan de lectura
// /api/intake/read     POST {id, mode:"live"|"replay"|"manual", allowSampled?} → proposal
// /api/intake/save     POST {id, proposal} → re-verifica y guarda
// /api/intake/project  GET ?id=  → archivos con texto (para enlaces a la línea)
// /api/intake/examples GET; /api/intake/example POST {name}
export function intakeRoutes(
	store: ModelStore,
	opts: { root: string; transport?: Transport },
) {
	const { root } = opts;
	const replays = new Map<string, Map<string, unknown>>();
	return async (
		req: IncomingMessage,
		res: ServerResponse,
		path: string,
		query = "",
	): Promise<boolean> => {
		const web = join(root, "web", "views");
		if (
			path === "/project" ||
			path === "/views/project.js" ||
			path === "/views/project.css"
		) {
			if (!methodIs(req, res, ["GET", "HEAD"])) return true;
			if (path === "/project") {
				res.writeHead(200, {
					"Content-Type": "text/html; charset=utf-8",
					"Cache-Control": "no-store",
				});
				res.end(PAGE);
				return true;
			}
			const file = join(web, path.slice(7));
			const type = path.endsWith(".js")
				? "text/javascript; charset=utf-8"
				: "text/css; charset=utf-8";
			if (!existsSync(file)) {
				send(res, { error: "Not found." }, 404);
				return true;
			}
			res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
			res.end(readFileSync(file));
			return true;
		}
		if (!path.startsWith("/api/intake/")) return false;
		try {
			const action = path.slice(12);
			if (action === "examples") {
				if (!methodIs(req, res, ["GET"])) return true;
				send(
					res,
					examples.map(({ name, title, summary }) => ({
						name,
						title,
						summary,
					})),
				);
				return true;
			}
			if (action === "project") {
				if (!methodIs(req, res, ["GET"])) return true;
				const id = new URLSearchParams(query).get("id");
				if (!validId(id)) throw new RouteError("Invalid project id.");
				const p = loadStored(root, id);
				send(res, {
					id: p.id,
					files: p.files.map((f) => ({
						name: f.name,
						text: f.text,
						lines: f.lines,
					})),
				});
				return true;
			}
			if (action === "proposal") {
				if (!methodIs(req, res, ["GET"])) return true;
				const id = new URLSearchParams(query).get("id");
				if (!validId(id)) throw new RouteError("Invalid project id.");
				const file = join(userRunsDir(root), id, "proposal.json");
				if (!existsSync(file))
					throw new RouteError("No saved proposal for this project.", 404);
				send(res, JSON.parse(readFileSync(file, "utf8")));
				return true;
			}
			if (!methodIs(req, res, ["POST"])) return true;
			if (action === "load" || action === "example") {
				const body = await readJSON(req, action === "load" ? MAX_UPLOAD : 1024);
				let project: Project;
				if (action === "example") {
					project = exampleProject(String(body.name));
					const rec = exampleRecords(String(body.name));
					if (rec.size) replays.set(project.id, rec);
				} else project = buildProject(entries(body));
				storeProject(root, project);
				const reader = store.settings("reader");
				const plan = planRead(project, { contextTokens: reader.contextTokens });
				send(res, {
					id: project.id,
					files: project.files.map(({ text: _t, ...m }) => m),
					skipped: project.skipped,
					tokens_estimate: project.tokens_estimate,
					fits: plan.read === "full",
					reader: {
						model: reader.model,
						contextTokens: reader.contextTokens,
						hasKey: store.key("reader") !== null,
					},
					plan: {
						read: plan.read,
						left_out: plan.left_out,
						included: plan.included,
						prompt_tokens: plan.promptTokens,
						budget_tokens: plan.budgetTokens,
					},
					replay: replays.has(project.id),
				});
				return true;
			}
			if (action === "read") {
				const body = await readJSON(req, 2048);
				if (!validId(body.id)) throw new RouteError("Invalid project id.");
				const project = loadStored(root, body.id);
				const reader = store.settings("reader");
				const mode = String(body.mode ?? "live");
				const plan = planRead(project, { contextTokens: reader.contextTokens });
				if (
					plan.read === "sampled" &&
					body.allowSampled !== true &&
					mode === "live"
				)
					throw new RouteError(
						`The project (~${project.tokens_estimate.toLocaleString("en")} tokens) is larger than the reader's context. A sampled read would leave out: ${plan.left_out.join(", ")}. Confirm to read it sampled.`,
						409,
					);
				let how: IntakeMode;
				const key = store.key("reader");
				if (mode === "manual") how = { mode: "manual" };
				else if (mode === "replay") {
					const rec = replays.get(project.id);
					if (!rec)
						throw new RouteError(
							"No recorded read for this project. Replay works for the bundled examples.",
							404,
						);
					how = { mode: "replay", records: rec as never };
				} else if (mode === "live") {
					if (!key)
						throw new RouteError(
							"No key for the reader. Add one in Model settings, or use the manual form or Replay.",
							400,
						);
					how = { mode: "live", key, transport: opts.transport };
				} else throw new RouteError("mode must be live, replay or manual.");
				const { proposal, receipt, recorded } = await runIntake(
					project,
					{ ...reader, maxOutputTokens: 32000 },
					how,
				);
				const secrets = [key, store.key("decider")];
				writeRun(
					root,
					project.id,
					{
						"proposal.json": proposal,
						"receipt.json": receipt,
						...(recorded ? { "recorded.json": recorded } : {}),
					},
					secrets,
				);
				send(res, proposal);
				return true;
			}
			if (action === "save") {
				const body = await readJSON(req, 4 * 1024 * 1024);
				if (!validId(body.id)) throw new RouteError("Invalid project id.");
				const project = loadStored(root, body.id);
				const p = body.proposal as Proposal;
				const err = schemaErrors(p);
				if (err)
					throw new RouteError(
						`The edited proposal does not match the schema: ${err}`,
					);
				const bad = reverify(project, p);
				if (bad.length)
					throw new RouteError(
						`Some quotes no longer match the files: ${bad.slice(0, 5).join("; ")}`,
					);
				writeRun(root, project.id, { "proposal.json": p }, [
					store.key("reader"),
					store.key("decider"),
				]);
				send(res, { ok: true });
				return true;
			}
			if (action === "manual") {
				const body = await readJSON(req, 1024);
				if (!validId(body.id)) throw new RouteError("Invalid project id.");
				send(res, manualProposal(loadStored(root, body.id)));
				return true;
			}
			throw new RouteError("Not found.", 404);
		} catch (e) {
			if (e instanceof RouteError || e instanceof IntakeError) {
				send(res, { error: e.message }, e.status);
				return true;
			}
			if (e instanceof IntakeRunError) {
				send(res, { error: e.message, code: e.code }, 502);
				return true;
			}
			throw e;
		}
	};
}
// Un solo punto de montaje para http.ts (T05): devuelve true si atendió la ruta.
//   const project = projectRoom({ root }); … if (await project(req, res)) return;
export function projectRoom(opts: {
	root: string;
	transport?: Transport;
	env?: NodeJS.ProcessEnv;
}) {
	const store = createModelStore(opts.env);
	const intake = intakeRoutes(store, opts);
	const model = modelRoutes(store, opts);
	return async (
		req: IncomingMessage,
		res: ServerResponse,
	): Promise<boolean> => {
		const [path = "", query = ""] = (req.url ?? "").split("?", 2);
		if (
			!(
				path === "/project" ||
				path.startsWith("/views/project.") ||
				path.startsWith("/api/intake/") ||
				path === "/api/model" ||
				path.startsWith("/api/model/")
			)
		)
			return false;
		if (!localOnly(req)) {
			send(res, { error: "Only the local origin is accepted." }, 403);
			return true;
		}
		return (
			(await model(req, res, path)) || (await intake(req, res, path, query))
		);
	};
}

// Contrato del cargador de rutas (_loader.ts): { match, handle }. /api/model* lo atiende model.ts con el mismo almacén.
export function match(path: string) {
	// /project y /views/project.* los sirve pages.ts (T06) a través del shell; aquí solo la API.
	return path.startsWith("/api/intake/");
}
const mounted = new Map<string, ReturnType<typeof intakeRoutes>>();
export async function handle(ctx: RouteContext) {
	let h = mounted.get(ctx.root);
	if (!h) {
		h = intakeRoutes(sessionStore(), { root: ctx.root });
		mounted.set(ctx.root, h);
	}
	if (!(await h(ctx.req, ctx.res, ctx.path, ctx.query.toString())))
		sendNotFound(ctx);
}
function sendNotFound(ctx: RouteContext) {
	send(ctx.res, { error: "Not found." }, 404);
}
