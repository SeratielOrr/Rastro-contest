// Detector de español visible (criterio A2.4). Es un script, no un modelo:
// 1) palabras con acento o ñ, ¿ ¡; 2) palabras funcionales del español; 3) claves de en.json sin traducir.
// Lo que es dato (data-source-text, lang="es") y la lista permitida no cuentan.

// Palabras funcionales y frecuentes que no existen como palabra en inglés.
export const SPANISH_WORDS = [
	"de", "del", "la", "las", "el", "los", "que", "y", "en", "por", "con", "para", "una", "uno", "unos", "unas",
	"se", "sin", "al", "lo", "su", "sus", "es", "como", "pero", "muy", "este", "esta", "estos", "estas",
	"ese", "esa", "hay", "ya", "le", "les", "nos", "cada", "entre", "hasta", "desde", "sobre", "cuando", "donde",
	"quien", "quienes", "todo", "todos", "toda", "todas", "otro", "otra", "otros", "otras", "ver", "abrir",
	"cerrar", "volver", "elegir", "buscar", "ronda", "rondas", "día", "dia", "días", "persona", "personas",
	"caso", "casos", "titular", "titulares", "campaña", "informe", "ciudad", "barrio", "manzana", "edificio",
	"casa", "hogar", "hogares", "lugar", "lugares", "papel", "capa", "segmento", "segmentos", "mercado",
	"hilo", "ruta", "rutas", "datos", "prueba", "pruebas", "lectura", "lecturas", "nota", "notas", "cuaderno",
	"alcanzados", "residentes", "voces", "apoyo", "crítica", "intención", "silencio", "precio", "mensaje",
	"mensajes", "variante", "salto", "nivel", "reproducir", "pausar", "anterior", "siguiente", "acercar",
	"alejar", "centrar", "descargar", "guardar", "copiar", "pegar", "enviar", "cancelar", "aceptar", "sí",
	"también", "más", "menos", "aún", "sólo", "solo", "mismo", "misma", "porque", "aquí", "ahora", "después",
	"antes", "nuevo", "nueva", "simulación", "sociedad", "sintética", "sintéticas", "recibe", "lee", "ignora",
	"observa", "comenta", "critica", "pregunta", "defiende", "responde", "comparte", "recomienda", "aprueba",
	"cambia", "postura", "fuente", "fuentes", "evidencia", "cita", "citas", "modelo", "respuesta", "error",
	"no", "fue", "ser", "está", "están", "tiene", "tienen", "puede", "pueden", "debe", "hace", "dice",
];
// Palabras que son inglés o neutras aunque aparezcan arriba (unidades, códigos, nombres de lentes).
const ENGLISH_TOO = new Set(["no", "error", "solo", "ver"]);

export function detectorSource(words = SPANISH_WORDS) {
	// Devuelve el código del detector para inyectar en la página (Runtime.evaluate).
	return `(${pageScan.toString()})(${JSON.stringify(words)}, ${JSON.stringify([...ENGLISH_TOO])})`;
}

