// Barra común de Rastro: salas, corrida, idioma y aviso de personas sintéticas.
// La cargan index.html y city.html (antes de su propio código) y shell.html (salas nuevas).
// También es el motor de idioma: t() usa la cadena en español como clave y web/i18n/en.json como diccionario.
// En "es" t() devuelve su argumento: las pantallas quedan igual que antes.
// Fuera del navegador (pruebas de Node) el idioma es siempre "es".
const KEY = "rastro.lang";
export const LANGS = ["en", "es"];
export const DEFAULT_LANG = "en";

// Orden: ?lang= de la URL, idioma fijado por el servidor (RASTRO_LANG, para las pruebas),
// el último elegido (localStorage) y por último "en".
let pinnedByServer = false;
async function detect() {
	if (typeof location === "undefined" || typeof document === "undefined") return "es";
	const asked = new URLSearchParams(location.search).get("lang");
	if (LANGS.includes(asked)) {
		try {
			localStorage.setItem(KEY, asked);
		} catch {}
		return asked;
	}
	try {
		const res = await fetch("/i18n/config.json");
		if (res.ok) {
			const config = await res.json();
			if (config.pinned && LANGS.includes(config.lang)) {
				pinnedByServer = true;
				return config.lang;
			}
		}
	} catch {}
	try {
		const saved = localStorage.getItem(KEY);
		if (LANGS.includes(saved)) return saved;
	} catch {}
	return DEFAULT_LANG;
}

const DATA_URL = /^\/(?:api\/|evidence\.json|campaign-(?:demo|example)\.json)/;
// Se instala antes de esperar el idioma: las pantallas anteriores piden sus datos en cuanto cargan.
let detected = false;
if (typeof window !== "undefined" && typeof document !== "undefined" && new URLSearchParams(location.search).get("lang") !== "es") watchData();
export const lang = await detect();
detected = true;
// true cuando el servidor fija el idioma (RASTRO_LANG): modo de pruebas, sin ventanas automáticas.
export const pinned = () => pinnedByServer;
export const locale = () => (lang === "en" ? "en-US" : "es-MX");

let exact = new Map();
let patterns = [];
const cache = new Map();

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// {n...} captura un número; cualquier otro marcador captura texto que también se traduce.
function compile(key, value) {
	const names = [];
	// Claves cortas sin dos puntos ("{a} pregunta", "Hilo de {a}"): el texto libre es un nombre.
	const short = key.replace(/\{\w+\}/g, "").trim().length < 25 && !key.includes(":");
	const source = key
		.replace(/ /g, "\u0001")
		.split(/(\{\w+\})/)
		.map((part) => {
			const m = /^\{(\w+)\}$/.exec(part);
			if (!m) return escapeRe(part).replace(/\u0001/g, " ");
			names.push(m[1]);
			if (m[1].startsWith("n")) return "([-+−]?[\\d][\\d.,\\s]*?)";
			// En claves cortas ("{a} pregunta") el texto libre es un nombre: pocas palabras.
			return short ? "((?:\\S+ ){0,4}?\\S+)" : "(.+?)";
		})
		.join("");
	// Especificidad: cuánto texto fijo tiene la clave.
	const weight = key.replace(/\{\w+\}/g, "").length;
	return { re: new RegExp(`^${source}$`, "s"), names, value, weight };
}

export function setDictionary(dict) {
	exact = new Map();
	patterns = [];
	cache.clear();
	for (const [k, v] of Object.entries(dict)) {
		if (k.startsWith("//")) continue;
		if (/\{\w+\}/.test(k)) patterns.push(compile(k, v));
		else exact.set(k, v);
	}
	// Los patrones con más texto fijo primero: son los más específicos.
	patterns.sort((a, b) => b.weight - a.weight);
}

