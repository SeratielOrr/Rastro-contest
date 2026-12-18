import type { IncomingMessage, ServerResponse } from "node:http";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Una ruta es un módulo de esta carpeta que exporta { match, handle }.
// Los archivos que empiezan con «_» no se montan (ayudas compartidas).
export interface RouteContext {
	req: IncomingMessage;
	res: ServerResponse;
	path: string;
	query: URLSearchParams;
	root: string;
}
export interface Route {
	name: string;
	match(path: string, method: string): boolean;
	handle(ctx: RouteContext): Promise<void> | void;
}

export function sendJSON(res: ServerResponse, value: unknown, status = 200) {
	res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	res.end(JSON.stringify(value));
}

const isRoute = (m: Record<string, unknown>) =>
	typeof m.match === "function" && typeof m.handle === "function";

export async function loadRoutes(
	dir = new URL("./", import.meta.url),
): Promise<Route[]> {
	const names = (await readdir(fileURLToPath(dir)))
		.filter((n) => /^[a-z][\w-]*\.ts$/.test(n) && !n.endsWith(".d.ts"))
		.sort();
	const routes: Route[] = [];
	for (const n of names) {
		const mod = (await import(new URL(n, dir).href)) as Record<string, unknown>;
		if (isRoute(mod)) routes.push({ ...(mod as unknown as Route), name: n });
	}
	return routes;
}

let cache: Promise<Route[]> | undefined;
export function routes() {
	cache ??= loadRoutes();
	return cache;
}

export async function findRoute(path: string, method: string) {
	return (await routes()).find((r) => r.match(path, method));
}
