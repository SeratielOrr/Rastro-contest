// Ayudas de las pruebas de /start (T10): servidor con la sala Proyecto montada y un proveedor de prueba sin red.
// PUENTE: http.ts aún no monta projectRoom (propuesta T09-1, dueño T05/I1) y no deja pasar POST a las rutas
// del cargador. Mientras tanto, este servidor pone projectRoom delante de createApp(). Cuando I1 lo monte en
// http.ts, el puente sigue funcionando (atiende primero las mismas rutas) y se puede quitar.
import { createServer } from "node:http";
import { createApp } from "../src/server/http.ts";
import { projectRoom } from "../src/server/routes/intake.ts";

export const FIXTURE_KEY = "sk-fixture-t10-0000";
export const REJECTED_KEY = "sk-rejected-t10-0000";

// Lector de prueba: lee las líneas "Ln| texto" del pedido y arma una respuesta que cita líneas reales.
function readerAnswer(body) {
	const text = body.messages.map((m) => m.content).join("\n");
	// El primer archivo real del pedido (el prompt de sistema trae el ejemplo "=== FILE: <name> …").
	const head = /^=== FILE: ([^<\s]\S*) \(\d+ lines\) ===$/m.exec(text);
	const file = head?.[1] ?? "pasted.md";
	const lines = new Map();
	const rest = head ? text.slice(head.index + head[0].length) : text;
	for (const m of rest.matchAll(/^L(\d+)\| (.*)$/gm)) {
		if (lines.has(Number(m[1]))) break;
		lines.set(Number(m[1]), m[2]);
	}
	const real = [...lines].filter(([, t]) => t.trim().length >= 8);
	const [l1, t1] = real[0] ?? [1, ""];
	const [l2, t2] = real[1] ?? real[0] ?? [1, ""];
	const ref = (t, line, quote) => ({ text: t, file, line, quote });
	const plain = (t) => ({ text: t, file: "", line: 0, quote: "" });
	const item = (id, label, line, quote) => ({ id, label, why: "fixture", file, line, quote });
	return {
		card: {
			name: ref(t1.replace(/^#+\s*/, "").slice(0, 60), l1, t1),
			promise: ref(t2.slice(0, 120), l2, t2),
			price: ref(t2.slice(0, 60), l2, t2),
			price_amount: 199,
			price_currency: "MXN",
			asks_money: plain("199 MXN"),
			asks_time: plain("A few minutes"),
			asks_data: plain("An address"),
			asks_risk: plain("Low"),
			audience: [],
			channels: [],
			message_a: ref(t2.slice(0, 120), l2, t2),
			message_b: ref(t1.slice(0, 120), l1, t1),
		},
		claims: [{ id: "1", claim: "states the idea", file, line: l2, quote: t2 }],
		contradictions: [],
		objections: [item("1", "Price feels high", l2, t2)],
		changes: [item("1", "Offer a first week free", l2, t2)],
	};
}

// Proveedor sin red: /models lista los modelos por defecto; /chat/completions responde como el lector.
// La llave REJECTED_KEY recibe 401. Cuenta las llamadas para que las pruebas lo comprueben.
export function fixtureTransport() {
	const calls = [];
	const transport = async (url, init) => {
		const auth = String(init.headers?.Authorization ?? "");
		calls.push(url.replace(/^https?:\/\/[^/]+/, ""));
		if (auth.includes(REJECTED_KEY)) return new Response(JSON.stringify({ error: "invalid key" }), { status: 401 });
		if (url.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "subq-savant-1.4" }, { id: "subq-snap-1.3" }] }), { status: 200 });
		const body = JSON.parse(String(init.body));
		const out = readerAnswer(body);
		return new Response(
			JSON.stringify({
				model: body.model,
				choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(out) } }],
				usage: { prompt_tokens: 100, completion_tokens: 100 },
			}),
			{ status: 200 },
		);
	};
	return { transport, calls };
}

export async function startStartServer({ root, transport } = {}) {
	const app = createApp(root);
	const handler = app.listeners("request")[0];
	app.removeAllListeners("request");
	const room = projectRoom({ root: root ?? new URL("../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"), transport, env: {} });
	const server = createServer({ requestTimeout: 0 }, async (req, res) => {
		try {
			if (await room(req, res)) return;
		} catch (e) {
			if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ error: String(e?.message ?? e) }));
			return;
		}
		handler(req, res);
	});
	await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
	const base = `http://127.0.0.1:${server.address().port}`;
	return { server, base, close: () => new Promise((ok) => server.close(ok)) };
}