const PUNCT = "\\s·•—–:;,.!?¿¡()«»\"“”'…\\-+|/→↗";
const LEAD = new RegExp(`^[${PUNCT}]+`);
const TAIL = new RegExp(`[${PUNCT}]+$`);
const MONTHS = { ene: "Jan", feb: "Feb", mar: "Mar", abr: "Apr", may: "May", jun: "Jun", jul: "Jul", ago: "Aug", sep: "Sep", sept: "Sep", oct: "Oct", nov: "Nov", dic: "Dec" };
// "14 dic 2026" → "Dec 14, 2026"; "27 dic" → "Dec 27".
const dates = (s) =>
	s.replace(/\b(\d{1,2}) (ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)\.?(?: (\d{4}))?\b/g, (_, d, m, y) => `${MONTHS[m]} ${d}${y ? `, ${y}` : ""}`);

function fillPattern(p, m, depth) {
	return p.value.replace(/\{(\w+)\}/g, (_, name) => {
		const v = m[p.names.indexOf(name) + 1] ?? "";
		return name.startsWith("n") ? v : translate(v, depth + 1);
	});
}

// Prueba el texto tal cual, sin espacios, sin la puntuación de un lado o de los dos.
function candidates(text) {
	const out = [[ "", text, "" ]];
	const ws = /^(\s*)(.*?)(\s*)$/s.exec(text);
	out.push([ws[1], ws[2], ws[3]]);
	const lead = LEAD.exec(ws[2])?.[0] ?? "";
	const tail = TAIL.exec(ws[2].slice(lead.length))?.[0] ?? "";
	const body = ws[2].slice(lead.length, ws[2].length - tail.length);
	if (lead) out.push([ws[1] + lead, ws[2].slice(lead.length), ws[3]]);
	if (tail) out.push([ws[1], ws[2].slice(0, ws[2].length - tail.length), tail + ws[3]]);
	if (lead && tail) out.push([ws[1] + lead, body, tail + ws[3]]);
	return out;
}

function translate(text, depth = 0) {
	if (!text || !/[A-Za-zÁÉÍÓÚÑáéíóúñü]/.test(text)) return text;
	const key = depth ? `${depth}\u0000${text}` : text;
	if (cache.has(key)) return cache.get(key);
	const source = dates(text.replace(/[ \t\r\n]+/g, " "));
	let out;
	const options = candidates(source).filter(([, core]) => core);
	// Primero la coincidencia exacta en cualquier recorte; después los patrones.
	const plain = options.find(([, core]) => exact.has(core));
	if (plain) out = plain[0] + exact.get(plain[1]) + plain[2];
	else if (depth <= 3)
		search: for (const p of patterns)
			for (const [pre, core, post] of options) {
				const m = p.re.exec(core);
				if (m) {
					out = pre + fillPattern(p, m, depth) + post;
					break search;
				}
			}
	if (out === undefined && depth < 3 && /\s[·•—|→]\s|: /.test(source)) {
		// Textos compuestos ("Bolsillo · B · Día 14 de 14"): cada parte por separado.
		const parts = source.split(/(\s[·•—|→]\s)/);
		if (parts.length > 1) out = parts.map((part, i) => (i % 2 ? part : translate(part, depth + 1))).join("");
		else {
			const i = source.indexOf(": ");
			const head = translate(source.slice(0, i), depth + 1);
			const tail = translate(source.slice(i + 2), depth + 1);
			out = `${head}: ${tail}`;
		}
	}
	if (out === undefined && depth < 3 && /[.?!] [A-ZÁÉÍÓÚ¿¡]/.test(source)) {
		// Párrafos armados con varias frases: cada frase por separado.
		const sentences = source.split(/(?<=[.?!]) (?=[A-ZÁÉÍÓÚ¿¡])/);
		// De izquierda a derecha, el tramo más largo de frases que esté en el diccionario.
		const done = [];
		for (let i = 0; i < sentences.length; ) {
			let j = sentences.length;
			while (j > i + 1 && !exact.has(sentences.slice(i, j).join(" "))) j--;
			const chunk = sentences.slice(i, j).join(" ");
			done.push(translate(chunk, depth + 1));
			i = j;
		}
		if (done.join(" ") !== source) out = done.join(" ");
	}
	if (out === undefined && depth < 3 && /, /.test(source)) {
		// Listas ("ahorro, hábitos", "Día 1 · 1.72, Día 2 · 3.81"): cada elemento por separado.
		const items = source.split(", ");
		const done = items.map((x) => translate(x, depth + 1));
		if (done.some((x, i) => x !== items[i])) out = done.join(", ");
	}
	if (out === undefined && depth < 3 && /\S \([^()]+\)/.test(source)) {
		// "pasa de largo (titular)": fuera y dentro del paréntesis por separado.
		out = source.replace(/^(.*?)( \()([^()]+)(\).*)$/s, (_, a, open, inner, close) => translate(a, depth + 1) + open + translate(inner, depth + 1) + close);
	}
	if (out === undefined) out = source === dates(text) ? text : source;
	if (cache.size > 20000) cache.clear();
	cache.set(key, out);
	return out;
}

