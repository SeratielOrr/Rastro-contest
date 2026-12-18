#!/usr/bin/env node
// Informe completo por corrida: escribe runs/_informe/<id>.json y, con --html, la versión imprimible
// runs/_informe/<id>.html (CSS dentro). No toca el paquete de la corrida ni abre la red.
//   node scripts/informe.mjs --all
//   node scripts/informe.mjs bolsillo-a bolsillo-b
//   node scripts/informe.mjs --html --all          # también el HTML que se imprime a PDF
//   node scripts/informe.mjs --print bolsillo-a    # imprime el modelo y no escribe
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildFullReport, informePath, save } from "../src/report/full.ts";
import { listRooms } from "../src/report/room.ts";
import { standaloneInformeHTML } from "../web/views/informe.js";

const runsDir = process.env.RASTRO_RUNS_DIR
	? resolve(process.env.RASTRO_RUNS_DIR)
	: join(import.meta.dirname, "..", "runs");
const args = process.argv.slice(2);
const print = args.includes("--print");
const html = args.includes("--html");
const ids = args.includes("--all")
	? listRooms(runsDir)
	: args.filter((a) => !a.startsWith("--"));
if (!ids.length) {
	console.error("informe: name a run id or --all");
	process.exit(2);
}
const css = html
	? readFileSync(
			join(import.meta.dirname, "..", "web", "views", "informe.css"),
			"utf8",
		)
	: "";
mkdirSync(join(runsDir, "_informe"), { recursive: true });
let bad = 0;
for (const id of ids) {
	const dir = join(runsDir, id);
	if (!existsSync(join(dir, "bundle.json"))) {
		console.error(`informe: ${id}: no bundle.json in ${dir}`);
		bad += 1;
		continue;
	}
	if (print) {
		console.log(JSON.stringify(buildFullReport(dir), null, 1));
		continue;
	}
	const { model, out } = save(dir, runsDir);
	const v = model.read.claims
		? `${model.read.verified} of ${model.read.claims} claims verified`
		: "no Savant reading";
	const extra = html
		? `, ${writeFileSync(informePath(runsDir, id).replace(/\.json$/, ".html"), standaloneInformeHTML(model, css, { lang: "en" })) ?? "wrote html"}`
		: "";
	console.log(`informe: ${id}: ${v}, wrote ${out}${extra}`);
}
process.exit(bad ? 1 : 0);
