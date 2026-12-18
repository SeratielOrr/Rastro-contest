// Recorre FLOWS en un idioma y devuelve el español visible que encuentra el detector.
import { readFileSync } from "node:fs";
import { FLOWS } from "./i18n-flows.mjs";
import { detectorSource } from "./i18n-scan.mjs";
import { Page, sleep } from "./shell-cdp.mjs";

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));

export async function scanFlows(port, base, { lang = "en", flows = FLOWS, width = 1440, height = 900, log = () => {} } = {}) {
	const allow = read("./i18n-allow.json");
	const keys = Object.keys(read("../web/i18n/en.json")).filter((k) => !k.startsWith("//") && !/\{\w+\}/.test(k));
	// Claves cuyo inglés es igual al español (nombres, siglas) no son fugas.
	const dict = read("../web/i18n/en.json");
	const untranslated = keys.filter((k) => dict[k] !== k);
	const p = await Page.open(port);
	await p.setViewport(width, height);
	const prelude = `window.__i18nAllow=${JSON.stringify(allow)};window.__i18nKeys=new Set(${JSON.stringify(untranslated)});1`;
	const findings = [];
	const report = [];
	for (const flow of flows) {
		const url = `${base}${flow.path}${flow.path.includes("?") ? "&" : "?"}lang=${lang}&legend=0`;
		await p.goto(url);
		let loaded = true;
		try {
			await p.waitFor(flow.ready, 90000);
		} catch {
			loaded = false;
		}
		await sleep(900);
		const scan = async (step) => {
			await p.eval(prelude);
			const found = await p.eval(detectorSource());
			for (const f of found) findings.push({ flow: flow.name, step, ...f });
		};
		await scan("load");
		const failed = [];
		for (const [i, step] of flow.steps.entries()) {
			if (step !== "scan") {
				try {
					await p.eval(step);
				} catch (e) {
					failed.push(`${i}: ${String(e.message).slice(0, 80)}`);
				}
				await sleep(600);
			}
			await scan(i);
		}
		const htmlLang = await p.eval("document.documentElement.lang");
		report.push({ flow: flow.name, loaded, htmlLang, failed, errors: [...p.errors] });
		log(flow.name, loaded, failed.length);
	}
	p.close();
	return { findings, report };
}

// Una fuga por texto distinto (el mismo texto en varios recorridos cuenta una vez).
export function unique(findings) {
	const m = new Map();
	for (const f of findings) if (!m.has(f.text)) m.set(f.text, f);
	return [...m.values()];
}