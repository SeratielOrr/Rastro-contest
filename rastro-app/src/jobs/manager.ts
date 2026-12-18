// T13 · Gestor de trabajos de simulación: un trabajo a la vez, cada uno es un proceso `node mins/runner/run.mjs`.
// Estado en <stateDir>/<job>/job.json (sin llaves). El progreso sale de <job>/run/status.json, que escribe el runner.
// Cancelar = archivo STOP (el runner para entre llamadas) y, si no sale, se termina el proceso. Reanudar = el mismo comando:
// lo que ya está en la caché por huella no se vuelve a pedir. Al arrancar el servidor, un trabajo cuyo proceso ya no vive
// queda «interrupted» y, si no necesita una llave tecleada, se reanuda solo.
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = fileURLToPath(new URL("../../../", import.meta.url));
export const ACCOUNTS = ["SubQ 2", "SubQ 3"];
const PROJECT_ID = /^[a-z0-9-]{1,64}$/;
const RULES = /^\d+\.\d+[a-z]?$/;
const ENV = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

export type JobState = "estimating" | "running" | "done" | "failed" | "cancelled" | "stopped_cap" | "interrupted";
export interface Estimate {
	mode: string;
	mode_label: string;
	mins: number;
	calls: { to_make: number; cached: number; total: number; main: number; health: number };
	hit_rate: number;
	tokens_estimate: number;
	minutes_estimate: number;
	cost: { usd: number | null; usd_if_savant_input_price: number; note: string };
}
export interface JobRequest {
	proposal: { project?: string; file?: string; example?: string };
	mode: "replay" | "formula" | "quick" | "full";
	size?: number;
	replay?: string;
	message?: "A" | "B";
	rules?: string;
	cap?: number;
	decider?: { account?: string; envName?: string; key?: string; fixture?: { plant?: string; ms?: number; invalid?: number } };
	reader?: { account?: string };
}
export interface Job {
	id: string;
	state: JobState;
	mode: string;
	mode_label: string;
	size: number | null;
	proposal: { source: string };
	run_id: string;
	stage: string | null;
	stages: string[];
	calls: { done: number; total: number; cap: number | null };
	elapsed_s: number;
	estimate_s: number | null;
	estimate: Estimate | null;
	bundle: string | null;
	report_url: string | null;
	health: Record<string, { status: string; detail?: string; note?: string }> | null;
	notes: string[];
	error: string | null;
	started: string;
	finished: string | null;
	pid: number | null;
	needs_key: boolean;
	args: string[];
}
export class JobError extends Error {
	readonly status: number;
	constructor(message: string, status = 400) {
		super(message);
		this.status = status;
	}
}

const readJSON = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const alive = (pid: number | null) => {
	if (!pid) return false;
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};
const writeJSON = (p: string, v: unknown) => {
	const tmp = `${p}.${process.pid}.tmp`;
	writeFileSync(tmp, `${JSON.stringify(v, null, 1)}\n`);
	renameSync(tmp, p);
};
const FINAL: JobState[] = ["done", "failed", "cancelled", "stopped_cap", "interrupted"];

export interface ManagerOptions {
	repo?: string;
	stateDir?: string;
	runsDir?: string;
	allowFixture?: boolean;
	// Proveedor de prueba: sin decisor en la petición se usa el decisor de prueba (sin red). Lo pone jobs.ts bajo node --test
	// o con RASTRO_JOBS_DECIDER=fixture. Nunca llama a la red.
	fixtureDefault?: boolean;
	// Solo pruebas: borrar al salir del proceso los bundles que escribieron estos trabajos (el árbol queda limpio).
	removeBundlesOnExit?: boolean;
	autoResume?: boolean;
	pollMs?: number;
	env?: NodeJS.ProcessEnv;
	// Ajustes de modelo de T09 (rol «decider»): su llave en memoria se usa si la petición no trae otra.
	deciderKey?: () => string | null;
}

