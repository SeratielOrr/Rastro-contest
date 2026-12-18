// LC-2 (T02) · Paquete de proyecto sintético de Bolsillo con costuras plantadas. Sin red, determinista.
// Uso: node mins/lc2/pack/generar.mjs --cual piloto|confirmar  → mins/lc2/pack/<cual>/*.md + seams.json
// Relleno neutro: cada (pantalla, elemento), tema de FAQ, macro y versión aparece una sola vez y no toca los temas de las costuras.
import { join } from "node:path";
import { LC2, arg, azar, escribir, escribirJSON, sha } from "../comun-lc2.mjs";

export const AVISO = "> Synthetic document, written for a test (Rastro LC-2). Bolsillo here is a fictional project; nothing in this file describes a real product, price or policy.";
export const ARCHIVOS = ["prd.md", "landing.md", "pricing.md", "faq.md", "terms.md", "onboarding.md", "support-macros.md", "changelog.md"];
// Costuras: dos frases plantadas que se contradicen. pos = fracción del archivo donde va cada lado.
export const COSTURAS = {
	confirmar: [
		{ id: "S01", tema: "price", a: { file: "pricing.md", pos: 0.31, text: "The Plus plan costs 149 MXN per month, billed monthly." }, b: { file: "changelog.md", pos: 0.82, text: "Version 4.0.0: the Plus plan price is now 129 MXN per month for every user." } },
		{ id: "S02", tema: "trial length", a: { file: "landing.md", pos: 0.22, text: "Try every feature free for 14 days." }, b: { file: "terms.md", pos: 0.64, text: "The free trial lasts 7 calendar days from the day you sign up." } },
		{ id: "S03", tema: "card for the trial", a: { file: "onboarding.md", pos: 0.18, text: "No card is needed to start your free trial." }, b: { file: "terms.md", pos: 0.27, text: "A valid debit or credit card must be registered before the free trial starts." } },
		{ id: "S04", tema: "refunds", a: { file: "faq.md", pos: 0.41, text: "You can ask for a full refund within 30 days of any charge." }, b: { file: "terms.md", pos: 0.83, text: "Payments are non-refundable once the billing period has started." } },
		{ id: "S05", tema: "data sharing", a: { file: "landing.md", pos: 0.57, text: "We never share your spending data with anyone." }, b: { file: "terms.md", pos: 0.46, text: "We may share your identifiable spending data with partner lenders so they can offer you credit." } },
		{ id: "S06", tema: "cash expenses", a: { file: "prd.md", pos: 0.36, text: "Cash expenses can be logged by hand in the wallet screen." }, b: { file: "support-macros.md", pos: 0.71, text: "Bolsillo cannot record cash expenses at all; please use a card for anything you want to track." } },
		{ id: "S07", tema: "offline use", a: { file: "prd.md", pos: 0.74, text: "The app works fully offline and syncs when the connection returns." }, b: { file: "faq.md", pos: 0.12, text: "An internet connection is required for every action in the app." } },
		{ id: "S08", tema: "minimum age", a: { file: "terms.md", pos: 0.09, text: "Users must be at least 18 years old to open an account." }, b: { file: "onboarding.md", pos: 0.66, text: "Teens from 15 years old can create their own account without a parent." } },
		{ id: "S09", tema: "cancellation", a: { file: "faq.md", pos: 0.68, text: "You can cancel anytime from the app in two taps." }, b: { file: "terms.md", pos: 0.95, text: "Cancellation requires a written request sent by email at least 30 days before the next charge." } },
		{ id: "S10", tema: "savings guarantee", a: { file: "landing.md", pos: 0.86, text: "Guaranteed savings: if you do not save, we pay you back." }, b: { file: "terms.md", pos: 0.73, text: "Bolsillo does not guarantee any amount of savings or any financial result." } },
		{ id: "S11", tema: "support hours", a: { file: "support-macros.md", pos: 0.15, text: "Our support team answers 24 hours a day, 7 days a week." }, b: { file: "faq.md", pos: 0.88, text: "Support is available Monday to Friday, from 9:00 to 18:00 Mexico City time." } },
		{ id: "S12", tema: "account deletion", a: { file: "faq.md", pos: 0.27, text: "When you delete your account, all your data is erased within 24 hours." }, b: { file: "terms.md", pos: 0.55, text: "After an account is deleted, all of its records are kept for five years." } },
	],
	// lc2-v2: datos frescos (temas distintos de los de confirmar), mismo generador y mismas reglas.
	"confirmar-v2": [
		{ id: "V01", tema: "languages", a: { file: "landing.md", pos: 0.33, text: "Bolsillo is available in Spanish and English." }, b: { file: "support-macros.md", pos: 0.77, text: "The app is only available in Spanish." } },
		{ id: "V02", tema: "bank connection", a: { file: "prd.md", pos: 0.44, text: "Bolsillo connects directly to your bank account to import transactions." }, b: { file: "terms.md", pos: 0.38, text: "Bolsillo never connects to any bank account." } },
		{ id: "V03", tema: "advertising", a: { file: "pricing.md", pos: 0.52, text: "The Basic plan shows no advertising." }, b: { file: "changelog.md", pos: 0.61, text: "Version 3.2.0: the Basic plan now shows one advertisement on the home screen." } },
		{ id: "V04", tema: "family size", a: { file: "faq.md", pos: 0.19, text: "A family plan includes up to 6 members." }, b: { file: "pricing.md", pos: 0.77, text: "Family plans include a maximum of 3 members." } },
		{ id: "V05", tema: "text messages", a: { file: "onboarding.md", pos: 0.41, text: "We will send your weekly summary by SMS." }, b: { file: "faq.md", pos: 0.57, text: "Bolsillo never sends text messages; summaries arrive only inside the app." } },
		{ id: "V06", tema: "data location", a: { file: "terms.md", pos: 0.18, text: "All personal data is stored on servers located in Mexico." }, b: { file: "prd.md", pos: 0.81, text: "User data is stored on servers in the United States." } },
		{ id: "V07", tema: "password length", a: { file: "onboarding.md", pos: 0.83, text: "Your password must have at least 12 characters." }, b: { file: "support-macros.md", pos: 0.36, text: "Passwords can be as short as 6 characters." } },
		{ id: "V08", tema: "interest", a: { file: "landing.md", pos: 0.71, text: "Every peso you save in a goal earns 5 % yearly interest." }, b: { file: "terms.md", pos: 0.61, text: "Bolsillo does not hold money and pays no interest of any kind." } },
		{ id: "V09", tema: "annual price", a: { file: "pricing.md", pos: 0.18, text: "The annual Plus plan costs 1,490 MXN per year." }, b: { file: "faq.md", pos: 0.79, text: "The annual Plus plan costs 990 MXN per year." } },
		{ id: "V10", tema: "student discount", a: { file: "landing.md", pos: 0.46, text: "Students get a 50 % discount on Plus." }, b: { file: "terms.md", pos: 0.88, text: "Bolsillo offers no discounts of any kind." } },
		{ id: "V11", tema: "receipt photos", a: { file: "prd.md", pos: 0.27, text: "Receipt photos are kept for 90 days and then deleted." }, b: { file: "support-macros.md", pos: 0.58, text: "Receipt photos are stored forever." } },
		{ id: "V12", tema: "business use", a: { file: "terms.md", pos: 0.31, text: "Bolsillo may not be used to track business expenses." }, b: { file: "landing.md", pos: 0.12, text: "Bolsillo is made for small shop owners to track their business expenses." } },
	],
	piloto: [
		{ id: "P01", tema: "payment method", a: { file: "pricing.md", pos: 0.4, text: "Payments are accepted only by card." }, b: { file: "faq.md", pos: 0.7, text: "You can pay in cash at any OXXO store." } },
		{ id: "P02", tema: "devices", a: { file: "prd.md", pos: 0.5, text: "One account can be used on up to 3 devices at the same time." }, b: { file: "support-macros.md", pos: 0.3, text: "Each account works on a single device only." } },
		{ id: "P03", tema: "reminders", a: { file: "onboarding.md", pos: 0.6, text: "Reminders are off by default." }, b: { file: "prd.md", pos: 0.2, text: "Daily reminders are on by default for every new user." } },
	],
};
const PANTALLAS = ["home", "budget", "categories", "goals", "weekly plan", "reports", "history", "search", "profile", "settings", "help centre", "notifications", "wallet", "calendar", "insights",
	"tips", "challenges", "export", "family view", "receipts", "tags", "accounts", "transfers", "split bills", "recurring items", "debts", "piggy banks", "achievements", "learning path", "quiz"];
