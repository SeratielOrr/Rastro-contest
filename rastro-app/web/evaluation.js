import { campaignPrompt } from "./campaign-report.js";
import { icon } from "./icons.js";

export function pendingReceipt(model, sha) {
	return {
		name: "campaign",
		provider: "",
		model: model.trim(),
		client: "",
		durationSeconds: null,
		estimatedUSD: null,
		tokens: {
			input: null,
			output: null,
			reasoning: null,
			cache: { read: null, write: null },
		},
		sha256_stdin: sha,
		sha256_stdout_text: null,
		exit: null,
		finish: null,
	};
}

export function setupEvaluation(model, saveFile, open = false) {
	const panel = document.createElement("details");
	panel.id = "cwReaders";
	panel.open = open;
	panel.innerHTML = `<summary>Preparar una evaluación de modelos</summary>
 <p>Elige hasta dos lectores para una prueba posterior con el mismo expediente que recibió Savant. Los campos quedan en blanco hasta que decidas. Rastro no llama a ningún proveedor.</p>
 <div class="cw-readers">${[1, 2].map((i) => `<label class="field">Modelo ${i}<input id="reader${i}" type="text" placeholder="Nombre y versión" maxlength="100"></label>`).join("")}</div>
 <div class="cw-tools"><button class="go" id="evPrompt">${icon("download", 16)} Expediente común</button>
 <button class="outline" id="evPlan">${icon("book", 16)} Guardar plan de prueba</button></div>
 <p>Guarda por separado la respuesta original, el tiempo, los tokens y el costo informado. Si faltan datos, deja el campo vacío. Después puedes revisar una respuesta en <b>Abrir lector</b>.</p>
 <div role="status"></div>`;
	const $ = (s) => panel.querySelector(s);
	$("#evPrompt").onclick = () =>
		saveFile(campaignPrompt(model), "campaign.txt");
	$("#evPlan").onclick = async () => {
		const names = [1, 2].map((i) => $("#reader" + i).value.trim());
		const status = $("[role=status]");
		const bytes = new TextEncoder().encode(campaignPrompt(model));
		try {
			const digest = await crypto.subtle.digest("SHA-256", bytes);
			const sha = Array.from(new Uint8Array(digest), (b) =>
				b.toString(16).padStart(2, "0"),
			).join("");
			const slots = names.map((name, i) => ({
				slot: i + 1,
				status: "pending",
				receipt: pendingReceipt(name, sha),
				review: Object.fromEntries(
					Array.from({ length: 10 }, (_, i) => ["C" + (i + 1), null]),
				),
				notes: "",
			}));
			saveFile(
				{
					run: model.run,
					posts: model.posts.length,
					promptBytes: bytes.byteLength,
					promptSha256: sha,
					slots,
				},
				"rastro-plan-lectores.json",
			);
			status.textContent =
				"Plan preparado. Las evaluaciones siguen pendientes.";
		} catch {
			status.textContent =
				"No se pudo verificar la huella. Usa el servidor local en 127.0.0.1.";
		}
	};
	return panel;
}
