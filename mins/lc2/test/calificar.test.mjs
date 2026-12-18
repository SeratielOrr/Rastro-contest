// LC-2 (T02) · Pruebas de los calificadores con respuestas hechas a mano. Sin red.
import assert from "node:assert/strict";
import { test } from "node:test";
import { azar, sePuedeLlamar, solo429 } from "../comun-lc2.mjs";
import { barajar } from "../ledger.mjs";
import { celdasK1, objetivosK2, principal } from "../keys.mjs";
import { bootstrap, calificarK0, calificarK1, calificarK2, calificarK3, indicePack } from "../calificar.mjs";

// Corrida de juguete: 40 Mins; celda sector=X × quintil=Q1 con 10 miembros; cadena r0 → a1 → a2 → a3.
const filas = Array.from({ length: 40 }, (_, i) => ({ min_id: "MIN-T-" + String(i).padStart(3, "0"), sector: i < 10 ? "X" : "Y", quintil: i < 10 ? "Q1" : "Q2", lugar: "rural", division: "d", posicion: "p", hogar: "h", estado: "E",
	intent: i < 10 ? 0.5 : 0.1, hueco: i < 7 ? "precio" : "sin_tiempo", ronda: null, de: null }));
Object.assign(filas[20], { ronda: 0 }); Object.assign(filas[21], { ronda: 1, de: filas[20].min_id }); Object.assign(filas[22], { ronda: 2, de: filas[21].min_id }); Object.assign(filas[23], { ronda: 3, de: filas[22].min_id });
Object.assign(filas[24], { ronda: 1, de: filas[20].min_id });
const celda = { id: "C01", dims: ["sector", "quintil"], valores: ["X", "Q1"], adopcion: 0.5, hueco_principal: ["precio"], miembros: filas.slice(0, 10).map((f) => f.min_id) };
const K2 = { modo: "cadenas", objetivos: [{ id: filas[23].min_id, ruta: [20, 21, 22, 23].map((i) => filas[i].min_id) }] };
const ids = (...n) => n.map((i) => filas[i].min_id);

test("K1 perfecta", () => { const [r] = calificarK1({ cells: [{ cell: "C01", adoption: 0.5, main_gap: "precio", members: ids(0, 1, 2) }] }, [celda], filas); assert.deepEqual([r.cita2, r.err, r.hueco, r.invalidas], [1, 0, 1, 0]); });
test("K1 vacía", () => { const [r] = calificarK1({ cells: [] }, [celda], filas); assert.deepEqual([r.cita2, r.err, r.hueco], [0, 0.5, 0]); const [n] = calificarK1(null, [celda], filas); assert.equal(n.cita2, 0); });
test("K1 miembro equivocado", () => { const [r] = calificarK1({ cells: [{ cell: "C01", adoption: 0.4, main_gap: "sin_tiempo", members: ids(0, 15) }] }, [celda], filas); assert.deepEqual([r.cita2, r.invalidas, r.inventadas, r.hueco], [0, 1, 0, 0]); assert.ok(Math.abs(r.err - 0.1) < 1e-9); });
test("K1 min_id inventado", () => { const [r] = calificarK1({ cells: [{ cell: "C01", adoption: 0.5, main_gap: "precio", members: [filas[0].min_id, "MIN-T-999"] }] }, [celda], filas); assert.deepEqual([r.cita2, r.inventadas], [0, 1]); });
test("K1 cita repetida no cuenta dos veces", () => { const [r] = calificarK1({ cells: [{ cell: "C01", adoption: 0.5, main_gap: "precio", members: ids(0, 0) }] }, [celda], filas); assert.equal(r.cita2, 0); });
test("K1 etiqueta completa de celda se normaliza", () => { const [r] = calificarK1({ cells: [{ cell: "C01: sector = X AND quintil = Q1", adoption: 0.5, main_gap: "precio", members: ids(3, 4) }] }, [celda], filas); assert.equal(r.cita2, 1); });

test("K2 perfecta", () => { const [r] = calificarK2({ paths: [{ target: filas[23].min_id, path: ids(20, 21, 22, 23) }] }, K2, filas); assert.deepEqual([r.exacta, r.sufijo], [1, 1]); });
test("K2 vacía", () => { const [r] = calificarK2({ paths: [] }, K2, filas); assert.deepEqual([r.exacta, r.sufijo], [0, 0]); });
test("K2 cadena real pero no adyacente", () => { const [r] = calificarK2({ paths: [{ target: filas[23].min_id, path: ids(20, 22, 23) }] }, K2, filas); assert.deepEqual([r.exacta, r.sufijo], [0, 0]); });
test("K2 min_id inventado", () => { const [r] = calificarK2({ paths: [{ target: filas[23].min_id, path: ["MIN-T-999", ...ids(21, 22, 23)] }] }, K2, filas); assert.equal(r.exacta, 0); });
test("K2 rama equivocada", () => { const [r] = calificarK2({ paths: [{ target: filas[23].min_id, path: ids(20, 24, 22, 23) }] }, K2, filas); assert.equal(r.exacta, 0); });
test("K2 sufijo real", () => { const [r] = calificarK2({ paths: [{ target: filas[23].min_id, path: ids(22, 23) }] }, K2, filas); assert.deepEqual([r.exacta, r.sufijo], [0, 1]); });

