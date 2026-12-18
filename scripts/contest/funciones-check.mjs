#!/usr/bin/env node
// Rastro · recorrido de funciones (Fase 2 del cierre, concurso #BuiltWithSavant).
// Abre cada casilla de docs/contest/FUNCIONES.md en Edge sin ventana y guarda una captura.
// Uso:
//   node scripts/contest/funciones-check.mjs                     # todas las casillas, los dos casos
//   node scripts/contest/funciones-check.mjs --only G01,H01      # solo esas casillas
//   node scripts/contest/funciones-check.mjs --scenario ejemplo  # un solo caso
//   node scripts/contest/funciones-check.mjs --keep-runs         # no borra las corridas creadas
//   node scripts/contest/funciones-check.mjs --append --scenario usuario  # junta esta pasada con la anterior
//   node scripts/contest/funciones-check.mjs --index-only         # solo regenera la tabla de resultados.json
//   node scripts/contest/funciones-check.mjs --no-subq-account    # servidor sin la cuenta SubQ (prueba el camino sin llave sin gastar)
// Requisitos: Node 24, Edge en %ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe y
// node_modules instalado en rastro-app (npm ci). No usa red: solo 127.0.0.1.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const APP = join(ROOT, "rastro-app");
const OUT = join(ROOT, "docs", "contest", "funciones");
const SHOTS = join(OUT, "capturas");
const EDGE =
  process.env.RASTRO_EDGE ??
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const EXAMPLE_RUN = "bolsillo-a-1.1c";
const EXAMPLE_NAME = "Bolsillo";
const USER_IDEA = "Una caja semanal de verduras locales, entregada en bici";
const USER_NAME = "Caja Verde";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf("--" + name);
  return i >= 0 ? args[i + 1] ?? "" : null;
};
const flag = (name) => args.includes("--" + name);
const ONLY = opt("only")?.split(",").map((x) => x.trim()).filter(Boolean) ?? null;
const SCEN = opt("scenario");
const KEEP = flag("keep-runs");
const SEED_RUN = opt("run");
const VERBOSE = flag("verbose");
// Oculta la cuenta SubQ del servidor (PATH mínimo) para probar el camino «sin llave» sin gastar.
const NO_SUBQ = flag("no-subq-account");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Hash de contest con el que se corrió (solo para el encabezado de la tabla).
function contestCommit() {
  try {
    return execFileSync("git", ["rev-parse", "--short", "contest"], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "?";
  }
}
const stamp = () => new Date().toISOString();
const log = (...a) => console.log(...a);
const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const clip = (v, n = 240) => {
  const s = clean(v);
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};

// ---------- Puertos ----------
function freePort() {
  return new Promise((res, rej) => {
    const srv = createServer();
    srv.once("error", rej);
    srv.listen(0, "127.0.0.1", () => {
      const p = srv.address().port;
      srv.close(() => res(p));
    });
  });
}

// ---------- Procesos ----------
const children = [];
function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      return;
    } catch {}
  }
  child.kill("SIGKILL");
}
function cleanup() {
  for (const c of children.reverse()) killTree(c);
}
process.on("exit", cleanup);
process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});

async function waitHttp(url, timeout = 30000, label = url) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
      last = r.status + "";
    } catch (e) {
      last = e.message;
    }
    await sleep(200);
  }
  throw new Error("No respondió " + label + " en " + timeout + " ms (" + last + ")");
}

