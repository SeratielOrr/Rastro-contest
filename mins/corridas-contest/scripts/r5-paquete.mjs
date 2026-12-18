// Concurso (T19) · R5: proyecto y propuesta de Bolsillo desde la lectura grabada de T09 (src/intake/examples/bolsillo.recorded.json),
// para pasarlos a sector-read.mjs con --project y --proposal en lugar del paquete de prueba de T08. Sin red.
// Las objeciones y cambios son los de la crítica de los Mins (ids de informe-sector-10.mjs, que son los del bundle) con la cita del
// proyecto que T09 verificó; addresses = el mismo mapa que usa T08. Uso (desde rastro-app):
//   node --experimental-strip-types ../mins/corridas-contest/scripts/r5-paquete.mjs <carpeta de salida>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2]; if (!out) throw Error("uso: r5-paquete.mjs <carpeta>");
const { exampleProject } = await import(new URL("../../../rastro-app/src/intake/examples.ts", import.meta.url).href);
const rec = (await import(new URL("../../../rastro-app/src/intake/examples/bolsillo.recorded.json", import.meta.url).href, { with: { type: "json" } })).default;
const fx = (await import(new URL("../../../rastro-app/src/report/fixtures/bolsillo/proposal.json", import.meta.url).href, { with: { type: "json" } })).default;
const P = exampleProject("bolsillo");
mkdirSync(join(out, "project"), { recursive: true });
for (const f of P.files) writeFileSync(join(out, "project", f.name), f.text);
const lines = Object.fromEntries(P.files.map((f) => [f.name, f.text.split("\n")]));
// Cita del proyecto (verificada por T09) para cada objeción de la crítica de los Mins, solo si está en el archivo y la línea.
const cita = (file, line, text) => (lines[file]?.[line - 1]?.includes(text) ? { file, line, text } : null);
const o = rec.output.objections, find = (re) => o.find((x) => re.test(x.label + " " + x.why));
const quotes = {};
const pr = find(/precio|149/i); if (pr) quotes.precio = cita(pr.file, pr.line, pr.quote);
const pe = find(/garantizad/i); if (pe) quotes.promesa_exagerada = cita(pe.file, pe.line, "Ahorro garantizado.");
const objections = fx.objections.map(({ quote, ...x }) => (quotes[x.id] ? { ...x, quote: quotes[x.id] } : x));
const prop = { format: "report-proposal-intake-1", fixture: false, source: "T09 intake read, src/intake/examples/bolsillo.recorded.json (request " + rec.request_hash.slice(0, 12) + "); objection and change ids are the Mins critique lists, quotes verified on the project lines", card: fx.card, messages: [{ id: "m2_anuncioA", text: "¡Controla tus gastos ahora! Ahorro garantizado." }], objections, changes: fx.changes, intake: { objections: rec.output.objections, changes: rec.output.changes } };
writeFileSync(join(out, "proposal.json"), JSON.stringify(prop, null, 1) + "\n");
console.log(JSON.stringify({ files: P.files.map((f) => f.name), quotes }));