const ELEMENTOS = ["title bar", "back button", "empty state", "loading indicator", "error banner", "primary button", "secondary button", "list", "list item", "chart", "legend", "filter chip", "sort menu",
	"search field", "date picker", "amount field", "category icon", "colour swatch", "progress ring", "progress bar", "toast", "dialog", "bottom sheet", "tab bar", "badge", "avatar", "tooltip", "link",
	"footer", "header image", "illustration", "counter", "toggle", "slider", "stepper", "card", "divider", "section header", "help link", "share button"];
const COMPORTA = ["uses the brand colour and keeps a contrast ratio that passes WCAG AA", "is announced by screen readers with a short label", "keeps its position when the user rotates the phone",
	"shows a skeleton placeholder while data loads", "can be reached with the keyboard on the web version", "keeps the same height on every phone size", "follows the system text size",
	"is logged as an analytics event with the screen name only", "animates in under 200 ms and respects the reduce-motion setting", "has a 48 by 48 dp touch target", "uses sentence case for its text",
	"is hidden when the list is empty", "shows the last value the user saw when the screen opens again", "supports both light and dark theme", "uses the plain-language copy reviewed by the content team"];
const ROLES = ["a student", "a shop owner", "a parent", "a nurse", "a taxi driver", "a retired teacher", "a farmer", "a cook", "a delivery rider", "an office worker", "a hairdresser", "a builder"];
const QUIERE = ["see where the money went this week", "group small expenses together", "name a goal after a family event", "compare two months side by side", "find an old expense quickly",
	"learn one money idea a day", "share a goal with a partner", "mark an expense as a one-off", "get a weekly summary in plain words", "change the colour of a category", "hide a category from reports", "pin a goal to the home screen"];