// Corre dentro de la página. Devuelve [{ text, where, why }].
function pageScan(words, englishToo) {
	const allow = window.__i18nAllow ?? { exact: [], patterns: [] };
	const keys = window.__i18nKeys ?? new Set();
	const allowRe = (allow.patterns ?? []).map((p) => new RegExp(p, "u"));
	const W = new Set(words.filter((w) => !englishToo.includes(w)));
	// Lo que la página declara como dato (selector y textos registrados por i18n.js).
	const SKIP = (window.__i18nSourceSelector ?? "[data-source-text],[lang='es'],[lang='es-MX'],script,style,textarea,code,pre,[contenteditable]") + ",noscript,.sh-langs";
	const sources = [...(window.__i18nSourceTexts ?? [])].sort((a, b) => b.length - a.length);
	const visible = (el) => {
		if (!el?.isConnected) return false;
		if (el.closest("[hidden]") && !el.closest("dialog[open]")) return false;
		const dlg = el.closest("dialog");
		if (dlg && !dlg.open) return false;
		const cs = getComputedStyle(el);
		if (cs.display === "none" || cs.visibility === "hidden") return false;
		// Texto solo para lectores de pantalla también cuenta: lo oye el usuario.
		return el.getClientRects().length > 0 || cs.position === "absolute";
	};
	const strip = (text) => {
		let s = text;
		for (const src of sources) if (s.includes(src)) s = s.split(src).join(" ");
		// El más largo primero: «INEGI, Términos de libre uso» antes que «INEGI».
		for (const name of [...(allow.exact ?? [])].sort((a, b) => b.length - a.length)) if (name) s = s.split(name).join(" ");
		// Nombres propios: palabra completa.
		if (allow.names?.length) s = s.replace(new RegExp(`(?<![\\p{L}])(?:${allow.names.join("|")})(?![\\p{L}])`, "gu"), " ");
		for (const re of allowRe) s = s.replace(new RegExp(re.source, "gu"), " ");
		return s;
	};
	const why = (raw) => {
		const text = raw.replace(/\s+/g, " ").trim();
		if (!text || !/\p{L}/u.test(text)) return null;
		// Una plantilla sin llenar («Passes it on to {quien}») es una fuga, no una traducción.
		if (/\{\w+\}/.test(text)) return "unfilled-template";
		if (keys.has(text)) return "untranslated-key";
		const s = strip(text);
		if (/[¿¡]/.test(s)) return "punctuation";
		const tokens = s.toLowerCase().match(/[\p{L}]+/gu) ?? [];
		const accent = tokens.find((w) => /[áéíóúñ]/.test(w));
		if (accent) return "accent:" + accent;
		const hits = tokens.filter((w) => W.has(w));
		// Una palabra funcional suelta puede ser casual ("de" en un código); dos o una de las largas, no.
		if (hits.length >= 2 || hits.some((w) => w.length >= 4)) return "words:" + [...new Set(hits)].join(",");
		return null;
	};
	const out = [];
	const path = (el) => {
		const bits = [];
		for (let e = el; e && e !== document.body && bits.length < 4; e = e.parentElement)
			bits.unshift(e.id ? "#" + e.id : e.tagName.toLowerCase() + (e.classList[0] ? "." + e.classList[0] : ""));
		return bits.join(">");
	};
	const roots = [document.body, ...document.querySelectorAll("dialog[open]")];
	const seen = new Set();
	for (const root of roots) {
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
			acceptNode: (n) => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
		});
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			if (seen.has(n)) continue;
			seen.add(n);
			if (n.nodeType === 3) {
				if (!visible(n.parentElement)) continue;
				const w = why(n.nodeValue);
				if (w) out.push({ text: n.nodeValue.trim().slice(0, 300), where: path(n.parentElement), why: w });
			} else {
				if (!visible(n) && !["OPTION", "OPTGROUP"].includes(n.tagName)) continue;
				for (const a of ["aria-label", "title", "placeholder", "alt", "aria-roledescription", "aria-valuetext"]) {
					const v = n.getAttribute(a);
					const w = v && why(v);
					if (w) out.push({ text: v.slice(0, 300), where: path(n) + "@" + a, why: w });
				}
				if (n.tagName === "OPTION" || n.tagName === "OPTGROUP") {
					const v = n.tagName === "OPTION" ? n.textContent : n.label;
					const w = v && why(v);
					if (w && !n.closest(SKIP)) out.push({ text: v.trim(), where: path(n), why: w });
				}
			}
		}
	}
	// Texto dibujado en canvas (lo registra shell.js al traducir fillText).
	for (const text of window.__i18nCanvasText ?? []) {
		const w = why(text);
		if (w) out.push({ text, where: "canvas", why: w });
	}
	if (document.title) {
		const w = why(document.title);
		if (w) out.push({ text: document.title, where: "title", why: w });
	}
	return out;
}