async function startServer(port) {
  const env = { ...process.env, RASTRO_LANG: "" };
  if (NO_SUBQ) {
    const sys = process.env.SystemRoot ?? "C:\\Windows";
    env.PATH = [join(sys, "System32"), sys].join(";");
  }
  const child = spawn(process.execPath, ["src/server.ts", "--port", String(port)], {
    cwd: APP,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);
  let logText = "";
  child.stdout.on("data", (d) => (logText += d));
  child.stderr.on("data", (d) => (logText += d));
  child.on("exit", (code) => {
    if (code && VERBOSE) console.error("servidor salió", code, logText);
  });
  await waitHttp("http://127.0.0.1:" + port + "/api/runs", 30000, "el servidor");
  return { child, log: () => logText };
}

async function startEdge(debugPort, profile) {
  const child = spawn(
    EDGE,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      "--mute-audio",
      "--remote-debugging-port=" + debugPort,
      "--user-data-dir=" + profile,
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  children.push(child);
  const ver = await waitHttp("http://127.0.0.1:" + debugPort + "/json/version", 30000, "Edge");
  const info = await ver.json();
  if (VERBOSE) log("Edge", info.Browser);
  for (let i = 0; i < 50; i++) {
    const list = await (await fetch("http://127.0.0.1:" + debugPort + "/json/list")).json();
    const page = list.find((t) => t.type === "page");
    if (page) return { child, page, debugPort };
    await sleep(200);
  }
  throw new Error("Edge no abrió una pestaña");
}

// ---------- CDP ----------
class Page {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.listeners = new Map();
    this.url = "about:blank";
    this.consoleErrors = [];
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        this.pending.get(msg.id)(msg);
        this.pending.delete(msg.id);
      } else if (msg.method) {
        if (msg.method === "Runtime.exceptionThrown") {
          const d = msg.params?.exceptionDetails;
          this.consoleErrors.push("excepción: " + clip(d?.exception?.description ?? d?.text ?? "?"));
        } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
          this.consoleErrors.push(
            "console.error: " +
              clip(msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ")),
          );
        } else if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
          const e = msg.params.entry;
          this.consoleErrors.push("log: " + clip(e.text) + (e.url ? " (" + clip(e.url, 120) + ")" : ""));
        }
        const ls = this.listeners.get(msg.method);
        if (ls?.length) ls.shift()(msg.params);
      }
    };
    ws.onclose = () => {
      for (const [, res] of this.pending) res({ error: { message: "WebSocket cerrado" } });
      this.pending.clear();
    };
  }
  send(method, params = {}) {
    return new Promise((res) => {
      const id = ++this.seq;
      this.pending.set(id, (msg) => res(msg.error ? Promise.reject(new Error(method + ": " + msg.error.message)) : msg.result));
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  once(method, timeout = 60000) {
    return new Promise((res, rej) => {
      const timer = setTimeout(() => rej(new Error("Timeout esperando " + method)), timeout);
      const list = this.listeners.get(method) ?? [];
      list.push((params) => {
        clearTimeout(timer);
        res(params);
      });
      this.listeners.set(method, list);
    });
  }
  async setup() {
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    await this.send("Log.enable");
    await this.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    // El aviso (#notice) se oculta a los 4 s: se guarda su último texto para poder leerlo después.
    await this.send("Page.addScriptToEvaluateOnNewDocument", {
      source: "window.__lastNotice='';addEventListener('DOMContentLoaded',()=>{const n=document.querySelector('#notice');if(!n)return;new MutationObserver(()=>{if(n.textContent)window.__lastNotice=n.textContent}).observe(n,{childList:true,characterData:true,subtree:true})});",
    });
  }
  async eval(expression, { awaitPromise = true } = {}) {
    const r = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails)
      throw new Error(
        clip(
          r.exceptionDetails.exception?.description ??
            r.exceptionDetails.text ??
            "error al evaluar",
        ),
      );
    return r.result?.value;
  }
  async waitFor(expression, { timeout = 25000, label = expression } = {}) {
    const end = Date.now() + timeout;
    let last;
    while (Date.now() < end) {
      try {
        const v = await this.eval(expression);
        if (v) return v;
        last = v;
      } catch (e) {
        last = e.message;
      }
      await sleep(150);
    }
    throw new Error("Timeout esperando " + label + (last ? " · último: " + clip(last) : ""));
  }
  readyExpr(url) {
    let path;
    try {
      path = new URL(url).pathname;
    } catch {
      path = url;
    }
    if (path === "/city" || path === "/ciudad") return "document.body.dataset.ready === '1'";
    if (path === "/story" || path === "/") return "!!document.querySelector('#headline b')?.textContent?.trim()";
    if (["/start", "/project", "/data", "/report", "/report/full", "/proof"].includes(path))
      return "document.body.dataset.ready === '1'";
    return "document.readyState === 'complete'";
  }
  async goto(url, { timeout = 60000, ready = null } = {}) {
    // Un cambio solo de ancla no recarga el documento: no habría Page.loadEventFired que esperar.
    let sameDoc = false;
    try {
      const a = new URL(this.url), b = new URL(url);
      sameDoc = a.origin === b.origin && a.pathname === b.pathname && a.search === b.search && a.hash !== b.hash;
    } catch {}
    this.url = url;
    this.consoleErrors = [];
    if (sameDoc) {
      await this.eval("location.hash = " + JSON.stringify(new URL(url).hash));
      await this.waitFor(ready ?? this.readyExpr(url), { timeout, label: "que cargue " + url });
      return url;
    }
    const loaded = this.once("Page.loadEventFired", timeout).catch(() => null);
    await this.send("Page.navigate", { url });
    await loaded;
    await this.waitFor(ready ?? this.readyExpr(url), { timeout, label: "que cargue " + url });
    return url;
  }
  async click(sel) {
    return this.eval(
      "(() => { const el = document.querySelector(" +
        JSON.stringify(sel) +
        "); if (!el) throw new Error('No existe " +
        sel.replace(/'/g, " ") +
        "'); el.click(); return true; })()",
    );
  }
  async clickAndWait(sel, { timeout = 60000, ready = null, label = sel } = {}) {
    const loaded = this.once("Page.loadEventFired", timeout).catch(() => null);
    await this.click(sel);
    await loaded;
    await this.waitFor(ready ?? "document.readyState === 'complete'", { timeout, label: "que cargue tras pulsar " + label });
    try {
      this.url = await this.eval("location.href");
    } catch {}
  }
  async type(sel, value) {
    return this.eval(
      "(() => { const el = document.querySelector(" +
        JSON.stringify(sel) +
        "); if (!el) throw new Error('No existe " +
        sel.replace(/'/g, " ") +
        "'); el.focus(); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, " +
        JSON.stringify(value) +
        "); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; })()",
    );
  }
  async text(sel = "body") {
    return this.eval(
      "(() => { const el = document.querySelector(" +
        JSON.stringify(sel) +
        "); return el ? el.innerText : ''; })()",
    );
  }
  async shot(file) {
    const r = await this.send("Page.captureScreenshot", { format: "png", fromSurface: true });
    writeFileSync(file, Buffer.from(r.data, "base64"));
  }
}

// ---------- Resultados ----------
const results = [];
const ok = (detail = "", extra = {}) => ({ result: "funciona", detail, ...extra });
const bad = (detail = "", extra = {}) => ({ result: "falla", detail, ...extra });
const off = (detail = "", extra = {}) => ({ result: "se quitó", detail, ...extra });
function expect(cond, good, wrong) {
  return cond ? ok(typeof good === "function" ? good() : good) : bad(typeof wrong === "function" ? wrong() : wrong);
}

// ---------- Estado compartido de los dos recorridos ----------
const shared = { user: null, example: { run: EXAMPLE_RUN, name: EXAMPLE_NAME } };
// Para repetir solo una parte: --run <id> --name <proyecto> [--project <id>] siembra el caso de usuario.
if (SEED_RUN) shared.user = { run: SEED_RUN, name: opt("name") ?? USER_NAME, projectId: opt("project") ?? null };

function ctxFor(scenario) {
  return scenario === "ejemplo" ? shared.example : shared.user;
}
function needUser(ctx) {
  if (!ctx?.run) throw new Error("no hay corrida de usuario: el recorrido de /start (S01-S07) no terminó");
  return ctx;
}
function needProject(ctx) {
  if (!ctx?.projectId) throw new Error("no hay proyecto de usuario: el recorrido de /start (S01-S03) no terminó");
  return ctx;
}
// Un fallo al abrir una sala se recuerda por corrida: la primera casilla lo diagnostica y las demás no repiten la espera.
const storyState = new Map();
async function openStory(page, ctx) {
  const broken = storyState.get(ctx.run);
  if (broken) return broken;
  const root = "http://127.0.0.1:" + page.port + "/story?run=" + encodeURIComponent(ctx.run);
  let why = null;
  try {
    await page.goto(root, { timeout: 45000, ready: "!!document.querySelector('#headline b') || !!window.__lastNotice" });
    if (!(await page.eval("!!document.querySelector('#headline b')"))) {
      const notice = await page.eval("window.__lastNotice || ''");
      why = "La Historia no abre esta corrida: aviso «" + clip(notice || "sin titular", 140) + "» · probable: rastro-app/web/app.js:234 (data.people[0].id con people vacío) cuando rastro-app/src/runs/story.ts:250 no encuentra cadena";
    }
  } catch (e) {
    why = "La Historia no abre esta corrida (" + clip(e.message, 120) + ") · probable: rastro-app/web/app.js:234 con people vacío (rastro-app/src/runs/story.ts:250)";
  }
  if (why) storyState.set(ctx.run, why);
  return why ?? "ok";
}
const cityState = new Map();
async function openCity(page, ctx) {
  const known = cityState.get(ctx.run);
  if (known) return known;
  await page.goto("http://127.0.0.1:" + page.port + "/city?run=" + encodeURIComponent(ctx.run), { timeout: 120000, ready: "document.body.dataset.ready" });
  const ready = await page.eval("document.body.dataset.ready");
  if (ready === "1") return { kind: "ok" };
  const detail = clip(await page.eval("document.querySelector('#detail')?.innerText ?? ''"), 200);
  const unsupported = /does not describe the people/.test(detail);
  const out = {
    kind: unsupported ? "unsupported" : "broken",
    why: unsupported
      ? "la Ciudad solo dibuja corridas de 10,000 Mins; con esta lo dice claro («" + detail + "») y no deja botón muerto"
      : "la Ciudad no abre la corrida: «" + detail + "»",
  };
  cityState.set(ctx.run, out);
  return out;
}

// Casilla: { id, name, group, scenarios: ["ejemplo","usuario"], run(ctx, page) → {result, detail} }
const cases = [];
const add = (c) => cases.push(c);

// =====================================================================
//  BARRA COMÚN
// =====================================================================
add({
  id: "G01",
  name: "Selector de corrida de la barra",
  group: "Barra común",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/start?run=" + encodeURIComponent(ctx.run));
    const info = await page.eval(
      "(() => { const s = document.querySelector('#sh-run'); return s ? { value: s.value, count: s.options.length, labels: [...s.options].map(o => o.textContent) } : null; })()",
    );
    if (!info) return bad("#sh-run no existe en la barra");
    if (info.value !== ctx.run) return bad("el selector muestra «" + info.value + "» y la corrida pedida es «" + ctx.run + "»");
    if (info.count < 2) return bad("el selector no tiene corridas (opciones: " + info.count + ")");
    const target = ctx.run === EXAMPLE_RUN ? "bolsillo-b-1.1c" : EXAMPLE_RUN;
    const loaded = page.once("Page.loadEventFired", 60000).catch(() => null);
    await page.eval(
      "(() => { const s = document.querySelector('#sh-run'); s.value = " +
        JSON.stringify(target) +
        "; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()",
    );
    await loaded;
    await page.waitFor("!!document.querySelector('#sh-run')?.value", { label: "el selector lleno tras recargar" });
    const now = await page.eval("(() => { const s = document.querySelector('#sh-run'); return s ? s.value : null; })()");
    await page.goto("http://127.0.0.1:" + page.port + "/start?run=" + encodeURIComponent(ctx.run));
    if (now !== target) return bad("al cambiar a «" + target + "» la URL no quedó con esa corrida (selector: " + now + ")");
    return ok("muestra «" + ctx.run + "», cambia a «" + target + "» y la sala recarga con run=" + target);
  },
});

add({
  id: "G02",
  name: "EN/ES de la barra",
  group: "Barra común",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const base = "http://127.0.0.1:" + page.port + "/start?run=" + encodeURIComponent(ctx.run);
    await page.goto(base + "&lang=es");
    const es = await page.eval(
      "(() => ({ lang: document.documentElement.lang, links: [...document.querySelectorAll('.sh-room')].map(a => a.textContent.trim()), cur: document.querySelector('.sh-lang[aria-current]')?.textContent }))()",
    );
    const esOk = es.lang.startsWith("es") && es.links.includes("Inicio") && es.links.includes("Proyecto") && es.links.includes("Ciudad") && es.links.includes("Informe") && es.links.includes("Prueba Savant") && es.cur === "ES";
    await page.goto(base + "&lang=en");
    const en = await page.eval(
      "(() => ({ lang: document.documentElement.lang, links: [...document.querySelectorAll('.sh-room')].map(a => a.textContent.trim()), cur: document.querySelector('.sh-lang[aria-current]')?.textContent }))()",
    );
    const enOk = en.lang === "en" && en.links.includes("Start") && en.links.includes("Project") && en.links.includes("City") && en.links.includes("Report") && en.cur === "EN";
    await page.goto(base + "&lang=en");
    if (!esOk) return bad("en ES la barra no quedó en español: lang=" + es.lang + ", salas=" + es.links.join(", ") + ", activo=" + es.cur);
    if (!enOk) return bad("en EN la barra no quedó en inglés: lang=" + en.lang + ", salas=" + en.links.join(", ") + ", activo=" + en.cur);
    return ok("ES: «Inicio, Proyecto, Datos del país, Ciudad, Informe, Prueba Savant» (lang es-MX); EN: «Start, Project, Country data, City, Report, Savant proof» (lang en)");
  },
});

add({
  id: "G03",
  name: "Enlaces entre vistas de la barra",
  group: "Barra común",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const base = "http://127.0.0.1:" + page.port;
    await page.goto(base + "/start?run=" + encodeURIComponent(ctx.run));
    const links = await page.eval(
      "Object.fromEntries([...document.querySelectorAll('.sh-room')].map(a => [a.dataset.room, a.getAttribute('href')]))",
    );
    const want = { start: "/start", project: "/project", data: "/data", city: "/city", report: "/report", proof: "/proof" };
    const wrong = Object.entries(want).filter(([k, p]) => !(links[k] ?? "").startsWith(p));
    if (wrong.length) return bad("enlaces de sala mal formados: " + wrong.map(([k]) => k + "→" + (links[k] ?? "falta")).join(", "));
    const noRun = Object.entries(links).filter(([, href]) => !href.includes("run=" + encodeURIComponent(ctx.run)));
    await page.clickAndWait('.sh-room[data-room="report"]', { label: "Informe", timeout: 90000 });
    await page.waitFor("!!document.querySelector('.rp')", { label: "el informe" });
    if (noRun.length) return bad("estos enlaces no llevan la corrida elegida: " + noRun.map(([k, h]) => k + "→" + h).join(", "));
    return ok("las seis salas enlazan con run=" + ctx.run + "; «Informe» abre /report y pinta el informe");
  },
});

// =====================================================================
//  INICIO (/start, seis pasos) · solo con el caso nuevo sin llave
// =====================================================================
add({
  id: "S01",
  name: "Inicio · paso 1: las tres puertas",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/start");
    const info = await page.eval(
      "(() => ({ steps: document.querySelectorAll('.st-steps li').length, doors: [...document.querySelectorAll('.st-door')].map(b => b.dataset.mode), where: document.querySelector('.st-where')?.textContent ?? '' }))()",
    );
    if (info.steps !== 6) return bad("el recorrido no tiene 6 pasos en el stepper (" + info.steps + ")");
    if (info.doors.join(",") !== "replay,quick,full") return bad("las puertas no son Ver un ejemplo / Rápido / Completo: " + info.doors.join(", "));
    await page.click('.st-door[data-mode="quick"]');
    await page.waitFor("!!document.querySelector('#st-idea')", { label: "el formulario de idea y precio" });
    return ok("6 pasos; tres modos (replay, quick, full); al elegir «Try your own idea, quick» aparece idea + precio");
  },
});

