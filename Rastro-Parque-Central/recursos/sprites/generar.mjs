#!/usr/bin/env node
// generar.mjs: draws the park characters as SVG from parameters (18 poses per family).
// Deterministic: the same parameters always produce the same bytes. No dependencies.
// The style is a soft mochi blob: one body, no neck, huge shiny eyes, tiny mouth, soft blush.
// Usage, from anywhere in the repository:
//   node Rastro-Parque-Central/recursos/sprites/generar.mjs           write the SVGs, inventario.json and the preview
//   node Rastro-Parque-Central/recursos/sprites/generar.mjs --check   exit 1 if a file is missing or out of date
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, "..", "..", "..");
const INVENTARIO = join(AQUI, "..", "inventario.json");
const VISTA = join(RAIZ, "docs", "contest", "characters-preview.svg");
const REVISAR = process.argv.includes("--check");

// Each family is a parameter set: one flat palette, one silhouette ornament and one accent.
// Neutral names only; the ornament carries the personality, never a product.
const FAMILIAS = {
	brote: { cuerpo: "#a7dcc0", panza: "#d8f1e3", acento: "#5aa876", tinta: "#2f6b4a", rubor: "#f2a9b4", adorno: "hoja" },
	nube: { cuerpo: "#cfe4f5", panza: "#eaf4fc", acento: "#7fb2dd", tinta: "#3f6f96", rubor: "#f2a9b4", adorno: "nube" },
	chispa: { cuerpo: "#f7dc8a", panza: "#fdf0c4", acento: "#e0a93f", tinta: "#8a6418", rubor: "#f0a6a0", adorno: "chispa" },
	luna: { cuerpo: "#d9cdf2", panza: "#ece5fa", acento: "#a58ad8", tinta: "#5d4787", rubor: "#f2a9b4", adorno: "luna" },
	teo: { cuerpo: "#efbf43", panza: "#fbf1d8", acento: "#e1a814", tinta: "#8a6418", rubor: "#ef9fa9", adorno: "corona", orejas: true },
	jefe: { cuerpo: "#8fc6bb", panza: "#cde8e2", acento: "#4d8a7e", tinta: "#2f5d55", rubor: "#f2a9b4", adorno: "gorra" },
};

// Pose = eyes + mouth + arms + small variations. bob moves the body, tilt rotates it.
const POSES = {
	idle: { ojo: "abierto", boca: "sonrisa", brazos: "abajo" },
	"idle-up": { ojo: "arriba", boca: "sonrisa", brazos: "abajo", bob: -2 },
	blink: { ojo: "parpado", boca: "sonrisa", brazos: "abajo" },
	"rest-a": { ojo: "medio", boca: "pequena", brazos: "abajo", bob: 1, tilt: -3 },
	"rest-b": { ojo: "medio", boca: "pequena", brazos: "abajo", bob: 1, tilt: 3 },
	sleepy: { ojo: "cerrado", boca: "pequena", brazos: "abajo", bob: 2, tilt: -4, extras: ["zzz"] },
	surprise: { ojo: "grande", boca: "o", brazos: "arriba", bob: -2, extras: ["sudor"] },
	"talk-a": { ojo: "abierto", boca: "habla", brazos: "derecha" },
	"talk-b": { ojo: "abierto", boca: "habla2", brazos: "izquierda" },
	thinking: { ojo: "lado", boca: "pequena", brazos: "menton", extras: ["puntos"] },
	"type-a": { ojo: "abierto", boca: "pequena", brazos: "teclas", extras: ["teclado"] },
	"type-b": { ojo: "abierto", boca: "pequena", brazos: "teclas2", extras: ["teclado"] },
	"walk-a": { ojo: "abierto", boca: "sonrisa", brazos: "abajo", patas: "a", bob: -1 },
	"walk-b": { ojo: "abierto", boca: "sonrisa", brazos: "abajo", patas: "b" },
	"walk-c": { ojo: "abierto", boca: "sonrisa", brazos: "abajo", patas: "c", bob: -1 },
	"walk-d": { ojo: "abierto", boca: "sonrisa", brazos: "abajo", patas: "d" },
	"work-a": { ojo: "abierto", boca: "pequena", brazos: "arriba" },
	"work-b": { ojo: "abierto", boca: "pequena", brazos: "adelante" },
	"give-a": { ojo: "abierto", boca: "sonrisa", brazos: "adelante" },
	"give-b": { ojo: "abierto", boca: "habla", brazos: "ofrece" },
};
const POSES_BASE = Object.keys(POSES).filter((p) => !p.startsWith("give-"));
const POSES_EXTRA = { jefe: ["give-a", "give-b"] };

