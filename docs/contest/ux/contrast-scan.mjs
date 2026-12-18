// P2 · Contraste WCAG del texto visible en cada sala (claro y con prefers-color-scheme: dark).
// node ../docs/contest/ux/contrast-scan.mjs  (desde rastro-app). Escribe docs/contest/ux/contrast.json.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launchChrome, Page, sleep } from "../../../rastro-app/tests/shell-cdp.mjs";
import { startServer } from "../../../rastro-app/tests/shell-helpers.mjs";
const server = await startServer();
const PORT = 9487;
const chrome = await launchChrome({ port: PORT });
const p = await Page.open(PORT);
await p.setViewport(1440, 900);
const SCAN = `(()=>{const lum=(c)=>{const m=c.match(/[\\d.]+/g);if(!m)return null;const [r,g,b,a=1]=m.map(Number);const f=(v)=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return {L:0.2126*f(r)+0.7152*f(g)+0.0722*f(b),a}};
const bg=(e)=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l&&l.a>0.5)return l.L}return 1};
const out=[];const seen=new Set();const w=document.createTreeWalker(document.body,4);for(let n=w.nextNode();n;n=w.nextNode()){const t=n.nodeValue.trim();if(t.length<2)continue;const e=n.parentElement;if(!e||!e.offsetParent||seen.has(e))continue;seen.add(e);const cs=getComputedStyle(e);if(cs.visibility==='hidden'||Number(cs.opacity)<0.2)continue;const fg=lum(cs.color);if(!fg)continue;const b=bg(e);const hi=Math.max(fg.L,b),lo=Math.min(fg.L,b);const ratio=(hi+0.05)/(lo+0.05);const size=parseFloat(cs.fontSize);const bold=Number(cs.fontWeight)>=700;const need=(size>=24||(size>=18.66&&bold))?3:4.5;if(ratio<need)out.push({text:t.slice(0,50),ratio:Math.round(ratio*100)/100,need,cls:e.className&&String(e.className).slice(0,40),tag:e.tagName})}return out})()`;
const res = {};
for (const dark of [false, true]) {
	await p.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
	for (const path of ["/start", "/project", "/data", "/story", "/city", "/report", "/proof"]) {
		await p.goto(`${server.base}${path}?lang=en&legend=0&run=bolsillo-a`);
		try { await p.waitFor("document.body.dataset.ready==='1' || document.querySelector('#detail')?.children.length", 60000); } catch {}
		await sleep(700);
		const fails = await p.eval(SCAN);
		const bodyBg = await p.eval("getComputedStyle(document.body).backgroundColor");
		res[`${dark ? "dark" : "light"} ${path}`] = { bodyBg, failing: fails.length, sample: fails.slice(0, 8) };
	}
}
writeFileSync(join(import.meta.dirname, "contrast.json"), JSON.stringify(res, null, 1));
for (const [k, v] of Object.entries(res)) console.log(k, v.bodyBg, "below AA:", v.failing, v.sample.slice(0, 3).map((s) => `${s.text} ${s.ratio}`).join(" | "));
p.close(); chrome.proc.kill(); await server.close(); process.exit(0);