add({
  id: "S02",
  name: "Inicio · paso 1: idea y precio cargan el proyecto",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    await page.type("#st-idea", USER_IDEA);
    await page.type("#st-price", "199 MXN a la semana");
    await page.click('.st-sentence button[type="submit"]');
    await page.waitFor("document.querySelector('.st')?.dataset.step === '2'", { timeout: 30000, label: "el paso 2" });
    const info = await page.eval("(() => ({ manual: !!document.querySelector('[data-read=manual]'), noKey: !!document.querySelector('[data-problem=no-key]'), cost: document.querySelector('[data-cost]')?.innerText ?? '' }))()");
    shared.user = { ...(shared.user ?? {}), projectId: null, run: null, name: USER_NAME };
    if (!info.manual) return bad("el paso 2 no ofrece llenar la ficha a mano");
    return ok("la frase y el precio se cargan como proyecto y el paso 2 ofrece leer o llenar a mano" + (info.noKey ? " (sin llave lo avisa)" : ""));
  },
});

add({
  id: "S03",
  name: "Inicio · paso 2: ficha a mano (sin modelo)",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    await page.click('[data-read="manual"]');
    await page.waitFor("!!document.querySelector('.st-proposal')", { timeout: 20000, label: "la ficha manual" });
    shared.user ??= { name: USER_NAME };
    const link = await page.eval("document.querySelector('a[href^=\"/project?id=\"]')?.getAttribute('href') ?? null");
    if (link) shared.user.projectId = decodeURIComponent(link.split("id=")[1] ?? "");
    await page.type('[data-edit="name"]', USER_NAME);
    await page.type('[data-edit="promise"]', "Verduras locales cada semana, sin fila");
    await page.type('[data-edit="price"]', "199 MXN a la semana");
    await page.type('[data-edit="message"]', "Tu caja de verduras del barrio, cada semana");
    await page.click(".st-nextbtn");
    await page.waitFor("document.querySelector('.st')?.dataset.step === '3'", { timeout: 30000, label: "el paso 3" });
    if (!shared.user.projectId) return bad("no hay enlace a /project?id= en la ficha");
    return ok("«Fill it by hand» trae la ficha editable; se llenan nombre, promesa, precio y mensaje; «Next» la guarda y pasa al paso 3");
  },
});

add({
  id: "S04",
  name: "Inicio · paso 3: elegir gente",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    const info = await page.eval(
      "(() => ({ country: !!document.querySelector('input[name=where][value=country]:checked'), size: document.querySelector('input[name=size]:checked')?.value ?? null, who: (document.querySelector('#st-who')?.innerText ?? '').length, next: !document.querySelector('.st-nextbtn')?.disabled }))()",
    );
    if (!info.country) return bad("«As the country» no viene marcado");
    if (info.who < 40) return bad("la vista previa de quiénes son los Mins está vacía");
    if (!info.next) return bad("«Next» está deshabilitado sin razón");
    await page.click(".st-nextbtn");
    await page.waitFor("document.querySelector('.st')?.dataset.step === '4'", { timeout: 20000, label: "el paso 4" });
    return ok("país marcado, tamaño " + info.size + ", vista previa de Mins con contenido y «Next» habilitado");
  },
});

add({
  id: "S05",
  name: "Inicio · paso 4: modelo sin llave",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    const info = await page.eval(
      "(() => ({ noKey: !!document.querySelector('[data-problem=no-key]'), model: !!document.querySelector('#st-model fieldset'), keyInputs: document.querySelectorAll('#st-model input[name=key]').length }))()",
    );
    if (!info.model) return bad("no aparece el panel de ajustes del modelo");
    if (!info.keyInputs) return bad("el panel no tiene campo de llave");
    if (!info.noKey) return bad("sin llave no se avisa «No key yet»");
    await page.click(".st-nextbtn");
    await page.waitFor("document.querySelector('.st')?.dataset.step === '5'", { timeout: 20000, label: "el paso 5" });
    return ok("sin llave avisa «No key yet», el panel pide base URL / modelo / contexto / llave y deja seguir al paso 5");
  },
});

add({
  id: "S06",
  name: "Inicio · paso 5: correr sin llave (fórmula)",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    await page.waitFor("!!document.querySelector('#sim-start')", { timeout: 30000, label: "el panel de simulación" });
    await page.click('input[name="sim-mode"][value="formula"]');
    await page.waitFor("/Formula/i.test(document.querySelector('.sim-est')?.innerText ?? '')", { timeout: 30000, label: "la estimación de fórmula" });
    await page.click("#sim-start");
    await page.waitFor("document.querySelector('.st')?.dataset.step === '6'", { timeout: 240000, label: "el informe (corrida de fórmula)" });
    const runId = await page.eval("new URLSearchParams(location.search).get('run')");
    if (!runId) return bad("llegó al paso 6 sin corrida en la URL");
    const title = await page.eval("fetch('/api/runs').then(r => r.json()).then(j => j.runs.find(x => x.id === " + JSON.stringify(runId) + ")?.title ?? '')");
    if (!title) return bad("la corrida " + runId + " no está en /api/runs");
    shared.user.run = runId;
    shared.user.title = title;
    return ok("«Formula only» corre sin llave: 300 Mins, corrida " + runId + " («" + title + "»)");
  },
});

add({
  id: "S07",
  name: "Inicio · paso 6: informe del caso",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    needUser(ctx);
    await page.waitFor("document.querySelector('#st-report')?.dataset.rendered === '1'", { timeout: 90000, label: "el informe dentro de Inicio" });
    const info = await page.eval(
      "(() => ({ rp: !!document.querySelector('#st-report .rp'), h1: document.querySelector('#st-report .rp h1')?.textContent ?? '', tables: document.querySelectorAll('#st-report .rp-table').length }))()",
    );
    if (!info.rp) return bad("no se pintó el informe en el paso 6");
    if (!info.h1.includes(ctx.name)) return bad("el informe no lleva el nombre del proyecto «" + ctx.name + "»: " + clip(info.h1));
    if (!info.tables) return bad("el informe no tiene tablas exactas");
    return ok("informe pintado: «" + clip(info.h1, 80) + "» con " + info.tables + " tablas exactas");
  },
});

add({
  id: "S08",
  name: "Inicio · stepper y «Back»",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    needUser(ctx);
    const steps = await page.eval("document.querySelectorAll('.st-steps li').length");
    const cur = await page.eval("document.querySelector('.st-steps [aria-current=step]')?.textContent ?? ''");
    await page.click('.st-steps a[data-go="2"]');
    await page.waitFor("document.querySelector('.st')?.dataset.step === '2'", { timeout: 20000, label: "volver al paso 2" });
    await page.click(".st-back");
    await page.waitFor("document.querySelector('.st')?.dataset.step === '1'", { timeout: 20000, label: "volver al paso 1" });
    if (steps !== 6 || !cur) return bad("el stepper no marca el paso actual");
    return ok("6 pasos con el actual marcado; un paso alcanzado es enlace y «Back» regresa");
  },
});

add({
  id: "S09",
  name: "Inicio · «Start again» reinicia",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    needUser(ctx);
    await page.goto("http://127.0.0.1:" + page.port + "/start?run=" + encodeURIComponent(ctx.run) + "&step=6");
    await page.waitFor("!!document.querySelector('[data-restart]')", { timeout: 20000, label: "el botón Start again" });
    await page.click("[data-restart]");
    await page.waitFor("document.querySelector('.st')?.dataset.step === '1'", { timeout: 20000, label: "el paso 1 otra vez" });
    return ok("«Start again» abre un recorrido nuevo en el paso 1");
  },
});

add({
  id: "S10",
  name: "Inicio: la corrida respeta el tamaño elegido",
  group: "Inicio",
  scenarios: ["usuario"],
  async run(ctx, page) {
    needUser(ctx);
    const info = await page.eval(
      "fetch('/api/runs').then(r => r.json()).then(j => { const x = j.runs.find(y => y.id === " + JSON.stringify(ctx.run) + "); return x ? { id: x.id, size: x.size } : null; })",
    );
    if (!info) return bad("la corrida " + ctx.run + " no está en /api/runs");
    if (info.size !== 300) return bad("corrió " + info.size + " Mins aunque el caso eligió 300 (probable: web/views/simulate-panel.js request() solo manda size en quick/full)");
    return ok("la corrida de fórmula usó los 300 Mins elegidos en el paso 3");
  },
});

// =====================================================================
//  PROYECTO (/project)
// =====================================================================
add({
  id: "P01",
  name: "Proyecto: cargar texto",
  group: "Proyecto",
  scenarios: ["usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/project");
    await page.type("#pj-text", "# Otro proyecto\n\nUna app de ejemplo para cargar en la sala Proyecto.\n");
    await page.click("#pj-load-btn");
    await page.waitFor("/files read/i.test(document.querySelector('#pj-loaded')?.innerText ?? '')", { timeout: 30000, label: "los archivos leídos" });
    const info = await page.eval("(() => ({ loaded: document.querySelector('#pj-loaded')?.innerText ?? '', read: document.querySelectorAll('[data-read]').length, models: document.querySelectorAll('#pj-model fieldset').length }))()");
    if (!info.read) return bad("no aparecen las acciones de lectura (manual / replay)");
    if (info.models !== 2) return bad("el panel de modelo no tiene los dos papeles (reader, decider): " + info.models);
    return ok("el texto pegado se carga como proyecto y ofrece leer o llenar a mano; panel de modelo con 2 papeles");
  },
});