const TINTA = "#2E2A33";

// Tiny stubby arm; the pair makes the pose (down, up, one side, chin, typing).
const nub = (F, x, y, giro = 0) =>
	`<ellipse cx="${x}" cy="${y}" rx="5.6" ry="7.6" transform="rotate(${giro} ${x} ${y})" fill="${F.cuerpo}" stroke="${F.tinta}" stroke-width="4"/>`;

function brazos(F, tipo) {
	switch (tipo) {
		case "arriba": return nub(F, 16, 74, -20) + nub(F, 112, 74, 20);
		case "derecha": return nub(F, 22, 94) + nub(F, 112, 74, 20);
		case "izquierda": return nub(F, 16, 74, -20) + nub(F, 106, 94);
		case "menton": return nub(F, 22, 94) + nub(F, 40, 72, 30);
		case "teclas": return nub(F, 46, 96, 15) + nub(F, 82, 96, -15);
		case "teclas2": return nub(F, 44, 99, 25) + nub(F, 84, 99, -25);
		case "adelante": return nub(F, 44, 90, 10) + nub(F, 84, 90, -10);
		case "ofrece": return nub(F, 40, 84, 20) + nub(F, 90, 78, -35);
		default: return nub(F, 22, 94) + nub(F, 106, 94);
	}
}

function patas(F, tipo) {
	const pie = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="3.6" fill="${F.cuerpo}" stroke="${F.tinta}" stroke-width="3.6"/>`;
	switch (tipo) {
		case "a": return pie(52, 116) + pie(76, 113);
		case "b": return pie(51, 113) + pie(75, 116);
		case "c": return pie(54, 112) + pie(74, 116);
		case "d": return pie(54, 116) + pie(74, 112);
		default: return pie(54, 116) + pie(74, 116);
	}
}

// Big tall eyes (~40 % of the face width each), two highlights, a little low on the face.
function ojo(x, y, tipo) {
	const brillo = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`;
	switch (tipo) {
		case "parpado":
			return `<path d="M ${x - 11} ${y + 2} q 11 6 22 0" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/>`;
		case "cerrado":
			return `<path d="M ${x - 11} ${y + 2} q 11 -7 22 0" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/>`;
		case "medio":
			return `<ellipse cx="${x}" cy="${y + 5}" rx="11.5" ry="7" fill="${TINTA}"/>${brillo(x - 4, y + 2.5, 2)}<path d="M ${x - 13} ${y - 1} q 13 5 26 0" fill="none" stroke="${TINTA}" stroke-width="2.6" stroke-linecap="round"/>`;
		case "grande":
			return `<ellipse cx="${x}" cy="${y}" rx="15" ry="19.5" fill="${TINTA}"/>${brillo(x - 5.5, y - 8, 5)}${brillo(x + 5.5, y + 9, 2.4)}`;
		case "arriba":
			return `<ellipse cx="${x}" cy="${y - 4}" rx="14" ry="18" fill="${TINTA}"/>${brillo(x - 5, y - 11, 4.6)}${brillo(x + 5, y + 4, 2.2)}`;
		case "lado":
			return `<ellipse cx="${x + 5}" cy="${y}" rx="14" ry="18" fill="${TINTA}"/>${brillo(x + 1, y - 7, 4.6)}${brillo(x + 9, y + 8, 2.2)}`;
		default:
			return `<ellipse cx="${x}" cy="${y}" rx="14" ry="18" fill="${TINTA}"/>${brillo(x - 5, y - 7, 4.6)}${brillo(x + 5, y + 8, 2.2)}`;
	}
}