// t("Hola") o t("Ronda {n} de {m}", { n: 2, m: 4 }).
export function t(text, vars) {
	const source = String(text ?? "");
	const fill = (s) => (vars ? s.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all)) : s);
	if (lang === "es") return fill(source);
	if (vars && exact.has(source)) return fill(exact.get(source));
	// Los textos con marcador ("Lo comparte con {quien}") son patrones, no claves exactas: se traducen
	// primero y se llenan después, para que el marcador nunca llegue a la pantalla.
	return fill(translate(source));
}

// Traducción con el diccionario sin mirar el idioma activo (pruebas y herramientas).
export const translateText = (text) => translate(String(text ?? ""));

// Plural simple: plural(3, "persona", "personas").
export const plural = (n, one, many) => t(Number(n) === 1 ? one : many);

// ---- Traducción del DOM (solo en "en") ----------------------------------
export const ATTRS = ["aria-label", "title", "placeholder", "alt", "aria-roledescription", "aria-valuetext", "data-tip"];
// Lo que es dato y no se traduce: textos de anuncios, citas de los Mins, salidas de modelos.
export const SOURCE_SELECTOR = "[data-source-text],[lang='es'],[lang='es-MX'],script,style,textarea,code,pre,[contenteditable],[data-i18n-skip]";
const original = new WeakMap();
// Textos que son dato (titulares, anuncios, citas de los Mins, salidas de modelos): no se traducen
// y el detector de fugas no los cuenta. Los registra quien carga los datos.
const sourceTexts = new Set();
export function registerSource(texts) {
	for (const x of texts) {
		const v = String(x ?? "").replace(/\s+/g, " ").trim();
		if (v.length > 1) sourceTexts.add(v);
	}
	if (typeof window !== "undefined") window.__i18nSourceTexts = sourceTexts;
}
let sourceSelector = SOURCE_SELECTOR;
export function markSource(selectors) {
	sourceSelector = [SOURCE_SELECTOR, ...selectors].join(",");
	if (typeof window !== "undefined") window.__i18nSourceSelector = sourceSelector;
}
const skip = (el) => !el || !!el.closest?.(sourceSelector);

function textNode(node) {
	const v = node.nodeValue;
	if (!v || !v.trim()) return;
	if (skip(node.parentElement)) return;
	const plain = v.replace(/\s+/g, " ").trim();
	// Un texto que está en el diccionario es interfaz aunque también venga en los datos (hechos del caso).
	if (sourceTexts.has(plain.replace(/^«|»$/g, "")) && !exact.has(plain)) return;
	const out = translate(v);
	if (out !== v) {
		original.set(node, v);
		node.nodeValue = out;
	}
}
function attrs(el) {
	if (skip(el)) return;
	for (const a of ATTRS) {
		const v = el.getAttribute?.(a);
		if (v) {
			const out = translate(v);
			if (out !== v) el.setAttribute(a, out);
		}
	}
	if (el.tagName === "INPUT" && ["button", "submit", "reset"].includes(el.type) && el.value) {
		const out = translate(el.value);
		if (out !== el.value) el.value = out;
	}
}
export function translateTree(root) {
	if (lang === "es" || !root) return;
	if (root.nodeType === 3) return textNode(root);
	if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
	if (root.nodeType === 1) {
		if (skip(root)) return;
		attrs(root);
	}
	const walker = document.createTreeWalker(root, 5, {
		acceptNode: (n) => (n.nodeType === 1 && skip(n) ? 2 : 1),
	});
	for (let n = walker.nextNode(); n; n = walker.nextNode()) n.nodeType === 3 ? textNode(n) : attrs(n);
}

