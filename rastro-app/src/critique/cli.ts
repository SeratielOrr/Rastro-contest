import { readFileSync } from "node:fs";
import { shape, fixture } from "../contracts/verify.ts";
import { publication } from "../metrics/funnel.ts";
import { replayRun } from "../runs/store.ts";
import { checkReading } from "./check.ts";

try {
	const [file, folder, extra] = process.argv.slice(2);
	if (extra) throw new Error("Uso: npm run critica -- informe.json [carpeta]");
	const report = file
		? JSON.parse(readFileSync(file, "utf8"))
		: fixture("mesa/lectura");
	shape("lectura", report);
	const pair = file ? replayRun(folder) : undefined;
	const events = pair
		? [...pair.A.events, ...pair.B.events]
		: [...fixture("mesa/eventos-A"), ...fixture("mesa/eventos-B")];
	const facts = pair?.spec.facts ?? fixture("mesa/experimento").facts;
	const allowed = events
		.filter((e) => publication.has(e.action))
		.map((e) => e.id);
	checkReading(
		report,
		events,
		facts.map((f: { id: string }) => f.id),
		allowed,
	);
	console.log(
		JSON.stringify(
			{
				run: pair?.run ?? "mesa419",
				publications: allowed.length,
				verdict: report.verdict,
				findings: report.findings.length,
				validated: "hechos, referencias, mundo y orden de citas",
				limit:
					"Validez estructural. La veracidad de las interpretaciones requiere revisión aparte.",
			},
			null,
			2,
		),
	);
} catch (error) {
	console.error(
		error instanceof Error ? error.message : "Error al verificar el informe",
	);
	process.exitCode = 1;
}