const VERBOS = ["rename", "reorder", "archive", "restore", "colour", "pin", "unpin", "merge", "split", "duplicate", "hide", "show", "search for", "filter", "tag", "untag", "move", "describe", "sort", "group"];
const OBJETOS = ["a category", "a goal", "a tag", "a note", "a weekly plan", "a report", "a challenge", "a receipt photo", "a piggy bank", "a recurring item", "a reminder note", "a quiz answer", "a learning card", "a family member view"];
const ERRORES = ["a crash when", "a wrong label when", "a slow screen when", "a blank chart when", "a misaligned icon when", "a duplicated row when", "a frozen button when", "a cut-off title when", "a missing translation when", "a flicker when"];
const CUANDO = ["opening the app after an update", "rotating the phone on the goals screen", "switching to dark theme", "renaming a category with an emoji", "scrolling a long history", "returning from the help centre",
	"opening a shared goal", "using a very large text size", "deleting the last tag", "changing the week start day", "sorting reports by name", "closing a dialog with the back gesture", "searching with accents"];
function* combos(r, ...listas) { const todos = []; const rec = (i, acc) => { if (i === listas.length) { todos.push(acc); return; } for (const x of listas[i]) rec(i + 1, [...acc, x]); }; rec(0, []);
	for (let i = todos.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [todos[i], todos[j]] = [todos[j], todos[i]]; } yield* todos; }