let loaded = false;
if (lang === "en") {
	try {
		const res = await fetch("/i18n/en.json");
		if (res.ok) {
			setDictionary(await res.json());
			loaded = true;
		}
	} catch {}
}
// true cuando la interfaz se muestra traducida (idioma "en" y diccionario cargado).
export const translated = () => lang === "en" && loaded;

// Los datos que llegan del servidor (eventos, citas, titulares, campañas) se registran como texto de origen.
function watchData() {
	const original = window.fetch.bind(window);
	window.fetch = async (input, init) => {
		const res = await original(input, init);
		// En "es" no hace falta: nada se traduce.
		if (detected && lang === "es") return res;
		try {
			const url = new URL(typeof input === "string" ? input : input.url, location.href);
			if (url.origin === location.origin && DATA_URL.test(url.pathname) && res.ok && /json/.test(res.headers.get("content-type") ?? ""))
				registerData(await res.clone().json());
		} catch {}
		return res;
	};
}

// Texto dibujado en un canvas (etiquetas de la ciudad isométrica): se traduce al dibujarlo,
// sin tocar el código de dibujo. measureText usa el mismo texto para que el recuadro cuadre.
function translateCanvas() {
	const proto = globalThis.CanvasRenderingContext2D?.prototype;
	if (!proto || proto.__i18n) return;
	proto.__i18n = true;
	const drawn = new Set();
	window.__i18nCanvasText = drawn;
	for (const name of ["fillText", "strokeText", "measureText"]) {
		const original = proto[name];
		proto[name] = function (text, ...rest) {
			const out = typeof text === "string" ? translate(text) : text;
			if (name === "fillText" && typeof out === "string") {
				if (drawn.size > 500) drawn.clear();
				drawn.add(out);
			}
			return original.call(this, out, ...rest);
		};
	}
}

let observer = null;
export function startTranslation() {
	if (!translated() || typeof document === "undefined") return;
	translateCanvas();
	document.documentElement.lang = "en";
	const run = () => {
		translateTree(document.body);
		if (document.title) {
			const out = translate(document.title);
			if (out !== document.title) document.title = out;
		}
	};
	run();
	observer?.disconnect();
	observer = new MutationObserver((list) => {
		for (const m of list) {
			if (m.type === "characterData") textNode(m.target);
			else if (m.type === "attributes") attrs(m.target);
			else for (const n of m.addedNodes) translateTree(n);
		}
		if (document.title) {
			const out = translate(document.title);
			if (out !== document.title) document.title = out;
		}
	});
	observer.observe(document.documentElement, {
		subtree: true,
		childList: true,
		characterData: true,
		attributes: true,
		attributeFilter: [...ATTRS, "value"],
	});
}
// Para pruebas y depuración: el texto original de un nodo traducido.
export const sourceOf = (node) => original.get(node) ?? node.nodeValue;
// Recorre datos de una corrida y registra como texto de origen los campos que son dato.
const SOURCE_KEYS = new Set(["text", "quote", "headline", "promise", "brief", "cta", "reading", "alternative", "humanTest", "limits", "counterexample", "lectura"]);
const SOURCE_OBJECTS = new Set(["headlines", "analysis"]);
export function registerData(value, depth = 0, all = false) {
	if (!value || depth > 8) return;
	const found = [];
	const walk = (v, d, take) => {
		if (d > 8 || v == null) return;
		if (typeof v === "string") {
			if (take) found.push(v);
			return;
		}
		if (Array.isArray(v)) {
			for (const x of v) walk(x, d + 1, take);
			return;
		}
		if (typeof v === "object")
			for (const [k, x] of Object.entries(v)) walk(x, d + 1, take || SOURCE_KEYS.has(k) || SOURCE_OBJECTS.has(k));
	};
	walk(value, depth, all);
	registerSource(found);
}