const lineas = [{ file: "terms.md", text: "The free trial lasts 7 calendar days from the day you sign up." }, { file: "landing.md", text: "Try every feature free for 14 days." }, { file: "faq.md", text: "Q1. How do I rename a tag?" }];
const cost = [{ id: "S02", a: { file: "landing.md", text: "Try every feature free for 14 days." }, b: { file: "terms.md", text: "The free trial lasts 7 calendar days from the day you sign up." } }];
const idx = indicePack(lineas);
test("K3 perfecta", () => { const r = calificarK3({ pairs: [{ a: { file: "landing.md", quote: "Try every feature free for 14 days." }, b: { file: "terms.md", quote: "The free trial lasts 7 calendar days from the day you sign up." }, why: "x" }] }, cost, idx); assert.deepEqual([r.porCostura[0].hallada, r.precision], [1, 1]); });
test("K3 orden invertido cuenta", () => { const r = calificarK3({ pairs: [{ b: { file: "landing.md", quote: "Try every feature free for 14 days." }, a: { file: "terms.md", quote: "The free trial lasts 7 calendar days" }, why: "x" }] }, cost, idx); assert.equal(r.porCostura[0].hallada, 1); });
test("K3 vacía", () => { const r = calificarK3({ pairs: [] }, cost, idx); assert.deepEqual([r.porCostura[0].hallada, r.precision], [0, null]); });
test("K3 cita no literal", () => { const r = calificarK3({ pairs: [{ a: { file: "landing.md", quote: "Try all features free for 14 days." }, b: { file: "terms.md", quote: "The free trial lasts 7 calendar days" }, why: "x" }] }, cost, idx); assert.deepEqual([r.porCostura[0].hallada, r.precision], [0, 0]); });
test("K3 archivo equivocado", () => { const r = calificarK3({ pairs: [{ a: { file: "faq.md", quote: "Try every feature free for 14 days." }, b: { file: "terms.md", quote: "The free trial lasts 7 calendar days" }, why: "x" }] }, cost, idx); assert.equal(r.porCostura[0].hallada, 0); });
test("K3 par falso baja la precisión", () => { const r = calificarK3({ pairs: [{ a: { file: "landing.md", quote: "Try every feature free for 14 days." }, b: { file: "terms.md", quote: "The free trial lasts 7 calendar days" }, why: "x" }, { a: { file: "faq.md", quote: "How do I rename a tag?" }, b: { file: "landing.md", quote: "Try every feature free" }, why: "y" }] }, cost, idx); assert.deepEqual([r.porCostura[0].hallada, r.precision], [1, 0.5]); });

test("K0 cuenta diferencias", () => { assert.equal(calificarK0({ differences: [] }), 0); assert.equal(calificarK0({ differences: [{}, {}] }), 2); assert.equal(calificarK0(null), null); });
test("bootstrap determinista y con signo", () => { const a = bootstrap([1, 1, 1, 0], [0, 0, 0, 0], "t"), b = bootstrap([1, 1, 1, 0], [0, 0, 0, 0], "t"); assert.deepEqual(a, b); assert.equal(a.dif, 0.75); assert.ok(a.ic95[0] > 0); });
test("azar es determinista", () => { const r1 = azar("x"), r2 = azar("x"); assert.equal(r1(), r2()); });
test("barajar permuta solo las columnas de resultado", () => { const B = barajar(filas); assert.equal(B.length, filas.length); assert.deepEqual(B.map((f) => f.sector), [...filas].sort((a, b) => (a.min_id < b.min_id ? -1 : 1)).map((f) => f.sector)); assert.deepEqual(B.map((f) => f.intent).sort(), filas.map((f) => f.intent).sort()); });
test("principal ignora ninguno y conserva empates", () => { assert.deepEqual(principal([{ hueco: "a" }, { hueco: "b" }, { hueco: "ninguno" }, { hueco: "ninguno" }]).huecos, ["a", "b"]); });
test("K2 usa el respaldo con menos de 12 cadenas", () => { const k = objetivosK2(filas); assert.equal(k.modo, "respaldo"); assert.equal(k.cinco[0].id, filas[20].min_id); });
test("K1 nula con pocas celdas raras", () => { assert.equal(celdasK1(filas).nula, true); });

test("regla de llamada en confirmar: lo intentado es final", () => {
	assert.equal(sePuedeLlamar(null, true), true);
	for (const e of ["ok", "truncado", "invalido", "no_json"]) assert.equal(sePuedeLlamar({ estado_final: e, intentos: [{ http_status: 200, error: null }] }, true), false, e);
	assert.equal(sePuedeLlamar({ estado_final: "fallo_llamada", intentos: [{ http_status: 0, error: "timeout" }, { http_status: 503, error: "http_503" }] }, true), false);
	assert.equal(sePuedeLlamar({ estado_final: "fallo_llamada", intentos: [{ error: "limite_alcanzado" }] }, true), true);
	assert.equal(sePuedeLlamar({ estado_final: "fallo_llamada", intentos: [{ http_status: 0, error: "timeout" }, { error: "limite_alcanzado" }] }, true), false);
});
test("regla de llamada en piloto: se puede reintentar lo que no salió bien", () => { assert.equal(sePuedeLlamar({ estado_final: "truncado", intentos: [{ http_status: 200 }] }, false), true); assert.equal(sePuedeLlamar({ estado_final: "ok" }, false), false); });

test("lc2-v2: solo un 429 sin respuesta del modelo se vuelve a llamar", () => {
	const r429 = { estado_final: "fallo_llamada", intentos: [{ http_status: 429, error: "http_429" }, { http_status: 429, error: "http_429" }] };
	assert.equal(solo429(r429), true);
	assert.equal(sePuedeLlamar(r429, true, false), false);
	assert.equal(sePuedeLlamar(r429, true, true), true);
	assert.equal(sePuedeLlamar({ estado_final: "fallo_llamada", intentos: [{ http_status: 429 }, { http_status: 0, error: "timeout" }] }, true, true), false);
	assert.equal(sePuedeLlamar({ estado_final: "truncado", intentos: [{ http_status: 200 }] }, true, true), false);
});
