// P4 · lc-explora · pruebas de los calificadores con respuestas hechas a mano. Sin red.
// Cada candidata: una perfecta, una vacía, una con un id inventado, y un caso límite propio.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as c7 from "../c7-posicion/candidata.mjs";
import * as c3 from "../c3-ab/candidata.mjs";
import * as c2 from "../c2-reglas/candidata.mjs";
import * as c5 from "../c5-repo/candidata.mjs";
import * as c1 from "../c1-calibracion/candidata.mjs";
import * as c4 from "../c4-hogar/candidata.mjs";
import { bootstrap } from "../comun-x.mjs";

test("C7: perfecta, vacía, inventada, falsos", () => {
	const siembra = [{ banda: "inicio", min_id: "A" }, { banda: "medio", min_id: "B" }, { banda: "final", min_id: "C" }, { banda: "final", min_id: "D" }];
	const p = c7.calificarUna({ corrupted: ["A", "B", "C", "D"].map((min_id) => ({ min_id, column: "age", reason: "child" })) }, siembra);
	assert.deepEqual(p.por_fila, [1, 1, 1, 1]); assert.equal(p.falsos, 0); assert.equal(p.porBanda.final.halladas, 2);
	const v = c7.calificarUna({ corrupted: [] }, siembra); assert.deepEqual(v.por_fila, [0, 0, 0, 0]);
	const x = c7.calificarUna({ corrupted: [{ min_id: "ZZZ" }, { min_id: "C" }] }, siembra); assert.equal(x.falsos, 1); assert.equal(x.porBanda.final.halladas, 1);
	assert.equal(c7.calificarUna(null, siembra).listadas, 0);
});
test("C3: rasgo y miembros", () => {
	const clave = { celda: { vistos: ["asalariado", "Colima"] }, cambiaron_sembrados: ["m1", "m2", "m3", "m4"], ruido_ids: ["r1"] };
	const p = c3.calificarUna({ groups: [{ traits: [{ column: "state", value: "Colima" }, { column: "position", value: "asalariado" }], members: ["m1", "m2", "m3", "m4"], change: "to share" }] }, clave);
	assert.equal(p.rasgo, 1); assert.equal(p.recall, 1); assert.equal(p.precision, 1); assert.equal(p.rango, 1);
	const solo = c3.calificarUna({ groups: [{ traits: [{ column: "state", value: "Colima" }], members: ["m1"], change: "" }] }, clave);
	assert.equal(solo.rasgo, 0, "un solo valor no basta");
	const seg = c3.calificarUna({ groups: [{ traits: [{ column: "x", value: "rural" }], members: ["r1"], change: "" }, { traits: [{ column: "s", value: "colima" }, { column: "p", value: "Asalariado" }], members: ["m1", "zz"], change: "" }] }, clave);
	assert.equal(seg.rasgo, 1); assert.equal(seg.rango, 2); assert.equal(seg.recall, 0.25); assert.equal(seg.precision, 0.5); assert.equal(seg.ruido_listado, 1);
	assert.equal(c3.calificarUna({ groups: [] }, clave).rasgo, 0);
});
test("C2: casar rutas", () => {
	const esp = [{ ruta: "hogar.menores_extra.p.0" }, { ruta: "hogar.menores_extra.p.1" }, { ruta: "lectura.atencion.afinidad" }, { ruta: "ocupacion.tiempo.retiro" }];
	assert.equal(c2.casar("hogar.menores_extra.p.0", esp), "hogar.menores_extra.p.0");
	assert.equal(c2.casar("hogar.menores_extra.p[1]", esp), "hogar.menores_extra.p.1");
	assert.equal(c2.casar("atencion.afinidad", esp), "lectura.atencion.afinidad");
	assert.equal(c2.casar("p.0", esp), "hogar.menores_extra.p.0", "cola de 2 segmentos única casa (regla del protocolo)");
	assert.equal(c2.casar("x.p.0", [...esp, { ruta: "otra.p.0" }]), null, "cola ambigua no casa");
	assert.equal(c2.casar("0", esp), null, "un segmento no basta");
	assert.equal(c2.casar("inventado.ruta", esp), null);
	const clave = { esperado: esp, siembra: [{ ruta: "lectura.atencion.afinidad" }] };
	const p = c2.calificarUna({ parameters: esp.map((e) => ({ path: e.ruta, values: "", effect: "" })) }, clave);
	assert.equal(p.recall, 1); assert.equal(p.precision, 1); assert.equal(p.recall_sembradas, 1);
	const x = c2.calificarUna({ parameters: [{ path: "ocupacion.tiempo.retiro" }, { path: "no.existe" }] }, clave);
	assert.equal(x.recall, 0.25); assert.equal(x.precision, 0.5); assert.equal(x.recall_sembradas, 0);
	assert.equal(c2.calificarUna({ parameters: [] }, clave).recall, 0);
});
test("C2: historia detecta reversiones y cambios de signo", () => {
	// historia() usa P.versiones (12); con objetos de juguete se prueba la regla.
	const base = { a: { x: 1, y: 2, z: 3 } }, mk = (o) => JSON.parse(JSON.stringify(o));
	const objs = Array.from({ length: 12 }, () => mk(base)); objs[3].a.x = 5; objs[5].a.y = -2; for (let i = 6; i < 12; i++) { objs[i].a.y = -2; objs[i].a.z = 4; }
	const h = c2.historia(objs).map((e) => e.ruta).sort();
	assert.deepEqual(h, ["a.x", "a.y"]);
});
test("C5: costura hallada solo con ambas citas verbatim y del lado correcto", () => {
	const copias = { "a.md": "intro\nThe run used 13,703 rows in total.\n", "b.md": "x\nWe used 10,000 rows in total for the run.\n" };
	const clave = { costuras: [{ id: "C5-01", numero: "10,000", nuevo: "13,703", file: "a.md", line: 2, sembrado: "The run used 13,703 rows in total.", otros: [{ file: "b.md", line: 2 }] }] };
	const bien = { pairs: [{ a: { file: "a.md", quote: "used 13,703 rows" }, b: { file: "b.md", quote: "We used 10,000 rows" }, why: "" }] };
	assert.equal(c5.calificarUna(bien, clave, copias).recall, 1);
	const alrevés = { pairs: [{ a: { file: "b.md", quote: "We used 10,000 rows" }, b: { file: "a.md", quote: "used 13,703 rows" }, why: "" }] };
	assert.equal(c5.calificarUna(alrevés, clave, copias).recall, 1);
	const parafraseo = { pairs: [{ a: { file: "a.md", quote: "the run had 13,703 rows" }, b: { file: "b.md", quote: "We used 10,000 rows" }, why: "" }] };
	assert.equal(c5.calificarUna(parafraseo, clave, copias).recall, 0);
	const archivoMal = { pairs: [{ a: { file: "FILE a.md", quote: "used 13,703 rows" }, b: { file: "a.md", quote: "intro" }, why: "" }] };
	assert.equal(c5.calificarUna(archivoMal, clave, copias).recall, 0);
	assert.equal(c5.calificarUna({ pairs: [] }, clave, copias).precision_sembradas, null);
});
test("C1: ids de celda y medida", () => {
	assert.equal(c1.idDe({ zone: "1_bajo", age_band: "30-59", channel: "internet" }), "1_bajo|30-59|internet");
	assert.equal(c1.idDe({ zone: "4_alto", age_band: "60+ years", channel: "instagram" }), "4_alto|60+|instagram");
	assert.equal(c1.idDe({ zone: "Mars", age_band: "30-59", channel: "tv" }), null);
	const clave = { fuera: [{ id: "1_bajo|30-59|internet" }, { id: "4_alto|60+|instagram" }], siembra: [{ id: "4_alto|60+|instagram" }] };
	const p = c1.calificarUna({ cells: [{ zone: "1_bajo", age_band: "30-59", channel: "internet" }, { zone: "4_alto", age_band: "60+", channel: "instagram" }] }, clave);
	assert.equal(p.recall, 1); assert.equal(p.precision, 1); assert.equal(p.recall_sembradas, 1);
	const x = c1.calificarUna({ cells: [{ zone: "2_medio_bajo", age_band: "18-29", channel: "tv" }, { zone: "1_bajo", age_band: "30-59", channel: "internet" }] }, clave);
	assert.equal(x.recall, 0.5); assert.equal(x.precision, 0.5);
	assert.equal(c1.calificarUna({ cells: [] }, clave).precision, null);
});
test("C4: regla del hogar por script y medida", () => {
	const H = [{ id: "h1", integrantes: [{ min_id: "a", decide: true }, { min_id: "b", decide: false }] }, { id: "h2", integrantes: [{ min_id: "c", decide: true }, { min_id: "d", decide: false }] }, { id: "h3", integrantes: [{ min_id: "e", decide: true }, { min_id: "f", decide: false }] }];
	const D = new Map([["a", { ingresoMXN: 9000, intent: 0 }], ["b", { ingresoMXN: 100, intent: 0.9 }], ["c", { ingresoMXN: 100, intent: 0 }], ["d", { ingresoMXN: 9000, intent: 0.9 }], ["e", { ingresoMXN: 9000, intent: 0.3 }], ["f", { ingresoMXN: 1, intent: 0.95 }]]);
	const k = c4.claveHogares(H, D);
	assert.deepEqual(k.map((h) => h.hogar), ["h1"], "h2: quien decide no gana más; h3: quien decide tiene intención alta");
	const clave = { hogares: [{ hogar: "h1" }, { hogar: "h9" }] };
	assert.deepEqual(c4.calificarUna({ households: [{ household_id: "h1" }, { household_id: "h5" }] }, clave), { recall: 0.5, precision: 0.5, dados: 2 });
	assert.equal(c4.calificarUna({ households: [] }, clave).precision, null);
});
test("bootstrap determinista", () => {
	const a = bootstrap([1, 1, 0, 1], [0, 0, 0, 1], "t"), b = bootstrap([1, 1, 0, 1], [0, 0, 0, 1], "t");
	assert.deepEqual(a, b); assert.equal(a.dif, 0.5);
});