// ---- Barra ----------------------------------------------------------------

// Salas en orden fijo (PLAN §2.2). "view" es la ruta fija del módulo (PLAN §2.4).
export const ROOMS = [
	{ id: "start", path: "/start", label: "Start", view: "start", task: "T10" },
	{ id: "project", path: "/project", label: "Project", view: "project", task: "T09" },
	{ id: "data", path: "/data", label: "Country data", view: "country", task: "T07" },
	{ id: "city", path: "/city", label: "City" },
	{ id: "report", path: "/report", label: "Report", view: "report", task: "T08" },
	{ id: "proof", path: "/proof", label: "Savant proof", view: "proof2", task: "T12" },
];
export const LENSES = [
	{ id: "story", path: "/story", label: "Story", hint: "Follow one message through the selected run." },
	{ id: "city", path: "/city", label: "City", hint: "See 10,000 synthetic people react in an isometric city." },
];
const LEGACY = { "/": "story", "/index.html": "story", "/story": "story", "/ciudad": "city", "/city": "city" };

// Textos propios de la barra: en inglés de origen, en español con ?lang=es.
const ES = {
	Start: "Inicio",
	Project: "Proyecto",
	"Country data": "Datos del país",
	City: "Ciudad",
	Report: "Informe",
	"Savant proof": "Prueba Savant",
	Story: "Historia",
	"Follow one message through the selected run.": "Sigue un mensaje por la corrida elegida.",
	"See 10,000 synthetic people react in an isometric city.": "Mira reaccionar a 10,000 personas sintéticas en una ciudad isométrica.",
	"Rastro rooms": "Salas de Rastro",
	Run: "Corrida",
	"Example or your run": "Ejemplo o tu corrida",
	"Choose the run every room reads": "Elige la corrida que leen todas las salas",
	"No runs yet": "Aún no hay corridas",
	"Built-in example": "Ejemplo incluido",
	Language: "Idioma",
	"Synthetic people": "Personas sintéticas",
	Synthetic: "Sintéticas",
	"Everyone in Rastro is a synthetic person (a Min) built from public statistics. No real person is shown.":
		"Todas las personas de Rastro son sintéticas (Mins), construidas con estadística pública. No se muestra a ninguna persona real.",
	"City lens": "Lente de la ciudad",
	"Two ways to look at the same run": "Dos maneras de ver la misma corrida",
	"What are Story and City?": "¿Qué son Historia y Ciudad?",
	"Story: follow one message.": "Historia: sigue un mensaje.",
	"City: see 10,000 people.": "Ciudad: mira a 10,000 personas.",
	"Story follows one real message chain from the selected run, day by day: who received it, who passed it on and who changed their mind.":
		"Historia sigue una cadena real de mensajes de la corrida elegida, día por día: quién lo recibió, quién lo pasó y quién cambió de postura.",
	"City shows every Min of a large run as a home in an isometric city: zoom from the whole city to one household and read why each person reacted.":
		"Ciudad muestra a cada Min de una corrida grande como un hogar en una ciudad isométrica: acerca desde la ciudad completa hasta un hogar y lee por qué reaccionó cada persona.",
	"Got it": "Entendido",
	"Skip to content": "Saltar al contenido",
	"Source text in Spanish": "Texto original en español",
	"This room is not built yet.": "Esta sala aún no está construida.",
};
export const s = (text) => (lang === "es" ? (ES[text] ?? text) : text);

export function roomOf(pathname = location.pathname) {
	// El informe completo es una vista de la sala del Informe: misma entrada del menú, otra ruta.
	if (pathname === "/report/full") return { room: "report", lens: null, full: true };
	if (LEGACY[pathname]) return { room: "city", lens: LEGACY[pathname] };
	const r = ROOMS.find((x) => x.path === pathname);
	return { room: r?.id ?? null, lens: null };
}

