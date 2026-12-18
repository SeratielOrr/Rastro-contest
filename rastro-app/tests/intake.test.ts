import { once } from "node:events";
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
} from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import {
	labelStem,
	nearDuplicates,
	STANDARD_CHANGES,
	STANDARD_OBJECTIONS,
} from "../src/intake/catalogue.ts";
import { exampleProject, exampleRecords } from "../src/intake/examples.ts";
import {
	buildProject,
	htmlToText,
	IntakeError,
	LIMITS,
	loadStored,
	safeName,
	storeProject,
	unzip,
} from "../src/intake/files.ts";
import { createModelStore } from "../src/intake/models.ts";
import {
	assemble,
	manualProposal,
	planRead,
	requestBody,
	requestHash,
	reverify,
	schemaErrors,
} from "../src/intake/read.ts";
import { runIntake } from "../src/intake/run.ts";
import { checkQuote, indexLines } from "../src/intake/verify.ts";
import { projectRoom } from "../src/server/routes/intake.ts";

const enc = (s: string) => new TextEncoder().encode(s);
function zip(entries: { name: string; data: string; deflate?: boolean }[]) {
	const locals: Buffer[] = [];
	const central: Buffer[] = [];
	let off = 0;
	for (const e of entries) {
		const raw = Buffer.from(e.data);
		const body = e.deflate ? deflateRawSync(raw) : raw;
		const name = Buffer.from(e.name);
		const lh = Buffer.alloc(30);
		lh.writeUInt32LE(0x04034b50, 0);
		lh.writeUInt16LE(e.deflate ? 8 : 0, 8);
		lh.writeUInt32LE(body.length, 18);
		lh.writeUInt32LE(raw.length, 22);
		lh.writeUInt16LE(name.length, 26);
		const ch = Buffer.alloc(46);
		ch.writeUInt32LE(0x02014b50, 0);
		ch.writeUInt16LE(e.deflate ? 8 : 0, 10);
		ch.writeUInt32LE(body.length, 20);
		ch.writeUInt32LE(raw.length, 24);
		ch.writeUInt16LE(name.length, 28);
		ch.writeUInt32LE(off, 42);
		locals.push(lh, name, body);
		central.push(ch, name);
		off += 30 + name.length + body.length;
	}
	const cd = Buffer.concat(central);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(entries.length, 8);
	end.writeUInt16LE(entries.length, 10);
	end.writeUInt32LE(cd.length, 12);
	end.writeUInt32LE(off, 16);
	return new Uint8Array(Buffer.concat([...locals, cd, end]));
}

const landing =
	"# Tandas\n\nSave together with your family.\nIt is free for circles of up to 10 people.\nPayments are accepted only by card.\n";
const faq =
	"# FAQ\n\nCan I pay in cash?\nYou can pay in cash at any OXXO store.\n\nIs it   free?\nLarger circles pay 29 MXN a month.\n";
const project = () =>
	buildProject(
		[
			{ name: "landing.md", data: landing },
			{ name: "docs/faq.md", data: faq },
		],
		"t-tandas",
	);
const q = (file: string, line: number, quote: string) => ({
	file,
	line,
	quote,
});
const ref = (text: string, file = "", line = 0, quote = "") => ({
	text,
	file,
	line,
	quote,
});
const item = (
	id: string,
	label: string,
	file: string,
	line: number,
	quote: string,
) => ({ id, label, why: "because", file, line, quote });
function output() {
	return {
		card: {
			name: ref("Tandas", "landing.md", 1, "# Tandas"),
			promise: ref(
				"Save together",
				"landing.md",
				3,
				"Save together with your family.",
			),
			price: ref(
				"Free up to 10; 29 MXN a month",
				"docs/faq.md",
				7,
				"Larger circles pay 29 MXN a month.",
			),
			price_amount: 29,
			price_currency: "MXN",
			asks_money: ref("29 MXN a month for large circles"),
			asks_time: ref("A few minutes a week"),
			asks_data: ref("Names of members"),
			asks_risk: ref("Low"),
			audience: [ref("Families", "landing.md", 3, "with your family")],
			channels: [],
			message_a: ref(
				"Save together",
				"landing.md",
				3,
				"Save together with your family.",
			),
			message_b: ref(
				"Free for small circles",
				"landing.md",
				4,
				"free for circles of up to 10 people",
			),
		},
		claims: [
			{
				id: "1",
				claim: "Free up to 10",
				file: "landing.md",
				line: 4,
				quote: "It is free for circles of up to 10 people.",
			},
			{
				id: "2",
				claim: "changed word",
				file: "landing.md",
				line: 4,
				quote: "It is free for groups of up to 10 people.",
			},
			{
				id: "3",
				claim: "wrong line",
				file: "landing.md",
				line: 3,
				quote: "It is free for circles of up to 10 people.",
			},
		],
		contradictions: [
			{
				id: "1",
				a: q("landing.md", 5, "Payments are accepted only by card."),
				b: q("docs/faq.md", 4, "You can pay in cash at any OXXO store."),
				why: "card only vs cash",
			},
		],
		objections: [
			item(
				"1",
				"Card only",
				"landing.md",
				5,
				"Payments are accepted only by card.",
			),
			item("2", "Invented", "landing.md", 2, "This line is not there at all"),
		],
		changes: [
			item(
				"1",
				"Accept cash",
				"docs/faq.md",
				4,
				"You can pay in cash at any OXXO store.",
			),
		],
	};
}

