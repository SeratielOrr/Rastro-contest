// T20 · POST /api/report/:id/read: pide con Savant la lectura del informe de una corrida y la guarda en
// runs/_informe/<id>/ (nunca dentro del paquete). Responde al momento con el estado y el informe lo consulta.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { sessionStore } from "../../intake/models.ts";
import { readingStatus, readJobPath } from "../../report/full.ts";
import { runsDir } from "./informe.ts";

const PATH = /^\/api\/report\/([^/]+)\/read$/;
const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

function send(res: ServerResponse, value: unknown, status = 200) {
	res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	res.end(JSON.stringify(value));
}

export function match(path: string, method: string) {
	return PATH.test(path) && method === "POST";
}

// La lectura de Savant necesita llave: la del paso 4 de /start (rol reader, en memoria). La cuenta SubQ 3
// de `opencode auth export subq` solo se usa si la persona lo pide con ?machine=1 (casilla en pantalla).
// Si no hay llave, se dice antes de lanzar nada.
export function hasSubqAccount(
	exportAuth: () => string = () =>
		execFileSync(process.platform === "win32" ? "opencode.exe" : "opencode", ["auth", "export", "subq"], {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
			windowsHide: true,
		}),
): boolean {
	try {
		const all = JSON.parse(exportAuth());
		const found = (Array.isArray(all) ? all : []).filter((x) => x && x.label === "SubQ 3");
		return found.length === 1 && typeof found[0].value?.key === "string" && found[0].value.key.length >= 20;
	} catch {
		return false;
	}
}
export function savantKeyProblem(
	appKey: () => string | null = () => sessionStore().key("reader"),
	subqAccount: () => boolean = hasSubqAccount,
	allowMachineAccount = false,
): string | null {
	if (appKey()) return null;
	// La cuenta de la máquina nunca se usa en silencio: hace falta la casilla explícita.
	if (allowMachineAccount && subqAccount()) return null;
	return "No Savant key: add it in /start (Connect your model) or set SUBQ_API_KEY, then try again.";
}

export function readCommand(root: string, runDir: string, outDir: string) {
	return {
		file: join(root, "scripts", "sector-read.mjs"),
		args: [
			runDir,
			"--send",
			"--account",
			"SubQ 3",
			"--effort",
			"medium",
			"--out-dir",
			outDir,
		],
	};
}

export function handle({
	req,
	res,
	path,
	root,
	savantKey = (machine: boolean) => savantKeyProblem(undefined, undefined, machine),
}: {
	req?: IncomingMessage;
	res: ServerResponse;
	path: string;
	root: string;
	savantKey?: (machine: boolean) => string | null;
}) {
	// ?again=1 archiva la lectura anterior (nunca la borra) y pide otra: 0 de 27 verificadas es un resultado posible.
	// ?machine=1 es la casilla explícita para usar la cuenta SubQ de la máquina cuando no hay llave en la app.
	const query = new URL(req?.url ?? "", "http://local").searchParams;
	const again = query.get("again") === "1";
	const machine = query.get("machine") === "1";
	const [, id = ""] = PATH.exec(path) ?? [];
	if (!ID.test(id)) return send(res, { error: `Unknown run: ${id}` }, 404);
	const dir = runsDir(root);
	const runDir = join(dir, id);
	if (!existsSync(join(runDir, "bundle.json")))
		return send(res, { error: `Unknown run: ${id}` }, 404);
	if (again) {
		const stamp = new Date().toISOString().replace(/[:.]/g, "-");
		const pairs = [
			{ from: "sector-read.json", to: `attempt-${stamp}-sector-read.json` },
			{
				from: "sector-read.receipt.json",
				to: `attempt-${stamp}-sector-read.receipt.json`,
			},
		];
		for (const { from, to } of pairs) {
			const f = join(dir, "_informe", id, from);
			if (existsSync(f)) renameSync(f, join(dir, "_informe", id, to));
		}
	}
	const state = again ? null : readingStatus(dir, id);
	if (state === "done") return send(res, { status: "done", run: id });
	if (state === "running")
		return send(res, { status: "running", run: id }, 202);
	const missing = savantKey(machine);
	if (missing) return send(res, { error: missing }, 409);
	const outDir = join(dir, "_informe", id);
	mkdirSync(outDir, { recursive: true });
	const cmd = readCommand(root, runDir, outDir);
	const child = spawn(process.execPath, [cmd.file, ...cmd.args], {
		cwd: root,
		detached: true,
		stdio: "ignore",
		windowsHide: true,
	});
	child.unref();
	const job = {
		status: "running" as const,
		pid: child.pid,
		started: new Date().toISOString(),
	};
	writeFileSync(readJobPath(dir, id), `${JSON.stringify(job, null, 1)}\n`);
	return send(res, { status: "running", run: id, pid: child.pid }, 202);
}