// ?run= y ?lang= viajan en cada enlace interno.
export function carry(href, from = location.search) {
	const url = new URL(href, location.origin);
	if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return href;
	const now = new URLSearchParams(from);
	for (const k of ["run", "lang"]) if (now.get(k) && !url.searchParams.has(k)) url.searchParams.set(k, now.get(k));
	return url.pathname + url.search + url.hash;
}

const esc = (v) =>
	String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function barHTML(where) {
	const lensOn = where.room === "city";
	const rooms = ROOMS.map((r) => {
		const current = where.room === r.id ? ' aria-current="page"' : "";
		return `<li><a class="sh-room" data-room="${r.id}" href="${esc(carry(r.path))}"${current}>${esc(s(r.label))}</a></li>`;
	}).join("");
	const lenses = LENSES.map(
		(l) =>
			`<a class="sh-lens" data-lens="${l.id}" href="${esc(carry(l.path))}" title="${esc(s(l.hint))}"${where.lens === l.id ? ' aria-current="page"' : ""}>${esc(s(l.label))}</a>`,
	).join("");
	const langs = LANGS.map(
		(l) =>
			`<a class="sh-lang" data-lang="${l}" hreflang="${l}" lang="${l}" href="${esc(withParam("lang", l))}"${l === lang ? ' aria-current="true"' : ""}>${l.toUpperCase()}</a>`,
	).join("");
	return `<a class="sh-skip" href="#sh-main">${esc(s("Skip to content"))}</a>
<nav class="sh-nav" aria-label="${esc(s("Rastro rooms"))}">
 <a class="sh-id" href="${esc(carry("/start"))}"><img src="/art/rastro.svg" alt="" width="20" height="22">Rastro</a>
 <ol class="sh-rooms">${rooms}</ol>
</nav>
${lensOn ? `<div class="sh-lenses" role="group" aria-label="${esc(s("City lens"))}">${lenses}<button type="button" class="sh-help" aria-expanded="false" aria-controls="sh-legend" title="${esc(s("What are Story and City?"))}"><span aria-hidden="true">?</span><span class="sh-sr">${esc(s("What are Story and City?"))}</span></button></div>` : ""}
<div class="sh-tools">
 <label class="sh-run"><span class="sh-run-label">${esc(s("Example or your run"))}</span>
  <select id="sh-run" title="${esc(s("Choose the run every room reads"))}"><option value="">${esc(s("Built-in example"))}</option></select>
 </label>
 <span class="sh-langs" role="group" aria-label="${esc(s("Language"))}">${langs}</span>
 <span class="sh-synth" tabindex="0" title="${esc(s("Everyone in Rastro is a synthetic person (a Min) built from public statistics. No real person is shown."))}"><span class="sh-synth-long">${esc(s("Synthetic people"))}</span><span class="sh-synth-short" aria-hidden="true">${esc(s("Synthetic"))}</span></span>
</div>`;
}

function legendHTML() {
	return `<div id="sh-legend" class="sh-legend" role="dialog" aria-modal="false" aria-labelledby="sh-legend-title" hidden>
 <h2 id="sh-legend-title">${esc(s("Two ways to look at the same run"))}</h2>
 <div class="sh-legend-cols">
  <section><h3>${esc(s("Story: follow one message."))}</h3><p data-story-help>${esc(s("Story follows one real message chain from the selected run, day by day: who received it, who passed it on and who changed their mind."))}</p><a href="${esc(carry("/story"))}">${esc(s("Story"))}</a></section>
  <section><h3>${esc(s("City: see 10,000 people."))}</h3><p>${esc(s("City shows every Min of a large run as a home in an isometric city: zoom from the whole city to one household and read why each person reacted."))}</p><a href="${esc(carry("/city"))}">${esc(s("City"))}</a></section>
 </div>
 <button type="button" class="sh-legend-close">${esc(s("Got it"))}</button>
</div>`;
}

function withParam(key, value) {
	const q = new URLSearchParams(location.search);
	q.set(key, value);
	return `${location.pathname}?${q}${location.hash}`;
}

