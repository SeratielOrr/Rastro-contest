// I1: the shared model client (experimento/scripts/api.mjs) refuses every call after experimento/config.json "limite".
// Alan's order (13-dic, [internal message]): no cut at the end of the free promotion; the limit must reach past the close
// (Wed 16-Dec 01:59 CST). The forbidden account must stay "SubQ".
// Same for the Mins callers (red.mjs through mins/protocolo.json limite_red and mins/config.json limite), [internal message].
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const { LIMITE, pasadoLimite, protocolo, config } = await import("../../experimento/scripts/protocolo.mjs");

test("network limit reaches past the contest close", () => {
	assert.ok(LIMITE >= Date.parse("2026-12-16T01:59:00-06:00"), new Date(LIMITE).toISOString());
	assert.equal(config.limite, "2026-12-16T02:00:00-06:00");
	assert.equal(pasadoLimite(), Date.now() >= LIMITE);
});

test("the account SubQ is still forbidden", () => {
	assert.equal(protocolo.fijos.cuentas.prohibida, "SubQ");
	assert.equal(config.cuentas.prohibida, "SubQ");
	for (const c of [...config.cuentas.savant, ...config.cuentas.snap]) assert.notEqual(c.etiqueta, "SubQ");
});
const leer = (p) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const todos = (o, k, out = []) => { if (o && typeof o === "object") for (const [kk, v] of Object.entries(o)) (kk === k ? out.push(v) : todos(v, k, out)); return out; };

test("Mins network limits (mins/config.json) reach past the close", () => {
	const P3 = leer("mins/protocolo.json"), CFG = leer("mins/config.json");
	// mins/protocolo.json stays at 01:59: its sha256 is recorded in run bundles (bundle.json "protocol") and in the G0 baseline.
	assert.equal(P3.limite_red, "2026-12-14T01:59:00-06:00");
	const l = todos(CFG, "limite");
	assert.equal(l.length, 2);
	for (const v of l) assert.equal(v, "2026-12-16T02:00:00-06:00");
	for (const p of [P3, CFG]) assert.ok(!JSON.stringify(todos(p, "prohibida")).includes("SubQ 2") && JSON.stringify(todos(p, "prohibida")).includes("SubQ"));
});
