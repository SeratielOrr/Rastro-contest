// Cliente mínimo de Chrome DevTools Protocol para las pruebas del shell y del idioma (copia de
// docs/auditoria/pruebas-ciudad/cdp.mjs, para que las pruebas de rastro-app no dependan de docs/).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

export const CHROME = process.env.CHROME_EXE ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Chrome propio por prueba: puerto 0 (Chrome elige uno libre y lo escribe en DevToolsActivePort) y un
// perfil temporal nuevo, para no chocar con otro Chrome que use el mismo puerto o el mismo perfil (si el
// perfil está en uso, Chrome le pasa la ventana al otro proceso y sale). Se cierra al terminar o con error.
const alive = new Set();
const leftovers = new Set();
const killAll = () => {
	for (const c of alive) c.close();
	for (const clean of leftovers) clean();
};
process.once("exit", killAll);
for (const sig of ["SIGINT", "SIGTERM"])
	process.once(sig, () => {
		killAll();
		process.exit(130);
	});

// port y profile se aceptan aún (tests/start.mjs los pasa); sin ellos, puerto libre y perfil nuevo.
export async function launchChrome({ port = 0, profile, width = 1440, height = 900, mobile = false, timeout = 20000 } = {}) {
	const own = !profile;
	const dir = profile ?? mkdtempSync(join(tmpdir(), "rastro-chrome-"));
	if (profile) {
		mkdirSync(profile, { recursive: true });
		rmSync(join(profile, "DevToolsActivePort"), { force: true });
	}
	const args = [
		"--headless=new",
		`--remote-debugging-port=${port}`,
		"--remote-allow-origins=*",
		`--user-data-dir=${dir}`,
		`--window-size=${width},${height}`,
		"--hide-scrollbars",
		"--run-all-compositor-stages-before-draw",
		"--no-first-run",
		"--no-default-browser-check",
		"about:blank",
	];
	const proc = spawn(CHROME, args, { stdio: "ignore", windowsHide: true });
	let exited = null;
	const chrome = {
		proc,
		port: 0,
		width,
		height,
		mobile,
		dir,
		close() {
			if (!alive.delete(chrome)) return;
			// En Windows kill() no espera: el perfil se borra cuando Chrome ya salió, o al salir de Node.
			const clean = () => {
				if (own)
					try {
						rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
					} catch {}
			};
			if (exited !== null) clean();
			else {
				proc.once("exit", clean);
				leftovers.add(clean);
			}
			try {
				proc.kill();
			} catch {}
		},
	};
	alive.add(chrome);
	proc.once("exit", (code) => {
		exited = code ?? "signal";
	});
	const file = join(dir, "DevToolsActivePort");
	const t0 = Date.now();
	try {
		while (Date.now() - t0 < timeout) {
			if (exited !== null) throw new Error(`Chrome salió al arrancar (${exited})`);
			// Con puerto fijo se espera ese puerto; con 0, el que Chrome escribió en DevToolsActivePort.
			if (port > 0 || existsSync(file)) {
				const p = port > 0 ? port : Number(readFileSync(file, "utf8").split(/\r?\n/)[0]);
				if (p > 0) {
					try {
						if ((await fetch(`http://127.0.0.1:${p}/json/version`)).ok) {
							chrome.port = p;
							return chrome;
						}
					} catch {}
				}
			}
			await sleep(100);
		}
		throw new Error(`Chrome no abrió el puerto de depuración en ${timeout} ms`);
	} catch (e) {
		chrome.close();
		throw e;
	}
}