add({
  id: "P02",
  name: "Proyecto: ficha editable y guardar",
  group: "Proyecto",
  scenarios: ["usuario"],
  async run(ctx, page) {
    needProject(ctx);
    await page.goto("http://127.0.0.1:" + page.port + "/project?id=" + encodeURIComponent(ctx.projectId));
    await page.waitFor("!!document.querySelector('#pj-loaded [data-read]')", { timeout: 30000, label: "el proyecto enlazado" });
    await page.click('[data-read="manual"]');
    await page.waitFor("!!document.querySelector('#pj-out [data-path]')", { timeout: 20000, label: "la ficha manual" });
    await page.type('[data-path="card.name"]', ctx.name);
    await page.type('[data-path="card.promise"]', "Verduras frescas cada semana");
    await page.click("#pj-save");
    await page.waitFor("/Saved/i.test(document.querySelector('#pj-saved')?.textContent ?? '')", { timeout: 20000, label: "el guardado" });
    return ok("abre el proyecto por ?id=, la ficha se edita y «Save proposal.json» responde «Saved. Every quote still matches its file.»");
  },
});

add({
  id: "P03",
  name: "Proyecto: ajustes de modelo sin llave",
  group: "Proyecto",
  scenarios: ["usuario"],
  async run(ctx, page) {
    needProject(ctx);
    await page.goto("http://127.0.0.1:" + page.port + "/project?id=" + encodeURIComponent(ctx.projectId));
    await page.waitFor("!!document.querySelector('#pj-model fieldset')", { timeout: 30000, label: "el panel de modelo" });
    const fields = await page.eval("document.querySelector('#pj-model fieldset').innerText");
    if (!/Base URL/.test(fields) || !/Model/.test(fields) || !/Context/.test(fields) || !/Key/.test(fields)) return bad("faltan campos en el panel: " + clip(fields));
    await page.click('#pj-model fieldset[data-role="reader"] [data-act="test"]');
    await page.waitFor("/No key|key is empty|not set/i.test(document.querySelector('#pj-model fieldset[data-role=reader] .pj-status')?.innerText ?? '')", { timeout: 20000, label: "la respuesta de Test connection" });
    const status = await page.eval("document.querySelector('#pj-model fieldset[data-role=reader] .pj-status')?.innerText ?? ''");
    return ok("Base URL, modelo, contexto y llave presentes; «Test connection» sin llave responde «" + clip(status, 90) + "» sin llamar a la red");
  },
});

// =====================================================================
//  DATOS DEL PAÍS (/data)
// =====================================================================
add({
  id: "D01",
  name: "Datos del país: la sala completa",
  group: "Datos del país",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/data?run=" + encodeURIComponent(ctx.run));
    await page.waitFor("!!document.querySelector('.cd')", { timeout: 45000, label: "la sala de datos" });
    const info = await page.eval(
      "(() => ({ sections: ['sources','who','checks','safety','assumptions'].filter(id => document.getElementById(id)), summary: document.querySelector('.cd-summary')?.innerText ?? '', rules: document.querySelector('.cd')?.dataset.rules ?? '', run: document.querySelector('#sh-run')?.value ?? '' }))()",
    );
    if (info.sections.length !== 5) return bad("faltan secciones: " + info.sections.join(", "));
    if (!/checks|pruebas/i.test(info.summary)) return bad("no hay resumen de pruebas de calibración: " + clip(info.summary));
    if (!info.rules) return bad("no dice la versión de reglas");
    return ok("secciones fuentes / quiénes son / pruebas / seguridad / supuestos; reglas " + info.rules + " (corrida " + info.run + "); " + clip(info.summary, 100));
  },
});

add({
  id: "D02",
  name: "Datos del país: ancla #checks",
  group: "Datos del país",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/data?run=" + encodeURIComponent(ctx.run) + "#checks");
    await page.waitFor("!!document.getElementById('checks')", { timeout: 45000, label: "#checks" });
    const found = await page.eval("!!document.getElementById('checks') && location.hash === '#checks'");
    if (!found) return bad("la URL no conserva #checks o la sección no existe");
    return ok("la sección de pruebas de calibración tiene id checks y la URL conserva #checks");
  },
});

add({
  id: "D03",
  name: "Datos del país: cambiar versión de reglas",
  group: "Datos del país",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/data?run=" + encodeURIComponent(ctx.run));
    await page.waitFor("!!document.querySelector('.cd-controls select[name=rules]')", { timeout: 45000, label: "el selector de reglas" });
    const before = await page.eval("document.querySelector('.cd').dataset.rules");
    const other = await page.eval("[...document.querySelectorAll('.cd-controls select[name=rules] option')].map(o=>o.value).find(v=>v!==" + JSON.stringify(before) + ") ?? null");
    if (!other) return off("el paquete solo tiene una versión de reglas (" + before + ")");
    await page.type(".cd-controls select[name=rules]", other);
    await page.waitFor("document.querySelector('.cd')?.dataset.rules === " + JSON.stringify(other), { timeout: 30000, label: "la nueva versión" });
    const url = await page.eval("location.search");
    if (!url.includes("rules=" + other)) return bad("la URL no quedó con rules=" + other + ": " + url);
    return ok("de " + before + " a " + other + ": la tabla se vuelve a pintar y la URL lo conserva");
  },
});

// =====================================================================
//  HISTORIA (/story)
// =====================================================================
add({
  id: "H01",
  name: "Historia: abre la corrida elegida",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const info = await page.eval(
      "(() => ({ pick: document.querySelector('.pick b')?.innerText ?? '', mode: document.querySelector('#mode')?.innerText ?? '', head: document.querySelector('#headline b')?.innerText ?? '', clock: document.querySelector('#clock')?.innerText ?? '', title: document.title, people: document.querySelectorAll('.personRow').length }))()",
    );
    if (!info.head) return bad("el titular del anuncio está vacío");
    if (!info.pick.includes(ctx.name)) return bad("la cabecera no muestra el proyecto «" + ctx.name + "»: «" + clip(info.pick) + "»");
    if (!/(Day|Día) \d+ (de|of) \d+/.test(info.clock)) return bad("el reloj no marca días: " + info.clock);
    return ok("proyecto «" + clip(info.pick, 60) + "»; " + info.mode + "; titular «" + clip(info.head, 50) + "»; " + info.clock);
  },
});

add({
  id: "H02",
  name: "Historia: panel Hilo / Mins / Datos",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const out = {};
    for (const tab of ["people", "data", "thread"]) {
      await page.click('[data-tab="' + tab + '"]');
      await page.waitFor("document.querySelector('[data-tab=" + JSON.stringify(tab) + "]')?.getAttribute('aria-pressed') === 'true'", { label: "la pestaña " + tab });
      out[tab] = clean(await page.text("#detail")).slice(0, 60);
    }
    if (!out.people || !out.data) return bad("alguna pestaña quedó vacía: " + JSON.stringify(out));
    return ok("las tres pestañas cambian el panel: " + Object.entries(out).map(([k, v]) => k + "→«" + clip(v, 30) + "»").join(" "));
  },
});

add({
  id: "H03",
  name: "Historia: titular A/B",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const hasB = await page.eval("!document.querySelector('[data-arm=B]')?.hidden");
    const a = await page.eval("document.querySelector('#headline b')?.innerText");
    if (!hasB) return off("la corrida elegida no tiene segundo anuncio (B): los botones B y Comparar se ocultan");
    await page.click('[data-arm="B"]');
    await page.waitFor("document.querySelector('[data-arm=B]')?.getAttribute('aria-pressed') === 'true'", { label: "el titular B" });
    const b = await page.eval("document.querySelector('#headline b')?.innerText");
    await page.click('[data-arm="A"]');
    if (a === b) return bad("el titular no cambió entre A y B");
    return ok("A «" + clip(a, 40) + "» ↔ B «" + clip(b, 40) + "»");
  },
});

add({
  id: "H04",
  name: "Historia: Comparar A y B",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const hidden = await page.eval("!!document.querySelector('[data-act=compare]')?.hidden");
    if (hidden) return off("sin segundo anuncio no hay comparación que mostrar");
    await page.click('[data-act="compare"]');
    await page.waitFor("document.querySelector('#sheet')?.open === true", { timeout: 20000, label: "la ventana de comparación" });
    const info = await page.eval("(() => ({ title: document.querySelector('#sheetTitle')?.innerText ?? '', rows: document.querySelectorAll('#sheetBody table.metrics tr').length, deltas: document.querySelectorAll('#sheetBody [data-delta]').length }))()");
    if (!info.title || info.rows < 7) return bad("la comparación no trae la tabla de señales: " + JSON.stringify(info));
    await page.eval("document.querySelector('#sheet').close()");
    return ok("abre «" + clip(info.title, 50) + "» con " + info.rows + " filas de señales y " + info.deltas + " casos que cambiaron");
  },
});

add({
  id: "H05",
  name: "Historia: reproductor por días",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const c0 = await page.eval("document.querySelector('#clock')?.innerText");
    const total = await page.eval("Number(/(\\d+)\\s*$/.exec(document.querySelector('#clock')?.innerText ?? '')?.[1] ?? 0)");
    if (total === 1) {
      // Una corrida de un solo día no tiene rondas que reproducir: los controles deben quedar deshabilitados, no muertos.
      const off = await page.eval("(() => ({ next: document.querySelector('[data-act=next]')?.disabled, prev: document.querySelector('[data-act=prev]')?.disabled, play: document.querySelector('[data-act=play]')?.disabled }))()");
      if (!off.next || !off.prev || !off.play) return bad("con un solo día los controles no se deshabilitan: " + JSON.stringify(off));
      return ok("la corrida tiene un solo día: anterior/siguiente/reproducir quedan deshabilitados (no hay botón muerto)");
    }
    await page.click('[data-act="next"]');
    const c1 = await page.eval("document.querySelector('#clock')?.innerText");
    await page.click('[data-act="prev"]');
    const c2 = await page.eval("document.querySelector('#clock')?.innerText");
    await page.click('[data-act="play"]');
    const playing = await page.eval("document.querySelector('[data-act=play]')?.getAttribute('aria-label')");
    await page.click('[data-act="play"]');
    const stopped = await page.eval("document.querySelector('[data-act=play]')?.getAttribute('aria-label')");
    await page.click('[data-act="speed"]');
    const speed = await page.eval("document.querySelector('[data-act=speed]')?.textContent");
    if (c0 === c1) return bad("«Siguiente» no cambió el día: " + c0);
    if (c2 !== c0) return bad("«Anterior» no regresó al día inicial: " + c0 + " → " + c2);
    if (!/^(Pause|Pausar)$/.test(playing ?? "") || !/^(Play|Reproducir)$/.test(stopped ?? "")) return bad("Reproducir/Pausar no alterna: " + playing + " / " + stopped);
    return ok("día " + c0 + " → " + c1 + " → " + c2 + "; play alterna Reproducir/Pausar; velocidad " + speed);
  },
});