function boca(tipo) {
	switch (tipo) {
		case "pequena":
			return `<path d="M 61 85 q 3 2.2 6 0" fill="none" stroke="${TINTA}" stroke-width="2.2" stroke-linecap="round"/>`;
		case "habla":
			return `<ellipse cx="64" cy="86" rx="3.4" ry="2.8" fill="${TINTA}"/>`;
		case "habla2":
			return `<ellipse cx="64" cy="86" rx="4" ry="3.4" fill="${TINTA}"/>`;
		case "o":
			return `<circle cx="64" cy="86" r="3.6" fill="${TINTA}"/>`;
		default:
			return `<path d="M 59.5 85 q 4.5 4 9 0" fill="none" stroke="${TINTA}" stroke-width="2.4" stroke-linecap="round"/>`;
	}
}

function adornoAtras(F) {
	switch (F.adorno) {
		case "hoja":
			return `<path d="M 64 31 C 58 16 45 14 41 22 C 44 31 56 34 64 31 Z" fill="${F.acento}" stroke="${F.tinta}" stroke-width="4" stroke-linejoin="round"/><path d="M 64 31 C 70 16 83 14 87 22 C 84 31 72 34 64 31 Z" fill="${F.acento}" stroke="${F.tinta}" stroke-width="4" stroke-linejoin="round"/><path d="M 64 31 L 64 19" stroke="${F.tinta}" stroke-width="3" stroke-linecap="round"/>`;
		case "nube":
			return `<circle cx="45" cy="39" r="8" fill="${F.panza}" stroke="${F.tinta}" stroke-width="4"/><circle cx="64" cy="31" r="10" fill="${F.panza}" stroke="${F.tinta}" stroke-width="4"/><circle cx="83" cy="39" r="8" fill="${F.panza}" stroke="${F.tinta}" stroke-width="4"/>`;
		case "chispa":
			return `<path d="M 64 24 L 57 36 L 63 36 L 56 48 L 70 34 L 63 34 L 71 22 Z" fill="${F.acento}" stroke="${F.tinta}" stroke-width="4" stroke-linejoin="round"/>`;
		case "luna":
			return `<path d="M 64 32 L 64 15" stroke="${F.tinta}" stroke-width="4" stroke-linecap="round"/><path d="M 59 5 A 8 8 0 1 0 68 19 A 6 6 0 1 1 59 5 Z" fill="${F.acento}" stroke="${F.tinta}" stroke-width="3.4" stroke-linejoin="round"/>`;
		default:
			return "";
	}
}

function adornoFrente(F) {
	if (F.adorno === "corona")
		return `<path d="M 42 30 L 42 20 L 52 26 L 64 14 L 76 26 L 86 20 L 86 30 Z" fill="${F.acento}" stroke="${F.tinta}" stroke-width="4" stroke-linejoin="round"/><circle cx="45" cy="18" r="3.4" fill="${F.acento}" stroke="${F.tinta}" stroke-width="3"/><circle cx="64" cy="12" r="3.8" fill="${F.acento}" stroke="${F.tinta}" stroke-width="3"/><circle cx="83" cy="18" r="3.4" fill="${F.acento}" stroke="${F.tinta}" stroke-width="3"/>`;
	if (F.adorno === "gorra")
		return `<path d="M 44 28 Q 64 10 84 28 Q 64 34 44 28 Z" fill="${F.acento}" stroke="${F.tinta}" stroke-width="4" stroke-linejoin="round"/><circle cx="64" cy="14" r="3.2" fill="${F.acento}" stroke="${F.tinta}" stroke-width="3"/>`;
	return "";
}

