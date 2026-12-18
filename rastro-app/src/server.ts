import { parseArgs } from "node:util";
import { createApp } from "./server/http.ts";

try {
	const { values } = parseArgs({
		options: { port: { type: "string", default: "4179" } },
	});
	const port = Number(values.port);
	if (!/^\d+$/.test(values.port) || port < 1 || port > 65535)
		throw new Error("El puerto debe estar entre 1 y 65535.");
	const server = createApp();
	server.on("error", (error) => {
		console.error(
			"Rastro · No se pudo iniciar el servidor local.",
			error.message,
		);
		process.exitCode = 1;
	});
	server.listen(port, "127.0.0.1", () => {
		console.log(`Rastro · http://127.0.0.1:${port}/`);
	});
} catch (error) {
	console.error(
		"Rastro ·",
		error instanceof Error ? error.message : "Argumentos inválidos.",
	);
	process.exitCode = 1;
}
