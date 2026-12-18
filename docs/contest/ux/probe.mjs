import { launchChrome, Page, sleep } from "../../../rastro-app/tests/shell-cdp.mjs";
import { startServer } from "../../../rastro-app/tests/shell-helpers.mjs";
const server = await startServer();
const chrome = await launchChrome({ port: 9486 });
const p = await Page.open(9486);
await p.setViewport(1440, 900);
const res = {};
// 1. report loading state at 1.5 s (cold cache: new server)
await p.goto(`${server.base}/report?lang=en&run=bolsillo-b`);
await sleep(1500);
res.reportAt1500 = await p.eval("({main:document.getElementById('sh-main')?.innerText.slice(0,300), busy:document.getElementById('sh-main')?.getAttribute('aria-busy'), ready:document.body.dataset.ready||null})");
await p.waitFor("document.body.dataset.ready==='1'", 60000);
// 2. city with run=bolsillo-a
await p.goto(`${server.base}/city?lang=en&run=bolsillo-a&legend=0`);
await p.waitFor("document.body.dataset.ready==='1'", 60000);
await sleep(800);
res.city = await p.eval("({title:document.querySelector('h1,h2,#title,.title')?.innerText, notice:[...document.querySelectorAll('[role=status],[role=alert],.notice,#notice')].map(e=>e.innerText.trim()).filter(Boolean), caseSel:document.getElementById('case')?.selectedOptions?.[0]?.innerText, url:location.pathname+location.search, runSel:document.getElementById('sh-run')?.value})");
// 3. story with run
await p.goto(`${server.base}/story?lang=en&run=bolsillo-a&legend=0`);
await sleep(2500);
res.story = await p.eval("({runSel:document.getElementById('sh-run')?.value, hasRunMention:/bolsillo-a/.test(document.getElementById('detail')?.innerText||'') , caseName: document.querySelector('.brand, header')?.innerText?.slice(0,120)})");
// 4. report: deep links from a segment row to city
await p.goto(`${server.base}/report?lang=en&run=bolsillo-a`);
await p.waitFor("document.body.dataset.ready==='1'", 60000);
res.reportLinks = await p.eval("(()=>{const a=document.querySelector('tr[data-seg] a');return{href:a?.getAttribute('href'), notProven:document.body.innerText.includes('What is not proven'), synthFooter:/synthetic/i.test(document.getElementById('sh-main').innerText), units:[...document.querySelectorAll('th')].slice(0,12).map(t=>t.innerText)}})()");
if (res.reportLinks.href) {
  await p.goto(server.base + res.reportLinks.href + "&lang=en&legend=0");
  await p.waitFor("document.body.dataset.ready==='1'", 60000);
  await sleep(800);
  res.segmentInCity = await p.eval("({url:location.pathname+location.search, text:document.body.innerText.slice(0,200), notices:[...document.querySelectorAll('[role=status],[role=alert]')].map(e=>e.innerText.trim()).filter(Boolean).slice(0,5)})");
  await p.shot(import.meta.dirname + "/r5-judge/03-report-segment-to-city.png");
}
// 5. keyboard: Tab sequence on /data first 12 stops
await p.goto(`${server.base}/data?lang=en`);
await p.waitFor("document.body.dataset.ready==='1'", 60000);
const stops = [];
for (let i = 0; i < 14; i++) { await p.key("Tab"); stops.push(await p.eval("(()=>{const e=document.activeElement;const cs=getComputedStyle(e);return (e.innerText||e.value||e.getAttribute('aria-label')||e.tagName).trim().slice(0,30)+' | outline:'+cs.outlineStyle+' '+cs.outlineWidth+' shadow:'+(cs.boxShadow!=='none')})()")); }
res.dataTabs = stops;
// 6. intake api via shell server
res.examples = await (await fetch(server.base + "/api/intake/examples")).text().then(t=>t.slice(0,300));
p.close(); chrome.proc.kill(); await server.close();
console.log(JSON.stringify(res, null, 1));
process.exit(0);