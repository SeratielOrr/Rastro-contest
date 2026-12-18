// Ayudas comunes de las pruebas del shell y del idioma.
// pinLanguage("es") es la única forma en que las pruebas fijan el idioma: la variable de entorno
// RASTRO_LANG llega al servidor (/i18n/config.json) y el shell la respeta antes que localStorage.
// El servidor es createApp() tal cual: las rutas de routes/pages.ts las monta el cargador de T05,
// así que estas pruebas fallan si el contrato de rutas se rompe.
import { createApp } from "../src/server/http.ts";

export function pinLanguage(lang = "es") {
	process.env.RASTRO_LANG = lang;
	return lang;
}

export async function startServer(port = 0) {
	const server = createApp();
	await new Promise((ok) => server.listen(port, "127.0.0.1", ok));
	const base = `http://127.0.0.1:${server.address().port}`;
	return { server, base, close: () => new Promise((ok) => server.close(ok)) };
}
