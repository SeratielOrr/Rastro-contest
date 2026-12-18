// I1 (standing go, coordinator [internal message]): a T08 sector read placed in the readings folder goes into the bundle
// with its receipt, and the bundle still verifies. Without the bundle.mjs change the read is not listed.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Manifest = {
	reads: { name: string; file: string; receipt: string | null }[];
	files: { path: string; sha256: string }[];
};
interface Bundle {
	build(
		dir: string,
		opts: { id: string; readings?: string; exact?: string; created?: string },
	): { manifest: Manifest };
	verify(id: string): { problems: string[] };
}
const app = new URL("../", import.meta.url);
let bundle: Bundle;
let temp: string;

beforeAll(async () => {
	temp = await mkdtemp(join(tmpdir(), "rastro-bundle-sr-"));
	bundle = (await import(
		/* @vite-ignore */ new URL("../scripts/bundle.mjs", import.meta.url).href
	)) as Bundle;
});
afterAll(async () => {
	await rm(temp, { recursive: true, force: true });
});

describe("bundle with a sector read", () => {
	it("lists readings/sector-read.json and receipts/sector-read.json, and verifies", async () => {
		const shipped = JSON.parse(
			await readFile(new URL("runs/bolsillo-a-1.0/bundle.json", app), "utf8"),
		);
		const src = new URL(`../${shipped.source.readings}/`, app);
		const readings = join(temp, "readings");
		await cp(src, readings, { recursive: true });
		await writeFile(
			join(readings, "sector-read.json"),
			JSON.stringify({ claims: [], name: "sector-read" }),
		);
		await writeFile(
			join(readings, "receipt-sector-read.json"),
			JSON.stringify({ name: "sector-read", model: "test" }),
		);
		process.env.RASTRO_RUNS_DIR = join(temp, "runs");
		try {
			const { manifest } = bundle.build(
				new URL(
					`../${shipped.source.mins_run.split("/diez-mil/")[0]}`,
					app,
				).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
				{
					id: "sr-test",
					readings,
					exact: new URL(`../${shipped.source.exact}`, app).pathname.replace(
						/^\/([A-Za-z]:)/,
						"$1",
					),
					created: shipped.created,
				},
			);
			const read = manifest.reads.find((r) => r.name === "sector-read");
			expect(read).toEqual({
				name: "sector-read",
				file: "readings/sector-read.json",
				receipt: "receipts/sector-read.json",
			});
			expect(manifest.files.map((f) => f.path)).toEqual(
				expect.arrayContaining([
					"readings/sector-read.json",
					"receipts/sector-read.json",
				]),
			);
			expect(bundle.verify("sr-test").problems).toEqual([]);
		} finally {
			delete process.env.RASTRO_RUNS_DIR;
		}
	}, 120000);
});
