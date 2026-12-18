// P2 · Recorrido de salas como visitante nuevo. Captura, texto visible, errores, red y tiempos.
// Uso (desde rastro-app):  node ../docs/contest/ux/walk.mjs <ronda> [lang] [width] [height]
// Escribe docs/contest/ux/<ronda>/<n>-<sala>.png y <ronda>/walk.json. No cambia nada del repo fuera de ux/.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launchChrome, Page, sleep } from "../../../rastro-app/tests/shell-cdp.mjs";
import { startServer } from "../../../rastro-app/tests/shell-helpers.mjs";

const [round = "r1", lang = "en", width = "1440", height = "900"] = process.argv.slice(2);
const OUT = join(import.meta.dirname, round);
mkdirSync(OUT, { recursive: true });
if (process.env.P2_PIN) process.env.RASTRO_LANG = process.env.P2_PIN;
const PORT = Number(process.env.P2_CDP_PORT ?? 9481);
const RUN = process.env.P2_RUN ?? "";
const ROUTES = (process.env.P2_ROUTES ?? "/start,/project,/data,/story,/city,/report,/proof").split(",");
const server = await startServer();
const chrome = await launchChrome({ port: PORT, width: Number(width), height: Number(height) });
const p = await Page.open(PORT);
await p.setViewport(Number(width), Number(height), Number(width) < 600);
const out = [];
let i = 0;
for (const path of ROUTES) {
	i++;
	const q = new URLSearchParams();
	q.set("lang", lang);
	if (RUN) q.set("run", RUN);
	const url = `${server.base}${path}${path.includes("?") ? "&" : "?"}${q}`;
	const t0 = Date.now();
	await p.goto(url);
	let ready = true;
	try {
		await p.waitFor("document.body && (document.body.dataset.ready==='1' || (document.body.dataset.shell==='1' && (document.querySelector('#detail')?.children.length || document.body.dataset.ready==='1')))", 60000);
	} catch {
		ready = false;
	}
	const ms = Date.now() - t0;
	await sleep(600);
	const perf = await p.eval(`(()=>{const n=performance.getEntriesByType('navigation')[0];const fcp=performance.getEntriesByName('first-contentful-paint')[0];return{dcl:Math.round(n?.domContentLoadedEventEnd??0),load:Math.round(n?.loadEventEnd??0),fcp:Math.round(fcp?.startTime??0),bytes:performance.getEntriesByType('resource').reduce((a,r)=>a+(r.transferSize||0),0)}})()`);
	const info = await p.eval(`(()=>{const main=document.getElementById('sh-main')||document.body;const txt=(main.innerText||'').trim();
	const h=[...document.querySelectorAll('h1,h2,h3')].map(e=>e.tagName+': '+e.innerText.trim()).slice(0,30);
	const buttons=[...document.querySelectorAll('button,a[href],select,input')].filter(e=>e.offsetParent).map(e=>(e.innerText||e.value||e.getAttribute('aria-label')||e.title||'').trim().slice(0,50)).filter(Boolean).slice(0,80);
	const synth=/synthetic|sintétic/i.test(document.body.innerText);
	return{title:document.title,text:txt.slice(0,6000),headings:h,controls:buttons,synth,error:document.body.dataset.error||null,scrollH:document.documentElement.scrollHeight}})()`);
	const shot = join(OUT, `${String(i).padStart(2, "0")}-${path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "root"}.png`);
	await p.shot(shot);
	out.push({ path, url: url.replace(server.base, ""), ready, msToReady: ms, perf, errors: [...p.errors], netFail: [...p.netFail], ...info, shot: shot.replace(/\\/g, "/").split("/docs/contest/")[1] });
}
writeFileSync(join(OUT, "walk.json"), JSON.stringify({ round, lang, width, height, run: RUN || null, at: new Date().toISOString(), pages: out }, null, 1));
p.close();
chrome.proc.kill();
await server.close();
console.log(out.map((o) => `${o.path} ready=${o.ready} ${o.msToReady}ms fcp=${o.perf.fcp} errors=${o.errors.length} net=${o.netFail.length} synth=${o.synth}`).join("\n"));
process.exit(0);