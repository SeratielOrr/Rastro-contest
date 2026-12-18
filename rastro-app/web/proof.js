import { findings } from "./notes.js";
import { icon } from "./icons.js";
const safe = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
const district = {
	fest: "Festivales",
	foto: "Fotografía",
	org: "Organización",
};
export function evidenceSheet(proof) {
	const { audit, mesa, expanded, open, notes, sensitivity } = proof;
	const column = (key, body) =>
		`<div class="proofCol"><small>Titular ${key}</small>${body}</div>`;
	const short = open
		? `<p class="compareNote">La búsqueda por palabras y enlaces eligió 24 mensajes e incluyó <b>${open.referenceCoverage.available} de las 6 fuentes</b>. ${open.retrieval.outcome === "supported_abstention" ? "Ninguna ruta cumplía los requisitos en esa muestra. Savant se abstuvo correctamente." : safe(open.retrieval.outcome)}</p>`
		: "";
	const card = (label, v, n) =>
		`<div class="score"><span>${label}</span><strong>${v}</strong><small>${n}</small></div>`;
	const control = (label, v) =>
		`<tr><th>${label}</th><td>${v.fragments}</td><td>${v.available}/10</td><td>${v.correct}/10</td><td>${v.completeChains}/2</td></tr>`;
	const path = audit.chains
		.map((c) =>
			column(
				c.arm,
				c.links
					.map(
						(l) => `<button class="proofLink" data-audit="${c.arm}/${l.id}">
 <span>R${l.source.round}</span><span><b>${safe(district[l.source.community])}</b>
 <small>${l.source.person} · ${l.id}</small></span>${icon("right", 15)}</button>`,
					)
					.join("") + `<q>${safe(c.links.at(-1).quote)}</q>`,
			),
		)
		.join("");
	const quote = (arm, link, index) =>
		index < 3
			? `<button data-citation="${arm}/${index + 1}" class="sourceLink"><small>${safe(link.role)} · ${safe(link.id)} ↗</small>${safe(link.quote)}</button>`
			: `<div class="sourceLink"><small>${safe(link.role)} · ${safe(link.id)}</small>${safe(link.quote)}</div>`;
	return `<div class="proofMenu"><small>Resultados guardados · 419</small><button class="textLink" data-act="notes">${icon("book", 16)} Probar con mis notas →</button></div>
 <p class="intro">En dos versiones de una ciudad de <b>10 000 habitantes</b>, Savant encontró a las mismas tres personas. Abre una cita para ver la conversación en el parque.</p>
 <div class="proofStats">${card("Publicaciones", "1 105", "En una lectura")}${card("Citas exactas", audit.exact + " / " + audit.total, "ID y texto")}${card("Trayectorias", audit.chains.filter((c) => c.complete).length + " / 2", "Mismo recorrido")}</div>
 <h3>${icon("trail")} La pregunta que cruzó de barrio</h3><div class="duet">${path}</div>
 <div class="fact"><b>${icon("spark")} ¿Cuándo verá tu amigo la foto?</b>La pregunta viajó de Festivales a Fotografía. Antes de elegir un titular, pide a alguien que tome una foto sin señal y prediga cuándo la verá otra persona. La conversación simulada deja esa duda abierta.</div>
 ${short}
 ${sensitivity ? `<p class="compareNote"><b>Un filtro específico sí encontró las seis.</b> Al recorrer el archivo por autor, ronda y cruce entre barrios, obtuvo las seis fuentes en ${sensitivity.completeInPermutations.structural} de 10 reordenamientos. La búsqueda breve lo logró en ${sensitivity.completeInPermutations.brief} de 10. Es una prueba de selección sobre la misma ciudad.</p>` : ""}
 <details><summary>Leer la interpretación original de Savant</summary>${Object.entries(
		audit.analysis,
 )
		.map(
			([k, v]) =>
				`<p><strong>${safe(k.toUpperCase())}</strong> · ${safe(v)}</p>`,
		)
		.join("")}</details>
 <h3>${icon("book")} Segundo ensayo · Una promesa deformada</h3>
 <p>En un archivo sintético de 714 registros, buscamos dos hilos conocidos y sus actas de seguimiento. Savant recibió la misma pregunta en sesiones independientes.</p>
 <div class="tableScroll"><table class="metrics"><thead><tr><th>Entrada</th><th>Registros</th><th>Fuentes</th><th>Aciertos</th><th>Rutas</th></tr></thead><tbody>
 ${control("Completa", mesa.full)}${control("BM25", mesa.short)}${expanded ? control("BM25 + enlaces", expanded) : ""}</tbody></table></div>
 <p>El control simple solo disponía de tres de las diez fuentes. ${expanded?.correct === 10 ? "Siguiendo enlaces, el control breve también resolvió las dos rutas. Para un hilo conocido, esta estrategia ahorra contexto." : "Al seguir enlaces recuperó las diez fuentes. El resultado depende de qué registros puede ver cada lector."}</p>
 <details><summary>Comprobar las diez citas del caso guiado</summary><div class="duet">${mesa.full.chains.map((c) => column(c.arm, c.links.map((l, i) => quote(c.arm, l, i)).join(""))).join("")}</div><p class="microcopy">Los primeros tres pasos abren el parque. Los dos últimos son actas ficticias adicionales.</p></details>
 ${
		notes
			? `<h3>${icon("talk")} Tercer ensayo · Sin hilos ni etiquetas</h3>
 <p>Mezclamos 1 105 publicaciones con 710 fragmentos del expediente. Quitamos autoría, barrio e hilos. Savant leyó las 1 815 notas juntas e identificó dos lecturas incompatibles de la oferta.</p>
 ${findings(notes.blind, false)}
 <div class="fact"><b>Revisión humana · n0193</b>Pasar una foto por proximidad es otra acción. La cita existe, pero no demuestra que el álbum la entregara sin red. Las citas estructuradas proceden del expediente, que contiene ejemplos escritos a mano.</div>
 <details><summary>Control de duplicados · ${notes.compact.exact} de ${notes.compact.total} citas</summary>
 <p>Quedaron 115 textos distintos al borrar repeticiones. Savant también encontró ejemplos a favor y en contra con esta versión reducida. La precisión de las citas no mide exhaustividad ni la calidad de la clasificación.</p>
 ${findings(notes.compact, false)}</details><button class="go" data-act="notes">Abrir mi cuaderno ${icon("arrow")}</button>`
			: ""
 }
 <details><summary>Método, límites y comprobantes</summary><p>Lecturas guardadas de SubQ Savant 1.4 vía OpenCode. Los resultados se verifican contra identificadores, citas y relaciones. El verificador no juzga la interpretación. La simulación usa plantillas. No hay datos humanos.</p><p>${safe(mesa.method)} El control ampliado añade vecinos según identificadores presentes en la pregunta. Una ejecución por condición. Estos ensayos no demuestran una ventaja general sobre otros sistemas.</p>
 <p>La pantalla siempre muestra los experimentos de referencia con semilla 419. Editar los titulares en el mapa no envía nada al proveedor.</p>
 <button class="textLink" data-act="receipt">${icon("download")} Descargar resultados y huellas</button></details>
 <div class="sheetLinks"><button class="outline" data-act="guide">Explorar caso guiado</button><button class="go" data-act="case">Probar mis titulares ${icon("arrow")}</button></div>`;
}