function extras(F, lista) {
	return (lista || [])
		.map((e) => {
			if (e === "zzz")
				return `<g fill="none" stroke="${F.tinta}" stroke-linecap="round" stroke-linejoin="round"><path d="M 98 28 h 7 l -7 7 h 7" stroke-width="2.4"/><path d="M 106 17 h 8 l -8 8 h 8" stroke-width="2.8"/><path d="M 114 5 h 9 l -9 9 h 9" stroke-width="3.2"/></g>`;
			if (e === "sudor")
				return `<path d="M 101 44 q 4.5 6.5 0 10 q -4.5 -3.5 0 -10 Z" fill="#a8d8f0" stroke="#4f8fb5" stroke-width="2"/>`;
			if (e === "puntos")
				return `<g fill="${F.tinta}" opacity=".55"><circle cx="100" cy="38" r="1.8"/><circle cx="106" cy="35" r="2.2"/><circle cx="112" cy="32" r="2.6"/></g>`;
			if (e === "teclado")
				return `<g><rect x="46" y="103" width="36" height="7" rx="2.5" fill="#fff" stroke="${F.tinta}" stroke-width="2"/><path d="M 51 106.5 h 26" stroke="${F.tinta}" stroke-width="1.6" stroke-dasharray="2 2.6"/></g>`;
			return "";
		})
		.join("");
}

// One soft mochi blob: head and body are the same shape, no neck, tiny arms.
const MOCHI = "M 64 28 C 90 28 106 46 106 74 C 106 99 90 114 64 114 C 38 114 22 99 22 74 C 22 46 38 28 64 28 Z";

// Inner drawing, shared by the standalone files and the preview sheet.
function dibujo(familia, pose) {
	const F = FAMILIAS[familia], P = POSES[pose];
	const dy = P.bob ?? 0, tilt = P.tilt ?? 0;
	const orejas = F.orejas
		? `<circle cx="27" cy="60" r="8" fill="${F.cuerpo}" stroke="${F.tinta}" stroke-width="4.4"/><circle cx="101" cy="60" r="8" fill="${F.cuerpo}" stroke="${F.tinta}" stroke-width="4.4"/>`
		: "";
	const cuerpo = `<path d="${MOCHI}" fill="${F.cuerpo}" stroke="${F.tinta}" stroke-width="5" stroke-linejoin="round"/><ellipse cx="64" cy="101" rx="12" ry="7" fill="${F.panza}" opacity=".8"/>`;
	const rostro = `${ojo(48, 62, P.ojo)}${ojo(80, 62, P.ojo)}<ellipse cx="34" cy="84" rx="8.5" ry="5" fill="${F.rubor}" opacity=".5"/><ellipse cx="94" cy="84" rx="8.5" ry="5" fill="${F.rubor}" opacity=".5"/>${boca(P.boca)}`;
	return `<ellipse cx="64" cy="117" rx="27" ry="4.5" fill="#2B2D42" opacity=".1"/>${patas(F, P.patas)}<g transform="translate(0 ${dy}) rotate(${tilt} 64 80)">${orejas}${cuerpo}${brazos(F, P.brazos)}${adornoAtras(F)}${rostro}${adornoFrente(F)}</g>${extras(F, P.extras)}`;
}