// Nombre llano de una corrida para el selector (propuesta T10-1, prueba de cinco segundos):
// "Bolsillo · ad A · 10,000 people"; id, reglas y título completo quedan en el title.
// Si hay corridas con reglas más nuevas del mismo nombre, la vieja dice "earlier version".
// "1.1c" es más nueva que "1.1" y que "1.0": primero los números, después la letra final.
function rulesNewer(a, b) {
	const parse = (v) => {
		const m = /^(\d+(?:\.\d+)*)([a-z]*)$/i.exec(String(v ?? "").trim());
		return m ? { nums: m[1].split(".").map(Number), tail: m[2].toLowerCase() } : null;
	};
	const x = parse(a), y = parse(b);
	if (!x || !y) return Number.parseFloat(a) > Number.parseFloat(b);
	for (let i = 0; i < Math.max(x.nums.length, y.nums.length); i++) {
		const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
		if (d) return d > 0;
	}
	return x.tail > y.tail;
}
export function runLabel(r, all = [], language = lang) {
	const es = language === "es";
	const parts = String(r.title ?? "").split(" · ");
	const name = parts[0] || r.id;
	const msg = [parts[1], ...(r.messages ?? [])].map((x) => /(?:^ad |anuncio)([AB])$/i.exec(String(x ?? ""))?.[1]).find(Boolean);
	const out = [name];
	if (msg) out.push(es ? `anuncio ${msg}` : `ad ${msg}`);
	if (Number.isFinite(r.size)) out.push(`${r.size.toLocaleString("en-US")} ${es ? "personas" : "people"}`);
	const newer = all.some((o) => o !== r && String(o.title ?? "").split(" · ")[0] === name && rulesNewer(o.rules, r.rules));
	if (newer) out.push(es ? "versión anterior" : "earlier version");
	return out.join(" · ");
}

async function fillRuns(select) {
	const current = new URLSearchParams(location.search).get("run") ?? "";
	let runs = [];
	try {
		const res = await fetch("/api/runs");
		if (res.ok) {
			const body = await res.json();
			const list = Array.isArray(body) ? body : (body.runs ?? []);
			runs = list.map((r) => (typeof r === "string" ? { id: r } : r)).filter((r) => r?.id);
		}
	} catch {}
	if (current && !runs.some((r) => r.id === current)) runs.unshift({ id: current });
	select.insertAdjacentHTML(
		"beforeend",
		runs.map((r) => `<option value="${esc(r.id)}" data-source-text title="${esc([r.title, r.id, r.rules ? `rules ${r.rules}` : ""].filter(Boolean).join(" · "))}">${esc(runLabel(r, runs))}</option>`).join(""),
	);
	select.value = current;
	select.dataset.count = String(runs.length);
	select.addEventListener("change", () => {
		const q = new URLSearchParams(location.search);
		if (select.value) q.set("run", select.value);
		else q.delete("run");
		location.search = q.toString();
	});
}

function wireLegend(bar) {
	const help = bar.querySelector(".sh-help");
	const legend = document.getElementById("sh-legend");
	if (!help || !legend) return;
	const set = (open) => {
		legend.hidden = !open;
		help.setAttribute("aria-expanded", String(open));
		if (open) legend.querySelector(".sh-legend-close").focus();
		else {
			try {
				localStorage.setItem("rastro.lenses-seen", "1");
			} catch {}
		}
	};
	help.addEventListener("click", () => set(legend.hidden));
	legend.querySelector(".sh-legend-close").addEventListener("click", () => {
		set(false);
		help.focus();
	});
	legend.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			e.stopPropagation();
			set(false);
			help.focus();
		}
	});
	let seen = "1";
	try {
		seen = localStorage.getItem("rastro.lenses-seen");
	} catch {}
	// Primera visita a una lente (y no en pruebas con ?legend=0): se abre sola.
	if (!seen && !pinned() && new URLSearchParams(location.search).get("legend") !== "0") set(true);
}