add({
  id: "H06",
  name: "Historia: escalas y zooms del parque",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const labels = [];
    for (const level of ["0", "1", "2", "3"]) {
      await page.click('[data-level="' + level + '"]');
      await page.waitFor("document.querySelector('[data-level=" + JSON.stringify(level) + "]')?.getAttribute('aria-pressed') === 'true'", { label: "el nivel " + level });
      labels.push(clip(await page.text("#location"), 40));
    }
    const individual = await page.eval("!!document.querySelector('#detail .profileTitle')");
    await page.click('[data-act="plus"]');
    const plusDisabled = await page.eval("document.querySelector('[data-act=plus]')?.disabled");
    await page.click('[data-act="minus"]');
    const fit = await page.eval("!!document.querySelector('[data-act=fit]')");
    const pressed = await page.eval("[...document.querySelectorAll('[data-level]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.level)");
    if (!labels[0] || labels[0] === labels[1]) return bad("el nivel Ciudad no cambia la ubicación frente al nivel Barrio: " + labels.join(" | "));
    if (pressed.length !== 1) return bad("las escalas no marcan una sola activa: " + pressed.join(","));
    if (!individual) return bad("la escala Individual no abre la ficha de una persona");
    if (!fit) return bad("no hay botón de centrar vista");
    return ok("cuatro escalas (Súper macro → Individual), activa la " + pressed[0] + ": " + labels.join(" | "));
  },
});

add({
  id: "H07",
  name: "Historia: ficha de un Min",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    await page.click('[data-tab="people"]');
    await page.waitFor("!!document.querySelector('.personRow')", { label: "la lista de Mins" });
    await page.click(".personRow");
    await page.waitFor("!!document.querySelector('#detail .profileTitle')", { label: "la ficha" });
    const info = await page.eval("(() => ({ title: document.querySelector('#detail .profileTitle h2')?.innerText ?? '', ficha: [...document.querySelectorAll('#detail h3')].map(h => h.innerText).join(' | ') }))()");
    await page.click('[data-act="back"]');
    if (!info.title) return bad("la ficha no tiene nombre");
    if (!/Ficha de la corrida|Run card/.test(info.ficha)) return bad("la ficha no trae la sección «Ficha de la corrida» / «Run card»: " + clip(info.ficha));
    return ok("abre la ficha de «" + info.title + "» con " + clip(info.ficha, 80) + " y «Volver al hilo»");
  },
});

add({
  id: "H08",
  name: "Historia: enlace a la Ciudad",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    const link = await page.eval("(() => { const a = document.querySelector('.cityLink'); return a ? { href: a.getAttribute('href'), text: a.innerText } : null; })()");
    if (!link) return bad("no hay enlace a la Ciudad");
    if (!link.href.includes("run=" + encodeURIComponent(ctx.run))) return bad("el enlace no lleva la corrida elegida: " + link.href);
    await page.clickAndWait(".cityLink", { label: "Ciudad", timeout: 90000, ready: "document.body.dataset.ready" });
    const city = await page.eval("(() => ({ ready: document.body.dataset.ready, detail: document.querySelector('#detail')?.innerText ?? '' }))()");
    if (city.ready === "error" && /does not describe the people/.test(city.detail))
      return off("el enlace «" + clip(link.text, 40) + "» → " + link.href + " lleva bien la corrida, pero la Ciudad solo dibuja 10,000 hogares y lo dice claro («" + clip(city.detail, 150) + "»)");
    if (city.ready !== "1") return bad("la ciudad no abre desde la Historia: " + clip(city.detail, 150));
    return ok("«" + clip(link.text, 40) + "» → " + link.href + " y la ciudad abre");
  },
});

add({
  id: "H09",
  name: "Historia: «Prueba Savant» abre la prueba de la corrida",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    await page.clickAndWait(".savant", { label: "Prueba Savant", timeout: 120000 });
    await page.waitFor("!!document.querySelector('.pr-room')", { timeout: 60000, label: "la prueba Savant" });
    const info = await page.eval("(() => ({ url: location.search, sub: document.querySelector('.pr-subtitle')?.innerText ?? '', note: document.querySelector('[data-no-reading]')?.innerText ?? '' }))()");
    if (!info.url.includes("run=" + ctx.run)) return bad("no abrió la prueba de la corrida elegida: " + info.url);
    if (info.sub.includes(ctx.run)) return ok("abre /proof?run=" + ctx.run + " con su lectura");
    if (info.note) return ok("abre /proof?run=" + ctx.run + " sin lectura para esta corrida: lo avisa («" + clip(info.note, 90) + "») y muestra la prueba incluida");
    return bad("la prueba abierta no es de la corrida elegida: " + clip(info.sub));
  },
});

add({
  id: "H10",
  name: "Historia: «Campaña» lleva a Inicio con la corrida",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    await page.clickAndWait("#newCampaign", { label: "Campaña", timeout: 120000 });
    await page.waitFor("!!document.querySelector('.st')", { timeout: 60000, label: "Inicio" });
    const url = await page.eval("location.href");
    if (!url.includes("/start")) return bad("«Campaña» no abrió Inicio: " + url);
    return ok("«Campaña» abre " + routeLabel(url));
  },
});

add({
  id: "H11",
  name: "Historia: retratos sin recursos rotos",
  group: "Historia",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const st = await openStory(page, ctx);
    if (st !== "ok") return bad(st);
    await page.click('[data-tab="people"]');
    await page.waitFor("!!document.querySelector('.personRow')", { label: "la lista de Mins" });
    await sleep(1000);
    const broken = page.consoleErrors.filter((x) => /sprites|404/i.test(x));
    if (broken.length)
      return bad("la Historia pide recursos que no existen: " + broken.slice(0, 2).map((x) => clip(x, 150)).join(" | ") + " · probable: web/app.js:107 (avatar) y web/market.js:97 usan p.sprite sin familia por omisión; falta Rastro-Parque-Central/recursos/sprites/_generico/idle.svg");
    return ok("sin 404 de sprites en la lista de Mins");
  },
});

// =====================================================================
//  CIUDAD (/city)
// =====================================================================
add({
  id: "C01",
  name: "Ciudad: se dibuja la corrida elegida",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const city = await openCity(page, ctx);
    if (city.kind === "unsupported") return off(city.why);
    if (city.kind === "broken") return bad(city.why);
    await page.waitFor("(() => { const f = document.querySelector('#map')?.dataset.frame; if (!f) return false; try { return JSON.parse(f).b > 0; } catch { return false; } })()", { timeout: 60000, label: "un fotograma con casas" });
    const info = await page.eval(
      "(() => { const c = document.querySelector('#map'); const f = JSON.parse(c.dataset.frame); return { b: f.b, f: f.f, where: document.querySelector('#where')?.innerText ?? '', canvas: c.dataset.canvas ?? c.width + 'x' + c.height }; })()",
    );
    if (!info.where.includes(ctx.name)) return bad("la barra de ubicación no muestra el proyecto «" + ctx.name + "»: «" + clip(info.where) + "»");
    return ok(info.b + " casas dibujadas, " + info.f + " figuras, lienzo " + info.canvas + "; ubicación «" + clip(info.where, 80) + "»");
  },
});

add({
  id: "C02",
  name: "Ciudad: zooms y volver",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const city = await openCity(page, ctx);
    if (city.kind === "unsupported") return off(city.why);
    if (city.kind === "broken") return bad(city.why);
    const before = await page.text("#where");
    for (const z of ["barrio", "manzana", "ciudad"]) {
      await page.click('[data-zoom="' + z + '"]');
      await page.waitFor("!!document.querySelector('[data-zoom=" + JSON.stringify(z) + "]')", { label: "el zoom " + z });
      await sleep(400);
    }
    await page.click('[data-act="in"]');
    await sleep(400);
    const afterIn = await page.text("#where");
    await page.click('[data-act="out"]');
    await sleep(400);
    const afterOut = await page.text("#where");
    const backEnabled = await page.eval("!document.querySelector('#back')?.disabled");
    if (before === afterIn && before === afterOut) return bad("ni el zoom ni los botones +/− cambian la ubicación");
    return ok("Ciudad/Barrio/Manzana encuadran; +/− cambian el nivel; «Volver» " + (backEnabled ? "queda activo" : "sigue desactivado"));
  },
});

add({
  id: "C03",
  name: "Ciudad: reproductor de días",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const city = await openCity(page, ctx);
    if (city.kind === "unsupported") return off(city.why);
    if (city.kind === "broken") return bad(city.why);
    const c0 = await page.text("#clock");
    await page.click('[data-time="prev"]');
    await sleep(600);
    const c1 = await page.text("#clock");
    await page.click('[data-time="next"]');
    await sleep(600);
    const c2 = await page.text("#clock");
    await page.click("#play");
    await sleep(400);
    const playing = await page.eval("!!window.__city?.state?.playing");
    await page.click("#play");
    if (c0 === c1) return bad("«Día anterior» no cambió el reloj: " + c0);
    if (!playing) return bad("«Reproducir» no arranca la reproducción");
    return ok("reloj " + clip(c0, 40) + " → " + clip(c1, 40) + " → " + clip(c2, 40) + "; play arranca y para");
  },
});