const svg = (contenido) =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="148" viewBox="-8 -20 144 148">${contenido}</svg>\n`;

function posesDe(familia) {
	return POSES_BASE.concat(POSES_EXTRA[familia] ?? []);
}

function hojaVista() {
	const columnas = ["idle", "blink", "walk-a", "walk-b", "talk-b", "surprise"];
	const familias = Object.keys(FAMILIAS);
	const ancho = 1008, cabecera = 96, fila = 190, col = 160, x0 = 34;
	const alto = cabecera + familias.length * fila + 18;
	const texto = (x, y, t, tam, peso = 400, opacidad = 1) =>
		`<text x="${x}" y="${y}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${tam}" font-weight="${peso}" fill="#1b2a28" opacity="${opacidad}">${t}</text>`;
	let cuerpo = "";
	familias.forEach((fam, i) => {
		const y = cabecera + i * fila;
		cuerpo += texto(x0, y + 16, fam, 15, 700, 0.85);
		columnas.forEach((pose, j) => {
			const x = x0 + j * col, yy = y + 22;
			cuerpo += `<g transform="translate(${x + 8} ${yy + 20})">${dibujo(fam, pose)}</g>`;
			cuerpo += texto(x + 54, yy + 148 + 14, pose, 11, 400, 0.55);
		});
	});
	const fondo = `<rect width="${ancho}" height="${alto}" fill="#fbfaf4"/><rect x="12" y="12" width="${ancho - 24}" height="${alto - 24}" rx="18" fill="none" stroke="#cfd7cb" stroke-width="2"/>`;
	const titulo = texto(x0, 52, "Rastro park characters", 28, 700) + texto(x0, 74, "six families, 144 × 148, drawn by generar.mjs · idle, blink, walk and talk shown; every family has 18 poses", 12, 400, 0.6);
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="Rastro park character families">${fondo}${titulo}${cuerpo}</svg>\n`;
}

function inventarioEnDisco() {
	const archivos = [];
	const recorrer = (dir) => {
		for (const e of readdirSync(dir, { withFileTypes: true })) {
			const p = join(dir, e.name);
			if (e.isDirectory()) recorrer(p);
			else if (e.name.endsWith(".svg")) archivos.push(p);
		}
	};
	recorrer(AQUI);
	return {
		origin: "Rastro original SVG: character families drawn by generar.mjs. MIT.",
		files: archivos.sort().map((p) => {
			const b = readFileSync(p);
			const vb = b.toString("utf8").match(/viewBox="([^"]+)"/)?.[1] ?? "";
			return { path: relative(AQUI, p).split("\\").join("/"), viewBox: vb, bytes: b.length, sha256: createHash("sha256").update(b).digest("hex") };
		}),
	};
}

let fallas = 0;
const escribir = (ruta, contenido) => {
	if (REVISAR) {
		if (!existsSync(ruta) || readFileSync(ruta, "utf8") !== contenido) {
			console.log(`desactualizado: ${relative(RAIZ, ruta)}`);
			fallas++;
		}
		return;
	}
	mkdirSync(dirname(ruta), { recursive: true });
	writeFileSync(ruta, contenido);
};
for (const [familia, F] of Object.entries(FAMILIAS)) {
	for (const pose of posesDe(familia)) escribir(join(AQUI, familia, pose + ".svg"), svg(dibujo(familia, pose)));
}
escribir(VISTA, hojaVista());
if (REVISAR) {
	const actual = existsSync(INVENTARIO) ? readFileSync(INVENTARIO, "utf8").replace(/\r\n/g, "\n") : "";
	const esperado = JSON.stringify(inventarioEnDisco(), null, 2) + "\n";
	if (actual !== esperado) {
		console.log("desactualizado: Rastro-Parque-Central/recursos/inventario.json");
		fallas++;
	}
	if (fallas) {
		console.log(`generar --check: ${fallas} archivo(s) desactualizado(s); ejecuta node generar.mjs`);
		process.exit(1);
	}
	console.log(`generar --check: ok (${Object.keys(FAMILIAS).length} familias)`);
} else {
	writeFileSync(INVENTARIO, JSON.stringify(inventarioEnDisco(), null, 2) + "\n");
	console.log(`generar: ${Object.keys(FAMILIAS).length} familias escritas en ${relative(RAIZ, AQUI)}, inventario y vista actualizados`);
}
