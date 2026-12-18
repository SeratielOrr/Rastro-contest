import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cityFiles } from "../../scripts/city-build.mjs";

const manifest = JSON.parse(
	readFileSync(
		new URL("../../../ciudad/datos/manifiesto.json", import.meta.url),
		"utf8",
	),
);
const digest = (files: Record<string, string>) =>
	Object.fromEntries(
		Object.entries(files).map(([f, s]) => [
			f,
			{
				bytes: Buffer.byteLength(s),
				sha256: createHash("sha256").update(s).digest("hex"),
			},
		]),
	);

// Regla de Alan: los datos de la ciudad salen de scripts deterministas.
describe("city:build · dos corridas dan exactamente lo mismo", () => {
	for (const key of [
		"mesa",
		"bolsillo-90",
		"bolsillo-300",
		"bolsillo-1000",
		"bolsillo",
	])
		it(`${key}`, () => {
			const one = digest(cityFiles(key)),
				two = digest(cityFiles(key));
			expect(two).toEqual(one);
			expect(one).toEqual(manifest.cases[key]);
		}, 60000);
	it("el recorrido de hb17 guardado tiene 2 publicaciones y 3 entregas el día 2", () => {
		const r = JSON.parse(
			cityFiles("bolsillo")["recorrido-hb17.json"] as string,
		);
		expect(r.dias[1].publicaciones).toEqual(["b17", "b1394"]);
		expect(r.dias[1].entregas.map((e: string[]) => e[1])).toEqual([
			"p00290",
			"p02081",
			"p03975",
		]);
	}, 60000);
});
