import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recover } from "../src/benchmark/recovery.ts";
import { scoreOpen } from "../src/benchmark/open.ts";
import { prompt } from "../src/reading/corpus.ts";
import { plan, score } from "../src/reading/experiment.ts";
import { auditPlan, verifyAudit } from "../src/reading/live-audit.ts";
import { evaluate } from "../src/reading/score.ts";

// Huellas de los cinco recibos del paquete original, incluidos sus contadores.
// Verifican integridad local. No son firmas del proveedor ni prueban facturación.
const receipts = {
	full: "10d37001fc75eeb39acca714d089e5d64634ff5dbb0a87809af81206eb8b85b2",
	short: "2f79895594861c13d5b15e8f1373a39cbcba30ade8cdfb2ab2a2f68ac063a24a",
	expanded: "d3781908c1f824fcc94644cfed2f8ce50b0efb2d37fb8fb17e92670fd8944cc2",
	audit: "9db4e5c110284b240359c48f801484ad8d4f71e332f22f31263958ea837fee0f",
	retrieval: "21c9f480a04d733538dd5c4c510b5c6e64349946e72fc5a17b7f4126ec33fbc2",
};
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function checkEvidence(root = join(import.meta.dirname, "../evidence")) {
	// Los calificadores originales escriben sus resultados. Ejecutarlos en un
	// temporal preserva incluso los resultados archivados que no coincidan.
	const temp = mkdtempSync(join(tmpdir(), "rastro-evidence-"));
	const path = (file) => join(temp, file);
	const read = (file) => readFileSync(path(file), "utf8");
	const copy = (folder, file) =>
		copyFileSync(join(root, folder, file), path(file));
	const compare = (folder, file, computed) => {
		const saved = JSON.parse(readFileSync(join(root, folder, file), "utf8"));
		assert.deepStrictEqual(
			computed,
			saved,
			`No coincide con la reproducción local de ${file}`,
		);
	};
	try {
		for (const [name, expected] of Object.entries(receipts)) {
			const folder = ["audit", "retrieval"].includes(name) ? "city" : "known";
			const file = `${name}-receipt.json`;
			const bytes = readFileSync(join(root, folder, file));
			assert.equal(digest(bytes), expected, `Cambió el recibo ${file}`);
			const receipt = JSON.parse(bytes.toString("utf8"));
			assert.equal(receipt.name, name);
			assert.equal(receipt.exit, 0);
			assert.equal(receipt.finish, "stop");
			for (const [filename, hash] of [
				[`${name}.txt`, receipt.sha256_stdin],
				[`${name}-response.txt`, receipt.sha256_stdout_text],
			]) {
				copy(folder, filename);
				assert.equal(
					digest(readFileSync(path(filename))),
					hash,
					`El recibo no corresponde a ${filename}`,
				);
			}
		}

		copy("known", "key.json");
		const { inputs, key } = plan(12, 419);
		assert.deepStrictEqual(
			JSON.parse(read("key.json")),
			key,
			"Clave distinta del caso 419",
		);
		const mesa = score(temp);
		compare("known", "result.json", mesa);
		const rows = recover(inputs.full.rows);
		assert.equal(
			read("expanded.txt"),
			prompt(rows),
			"No coincide la recuperación ampliada",
		);
		const expanded = {
			fragments: rows.length,
			...evaluate(read("expanded-response.txt"), key.chains, rows),
		};

		// Regenerar el mundo y ambos brazos con los titulares de Nimbo.
		const city = auditPlan(10000, 419);
		compare("city", "audit-meta.json", city.meta);
		assert.equal(
			read("audit.txt"),
			city.text,
			"El registro de la ciudad no se reproduce",
		);
		const audit = verifyAudit(city, read("audit-response.txt"));
		compare("city", "audit-result.json", audit);
		copy("city", "retrieval-meta.json");
		const open = scoreOpen(temp);
		compare("city", "retrieval-result.json", open);
		for (const field of [
			"eligiblePairs",
			"verifiedPair",
			"exact",
			"total",
			"valid",
			"responseSha256",
		]) {
			assert.equal(
				open.reference[field],
				audit[field],
				`Los verificadores difieren en ${field}`,
			);
		}
		return { audit, mesa, expanded, open };
	} finally {
		rmSync(temp, { recursive: true, force: true });
	}
}

if (import.meta.main) {
	const { audit, mesa, expanded, open } = checkEvidence();
	const count = (result) => ({
		fragments: result.fragments,
		citations: result.correct,
		total: result.total,
		completeChains: result.completeChains,
		falsePositives: result.falsePositives,
	});
	console.log(
		JSON.stringify(
			{
				verifiedReceipts: Object.keys(receipts).length,
				full: count(mesa.full),
				short: count(mesa.short),
				expanded: count(expanded),
				audit: {
					run: audit.run,
					verifiedPair: audit.verifiedPair,
					exact: audit.exact,
					total: audit.total,
				},
				retrieval: {
					outcome: open.retrieval.outcome,
					eligiblePairs: open.retrieval.eligiblePairs,
					available: open.referenceCoverage.available,
					total: open.referenceCoverage.total,
				},
			},
			null,
			2,
		),
	);
}