describe("loader", () => {
	it("keeps text verbatim with line numbers and lists every skip with its reason", () => {
		const p = buildProject([
			{ name: "landing.md", data: landing },
			{ name: "logo.png", data: new Uint8Array([137, 80, 78, 71]) },
			{ name: "deck.pdf", data: enc("%PDF") },
			{ name: "bad.txt", data: new Uint8Array([0xff, 0xfe, 0x00]) },
			{ name: "node_modules/x/readme.md", data: "x" },
			{
				name: "page.html",
				data: "<html><head><title>t</title><script>alert(1)</script></head><body><h1>Hi &amp; bye</h1><p>One<br>Two</p></body></html>",
			},
		]);
		expect(p.files.map((f) => f.name)).toEqual(["landing.md", "page.html"]);
		expect(p.files[0]?.text).toBe(landing);
		expect(p.files[0]?.lines).toBe(5);
		expect(p.files[1]?.text).toBe("Hi & bye\nOne\nTwo\n");
		expect(p.files[1]?.converted).toBe("html-to-text");
		const reasons = Object.fromEntries(
			p.skipped.map((s) => [s.name, s.reason]),
		);
		expect(reasons["logo.png"]).toMatch(/not a text format/);
		expect(reasons["deck.pdf"]).toMatch(/\.pdf/);
		expect(reasons["bad.txt"]).toMatch(/UTF-8/);
		expect(reasons["node_modules/x/readme.md"]).toMatch(/node_modules/);
		expect(p.tokens_estimate).toBeGreaterThan(0);
	});
	it("rejects path traversal, absolute paths and drive letters", () => {
		for (const bad of [
			"../x.md",
			"a/../../x.md",
			"/etc/passwd",
			"C:/x.md",
			"C:\\x.md",
			"a//b.md",
			"a\u0001.md",
		])
			expect(() => safeName(bad)).toThrow(IntakeError);
		expect(safeName("docs\\faq.md")).toBe("docs/faq.md");
		expect(() => buildProject([{ name: "../../evil.md", data: "x" }])).toThrow(
			/Unsafe/,
		);
	});
	it("enforces size limits", () => {
		const big = "a".repeat(LIMITS.maxFileBytes + 1);
		const p = buildProject([
			{ name: "big.md", data: big },
			{ name: "ok.md", data: "fine text here" },
		]);
		expect(p.skipped[0]?.reason).toMatch(/larger than/);
		const many = Array.from({ length: LIMITS.maxFiles + 1 }, (_, i) => ({
			name: `f${i}.md`,
			data: "x",
		}));
		expect(() => buildProject(many)).toThrow(/Too many files/);
		const huge = Array.from({ length: 13 }, (_, i) => ({
			name: `h${i}.md`,
			data: "b".repeat(LIMITS.maxFileBytes),
		}));
		expect(() => buildProject(huge)).toThrow(/larger than/);
	});
	it("reads a zip (stored and deflate) and refuses traversal inside it", () => {
		const z = zip([
			{ name: "a.md", data: "alpha line\n" },
			{ name: "dir/b.txt", data: "beta line\n", deflate: true },
			{ name: "c.exe", data: "MZ" },
		]);
		expect(unzip(z).map((e) => e.name)).toEqual(["a.md", "dir/b.txt", "c.exe"]);
		const p = buildProject([{ name: "p.zip", data: z }]);
		expect(p.files.map((f) => [f.name, f.text])).toEqual([
			["a.md", "alpha line\n"],
			["dir/b.txt", "beta line\n"],
		]);
		expect(p.skipped.map((s) => s.name)).toEqual(["c.exe"]);
		expect(() =>
			buildProject([
				{ name: "evil.zip", data: zip([{ name: "../../x.md", data: "x" }]) },
			]),
		).toThrow(/Unsafe/);
		expect(() => unzip(enc("not a zip"))).toThrow(/zip/);
	});
	it("stores under runs/user/<id>/project and loads it back byte for byte", () => {
		const root = mkdtempSync(join(tmpdir(), "intake-"));
		try {
			const p = project();
			storeProject(root, p);
			expect(
				readFileSync(
					join(root, "runs/user/t-tandas/project/docs/faq.md"),
					"utf8",
				),
			).toBe(faq);
			expect(readFileSync(join(root, "runs/user/.gitignore"), "utf8")).toMatch(
				/\*/,
			);
			expect(loadStored(root, "t-tandas").files.map((f) => f.text)).toEqual(
				p.files.map((f) => f.text),
			);
			expect(() => loadStored(root, "../x")).toThrow(/Invalid/);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
	it("strips HTML entities and keeps attribute text out", () => {
		expect(htmlToText('<a href="x>y">Go</a> &#x41;&#66; &copy;')).toBe(
			"Go AB ©\n",
		);
	});
});

describe("quote verifier", () => {
	const L = indexLines(project());
	it("accepts the right text at the right line, with declared whitespace normalisation", () => {
		expect(
			checkQuote(
				L,
				"landing.md",
				4,
				"It is free for circles of up to 10 people.",
			),
		).toEqual({ ok: true });
		expect(checkQuote(L, "landing.md", 4, "free for circles")).toEqual({
			ok: true,
		});
		expect(checkQuote(L, "docs/faq.md", 6, "Is it free?")).toEqual({
			ok: true,
		});
		expect(
			checkQuote(L, "docs/faq.md", 3, "Can I pay in cash? You can pay"),
		).toEqual({ ok: true });
	});
	it("rejects a changed word, a wrong line, a wrong case and a missing file", () => {
		expect(
			checkQuote(
				L,
				"landing.md",
				4,
				"It is free for groups of up to 10 people.",
			),
		).toMatchObject({ ok: false, reason: "quote not found in the file" });
		expect(
			checkQuote(
				L,
				"landing.md",
				3,
				"It is free for circles of up to 10 people.",
			),
		).toMatchObject({ ok: false, reason: "quote is on line 4, not 3" });
		expect(
			checkQuote(L, "landing.md", 4, "it is free for circles"),
		).toMatchObject({ ok: false });
		expect(checkQuote(L, "nope.md", 1, "anything here")).toMatchObject({
			ok: false,
		});
		expect(checkQuote(L, "landing.md", 99, "anything here")).toMatchObject({
			ok: false,
		});
		expect(checkQuote(L, "landing.md", 4, "free")).toMatchObject({ ok: false });
	});
});

describe("proposal and schema", () => {
	it("drops and counts bad quotes, keeps the good ones and validates against proposal.schema.json", () => {
		const p = assemble(project(), output(), {
			mode: "fixture",
			model: "m",
			read: "full",
			left_out: [],
		});
		expect(schemaErrors(p)).toBeNull();
		expect(p.claims.map((c) => c.quote)).toEqual([
			"It is free for circles of up to 10 people.",
		]);
		expect(p.verification.dropped.map((d) => d.id).sort()).toEqual([
			"c02",
			"c03",
			"o02",
		]);
		expect(p.verification.checked).toBe(
			p.verification.verified + p.verification.dropped.length,
		);
		expect(p.contradictions).toHaveLength(1);
		expect(p.objections.map((o) => o.id)).toEqual(["o01", "no-need", "none"]);
		expect(p.changes.map((o) => o.id)).toEqual(["k01", "no-change", "as-is"]);
		expect(p.card.price.amount).toBe(29);
		expect(p.card.asks.money.evidence).toBeNull();
		expect(p.reader.thin).toBe(true);
		expect(p.warnings.join(" ")).toMatch(/Little to read/);
		expect(reverify(project(), p)).toEqual([]);
		const shown = [
			...p.claims,
			...p.contradictions.flatMap((c) => [c.a, c.b]),
			...p.objections.flatMap((o) => (o.evidence ? [o.evidence] : [])),
		];
		const L = indexLines(project());
		for (const e of shown)
			expect(checkQuote(L, e.file, e.line, e.quote)).toEqual({ ok: true });
	});
	it("never repairs an invalid answer", () => {
		const p = assemble(
			project(),
			{ card: {} },
			{ mode: "fixture", model: "m", read: "full", left_out: [] },
		);
		expect(p.reader.invalid).toMatch(/schema/);
		expect(p.claims).toEqual([]);
		expect(schemaErrors(p)).toBeNull();
	});
	it("re-verification catches an edited quote", () => {
		const p = assemble(project(), output(), {
			mode: "fixture",
			model: "m",
			read: "full",
			left_out: [],
		});
		const edited = structuredClone(p);
		(edited.claims[0] as { quote: string }).quote = "It is free for everyone.";
		expect(reverify(project(), edited)[0]).toMatch(/claims/);
	});
	it("the manual form is schema-valid and needs no model", () => {
		const m = manualProposal(project());
		expect(schemaErrors(m)).toBeNull();
		expect(m.reader.mode).toBe("manual");
		expect(m.objections.map((o) => o.id)).toEqual(
			STANDARD_OBJECTIONS.map((o) => o.id),
		);
		expect(m.changes.map((o) => o.id)).toEqual(STANDARD_CHANGES.map((o) => o.id));
		// El motor exige al menos 3 de cada uno para poder simular.
		expect(m.objections.length).toBeGreaterThanOrEqual(3);
		expect(m.changes.length).toBeGreaterThanOrEqual(3);
	});
	it("flags near-duplicate catalogue items", () => {
		const e = (quote: string, line = 1) => ({ file: "a.md", line, quote });
		const d = nearDuplicates([
			{
				id: "o1",
				label: "Price too high",
				why: "",
				origin: "model",
				evidence: e("It costs 149 MXN a month."),
			},
			{
				id: "o2",
				label: "Prices unclear",
				why: "",
				origin: "model",
				evidence: e("Plans differ.", 2),
			},
			{
				id: "o3",
				label: "Trust",
				why: "",
				origin: "model",
				evidence: e("It costs 149 MXN a month.", 3),
			},
			{
				id: "o4",
				label: "Card only",
				why: "",
				origin: "model",
				evidence: e("Card payments only.", 4),
			},
		]);
		expect(d).toEqual([
			{ a: "o1", b: "o2", kind: "same-stem" },
			{ a: "o1", b: "o3", kind: "shared-quote" },
		]);
		expect(labelStem("No prices anywhere")).toBe("price");
	});
});

describe("read plan", () => {
	it("reads in full when it fits and declares what a small reader leaves out", () => {
		const p = buildProject([
			{ name: "README.md", data: "intro line\n".repeat(50) },
			{ name: "prd.md", data: "spec line text here\n".repeat(20000) },
		]);
		expect(planRead(p, { contextTokens: 4_000_000 }).read).toBe("full");
		const small = planRead(p, { contextTokens: 60_000, maxOutputTokens: 8000 });
		expect(small.read).toBe("sampled");
		expect(small.included[0]).toBe("README.md");
		expect(small.left_out[0]).toMatch(/^prd\.md lines \d+-20000$/);
		expect(small.promptTokens).toBeLessThanOrEqual(small.budgetTokens);
	});
});

describe("provider modes (no network)", () => {
	const reader = {
		baseUrl: "https://example.invalid/v1",
		model: "subq-savant-1.4",
		contextTokens: 4_000_000,
	};
	it("fixture mode", async () => {
		const r = await runIntake(project(), reader, {
			mode: "fixture",
			output: output(),
		});
		expect(r.proposal.reader.mode).toBe("fixture");
		expect(r.receipt.code).toBe("OK");
		expect(r.recorded).toBeNull();
	});
	it("live with a double, then replay gives the same proposal", async () => {
		let calls = 0;
		const transport = async (_u: string, init: RequestInit) => {
			calls++;
			expect(JSON.parse(String(init.body)).response_format.type).toBe(
				"json_schema",
			);
			return new Response(
				JSON.stringify({
					model: reader.model,
					choices: [
						{
							finish_reason: "stop",
							message: { role: "assistant", content: JSON.stringify(output()) },
						},
					],
					usage: { prompt_tokens: 300, completion_tokens: 200 },
				}),
				{ status: 200 },
			);
		};
		const live = await runIntake(project(), reader, {
			mode: "live",
			key: "sk-test-123456789",
			transport,
		});
		expect(calls).toBe(1);
		expect(live.proposal.reader.usage).toEqual({ input: 300, output: 200 });
		const rec = live.recorded;
		if (!rec) throw Error("no record");
		const replay = await runIntake(project(), reader, {
			mode: "replay",
			records: new Map([[rec.request_hash, rec]]),
		});
		expect({ ...replay.proposal, reader: null }).toEqual({
			...live.proposal,
			reader: null,
		});
		await expect(
			runIntake(
				buildProject([{ name: "x.md", data: "other project text" }]),
				reader,
				{ mode: "replay", records: new Map([[rec.request_hash, rec]]) },
			),
		).rejects.toThrow(/No recorded answer/);
		expect(requestHash(requestBody(reader, planRead(project(), reader)))).toBe(
			rec.request_hash,
		);
	});
	it("the bundled examples replay without network and every shown quote verifies", async () => {
		for (const name of ["bolsillo", "nimbo"]) {
			const recs = exampleRecords(name);
			expect(recs.size).toBe(1);
			const p = exampleProject(name);
			const r = await runIntake(
				p,
				{
					...reader,
					baseUrl: "https://api.subq.ai/v1",
					maxOutputTokens: 32000,
				},
				{ mode: "replay", records: recs },
			);
			expect(schemaErrors(r.proposal)).toBeNull();
			expect(r.proposal.claims.length).toBeGreaterThan(0);
			expect(reverify(p, r.proposal)).toEqual([]);
		}
	});
});

describe("model settings and the sentinel key", () => {
	const SENTINEL = "sk-SENTINEL-t09-never-on-disk-7f3a9c";
	let server: ReturnType<typeof createServer>;
	const root = mkdtempSync(join(tmpdir(), "intake-room-"));
	afterAll(() => {
		server?.close();
		rmSync(root, { recursive: true, force: true });
	});
	const seen: string[] = [];
	const responsesSeen: string[] = [];
	const transport = async (url: string, init: RequestInit) => {
		seen.push(String((init.headers as Record<string, string>).Authorization));
		if (url.endsWith("/models"))
			return new Response(
				JSON.stringify({ data: [{ id: "subq-savant-1.4" }] }),
				{ status: 200 },
			);
		const body = JSON.parse(String(init.body));
		const text = body.messages[1].content as string;
		// Respuesta válida para el ejemplo cargado: cita la primera línea con texto.
		const m = text.match(/=== FILE: (\S+) .*\nL1\| (.+)/);
		const out = output();
		out.claims = m
			? [
					{
						id: "1",
						claim: "first line",
						file: m[1] as string,
						line: 1,
						quote: m[2] as string,
					},
				]
			: [];
		out.contradictions = [];
		out.objections = [];
		out.changes = [];
		return new Response(
			JSON.stringify({
				model: "subq-savant-1.4",
				choices: [
					{
						finish_reason: "stop",
						message: { role: "assistant", content: JSON.stringify(out) },
					},
				],
				usage: { prompt_tokens: 10, completion_tokens: 10 },
			}),
			{ status: 200 },
		);
	};
	async function call(method: string, path: string, body?: unknown) {
		const port = (server.address() as { port: number }).port;
		return new Promise<{ status: number; json: Record<string, unknown> }>(
			(resolve, reject) => {
				const data = body === undefined ? undefined : JSON.stringify(body);
				const req = request(
					{
						host: "127.0.0.1",
						port,
						method,
						path,
						headers: {
							Host: `127.0.0.1:${port}`,
							...(data
								? {
										"Content-Type": "application/json",
										"Content-Length": Buffer.byteLength(data),
									}
								: {}),
						},
					},
					(res) => {
						const chunks: Buffer[] = [];
						res.on("data", (c) => chunks.push(c));
						res.on("end", () => {
							const t = Buffer.concat(chunks).toString();
							resolve({
								status: res.statusCode ?? 0,
								json:
									t.startsWith("{") || t.startsWith("[")
										? JSON.parse(t)
										: { html: t },
							});
						});
					},
				);
				req.on("error", reject);
				req.end(data);
			},
		);
	}
	it("defaults: Savant reads, Snap decides", () => {
		const s = createModelStore({}).view();
		expect(s.reader.model).toBe("subq-savant-1.4");
		expect(s.decider.model).toBe("subq-snap-1.3");
		expect(s.reader.hasKey).toBe(false);
	});
	it("rejects unsafe endpoints and takes a key from an env var by name", () => {
		const st = createModelStore({ MY_KEY: SENTINEL });
		expect(() =>
			st.update("reader", { baseUrl: "http://evil.example/v1" }),
		).toThrow(/https/);
		expect(() =>
			st.update("reader", { baseUrl: "https://u:p@x.example/v1" }),
		).toThrow(/credentials/);
		expect(st.update("reader", { envName: "MY_KEY" }).hasKey).toBe(true);
		expect(JSON.stringify(st.view())).not.toContain(SENTINEL);
	});
	it("a full flow never writes, logs or returns the key", async () => {
		const logs: string[] = [];
		const orig = { log: console.log, error: console.error, warn: console.warn };
		for (const k of ["log", "error", "warn"] as const)
			console[k] = (...a: unknown[]) => logs.push(a.map(String).join(" "));
		try {
			const room = projectRoom({ root, transport, env: {} });
			server = createServer((req, res) => {
				room(req, res).then((done) => {
					if (!done) {
						res.writeHead(404);
						res.end();
					}
				});
			});
			server.listen(0, "127.0.0.1");
			await once(server, "listening");
			const responses = responsesSeen;
			const r = async (m: string, p: string, b?: unknown) => {
				const x = await call(m, p, b);
				responses.push(JSON.stringify(x.json));
				return x;
			};
			expect((await r("GET", "/project")).json.html).toMatch(/project-room/);
			expect(
				(await r("POST", "/api/intake/read", { id: "missing", mode: "live" }))
					.status,
			).toBe(404);
			const ex = await r("POST", "/api/intake/example", { name: "nimbo" });
			expect(ex.status).toBe(200);
			const id = ex.json.id as string;
			const noKey = await r("POST", "/api/intake/read", { id, mode: "live" });
			expect(noKey.status).toBe(400);
			expect(String(noKey.json.error)).toMatch(/manual form or Replay/);
			expect(
				(await r("POST", "/api/model", { role: "reader", key: SENTINEL })).json,
			).toMatchObject({ settings: { hasKey: true, keySource: "typed" } });
			expect(
				(await r("POST", "/api/model/test", { role: "reader" })).json,
			).toMatchObject({ ok: true });
			const live = await r("POST", "/api/intake/read", { id, mode: "live" });
			expect(live.status).toBe(200);
			expect(schemaErrors(live.json)).toBeNull();
			expect(
				(await r("POST", "/api/intake/read", { id, mode: "replay" })).status,
			).toBe(200);
			const manual = await r("POST", "/api/intake/manual", { id });
			expect(
				(await r("POST", "/api/intake/save", { id, proposal: live.json })).json,
			).toEqual({ ok: true });
			const bad = structuredClone(live.json) as { claims: { quote: string }[] };
			if (bad.claims[0])
				bad.claims[0].quote = "a quote that is not in the file";
			expect(
				(await r("POST", "/api/intake/save", { id, proposal: bad })).status,
			).toBe(400);
			const up = await r("POST", "/api/intake/load", {
				text: "One idea in a paragraph about a bakery.",
				files: [{ name: "../x.md", text: "x" }],
			});
			expect(up.status).toBe(400);
			const ok = await r("POST", "/api/intake/load", {
				text: "One idea in a paragraph about a bakery.",
				files: [{ name: "img.png", base64: "iVBORw0K" }],
			});
			expect(ok.json.skipped).toEqual([
				{ name: "img.png", reason: "not a text format (.png)" },
			]);
			expect(manual.json.reader).toMatchObject({ mode: "manual" });
			expect(seen.every((h) => h === `Bearer ${SENTINEL}`)).toBe(true);
			expect(seen.length).toBe(2);
		} finally {
			Object.assign(console, orig);
		}
		// Grep the run folder, receipts and logs for the sentinel.
		const files: string[] = [];
		const walk = (d: string) => {
			for (const n of readdirSync(d)) {
				const f = join(d, n);
				if (statSync(f).isDirectory()) walk(f);
				else files.push(f);
			}
		};
		walk(root);
		expect(files.some((f) => f.endsWith("receipt.json"))).toBe(true);
		expect(files.some((f) => f.endsWith("proposal.json"))).toBe(true);
		for (const f of files)
			expect(readFileSync(f).includes(Buffer.from(SENTINEL)), f).toBe(false);
		expect(logs.join("\n")).not.toContain(SENTINEL);
		expect(responsesSeen.join("\n")).not.toContain(SENTINEL);
		expect(existsSync(join(root, "runs/user/.gitignore"))).toBe(true);
	});
});