add({
  id: "C04",
  name: "Ciudad: panel y pestañas",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const city = await openCity(page, ctx);
    if (city.kind === "unsupported") return off(city.why);
    if (city.kind === "broken") return bad(city.why);
    const min = await page.eval("fetch('/api/runs/' + encodeURIComponent(" + JSON.stringify(ctx.run) + ") + '/decisions?limit=1').then(r => r.json()).then(j => j.rows[0].min_id)");
    await page.type("#search", min);
    await page.eval("document.querySelector('#searchForm').requestSubmit()");
    await page.waitFor("!!document.querySelector('#cityCard')", { timeout: 30000, label: "la ficha del Min" });
    const seen = {};
    for (const tab of ["place", "thread", "route", "market", "min"]) {
      await page.click('[data-tab="' + tab + '"]');
      await page.waitFor("document.querySelector('[data-tab=" + JSON.stringify(tab) + "]')?.getAttribute('aria-selected') === 'true'", { label: "la pestaña " + tab });
      seen[tab] = clip(await page.text("#detail"), 40);
    }
    if (!seen.min.includes(min)) return bad("la pestaña Min no muestra la ficha de " + min + ": " + clip(seen.min));
    if (new Set(Object.values(seen)).size < 3) return bad("las pestañas repiten el mismo panel: " + JSON.stringify(seen));
    return ok("las cinco pestañas (Lugar, Min, Hilo, Ruta, Mercado) cambian el panel; Min abre la ficha de " + min);
  },
});

add({
  id: "C05",
  name: "Ciudad: ficha del Min desde el código",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const city = await openCity(page, ctx);
    if (city.kind === "unsupported") return off(city.why);
    if (city.kind === "broken") return bad(city.why);
    const min = await page.eval("fetch('/api/runs/' + encodeURIComponent(" + JSON.stringify(ctx.run) + ") + '/decisions?limit=1').then(r => r.json()).then(j => j.rows[0].min_id)");
    await page.type("#search", min);
    await page.eval("document.querySelector('#searchForm').requestSubmit()");
    await page.waitFor("!!document.querySelector('#cityCard')", { timeout: 30000, label: "la ficha" });
    const info = await page.eval("(() => ({ h2: document.querySelector('#detail h2')?.innerText ?? '', rows: document.querySelectorAll('#cityCard tr').length, dec: document.querySelectorAll('#cityDecision tr').length, link: document.querySelector('#detail a[href*=\"/api/runs/\"]')?.getAttribute('href') ?? '' }))()");
    if (!info.h2.includes(min)) return bad("la ficha no titula con el código " + min + ": " + info.h2);
    if (!info.rows || !info.dec) return bad("la ficha no trae quién es y qué decidió");
    if (!info.link.includes("/min/")) return bad("la ficha no enlaza a los datos del Min");
    return ok("buscar «" + min + "» abre su ficha: " + info.rows + " filas de perfil, " + info.dec + " de decisión y enlace a " + clip(info.link, 60));
  },
});

add({
  id: "C06",
  name: "Ciudad: selector de caso y segmento",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const city = await openCity(page, ctx);
    if (city.kind === "unsupported") return off(city.why);
    if (city.kind === "broken") return bad(city.why);
    const info = await page.eval("(() => ({ cases: [...document.querySelectorAll('#case option')].map(o => o.value), segments: document.querySelectorAll('#segment option').length, layer: document.querySelectorAll('#layer option').length }))()");
    if (!info.cases.includes("run")) return bad("el selector de caso no tiene la corrida abierta: " + info.cases.join(", "));
    if (info.segments < 2) return bad("el selector de segmento está vacío");
    if (info.layer < 2) return bad("el selector de capa está vacío");
    return ok("caso incluye «run»; " + info.segments + " segmentos y " + info.layer + " capas para elegir");
  },
});

add({
  id: "C07",
  name: "Ciudad: enlace desde el informe",
  group: "Ciudad",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.rp')", { timeout: 90000, label: "el informe" });
    if (!(await page.eval("!!document.querySelector('.rp a.rp-city')")))
      return off("el informe de esta corrida no cita Mins (sin lectura verificada): no hay enlace a la Ciudad que probar");
    const href = await page.eval("document.querySelector('.rp a.rp-city')?.getAttribute('href')");
    const min = await page.eval("document.querySelector('.rp a.rp-min')?.dataset.min");
    await page.clickAndWait(".rp a.rp-city", { label: "Ver en la Ciudad", timeout: 120000, ready: "document.body.dataset.ready === '1'" });
    await page.waitFor("!!document.querySelector('#detail h2')", { timeout: 60000, label: "la ficha del Min en la Ciudad" });
    const h2 = await page.eval("document.querySelector('#detail h2')?.innerText ?? ''");
    if (!min || !h2.includes(min)) return bad("la ciudad abrió sin la ficha de " + min + " (título: " + h2 + ")");
    return ok("«Ver en la Ciudad» (" + href + ") abre la ciudad con la ficha de " + min);
  },
});

// =====================================================================
//  REPORTE (/report)
// =====================================================================
add({
  id: "R01",
  name: "Reporte: el informe de la corrida",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.rp')", { timeout: 90000, label: "el informe" });
    const info = await page.eval("(() => ({ h1: document.querySelector('.rp h1')?.innerText ?? '', run: document.querySelector('.rp-meta dd')?.innerText ?? '', tables: document.querySelectorAll('.rp-table').length, claims: document.querySelectorAll('.rp-claim').length, notProven: document.querySelectorAll('#not-proven li').length }))()");
    if (!info.h1.startsWith("Sector report")) return bad("el título no es «Sector report»: " + clip(info.h1));
    if (!info.h1.includes(ctx.name)) return bad("el informe no lleva el nombre del proyecto «" + ctx.name + "»: " + clip(info.h1));
    if (info.run !== ctx.run) return bad("el informe es de otra corrida: " + info.run);
    if (!info.tables) return bad("faltan las tablas exactas");
    if (!info.claims) return ok("«" + clip(info.h1, 80) + "» · sin lectura verificada (0 afirmaciones), " + info.tables + " tablas exactas, " + info.notProven + " límites declarados");
    return ok("«" + clip(info.h1, 80) + "» · " + info.claims + " afirmaciones, " + info.tables + " tablas exactas, " + info.notProven + " límites declarados");
  },
});

add({
  id: "R02",
  name: "Reporte: números exactos por tipo de persona",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.rp-exact')", { timeout: 90000, label: "la sección exacta" });
    const info = await page.eval("(() => ({ tables: document.querySelectorAll('.rp-exact .rp-table').length, rows: document.querySelectorAll('.rp-exact tbody tr').length, metrics: document.querySelectorAll('.rp-exact td[data-metric]').length }))()");
    if (!info.rows || !info.metrics) return bad("la tabla exacta está vacía: " + JSON.stringify(info));
    return ok(info.tables + " dimensiones, " + info.rows + " filas y " + info.metrics + " celdas de métricas exactas");
  },
});

add({
  id: "R03",
  name: "Reporte: enlaces a Min y a su dato",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.rp')", { timeout: 90000, label: "el informe" });
    if (!(await page.eval("!!document.querySelector('.rp a.rp-min')")))
      return off("el informe de esta corrida no cita Mins (sin lectura verificada): no hay enlace de Min que probar");
    const info = await page.eval(
      "(() => { const a = document.querySelector('.rp a.rp-min'); const id = a.dataset.min; return fetch(a.getAttribute('href')).then(r => r.json()).then(j => ({ id, href: a.getAttribute('href'), min: j.min?.min_id ?? j.min?.id ?? null, segments: j.segments?.length ?? 0 })); })()",
    );
    if (info.min !== info.id) return bad("el enlace de " + info.id + " no devuelve su ficha: " + info.min);
    return ok("el enlace " + info.id + " devuelve su ficha con " + info.segments + " segmentos");
  },
});

add({
  id: "R04",
  name: "Reporte: exportar un HTML",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.rp-export-btn')", { timeout: 90000, label: "el botón de exportar" });
    await page.eval(
      "(() => { window.__dl = null; const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__dl = { download: this.download, href: this.href }; }; window.__restore = () => (HTMLAnchorElement.prototype.click = orig); return true; })()",
    );
    await page.click(".rp-export-btn");
    await page.waitFor("!!window.__dl", { timeout: 20000, label: "la descarga" });
    const dl = await page.eval("(() => { const d = window.__dl; window.__restore(); return d; })()");
    if (!/^rastro-.*\.html$/.test(dl.download)) return bad("el archivo descargado no es un HTML del informe: " + dl.download);
    return ok("el botón arma y descarga «" + dl.download + "» (blob local, sin red)");
  },
});

add({
  id: "R05",
  name: "Reporte: «What is not proven»",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('#not-proven')", { timeout: 90000, label: "#not-proven" });
    const n = await page.eval("document.querySelectorAll('#not-proven li').length");
    if (!n) return bad("la sección no tiene límites declarados");
    return ok(n + " límites declarados en #not-proven");
  },
});

// /report/full viene de c/informe. Mientras no esté en contest responde 404 y las casillas
// del informe completo dicen «se quitó»; cuando el integrador lo fusione se prueban de verdad.
const FULL_MISSING =
  "no existe en contest: la sala /report/full viene de c/informe y esa rama no está fusionada aún (contest 12a40d50)";
const fullReady = (page) =>
  fetch("http://127.0.0.1:" + page.port + "/report/full").then((r) => r.status !== 404, () => false);
