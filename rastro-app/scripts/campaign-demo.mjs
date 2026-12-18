import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { campaignPlan } from "../src/campaign/standard.ts";
import { runCampaign } from "../src/campaign/run.ts";
import {
	campaignSummary,
	campaignPrompt,
	checkCampaign,
} from "../web/campaign-report.js";
import { targetSummary } from "../web/target.js";

export function example() {
	const base = JSON.parse(
		readFileSync(new URL("../spec/campaign/example.json", import.meta.url)),
	);
	const { campaign } = campaignPlan({
		...base,
		population: 10000,
		budgetMXN: 12000,
	});
	const data = runCampaign(campaign);
	data.targetSummary = targetSummary(data);
	const model = campaignSummary(data);
	const prompt = campaignPrompt(model);
	return { campaign, model, prompt, run: data.run };
}
const sha = (s) => createHash("sha256").update(s).digest("hex");
if (import.meta.main) {
	const { campaign, model, prompt, run } = example();
	const [op, dir] = process.argv.slice(2);
	const input = (name) => readFileSync(join(dir, name), "utf8");
	console.log(
		JSON.stringify({
			run,
			posts: model.posts.length,
			chars: prompt.length,
			bytes: Buffer.byteLength(prompt),
			sha: sha(prompt),
			A: model.all.A.at(-1),
			B: model.all.B.at(-1),
			first: model.targetSummary.A.profile[0],
		}),
	);
	if (op === "prepare") {
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "campaign.txt"), prompt, { flag: "wx" });
		writeFileSync(
			join(dir, "configuration.json"),
			JSON.stringify(campaign, null, 2) + "\n",
			{ flag: "wx" },
		);
	} else if (op === "verify" || op === "package") {
		const saved = input("campaign.txt"),
			raw = input("campaign-response.txt"),
			receipt = JSON.parse(input("campaign-receipt.json"));
		if (
			saved !== prompt ||
			receipt.sha256_stdin !== sha(prompt) ||
			receipt.sha256_stdout_text !== sha(raw) ||
			receipt.finish !== "stop" ||
			receipt.exit !== 0 ||
			JSON.stringify(JSON.parse(input("configuration.json"))) !==
				JSON.stringify(campaign)
		)
			throw Error("Diferencia de entrada, salida o recibo.");
		const result = checkCampaign(model, raw);
		const artifact = {
			campaign,
			run,
			receipt,
			posts: model.posts.length,
			report: result,
		};
		const url = new URL("../web/campaign-demo.json", import.meta.url);
		if (op === "package")
			writeFileSync(url, JSON.stringify(artifact, null, 2) + "\n");
		if (
			JSON.stringify(artifact) !==
			JSON.stringify(JSON.parse(readFileSync(url, "utf8")))
		)
			throw Error("La demostración difiere del informe reproducido.");
		console.log("Verified", result.citations.length, "citations");
	} else
		throw Error(
			"Use prepare, package or verify and supply an evidence directory",
		);
}