export function createJobManager(opts: ManagerOptions = {}) {
	const repo = resolve(opts.repo ?? REPO);
	const runner = join(repo, "mins/runner/run.mjs");
	const stateDir = resolve(opts.stateDir ?? join(repo, "mins/runner/work/_jobs"));
	const runsDir = resolve(opts.runsDir ?? process.env.RASTRO_RUNS_DIR ?? join(repo, "rastro-app/runs"));
	const env = opts.env ?? process.env;
	mkdirSync(stateDir, { recursive: true });
	const keys = new Map<string, string>(); // llaves tecleadas: solo en memoria
	const written = new Set<string>();
	if (opts.removeBundlesOnExit)
		process.once("exit", () => {
			for (const d of written) rmSync(d, { recursive: true, force: true });
		});
	const jobs = new Map<string, Job>();
	const dirOf = (id: string) => join(stateDir, id);
	const save = (j: Job) => writeJSON(join(dirOf(j.id), "job.json"), j);

	function args(req: JobRequest, id: string): { list: string[]; runId: string; source: string; needsKey: boolean } {
		const mode = req.mode;
		if (!["replay", "formula", "quick", "full"].includes(mode)) throw new JobError("mode must be replay, formula, quick or full.");
		const list = ["--mode", mode, "--runs-dir", runsDir, "--out", join(dirOf(id), "run")];
		let source: string;
		let base: string;
		if (mode === "replay") {
			if (!req.replay || !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(req.replay) || !existsSync(join(runsDir, req.replay, "bundle.json")))
				throw new JobError("Replay needs the id of a bundled run.");
			list.push("--replay", req.replay);
			source = `bundled run ${req.replay}`;
			base = `replay-${req.replay}`;
		} else {
			const p = req.proposal ?? {};
			if (p.example === "bolsillo") {
				list.push("--proposal", "bolsillo");
				source = "example: Bolsillo";
				base = "bolsillo";
			} else if (p.project) {
				if (!PROJECT_ID.test(p.project)) throw new JobError("Invalid project id.");
				const f = join(repo, "rastro-app/runs/user", p.project, "proposal.json");
				if (!existsSync(f)) throw new JobError("That project has no proposal.json yet. Fill the proposal in /project first.", 404);
				list.push("--proposal", f);
				source = `project ${p.project}`;
				base = p.project;
			} else if (p.file) {
				const f = resolve(repo, p.file);
				if (relative(repo, f).startsWith("..") || !existsSync(f)) throw new JobError("The proposal file must exist inside the repository.");
				list.push("--proposal", f);
				source = relative(repo, f).replaceAll("\\", "/");
				base = (source.split("/").at(-2) ?? "proposal").toLowerCase().replace(/[^a-z0-9]+/g, "-");
			} else throw new JobError("proposal must name a project, a file or the example «bolsillo».");
			if (req.message && req.message !== "A" && req.message !== "B") throw new JobError("message must be A or B.");
			if (req.message) list.push("--message", req.message);
			if (req.rules) {
				if (!RULES.test(req.rules) || !existsSync(join(repo, `mins/reglas-${req.rules}.json`))) throw new JobError("Unknown rules version.");
				list.push("--rules", req.rules);
			}
			const n = req.size ?? (mode === "quick" ? 300 : 10000);
			if (!Number.isInteger(n) || n < 1 || n > 10000) throw new JobError("size must be a whole number from 1 to 10,000.");
			list.push("--n", String(n));
		}
		let needsKey = false;
		const d = req.decider ?? {};
		if (mode === "quick" || mode === "full") {
			if (d.fixture) {
				if (!opts.allowFixture) throw new JobError("The test decider is not enabled on this server.");
				list.push("--fixture", "--raw", join(stateDir, "_raw-fixture"));
				if (d.fixture.plant) list.push("--plant", String(d.fixture.plant));
				if (d.fixture.ms) list.push("--fixture-ms", String(Number(d.fixture.ms)));
				if (d.fixture.invalid) list.push("--invalid", String(Number(d.fixture.invalid)));
			} else if (d.account) {
				if (!ACCOUNTS.includes(d.account)) throw new JobError(`Account must be ${ACCOUNTS.join(" or ")}.`);
				list.push("--accounts", d.account);
			} else if (d.envName) {
				if (!ENV.test(d.envName)) throw new JobError("Environment variable name is not valid.");
				list.push("--key-env", d.envName);
			} else if (typeof d.key === "string" && d.key) {
				keys.set(id, d.key.trim());
				list.push("--key-env", "RUNNER_DECIDER_KEY");
				needsKey = true;
			} else if (opts.fixtureDefault) {
				list.push("--fixture", "--raw", join(stateDir, "_raw-fixture"));
			} else if (opts.deciderKey?.()) {
				keys.set(id, opts.deciderKey() as string);
				list.push("--key-env", "RUNNER_DECIDER_KEY");
				needsKey = true;
			} else
				// Sin llave no se corre: antes se caía a las cuentas de la máquina y la corrida
				// gastaba miles de llamadas fallidas escribiendo en mins/raw (revisión 2, punto D).
				throw new JobError("Quick and Full need a model key for the decider: add it in step 4 (Connect your model). Replay and Formula need no key.");
			if (req.reader?.account) {
				if (!ACCOUNTS.includes(req.reader.account)) throw new JobError(`Reader account must be ${ACCOUNTS.join(" or ")}.`);
				list.push("--reader", req.reader.account);
			}
		}
		const runId = `sim-${base}-${mode}${req.message === "B" ? "-b" : ""}`.slice(0, 64).replace(/-+$/, "");
		list.push("--id", runId);
		return { list, runId, source, needsKey };
	}

	function childEnv(id: string) {
		const e: NodeJS.ProcessEnv = { ...env, RUNNER_STOP_FILE: join(dirOf(id), "STOP") };
		delete e.RUNNER_DECIDER_KEY;
		const k = keys.get(id);
		if (k) e.RUNNER_DECIDER_KEY = k;
		return e;
	}

	function estimateFor(list: string[], id: string): Promise<Estimate> {
		return new Promise((ok, fail) => {
			execFile(process.execPath, [runner, ...list, "--dry-run"], { cwd: repo, env: childEnv(id), maxBuffer: 1 << 22, windowsHide: true }, (err, stdout, stderr) => {
				if (err) return fail(new JobError(String(stderr || err.message).trim().replace(/^run: /, "").slice(0, 400), 400));
				try {
					ok(JSON.parse(stdout.slice(stdout.indexOf("{"))));
				} catch {
					fail(new JobError("The runner gave no estimate.", 500));
				}
			});
		});
	}

	function launch(j: Job) {
		const dir = dirOf(j.id);
		rmSync(join(dir, "STOP"), { force: true });
		// El status.json del intento anterior (stopped_cap, cancelled) no debe cerrar el que empieza.
		rmSync(join(dir, "run", "status.json"), { force: true });
		const log = openSync(join(dir, "log.txt"), "a");
		const child = spawn(process.execPath, [runner, ...j.args], { cwd: repo, env: childEnv(j.id), stdio: ["ignore", log, log], windowsHide: true });
		child.on("error", (e) => {
			j.state = "failed";
			j.error = e.message;
			save(j);
		});
		child.on("exit", () => refresh(j));
		Object.assign(j, { state: "running", pid: child.pid ?? null, error: null, finished: null });
		save(j);
	}

	// Lee status.json del runner y actualiza el trabajo.
	function refresh(j: Job): Job {
		if (FINAL.includes(j.state) || j.state === "estimating") return j;
		const st = join(dirOf(j.id), "run", "status.json");
		const s = existsSync(st) ? readJSON(st) : null;
		if (s) {
			j.stage = s.stage;
			j.calls = { ...j.calls, done: s.calls?.done ?? j.calls.done, total: s.calls?.total ?? j.calls.total };
			if (s.bundle) j.bundle = s.bundle;
		}
		const running = alive(j.pid);
		const ended = s && s.state !== "running";
		if (ended || !running) {
			if (s?.state === "done") j.state = "done";
			else if (s?.state === "stopped_cap") j.state = "stopped_cap";
			else if (s?.state === "cancelled" || existsSync(join(dirOf(j.id), "STOP"))) j.state = "cancelled";
			else if (s?.state === "failed") {
				j.state = "failed";
				j.error = s.error ?? "The runner failed.";
			} else if (!running) j.state = "interrupted";
			if (FINAL.includes(j.state)) {
				j.finished ??= new Date().toISOString();
				j.pid = null;
				if (j.state === "failed" && !j.error) j.error = tail(j.id);
				if (j.state === "done") {
					j.bundle ??= j.run_id;
					if (opts.removeBundlesOnExit) written.add(join(runsDir, j.bundle));
					j.report_url = `/report?run=${encodeURIComponent(j.bundle)}`;
					const b = join(runsDir, j.bundle, "bundle.json");
					if (existsSync(b)) j.health = readJSON(b).health_checks;
					const h = join(runsDir, j.bundle, "health.json");
					if (existsSync(h)) {
						const hj = readJSON(h);
						j.health = hj.checks;
						j.notes = hj.notes ?? [];
					}
				}
			}
		}
		const t0 = Date.parse(j.started), t1 = j.finished ? Date.parse(j.finished) : Date.now();
		j.elapsed_s = Math.round((t1 - t0) / 1000);
		const left = Math.max(0, j.calls.total - j.calls.done);
		j.estimate_s = j.estimate ? Math.round(j.estimate.minutes_estimate * 60 * (j.calls.total ? left / Math.max(1, j.calls.total) : 0)) + 20 : null;
		save(j);
		return j;
	}
	const tail = (id: string) => {
		const p = join(dirOf(id), "log.txt");
		return existsSync(p) ? readFileSync(p, "utf8").trim().split("\n").slice(-3).join(" ").slice(0, 400) : null;
	};
	const current = () => [...jobs.values()].find((j) => j.state === "running" || j.state === "estimating") ?? null;

	// Al arrancar: cargar trabajos; uno cuyo proceso ya no vive queda interrumpido y se reanuda si no necesita llave tecleada.
	for (const id of existsSync(stateDir) ? readdirSync(stateDir).filter((n) => n.startsWith("job-")).sort() : []) {
		const f = join(stateDir, id, "job.json");
		if (!existsSync(f)) continue;
		const j = readJSON(f) as Job;
		if (j.state === "estimating") j.state = "interrupted";
		jobs.set(id, j);
		refresh(j);
	}
	if (opts.autoResume !== false) {
		const last = [...jobs.values()].filter((j) => j.state === "interrupted" && !j.needs_key).at(-1);
		if (last && !current()) launch(last);
	}
	const timer = setInterval(() => {
		for (const j of jobs.values()) if (j.state === "running") refresh(j);
	}, opts.pollMs ?? 1000);
	timer.unref();

	return {
		stateDir,
		runsDir,
		async estimate(req: JobRequest) {
			const { list } = args(req, "estimate");
			if (req.mode === "replay") return { mode: "replay", mode_label: "Replay: a bundled run, no model", calls: { to_make: 0 } };
			return { ...(await estimateFor(list, "estimate")), test_decider: list.includes("--fixture") };
		},
		start(req: JobRequest): Job {
			if (current()) throw new JobError("A job is already running. Cancel it or wait.", 409);
			const id = `job-${Date.now().toString(36)}`;
			mkdirSync(dirOf(id), { recursive: true });
			const a = args(req, id);
			const j: Job = { id, state: "estimating", mode: req.mode, mode_label: "", size: req.mode === "replay" ? null : (req.size ?? (req.mode === "quick" ? 300 : 10000)), proposal: { source: a.source }, run_id: a.runId,
				stage: null, stages: ["world", "fichas", "calls", "decisions", "diffusion", "exact", "health", "bundle", "sector-read"], calls: { done: 0, total: 0, cap: null }, elapsed_s: 0, estimate_s: null, estimate: null,
				bundle: null, report_url: null, health: null, notes: [], error: null, started: new Date().toISOString(), finished: null, pid: null, needs_key: a.needsKey, args: a.list };
			jobs.set(id, j);
			save(j);
			const go = async () => {
				try {
					const est = req.mode === "replay" ? null : await estimateFor(a.list, id);
					if (j.state !== "estimating") return; // cancelado mientras se estimaba
					j.estimate = est;
					j.mode_label = est?.mode_label ?? "Replay: a bundled run, no model";
					// Tope fijado antes de empezar: el pedido o, si no hay, la estimación.
					const cap = req.mode === "quick" || req.mode === "full" ? (req.cap ?? est?.calls.to_make ?? 0) : 0;
					if (!Number.isInteger(cap) || cap < 0) throw new JobError("cap must be a whole number ≥ 0.");
					j.calls = { done: 0, total: est?.calls.to_make ?? 0, cap };
					if (req.mode === "quick" || req.mode === "full") j.args = [...j.args, "--cap", String(cap)];
					launch(j);
				} catch (e) {
					Object.assign(j, { state: "failed", error: (e as Error).message, finished: new Date().toISOString() });
					save(j);
				}
			};
			void go();
			return j;
		},
		get(id: string) {
			const j = jobs.get(id);
			if (!j) throw new JobError(`Unknown job: ${id}`, 404);
			return refresh(j);
		},
		list() {
			const all = [...jobs.values()].map(refresh).sort((a, b) => (a.id < b.id ? 1 : -1));
			return { current: current(), history: all.filter((j) => j !== current()).slice(0, 10) };
		},
		cancel(id: string): Job {
			const j = this.get(id);
			if (FINAL.includes(j.state) && j.state !== "interrupted") return j;
			writeFileSync(join(dirOf(id), "STOP"), "stop\n");
			if (j.state === "estimating" || j.state === "interrupted") {
				Object.assign(j, { state: "cancelled", finished: new Date().toISOString() });
				save(j);
				return j;
			}
			const pid = j.pid;
			setTimeout(() => {
				if (alive(pid)) {
					try {
						process.kill(pid as number);
					} catch {}
				}
			}, 5000).unref();
			return j;
		},
		resume(id: string, body: { cap?: number; key?: string } = {}): Job {
			const j = this.get(id);
			if (current()) throw new JobError("A job is already running.", 409);
			if (j.state === "done") throw new JobError("This job is done.", 409);
			if (j.needs_key && !keys.has(id)) {
				const k = body.key ?? opts.deciderKey?.() ?? null;
				if (!k) throw new JobError("This job used a typed key, which the server forgot on restart. Type it again to resume.", 400);
				keys.set(id, k);
			}
			if (body.cap !== undefined) {
				if (!Number.isInteger(body.cap) || body.cap < 0) throw new JobError("cap must be a whole number ≥ 0.");
				const i = j.args.indexOf("--cap");
				if (i >= 0) j.args[i + 1] = String(body.cap);
				j.calls.cap = body.cap;
			}
			if (!j.args.includes("--cap") && j.calls.cap !== null && (j.mode === "quick" || j.mode === "full")) j.args.push("--cap", String(j.calls.cap));
			j.finished = null;
			j.error = null;
			launch(j);
			return j;
		},
		close() {
			clearInterval(timer);
		},
	};
}
export type JobManager = ReturnType<typeof createJobManager>;