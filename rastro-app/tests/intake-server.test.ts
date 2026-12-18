import { once } from "node:events";
import { request } from "node:http";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../src/server/http.ts";

let server: ReturnType<typeof createApp>;
let port = 0;
beforeAll(async () => {
	server = createApp();
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	port = (server.address() as { port: number }).port;
});
afterAll(() => server.close());

function call(method: string, path: string, body?: unknown) {
	return new Promise<{ status: number; text: string }>((resolve, reject) => {
		const data = body === undefined ? undefined : JSON.stringify(body);
		const req = request(
			{
				host: "127.0.0.1",
				port,
				method,
				path,
				headers: {
					Host: `127.0.0.1:${port}`,
					...(data
						? {
								"Content-Type": "application/json",
								"Content-Length": Buffer.byteLength(data),
							}
						: {}),
				},
			},
			(res) => {
				const c: Buffer[] = [];
				res.on("data", (d) => c.push(d));
				res.on("end", () =>
					resolve({
						status: res.statusCode ?? 0,
						text: Buffer.concat(c).toString(),
					}),
				);
			},
		);
		req.on("error", reject);
		req.end(data);
	});
}

it("npm start's app serves the project room and its POST routes through the route loader", async () => {
	expect((await call("GET", "/project")).text).toMatch(/data-shell-page/);
	expect((await call("GET", "/views/project.js")).text).toMatch(
		/export function mount\b/,
	);
	const settings = JSON.parse((await call("GET", "/api/model")).text);
	expect(settings.reader.model).toBe("subq-savant-1.4");
	expect(
		JSON.parse((await call("GET", "/api/intake/examples")).text).map(
			(e: { name: string }) => e.name,
		),
	).toEqual(["bolsillo", "nimbo"]);
	const ex = await call("POST", "/api/intake/example", { name: "nimbo" });
	expect(ex.status).toBe(200);
	const id = JSON.parse(ex.text).id;
	const replay = await call("POST", "/api/intake/read", { id, mode: "replay" });
	expect(replay.status).toBe(200);
	expect(
		JSON.parse(replay.text).verification.dropped.length,
	).toBeGreaterThanOrEqual(0);
	expect(
		(await call("POST", "/api/intake/read", { id, mode: "manual" })).status,
	).toBe(200);
	expect(
		(await call("POST", "/api/intake/read", { id: "nope", mode: "replay" }))
			.status,
	).toBe(404);
	expect((await call("DELETE", "/api/intake/read")).status).toBe(405);
	expect((await call("POST", "/api/run", {})).status).toBe(400);
	expect((await call("GET", "/api/run")).status).toBe(405);
});