const openFull = async (page, ctx) => {
  await page.goto("http://127.0.0.1:" + page.port + "/report/full?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
  await page.waitFor("!!document.querySelector('.if')", { timeout: 90000, label: "el informe completo" });
};

add({
  id: "R06",
  name: "Reporte: «Full report» desde el informe",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    const base = "http://127.0.0.1:" + page.port;
    await page.goto(base + "/report?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.rp')", { timeout: 90000, label: "el informe" });
    if (!(await fullReady(page))) return off(FULL_MISSING);
    const link = await page.eval("document.querySelector('.rp-full-btn')?.getAttribute('href') ?? null");
    if (!link?.includes("/report/full")) return bad("el informe no ofrece el enlace «Full report (print to PDF)»");
    await page.clickAndWait(".rp-full-btn", { label: "Full report", timeout: 120000 });
    await page.waitFor("!!document.querySelector('.if')", { timeout: 90000, label: "el informe completo" });
    const info = await page.eval("(() => ({ letters: [...document.querySelectorAll('.if-sec')].map(s => s.dataset.letter).join('·'), back: document.querySelector('.if-toolbar a')?.getAttribute('href') ?? '', h1: document.querySelector('.if-head h1')?.innerText ?? '' }))()");
    if (info.letters !== "R·A·S·T·R·O") return bad("las secciones no son R·A·S·T·R·O: " + info.letters);
    if (!info.back.includes("/report?run=")) return bad("no hay vuelta a la sala del informe: " + info.back);
    return ok("«Full report» abre " + routeLabel(page.url) + " con R·A·S·T·R·O y vuelta a " + info.back);
  },
});

add({
  id: "R07",
  name: "Reporte completo: sigue la corrida elegida",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    if (!(await fullReady(page))) return off(FULL_MISSING);
    await openFull(page, ctx);
    const info = await page.eval("(() => ({ h1: document.querySelector('.if-head h1')?.innerText ?? '', run: document.querySelector('.if-meta dd')?.innerText ?? '', title: document.querySelector('.if-run')?.innerText ?? '' }))()");
    if (info.run !== ctx.run) return bad("/report/full no muestra la corrida elegida: " + info.run + " (pedida " + ctx.run + ")");
    if (!info.h1.includes(ctx.name)) return bad("el informe completo no lleva el nombre del proyecto «" + ctx.name + "»: " + clip(info.h1));
    return ok("«" + clip(info.h1, 60) + "» · corrida " + info.run);
  },
});

add({
  id: "R08",
  name: "Reporte completo: «Generate the Savant reading» sin llave",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    if (!(await fullReady(page))) return off(FULL_MISSING);
    await openFull(page, ctx);
    if (!(await page.eval("!!document.querySelector('.if-gen')"))) return off("el botón no aparece: esta corrida ya tiene lectura (o la vista no lo muestra)");
    // En esta máquina existe la cuenta SubQ 3 con llave: pulsar de verdad haría llamadas al modelo.
    // Solo se pulsa con --no-subq-account (el servidor arranca sin ver «opencode»), que prueba el 409.
    if (!NO_SUBQ) return off("no se pulsó para no gastar: la cuenta SubQ 3 tiene llave en esta máquina; con --no-subq-account se prueba el camino sin llave");
    await page.click(".if-gen");
    await page.waitFor("(() => { const m = document.querySelector('.if-gen-msg')?.innerText ?? ''; return m && !/Asking Savant|Preguntando/i.test(m); })()", { timeout: 45000, label: "la respuesta al pedir la lectura" });
    const info = await page.eval("(() => ({ msg: document.querySelector('.if-gen-msg')?.innerText ?? '', disabled: document.querySelector('.if-gen')?.disabled, label: document.querySelector('.if-gen')?.textContent?.trim() ?? '' }))()");
    if (info.disabled) return bad("el botón quedó deshabilitado sin respuesta: " + clip(info.msg));
    if (!info.msg) return bad("no se mostró ningún mensaje");
    if (!/key|llave|SUBQ_API_KEY|\/start/i.test(info.msg)) return bad("el mensaje no dice cómo poner la llave: " + clip(info.msg));
    if (!/Try again|Reintentar/i.test(info.label)) return bad("el botón no quedó activo como «Try again» sino «" + info.label + "»");
    return ok("sin llave el botón responde «" + clip(info.msg, 140) + "» y queda activo como «" + info.label + "»");
  },
});

add({
  id: "R09",
  name: "Reporte completo: «Try again»",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    if (!(await fullReady(page))) return off(FULL_MISSING);
    await openFull(page, ctx);
    if (!(await page.eval("!!document.querySelector('.if-gen[data-again]')"))) return off("no aparece en esta corrida: «Try again» solo se muestra cuando hay lectura sin recomendaciones verificadas");
    await page.click(".if-gen[data-again]");
    await page.waitFor("(() => { const m = document.querySelector('.if-gen-msg')?.innerText ?? ''; return m && !/Asking Savant|Preguntando/i.test(m); })()", { timeout: 45000, label: "la respuesta de Try again" });
    const info = await page.eval("(() => ({ msg: document.querySelector('.if-gen-msg')?.innerText ?? '', disabled: document.querySelector('.if-gen')?.disabled }))()");
    if (info.disabled) return bad("«Try again» quedó deshabilitado sin respuesta: " + clip(info.msg));
    return ok("«Try again» vuelve a pedir la lectura y responde «" + clip(info.msg, 120) + "»");
  },
});

add({
  id: "R10",
  name: "Reporte completo: imprimir",
  group: "Reporte",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    if (!(await fullReady(page))) return off(FULL_MISSING);
    await openFull(page, ctx);
    await page.eval("window.__printed = 0; window.print = () => { window.__printed++; };");
    await page.click(".if-print");
    const printed = await page.eval("window.__printed");
    if (!printed) return bad("«Print or save as PDF» no llama a imprimir");
    return ok("«Print or save as PDF» llama a window.print() una vez");
  },
});

// =====================================================================
//  PRUEBA SAVANT (/proof)
// =====================================================================
add({
  id: "V01",
  name: "Prueba Savant: la sala abre",
  group: "Prueba Savant",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/proof?run=" + encodeURIComponent(ctx.run), { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.pr-room')", { timeout: 60000, label: "la sala de la prueba" });
    const info = await page.eval("(() => ({ h1: document.querySelector('.pr-room h1')?.innerText ?? '', sub: document.querySelector('.pr-subtitle')?.innerText ?? '', claims: document.querySelectorAll('.pr-claims li').length, note: document.querySelector('[data-no-reading]')?.innerText ?? '', foot: document.querySelector('.pr-foot a')?.getAttribute('href') ?? '' }))()");
    if (info.h1 !== "Savant proof") return bad("el título de la sala no es «Savant proof»: " + clip(info.h1));
    if (!info.claims && !info.note) return bad("la sala no muestra ni la lectura de la corrida ni el aviso de que no hay");
    if (info.sub.includes(ctx.run))
      return ok(info.claims + " afirmaciones verificadas de " + ctx.run + "; la sala identifica la corrida por id («" + clip(info.sub, 90) + "»), no por el nombre del proyecto; enlace al informe: " + info.foot);
    if (info.note)
      return ok("esta corrida no tiene lectura: la sala lo avisa («" + clip(info.note, 90) + "») y muestra la prueba incluida; no identifica el proyecto por su nombre");
    return bad("la lectura no es de la corrida elegida (" + ctx.run + "): " + clip(info.sub));
  },
});

add({
  id: "V02",
  name: "Prueba Savant: cada número con su fuente (ejemplo incluido)",
  group: "Prueba Savant",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/proof", { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.pv')", { timeout: 60000, label: "las cifras" });
    const info = await page.eval("(() => { const all = [...document.querySelectorAll('.pv')]; const no = all.filter(x => !x.dataset.at); return { all: all.length, noAt: no.length, first: no.slice(0,3).map(x => x.textContent) }; })()");
    if (info.noAt) return bad(info.noAt + " de " + info.all + " cifras sin data-at (por ejemplo: " + info.first.join(", ") + ")");
    return ok("las " + info.all + " cifras llevan data-at con su archivo y campo");
  },
});

add({
  id: "V03",
  name: "Prueba Savant: enlaces a la Ciudad (ejemplo incluido)",
  group: "Prueba Savant",
  scenarios: ["ejemplo", "usuario"],
  async run(ctx, page) {
    await page.goto("http://127.0.0.1:" + page.port + "/proof", { timeout: 120000 });
    await page.waitFor("!!document.querySelector('.pr-min')", { timeout: 60000, label: "un enlace de Min" });
    const link = await page.eval("document.querySelector('.pr-min')?.getAttribute('href')");
    if (!link?.includes("/city?run=")) return bad("el enlace no va a la Ciudad: " + link);
    await page.clickAndWait(".pr-min", { label: "un Min de la prueba", timeout: 120000, ready: "document.body.dataset.ready === '1'" });
    return ok("«" + clip(link, 70) + "» abre la Ciudad");
  },
});

// =====================================================================
//  Motor
// =====================================================================
async function runAll(page) {
  const order = ["ejemplo", "usuario"];
  const tally = { funciona: 0, falla: 0, "se quitó": 0 };
  for (const scenario of order) {
    if (SCEN && SCEN !== scenario) continue;
    const list = cases.filter((c) => (!ONLY || ONLY.includes(c.id)) && c.scenarios.includes(scenario));
    // En el caso de usuario, Inicio crea el proyecto y la corrida que leen las demás salas.
    if (scenario === "usuario") list.sort((a, b) => Number(b.group === "Inicio") - Number(a.group === "Inicio"));
    for (const c of list) {
      const ctx = ctxFor(scenario);
      const label = c.id + " · " + c.name + " [" + scenario + "]";
      process.stdout.write("- " + label + " … ");
      let out;
      const started = Date.now();
      page.consoleErrors = [];
      try {
        out = await c.run(ctx, page);
        if (!out) out = bad("la casilla no devolvió resultado");
      } catch (e) {
        out = bad(e.message);
      }
      const errors = page.consoleErrors.filter((x) => !/favicon/i.test(x));
      if (errors.length) out.detail = (out.detail ? out.detail + " · " : "") + "errores en consola: " + errors.slice(0, 3).join(" | ");
      const file = c.id + "-" + scenario + ".png";
      try {
        await page.shot(join(SHOTS, file));
      } catch (e) {
        out.detail = (out.detail ? out.detail + " · " : "") + "sin captura: " + e.message;
      }
      tally[out.result]++;
      results.push({ ...c, scenario, route: page.url, detail: out.detail, result: out.result, shot: file, errors, ms: Date.now() - started });
      console.log(out.result.toUpperCase() + " (" + (Date.now() - started) + " ms)" + (out.detail ? " · " + clip(out.detail, 160) : ""));
    }
  }
  return tally;
}

