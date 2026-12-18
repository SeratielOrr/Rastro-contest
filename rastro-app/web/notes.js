import { explain, promptFor, validate, grade } from "./notebook-core.js";
import { icon } from "./icons.js";

const html = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
const blank = { promise: "", lines: "", answer: "" };
let draft = { ...blank };
const example = {
	promise:
		"Con Nimbo puedes guardar fotos sin conexión. El grupo solo las recibe cuando vuelves a tener internet.",
	lines: [
		"Nos dijeron que al reconectar se suben las fotos pendientes.",
		"El fotógrafo vio unas imágenes que ya estaban en la galería.",
		"Aseguran que todos ven las fotos nuevas aunque nadie tenga señal.",
		"La primera descarga fue lenta.",
	].join("\n"),
	answer: "",
};
const field = (id, name, rows, desc) =>
	`<label class="field">${name}<textarea id="${id}" rows="${rows}" placeholder="${desc}" spellcheck="false">${html(draft[id])}</textarea></label>`;

export function findings(report, showAll = true) {
	const quote = (q) =>
		`<div class="sourceLink"><small>${html(q.id)}</small>«${html(q.quote)}»${q.text && q.text !== q.quote ? `<details><summary>Ver nota</summary>${html(q.text)}</details>` : ""}</div>`;
	const list = (title, rows, variant) =>
		`<div class="proofCol ${variant}"><small>${title}</small>${rows.length ? rows.map(quote).join("") : "<p>Sin citas</p>"}</div>`;
	return `<div class="duet notesList">${list("Se conserva", report.support, "")}${list("Cambia o se contradice", report.counter, "changed")}</div>
 <p class="microcopy">${report.exact} de ${report.total} citas literales verificadas. El lector clasifica las frases. Revisa si la interpretación es justa.</p>
 <details ${showAll ? "open" : ""}><summary>Interpretación y prueba con personas</summary>
 <p>${html(report.reading)}</p><h3>Otra explicación</h3><p>${html(report.alternative)}</p>
 <div class="fact"><b>${icon("group", 17)} Para probar en persona</b>${html(report.humanTest)}</div>
 <p>${html(report.limits)}</p></details>`;
}
export function notebook(dialog, saveFile) {
	dialog(
		"Cuaderno privado · En este navegador",
		"¿Qué entendieron de tu idea?",
		`
 <p>Contrasta la promesa de tu producto con entrevistas, reseñas o notas de soporte. Quita nombres y datos sensibles. Esta pantalla procesa el texto en memoria.</p>
 <div class="sheetLinks"><button class="textLink" id="exampleNotes">Cargar ejemplo de Nimbo</button><button id="clearNotes" class="textLink">Borrar todo</button></div>
 ${field("promise", "1. La promesa original", 2, "Describe qué ofreces y bajo qué condiciones.")}
 ${field("lines", "2. Tus notas, una por línea", 5, "Pega las frases tal como las recibiste.")}
 <div class="sheetLinks"><span id="noteCount"></span><button class="outline" id="prepareNotes">${icon("download")} Descargar consulta</button></div>
 <p class="microcopy">Revisa el archivo de texto antes de compartirlo. Si decides analizarlo, pásalo completo a Savant en una conversación nueva y sin herramientas. El proveedor podría cobrar por el uso. Rastro no lo envía.</p>
 ${field("answer", "3. Respuesta JSON del lector", 3, "Pega la respuesta completa para contrastarla con tus notas.")}
 <div class="sheetLinks"><button class="textLink" data-act="proof">${icon("left")} Volver a las pruebas</button><button class="go" id="checkNotes">Verificar citas ${icon("arrow")}</button></div>
 <p id="noteStatus" role="status"></p><section id="review"></section>`,
		true,
	);
	const $ = (s) => document.getElementById(s);
	const lines = () =>
		draft.lines
			.split(/\r?\n/)
			.map((n) => n.trim())
			.filter(Boolean);
	function reset() {
		$("noteCount").textContent =
			lines().length.toLocaleString("es-MX") + " notas";
		$("noteStatus").textContent = "";
		$("review").replaceChildren();
	}
	for (const id of Object.keys(blank))
		$(id).oninput = () => {
			draft[id] = $(id).value;
			reset();
		};
	$("exampleNotes").onclick = () => {
		draft = { ...example };
		notebook(dialog, saveFile);
	};
	$("clearNotes").onclick = () => {
		draft = { ...blank };
		notebook(dialog, saveFile);
		$("promise").focus();
	};
	reset();
	function input() {
		const data = {
			promise: draft.promise.trim(),
			notes: lines().map((text, i) => ({
				id: "n" + String(i + 1).padStart(4, "0"),
				text,
			})),
		};
		if (!data.promise || !data.notes.length)
			throw Error("Escribe la promesa y al menos una nota.");
		validate(data);
		return data;
	}
	const status = (msg) => {
		$("noteStatus").textContent = msg;
		$("noteStatus").scrollIntoView({ block: "nearest" });
	};
	$("prepareNotes").onclick = () => {
		try {
			const data = input(),
				prompt = promptFor(data);
			saveFile(prompt, "rastro-consulta.txt");
			status(
				"Archivo listo. Conserva el orden de las notas para verificar las citas.",
			);
		} catch (e) {
			status(explain(e.message));
		}
	};
	$("checkNotes").onclick = () => {
		reset();
		try {
			const data = input(),
				answer = draft.answer.trim();
			if (!answer)
				throw Error("Pega la respuesta del lector para comprobar sus citas.");
			const result = grade(data, new TextEncoder().encode(answer), {
				notes: data.notes.length,
			});
			if (!result.valid)
				throw Error(
					"Respuesta rechazada. Revisa el formato, los identificadores y el texto literal. " +
						result.errors.slice(0, 2).map(explain).join(" "),
				);
			const notes = new Map(data.notes.map((n) => [n.id, n.text]));
			for (const q of [...result.support, ...result.counter])
				q.text = notes.get(q.id);
			$("review").innerHTML =
				findings(result) +
				`<button id="saveNotes" class="outline">${icon("download")} Descargar revisión</button>`;
			$("saveNotes").onclick = () => saveFile(result, "rastro-revision.json");
			status("Estructura válida. " + result.exact + " citas verificadas.");
			$("review").scrollIntoView({ block: "start" });
		} catch (e) {
			status(explain(e.message));
		}
	};
}