// Enlaces internos escritos por las vistas o el código anterior: también llevan run y lang.
function carryClicks() {
	document.addEventListener(
		"click",
		(e) => {
			const a = e.target.closest?.("a[href]");
			if (!a || a.hasAttribute("download") || a.target === "_blank" || a.closest(".sh-langs")) return;
			const href = a.getAttribute("href");
			if (!href || href.startsWith("#") || /^[a-z]+:/i.test(href)) return;
			const next = carry(href);
			if (next !== href) a.setAttribute("href", next);
		},
		true,
	);
}

export function mountShell({ main } = {}) {
	if (document.querySelector(".sh-bar")) return document.querySelector(".sh-bar");
	document.documentElement.lang = lang === "en" ? "en" : "es-MX";
	document.body.classList.add("has-shell");
	const where = roomOf();
	const bar = document.createElement("header");
	bar.className = "sh-bar";
	bar.dataset.lang = lang;
	bar.dataset.i18nSkip = "";
	bar.innerHTML = barHTML(where);
	document.body.prepend(bar);
	if (where.room === "city") bar.insertAdjacentHTML("afterend", legendHTML());
	const target = main ?? document.querySelector("main");
	if (target && !target.id) target.id = "sh-main";
	else if (target && !document.getElementById("sh-main")) bar.querySelector(".sh-skip").setAttribute("href", `#${target.id}`);
	fillRuns(bar.querySelector("#sh-run"));
	wireLegend(bar);
	carryClicks();
	return bar;
}

// Partes de las pantallas anteriores que son datos (titulares, citas de los Mins).
markSource(["#headline b", ".quote", ".post-text", "[data-ad]", "blockquote"]);

// Salas nuevas (shell.html): carga web/views/<name>.js por ruta fija (PLAN §2.4).
// Contrato de una vista: export function mount(root, ctx), ctx = { room, run, lang, t, s, params }.
async function loadView(root) {
	const room = ROOMS.find((r) => r.id === roomOf().room);
	const params = new URLSearchParams(location.search);
	const ctx = { room: room?.id, run: params.get("run"), lang, t, s, params };
	document.title = `${room ? s(room.label) : "Rastro"} · Rastro`;
	let mod;
	let placeholder = false;
	try {
		mod = await import(`/views/${room.view}.js`);
	} catch (e) {
		// Solo un módulo ausente cae al provisional; un error dentro de la vista se muestra.
		const missing = await fetch(`/views/${room?.view}.js`, { method: "HEAD" }).then((r) => r.status === 404, () => true);
		if (!missing) throw e;
		mod = await import("/views/_placeholder.js");
		placeholder = true;
	}
	if (!placeholder) {
		const css = document.createElement("link");
		css.rel = "stylesheet";
		css.href = `/views/${room.view}.css`;
		document.head.append(css);
	}
	root.dataset.view = placeholder ? "_placeholder" : room.view;
	// Una sala que tarda (el primer informe de una corrida: unos 9 s) dice que está cargando, no queda en blanco.
	const wait = document.createElement("p");
	wait.className = "sh-loading";
	wait.setAttribute("role", "status");
	wait.textContent = lang === "es" ? "Cargando la sala…" : "Loading this room…";
	root.replaceChildren(wait);
	root.setAttribute("aria-busy", "true");
	try {
		await (mod.mount ?? mod.default)(root, ctx);
	} finally {
		root.removeAttribute("aria-busy");
		wait.remove();
	}
}

if (typeof document !== "undefined") {
	const page = document.body.hasAttribute("data-shell-page");
	const root = document.getElementById("sh-main");
	mountShell({ main: page ? root : undefined });
	startTranslation();
	document.body.dataset.shell = "1";
	if (page)
		loadView(root)
			.then(() => {
				document.body.dataset.ready = "1";
			})
			.catch((e) => {
				// La sala queda lista igual: muestra el error y lo deja en data-error (las vistas no marcan ready).
				const box = document.createElement("p");
				box.className = "sh-room-error";
				box.setAttribute("role", "alert");
				box.textContent = lang === "es" ? `No se pudo abrir la sala: ${e.message}` : `Could not open this room: ${e.message}`;
				root.replaceChildren(box);
				document.body.dataset.error = String(e.message ?? e);
				document.body.dataset.ready = "1";
			});
}