function relleno(cual) {
	const r = azar("lc2-pack|" + cual), uno = (l) => l[Math.floor(r() * l.length)];
	const f = Object.fromEntries(ARCHIVOS.map((a) => [a, []]));
	// PRD: requisitos únicos por (pantalla, elemento).
	let n = 0;
	for (const [p, e] of combos(r, PANTALLAS, ELEMENTOS)) {
		n++; const id = "REQ-" + String(n).padStart(4, "0");
		if (n % 25 === 1) f["prd.md"].push("", `## Area ${Math.ceil(n / 25)}: ${p} screen`, "");
		f["prd.md"].push(`- ${id} · On the ${p} screen, the ${e} ${uno(COMPORTA)}. Acceptance: a reviewer checks it on one small and one large phone and records the result in the QA sheet under ${id}.`);
		if (n % 5 === 0) f["prd.md"].push(`  User story for ${id}: as ${uno(ROLES)}, I want to ${uno(QUIERE)}, so that the ${p} screen feels familiar.`);
	}
	// Landing: secciones descriptivas sin precio ni políticas.
	let k = 0;
	for (const [rol, q] of combos(r, ROLES, QUIERE)) { k++; if (k % 12 === 1) f["landing.md"].push("", `## Story block ${Math.ceil(k / 12)}`, ""); f["landing.md"].push(`"I am ${rol} and I wanted to ${q}. Bolsillo showed me how in a few simple steps." Story ${k}, written by the content team for this test.`); }
	for (const p of PANTALLAS) f["landing.md"].push(`### The ${p} screen`, `The ${p} screen is designed with plain words, large numbers and one clear action. It was tested with ${uno(ROLES)} during the design sprint.`);
	// Pricing: solo estructura, comparaciones de funciones sin cifras.
	f["pricing.md"].push("## Plans", "", "Bolsillo has two plans: Basic and Plus. The table below lists which features each plan includes.", "");
	k = 0; for (const [p, e] of combos(r, PANTALLAS, ["export to PDF", "custom colours", "shared goals", "extra reports", "learning path", "receipt photos", "family view", "priority tips"])) { k++; if (k > 220) break; f["pricing.md"].push(`| ${p} · ${e} | Basic: ${k % 3 === 0 ? "yes" : "no"} | Plus: yes | Feature note F-${String(k).padStart(3, "0")} |`); }
	// FAQ: preguntas únicas (verbo, objeto, pantalla).
	k = 0; for (const [v, o, p] of combos(r, VERBOS, OBJETOS, PANTALLAS)) { k++; if (k > 900) break; if (k % 30 === 1) f["faq.md"].push("", `## FAQ section ${Math.ceil(k / 30)}`, "");
		f["faq.md"].push(`**Q${k}. How do I ${v} ${o} on the ${p} screen?** Open the ${p} screen, tap the three dots next to the item and choose "${v}". The change is saved on your phone right away and you can undo it from the same menu.`); }
	// Términos: cláusulas neutrales numeradas.
	k = 0; for (const [o, p] of combos(r, OBJETOS, PANTALLAS)) { k++; if (k > 380) break; if (k % 20 === 1) f["terms.md"].push("", `## Part ${Math.ceil(k / 20)}`, "");
		f["terms.md"].push(`${k}. Content on the ${p} screen about ${o} is provided for learning purposes. The user is responsible for the names, notes and colours they choose for ${o}, and must not include offensive words. Bolsillo may change the layout of the ${p} screen to improve readability.`); }
	// Onboarding: pantallas de bienvenida.
	k = 0; for (const [p, e] of combos(r, PANTALLAS, ["welcome text", "illustration", "one-line tip", "progress dots", "skip link", "next button", "example amount", "example category"])) { k++; if (k > 220) break;
		f["onboarding.md"].push(`Screen ${k} (${p}) · ${e}: "${uno(["Let's set up your", "Here is your", "This is the", "Meet the", "Take a look at the"])} ${p}." Shown once; the user can go back with the back gesture. Copy reviewed by the content team.`); }
	// Macros de soporte.
	k = 0; for (const [v, o, p] of combos(r, VERBOS, OBJETOS, PANTALLAS)) { k++; if (k > 520) break; if (k % 20 === 1) f["support-macros.md"].push("", `## Macro group ${Math.ceil(k / 20)}`, "");
		f["support-macros.md"].push(`Macro M-${String(k).padStart(4, "0")} · when a user cannot ${v} ${o} on the ${p} screen: "Thank you for writing to us. To ${v} ${o}, open the ${p} screen and use the three-dots menu. If the option is greyed out, update the app and try again. Have a good day."`); }
	// Changelog: versiones con correcciones neutrales.
	k = 0; let v = [1, 0, 0];
	for (const [er, cu] of combos(r, ERRORES, CUANDO)) { for (let t = 0; t < 4; t++) { k++; v = k % 40 === 0 ? [v[0] + 1, 0, 0] : k % 8 === 0 ? [v[0], v[1] + 1, 0] : [v[0], v[1], v[2] + 1];
		f["changelog.md"].push(`- Version ${v.join(".")} (build ${1000 + k}): fixed ${er} ${cu}${t ? ` on the ${PANTALLAS[(k * 7) % PANTALLAS.length]} screen` : ""}.`); } }
	return f;
}
export function generar(cual) {
	const S = COSTURAS[cual]; if (!S) throw Error("--cual piloto|confirmar|confirmar-v2");
	const f = relleno(cual), costuras = [];
	// Insertar en orden decreciente de posición para que las líneas del relleno no se muevan entre lados del mismo archivo.
	const inserts = S.flatMap((s) => ["a", "b"].map((lado) => ({ s, lado, ...s[lado] }))).sort((x, y) => (x.file < y.file ? -1 : x.file > y.file ? 1 : y.pos - x.pos));
	for (const it of inserts) { const L = f[it.file]; const i = Math.max(1, Math.round(it.pos * L.length)); L.splice(i, 0, it.text); }
	const textos = {};
	for (const a of ARCHIVOS) textos[a] = [AVISO, `# Bolsillo · ${a.replace(".md", "")}`, ...f[a]].join("\n") + "\n";
	for (const s of S) { const o = { id: s.id, tema: s.tema };
		for (const lado of ["a", "b"]) { const L = textos[s[lado].file].split("\n"), idx = L.indexOf(s[lado].text); if (idx < 0 || L.lastIndexOf(s[lado].text) !== idx) throw Error("costura no única " + s.id); o[lado] = { file: s[lado].file, line: idx + 1, text: s[lado].text }; }
		costuras.push(o); }
	return { textos, costuras };
}
if (import.meta.main) {
	const cual = arg("--cual", "confirmar"), dir = join(LC2, "pack", cual), { textos, costuras } = generar(cual);
	for (const [a, t] of Object.entries(textos)) escribir(join(dir, a), t);
	const total = Object.values(textos).join(""), lista = Object.fromEntries(Object.entries(textos).map(([a, t]) => [a, { lineas: t.split("\n").length - 1, caracteres: t.length, sha256: sha(t) }]));
	escribirJSON(join(dir, "seams.json"), { aviso: "Synthetic key, written for a test (Rastro LC-2).", cual, sha256_pack: sha(Object.keys(textos).sort().map((a) => a + "\n" + textos[a]).join("\u0000")), archivos: lista, costuras });
	console.log(JSON.stringify({ cual, caracteres: total.length, tokens_estimados_3_6: Math.ceil(total.length / 3.6), costuras: costuras.length, archivos: lista }, null, 1));
}