export class Page {
	constructor(ws) {
		this.ws = ws;
		this.id = 0;
		this.pending = new Map();
		this.console = [];
		this.errors = [];
		this.netFail = [];
		ws.addEventListener("message", (m) => {
			const msg = JSON.parse(m.data);
			if (msg.id && this.pending.has(msg.id)) {
				const { ok, fail } = this.pending.get(msg.id);
				this.pending.delete(msg.id);
				msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
			} else if (msg.method === "Runtime.consoleAPICalled") {
				const text = msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ");
				this.console.push({ type: msg.params.type, text });
				if (msg.params.type === "error") this.errors.push(text);
			} else if (msg.method === "Runtime.exceptionThrown") {
				this.errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
			} else if (msg.method === "Network.responseReceived") {
				const r = msg.params.response;
				if (r.status >= 400) this.netFail.push({ url: r.url, status: r.status });
			} else if (msg.method === "Network.loadingFailed" && !msg.params.canceled) {
				this.netFail.push({ url: msg.params.requestId, status: msg.params.errorText });
			}
		});
	}
	static async open(port, url = "about:blank") {
		const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
		let t = list.find((x) => x.type === "page");
		if (!t) t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
		const ws = new WebSocket(t.webSocketDebuggerUrl);
		await new Promise((ok, fail) => {
			ws.addEventListener("open", ok);
			ws.addEventListener("error", fail);
		});
		const p = new Page(ws);
		await p.send("Runtime.enable");
		await p.send("Page.enable");
		await p.send("Network.enable");
		await p.send("Log.enable");
		if (url !== "about:blank") await p.goto(url);
		return p;
	}
	send(method, params = {}) {
		const id = ++this.id;
		this.ws.send(JSON.stringify({ id, method, params }));
		return new Promise((ok, fail) => this.pending.set(id, { ok, fail }));
	}
	async setViewport(width, height, mobile = false) {
		await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
	}
	async goto(url) {
		this.errors.length = 0;
		this.netFail.length = 0;
		await this.send("Page.navigate", { url });
		await sleep(300);
	}
	async eval(expression) {
		const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
		if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
		return r.result.value;
	}
	async waitFor(expression, timeout = 60000, step = 150) {
		const t = Date.now();
		let last;
		while (Date.now() - t < timeout) {
			try {
				last = await this.eval(expression);
				if (last) return last;
			} catch {}
			await sleep(step);
		}
		throw new Error(`Tiempo agotado esperando: ${expression}`);
	}
	async rect(selector) {
		return this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})()`);
	}
	async mouse(type, x, y, extra = {}) {
		await this.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, ...extra });
	}
	async clickAt(x, y) {
		await this.mouse("mouseMoved", x, y);
		await this.mouse("mousePressed", x, y, { buttons: 1 });
		await this.mouse("mouseReleased", x, y);
	}
	async click(selector) {
		await this.eval(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'center'})`);
		const r = await this.rect(selector);
		if (!r) throw new Error(`No existe ${selector}`);
		await this.clickAt(r.x + r.w / 2, r.y + r.h / 2);
		await sleep(80);
	}
	async drag(x0, y0, x1, y1, steps = 8) {
		await this.mouse("mouseMoved", x0, y0);
		await this.mouse("mousePressed", x0, y0, { buttons: 1 });
		for (let i = 1; i <= steps; i++) await this.mouse("mouseMoved", x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, { buttons: 1 });
		await this.mouse("mouseReleased", x1, y1);
	}
	async wheel(x, y, deltaY) {
		await this.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY });
	}
	async key(key) {
		const codes = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27, Backspace: 8, " ": 32, Tab: 9 };
		const vk = codes[key] ?? key.toUpperCase().charCodeAt(0);
		const text = key.length === 1 ? key : key === "Enter" ? "\r" : undefined;
		await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, windowsVirtualKeyCode: vk, text });
		await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, windowsVirtualKeyCode: vk });
		await sleep(60);
	}
	async type(text) {
		await this.send("Input.insertText", { text });
	}
	async select(selector, value) {
		await this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
		await sleep(80);
	}
	async shot(file) {
		const r = await this.send("Page.captureScreenshot", { format: "png" });
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, Buffer.from(r.data, "base64"));
		return file;
	}
	close() {
		try {
			this.ws.close();
		} catch {}
	}
}

export const exists = existsSync;
