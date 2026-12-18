// T14 · first-screen capture of /start for the new-user test. Writes rounds/<round>/<n>-<room>.png + walk.json.
// Usage (from rastro-app): node ../docs/contest/usertest/walk.mjs <round> [lang] [width] [height]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launchChrome, Page, sleep } from "../../../rastro-app/tests/shell-cdp.mjs";
import { startServer } from "../../../rastro-app/tests/shell-helpers.mjs";

const [round = "R0", lang = "en", width = "1440", height = "900"] = process.argv.slice(2);
const OUT = join(import.meta.dirname, "rounds", round);
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.T14_CDP_PORT ?? 9482);
const ROUTES = (process.env.T14_ROUTES ?? "/start").split(",");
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
  const url = server.base + path + "?" + q;
  const t0 = new Date();
  await p.goto(url);
  let ready = true;
  try {
    await p.waitFor("document.body && (document.body.dataset.ready==='1' || document.body.dataset.shell==='1')", 60000);
  } catch { ready = false; }
  const ms = Date.now() - t0.getTime();
  await sleep(600);
  const info = await p.eval(`(()=>{const main=document.getElementById('sh-main')||document.body;const txt=(main.innerText||'').trim();
    const h=[...document.querySelectorAll('h1,h2,h3')].map(e=>e.tagName+': '+e.innerText.trim()).slice(0,30);
    const buttons=[...document.querySelectorAll('button,a[href],select,input')].filter(e=>e.offsetParent).map(e=>(e.innerText||e.value||e.getAttribute('aria-label')||e.title||'').trim().slice(0,60)).filter(Boolean).slice(0,80);
    const synth=/synthetic|sintétic/i.test(document.body.innerText);
    return{title:document.title,text:txt.slice(0,8000),headings:h,controls:buttons,synth,error:document.body.dataset.error||null}})()`);
  const shot = join(OUT, String(i).padStart(2, "0") + "-" + path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") + ".png");
  await p.shot(shot);
  out.push({ path, url: url.replace(server.base, ""), ready, msToReady: ms, startedAt: t0.toISOString(), errors: [...p.errors], netFail: [...p.netFail], ...info, shot: shot.replace(/\\/g, "/").split("/docs/contest/")[1] });
}
writeFileSync(join(OUT, "walk.json"), JSON.stringify({ round, lang, width, height, at: new Date().toISOString(), pages: out }, null, 1));
p.close();
chrome.proc.kill();
await server.close();
console.log(out.map(o => o.path + " ready=" + o.ready + " " + o.msToReady + "ms errors=" + o.errors.length + " net=" + o.netFail.length + " synth=" + o.synth).join("\n"));
process.exit(0);