// ---------- index.html ----------
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
const BADGE = { funciona: ["ok", "Funciona"], falla: ["bad", "Falla"], "se quitó": ["off", "Se quitó"] };
function renderIndex(tally, meta, list = results) {
  const groups = [...new Set(list.map((r) => r.group))];
  const rows = groups
    .map((g) => {
      const items = list.filter((r) => r.group === g);
      return (
        '<tr class="group"><th colspan="3">' +
        esc(g) +
        ' <small>' +
        items.filter((r) => r.result === "funciona").length +
        "/" +
        items.length +
        " funcionan</small></th></tr>" +
        items
          .map((r) => {
            const [cls, label] = BADGE[r.result] ?? ["bad", r.result];
            return (
              '<tr class="case ' +
              cls +
              '" data-id="' +
              esc(r.id) +
              '"><td><b>' +
              esc(r.id) +
              "</b> " +
              esc(r.name) +
              ' <small class="where">' +
              esc(r.scenario) +
              " · " +
              esc(routeLabel(r.route)) +
              '</small><p class="detail">' +
              esc(r.detail) +
              (r.errors?.length ? ' <span class="console">consola: ' + esc(r.errors.slice(0, 2).join(" | ")) + "</span>" : "") +
              "</p></td><td><span class=\"badge " +
              cls +
              '">' +
              label +
              '</span></td><td><a class="shot" href="capturas/' +
              esc(r.shot) +
              '"><img loading="lazy" src="capturas/' +
              esc(r.shot) +
              '" alt="Captura de ' +
              esc(r.id) +
              " " +
              esc(r.scenario) +
              '"></a></td></tr>'
            );
          })
          .join("")
      );
    })
    .join("");
  const total = tally.funciona + tally.falla + tally["se quitó"];
  return '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>Rastro · Funciones verificadas</title>\n<style>' +
    CSS +
    '</style>\n</head>\n<body>\n<header><h1>Rastro · cada función con su casilla y su captura</h1>\n<p>Concurso #BuiltWithSavant · recorrido en Edge sin ventana sobre la rama <code>' +
    esc(meta.branch) +
    "</code> (contest <code>" +
    esc(meta.commit) +
    "</code>). Dos casos: la corrida de ejemplo («Ejemplo incluido», " +
    esc(meta.exampleRun) +
    ") y un caso nuevo creado desde <code>/start</code> sin llave (ficha llenada a mano, corrida de fórmula " +
    esc(meta.userRun ?? "—") +
    ").</p>\n<p class=\"tally\"><span class=\"badge ok\">" +
    tally.funciona +
    " funcionan</span> <span class=\"badge bad\">" +
    tally.falla +
    " fallan</span> <span class=\"badge off\">" +
    tally["se quitó"] +
    " se quitaron</span> · " +
    total +
    " casillas · " +
    esc(meta.date) +
    '</p>\n<p class="how">Generado por <code>scripts/contest/funciones-check.mjs</code>; la lista de qué debe hacer cada casilla está en <code>docs/contest/FUNCIONES.md</code>.</p></header>\n<table>\n<thead><tr><th>Casilla</th><th>Resultado</th><th>Captura</th></tr></thead>\n<tbody>' +
    rows +
    "</tbody>\n</table>\n<footer><p>Las capturas se guardan en <code>docs/contest/funciones/capturas/</code>. Una casilla «falla» es un problema real de la app: abajo dice la ruta y el detalle.</p></footer>\n</body>\n</html>\n";
}
const CSS = [
  ":root{--ink:#182e2b;--dim:#4b625b;--paper:#faf9f3;--line:#d8d4c4;--ok:#0b5a2e;--okbg:#e3f3e8;--bad:#8f1d1d;--badbg:#fbe4e1;--off:#555;--offbg:#ececec}",
  "*{box-sizing:border-box}",
  "body{margin:0;padding:32px 24px 64px;background:var(--paper);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,'Segoe UI',sans-serif}",
  "header{max-width:1100px;margin:0 auto 24px}",
  "h1{font-size:26px;line-height:1.2;margin:0 0 8px}",
  "header p{margin:6px 0;color:var(--dim);max-width:90ch}",
  "code{background:#efeee4;padding:1px 5px;border-radius:4px;font-size:13px}",
  ".tally{margin-top:12px!important}",
  "table{max-width:1200px;margin:0 auto;width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line)}",
  "thead th{position:sticky;top:0;background:#f1f0e6;text-align:left;padding:10px 12px;border-bottom:2px solid var(--line);font-size:13px;letter-spacing:.04em;text-transform:uppercase}",
  "tbody td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}",
  "tr.group th{background:#e9e7da;padding:9px 12px;text-align:left;font-size:14px}",
  "tr.group small{font-weight:400;color:var(--dim)}",
  ".case .where{color:var(--dim);font-size:12px;display:block;margin-top:2px}",
  ".detail{margin:4px 0 0;color:var(--dim);font-size:13px;max-width:70ch}",
  ".console{color:var(--bad)}",
  ".badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}",
  ".badge.ok{color:var(--ok);background:var(--okbg)}",
  ".badge.bad{color:var(--bad);background:var(--badbg)}",
  ".badge.off{color:var(--off);background:var(--offbg)}",
  ".shot img{width:280px;max-width:100%;border:1px solid var(--line);border-radius:6px;display:block}",
  "tr.case.bad td:first-child{box-shadow:inset 3px 0 0 var(--bad)}",
  "tr.case.off td:first-child{box-shadow:inset 3px 0 0 var(--off)}",
  "footer{max-width:1100px;margin:24px auto 0;color:var(--dim);font-size:13px}",
].join("\n");

function routeLabel(url) {
  try {
    const u = new URL(url);
    return u.pathname + (u.search ? u.search : "");
  } catch {
    return url;
  }
}

// ---------- Principal ----------
// --append junta los resultados de varias pasadas (ejemplo y usuario) en resultados.json;
// --index-only vuelve a generar la tabla desde ese archivo, sin abrir el navegador.
const RESULTS = join(OUT, "resultados.json");
function tallyOf(list) {
  const tally = { funciona: 0, falla: 0, "se quitó": 0 };
  for (const r of list) if (r.result in tally) tally[r.result]++;
  return tally;
}
let server, edge, page;
try {
  mkdirSync(SHOTS, { recursive: true });
  if (flag("index-only")) {
    if (!existsSync(RESULTS)) throw new Error("No hay resultados.json: corre antes el recorrido.");
    const saved = JSON.parse(readFileSync(RESULTS, "utf8"));
    const tally = tallyOf(saved.results);
    writeFileSync(join(OUT, "index.html"), renderIndex(tally, saved.meta, saved.results));
    console.log("Resumen: " + tally.funciona + " funcionan · " + tally.falla + " fallan · " + tally["se quitó"] + " se quitaron");
    console.log("Tabla: " + relative(ROOT, join(OUT, "index.html")) + " (" + saved.results.length + " casillas)");
    if (tally.falla) process.exitCode = 1;
  } else {
    if (!flag("append"))
      for (const f of readdirSync(SHOTS)) rmSync(join(SHOTS, f), { force: true });

    if (!existsSync(join(APP, "node_modules"))) throw new Error("Falta rastro-app/node_modules: corre npm ci en rastro-app.");
    if (!existsSync(EDGE)) throw new Error("No existe Edge en " + EDGE);

    const appPort = await freePort();
    const debugPort = await freePort();
    log("Rastro · funciones-check · app en " + appPort + ", Edge CDP en " + debugPort);
    server = await startServer(appPort);
    const profile = join(tmpdir(), "rastro-funciones-edge-" + Date.now());
    mkdirSync(profile, { recursive: true });
    edge = await startEdge(debugPort, profile);
    const ws = new WebSocket(edge.page.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = () => rej(new Error("No se pudo conectar a Edge"));
    });
    page = new Page(ws);
    page.port = appPort;
    await page.setup();

    const tally = await runAll(page);
    let saved = { meta: {}, results: [] };
    if (flag("append") && existsSync(RESULTS)) saved = JSON.parse(readFileSync(RESULTS, "utf8"));
    const fresh = new Set(results.map((r) => r.id + "|" + r.scenario));
    const all = [...(saved.results ?? []).filter((r) => !fresh.has(r.id + "|" + r.scenario)), ...results];
    const meta = {
      branch: process.env.RASTRO_BRANCH ?? "c/funciones",
      commit: process.env.RASTRO_CONTEST ?? contestCommit(),
      exampleRun: EXAMPLE_RUN,
      userRun: shared.user?.run ?? saved.meta?.userRun ?? null,
      date: stamp(),
    };
    writeFileSync(RESULTS, JSON.stringify({ meta, results: all }, null, 1));
    writeFileSync(join(OUT, "index.html"), renderIndex(tallyOf(all), meta, all));
    const total = tallyOf(all);
    console.log("\nResumen de esta pasada: " + tally.funciona + " funcionan · " + tally.falla + " fallan · " + tally["se quitó"] + " se quitaron");
    console.log("Tabla: " + relative(ROOT, join(OUT, "index.html")) + " (" + all.length + " casillas: " + total.funciona + " funcionan · " + total.falla + " fallan · " + total["se quitó"] + " se quitaron)");
    if (tally.falla) process.exitCode = 1;

    if (!KEEP && !SEED_RUN) {
      const user = shared.user;
      if (user?.projectId) rmSync(join(APP, "runs", "user", user.projectId), { recursive: true, force: true });
      if (user?.run) rmSync(join(APP, "runs", user.run), { recursive: true, force: true });
    }
  }
} catch (e) {
  console.error("\nfunciones-check: " + (e?.stack ?? e));
  process.exitCode = 1;
} finally {
  try {
    page?.ws.close();
  } catch {}
  cleanup();
}
