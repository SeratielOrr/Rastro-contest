import { createHash, randomBytes } from "node:crypto";
import {
	mkdirSync,
	writeFileSync,
	existsSync,
	readFileSync,
	readdirSync,
	statSync,
	lstatSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { inflateRawSync } from "node:zlib";

// Límites de carga (también se citan en docs/PROJECT-INTAKE.md).
export const LIMITS = {
	maxFiles: 2000,
	maxFileBytes: 2 * 1024 * 1024,
	maxTotalBytes: 24 * 1024 * 1024,
	maxZipEntries: 4000,
	maxNameLength: 240,
};

export interface ProjectFile {
	name: string;
	text: string;
	lines: number;
	bytes: number;
	sha256: string;
	converted?: "html-to-text";
}
export interface Skipped {
	name: string;
	reason: string;
}
export interface Project {
	id: string;
	files: ProjectFile[];
	skipped: Skipped[];
	tokens_estimate: number;
}
export interface Entry {
	name: string;
	data: Uint8Array | string;
}

export class IntakeError extends Error {
	readonly status: number;
	constructor(message: string, status = 400) {
		super(message);
		this.name = "IntakeError";
		this.status = status;
	}
}

const TEXT = new Set(
	"md markdown mdx txt text rst adoc html htm xhtml json jsonl yaml yml toml ini cfg conf csv tsv env.example js mjs cjs ts tsx jsx mts cts py rb go rs java kt kts swift c h cc cpp hpp cs php sh bash zsh ps1 psm1 bat sql css scss sass less vue svelte astro lua r pl ex exs erl hs scala dart graphql gql proto tf xml".split(
		" ",
	),
);
const BARE =
	/^(readme|license|licence|changelog|contributing|authors|notice|copying|dockerfile|makefile|procfile|gemfile)$/i;
const IGNORED_DIRS = new Set([
	".git",
	"node_modules",
	".hg",
	".svn",
	"__pycache__",
	".venv",
	"venv",
	"dist",
	"build",
	".next",
	".cache",
	"coverage",
]);

export const sha256 = (v: string | Uint8Array) =>
	createHash("sha256").update(v).digest("hex");
// Estimación local: ~3.6 caracteres por token (declarada; se compara con usage tras una llamada real).
export const estimateTokens = (chars: number) => Math.ceil(chars / 3.6);

// Ruta relativa segura: sin unidades, sin raíz, sin «..»; separador «/».
export function safeName(raw: string): string {
	const name = raw.replaceAll("\\", "/").replace(/^\.\/+/, "");
	if (!name || name.length > LIMITS.maxNameLength)
		throw new IntakeError(`File name too long or empty: ${raw.slice(0, 80)}`);
	if (
		[...name].some(
			(ch) => (ch.codePointAt(0) ?? 0) < 32 || '<>:"|?*'.includes(ch),
		) ||
		/^[a-zA-Z]:/.test(name) ||
		name.startsWith("/")
	)
		throw new IntakeError(`Unsafe file name: ${raw.slice(0, 80)}`);
	const parts = name.split("/");
	if (parts.some((p) => p === ".." || p === "." || p === ""))
		throw new IntakeError(`Unsafe file path: ${raw.slice(0, 80)}`);
	return parts.join("/");
}

const extOf = (name: string) => {
	const base = name.split("/").at(-1) ?? name;
	if (base.endsWith(".env.example")) return "env.example";
	const i = base.lastIndexOf(".");
	return i <= 0 ? "" : base.slice(i + 1).toLowerCase();
};

const ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	mdash: "—",
	ndash: "–",
	hellip: "…",
	copy: "©",
	reg: "®",
	trade: "™",
	laquo: "«",
	raquo: "»",
	rsquo: "’",
	lsquo: "‘",
	rdquo: "”",
	ldquo: "“",
	middot: "·",
	bull: "•",
};
export function htmlToText(html: string): string {
	return html
		.replace(/<!--[\s\S]*?-->/g, " ")
		.replace(
			/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1\s*>/gi,
			" ",
		)
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(
			/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|blockquote|pre|ul|ol|table|nav|main|aside|dt|dd|figcaption|summary|details|button|a)\s*>/gi,
			(m) => (/^<\/a/i.test(m) ? " " : "\n"),
		)
		.replace(/<(li)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, "\n- ")
		.replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, " ")
		.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
			if (e[0] === "#") {
				const n =
					e[1]?.toLowerCase() === "x"
						? Number.parseInt(e.slice(2), 16)
						: Number(e.slice(1));
				return Number.isFinite(n) && n > 0 && n < 0x110000
					? String.fromCodePoint(n)
					: m;
			}
			return ENTITIES[e.toLowerCase()] ?? m;
		})
		.split("\n")
		.map((l) => l.replace(/[ \t\f\v\u00a0]+/g, " ").trim())
		.filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== ""))
		.join("\n")
		.trim()
		.concat("\n");
}

const lineCount = (t: string) =>
	t === "" ? 0 : t.split(/\r?\n/).length - (/\r?\n$/.test(t) ? 1 : 0);

// Lector mínimo de zip (almacenado y deflate), sin dependencias.
export function unzip(buf: Uint8Array): Entry[] {
	const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
	let eocd = -1;
	for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--)
		if (b.readUInt32LE(i) === 0x06054b50) {
			eocd = i;
			break;
		}
	if (eocd < 0) throw new IntakeError("Not a valid zip file.");
	const count = b.readUInt16LE(eocd + 10);
	if (count > LIMITS.maxZipEntries)
		throw new IntakeError(
			`The zip has more than ${LIMITS.maxZipEntries} entries.`,
			413,
		);
	let p = b.readUInt32LE(eocd + 16);
	const out: Entry[] = [];
	let total = 0;
	for (let k = 0; k < count; k++) {
		if (p + 46 > b.length || b.readUInt32LE(p) !== 0x02014b50)
			throw new IntakeError("Corrupt zip directory.");
		const flags = b.readUInt16LE(p + 8),
			method = b.readUInt16LE(p + 10),
			csize = b.readUInt32LE(p + 20),
			usize = b.readUInt32LE(p + 24),
			nlen = b.readUInt16LE(p + 28),
			xlen = b.readUInt16LE(p + 30),
			clen = b.readUInt16LE(p + 32),
			local = b.readUInt32LE(p + 42);
		const name = b.subarray(p + 46, p + 46 + nlen).toString("utf8");
		p += 46 + nlen + xlen + clen;
		if (name.endsWith("/")) continue;
		if (flags & 1) {
			out.push({ name, data: new Uint8Array(0) });
			throw new IntakeError(
				`Encrypted zip entries are not supported (${name.slice(0, 80)}).`,
			);
		}
		if (usize > LIMITS.maxFileBytes) {
			out.push({ name: `\u0000skip:${name}`, data: "" });
			continue;
		}
		total += usize;
		if (total > LIMITS.maxTotalBytes)
			throw new IntakeError(
				`The zip expands to more than ${LIMITS.maxTotalBytes / 1048576} MB.`,
				413,
			);
		const lh = local;
		if (b.readUInt32LE(lh) !== 0x04034b50)
			throw new IntakeError("Corrupt zip entry.");
		const start = lh + 30 + b.readUInt16LE(lh + 26) + b.readUInt16LE(lh + 28);
		const raw = b.subarray(start, start + csize);
		let data: Buffer;
		if (method === 0) data = Buffer.from(raw);
		else if (method === 8)
			data = inflateRawSync(raw, { maxOutputLength: LIMITS.maxFileBytes });
		else {
			out.push({ name: `\u0000method:${name}`, data: "" });
			continue;
		}
		if (data.length !== usize)
			throw new IntakeError("Zip entry size does not match its header.");
		out.push({ name, data });
	}
	return out;
}

// Convierte entradas (texto pegado, archivos, carpeta o zip) en un proyecto. Nada se omite en silencio.
export function buildProject(entries: Entry[], id = newId()): Project {
	const files: ProjectFile[] = [];
	const skipped: Skipped[] = [];
	const flat: Entry[] = [];
	for (const e of entries) {
		if (
			typeof e.name === "string" &&
			/\.zip$/i.test(e.name) &&
			typeof e.data !== "string"
		) {
			for (const z of unzip(e.data)) {
				if (z.name.startsWith("\u0000skip:"))
					skipped.push({
						name: `${e.name}/${z.name.slice(6)}`,
						reason: `larger than ${LIMITS.maxFileBytes / 1048576} MB`,
					});
				else if (z.name.startsWith("\u0000method:"))
					skipped.push({
						name: `${e.name}/${z.name.slice(8)}`,
						reason: "unsupported zip compression",
					});
				else flat.push(z);
			}
		} else flat.push(e);
	}
	if (flat.length > LIMITS.maxFiles)
		throw new IntakeError(
			`Too many files (${flat.length}); the limit is ${LIMITS.maxFiles}.`,
			413,
		);
	let total = 0;
	const seen = new Set<string>();
	for (const e of flat) {
		const name = safeName(e.name);
		if (seen.has(name)) throw new IntakeError(`Duplicate file name: ${name}`);
		seen.add(name);
		const dirs = name.split("/").slice(0, -1);
		const ignoredDir = dirs.find((d) => IGNORED_DIRS.has(d));
		if (ignoredDir) {
			skipped.push({
				name,
				reason: `inside ${ignoredDir}/ (dependency, build or version-control folder)`,
			});
			continue;
		}
		const bytes =
			typeof e.data === "string"
				? Buffer.byteLength(e.data)
				: e.data.byteLength;
		total += bytes;
		if (total > LIMITS.maxTotalBytes)
			throw new IntakeError(
				`The project is larger than ${LIMITS.maxTotalBytes / 1048576} MB.`,
				413,
			);
		const ext = extOf(name);
		const base = name.split("/").at(-1) ?? name;
		if (!TEXT.has(ext) && !(ext === "" && BARE.test(base))) {
			skipped.push({
				name,
				reason: ext
					? `not a text format (.${ext})`
					: "no extension and not a known text file",
			});
			continue;
		}
		if (bytes > LIMITS.maxFileBytes) {
			skipped.push({
				name,
				reason: `larger than ${LIMITS.maxFileBytes / 1048576} MB`,
			});
			continue;
		}
		let text: string;
		if (typeof e.data === "string") text = e.data;
		else {
			try {
				text = new TextDecoder("utf-8", { fatal: true }).decode(e.data);
			} catch {
				skipped.push({ name, reason: "not valid UTF-8 text" });
				continue;
			}
		}
		if (text.includes("\u0000")) {
			skipped.push({ name, reason: "binary content (NUL bytes)" });
			continue;
		}
		text = text.replace(/^\uFEFF/, "");
		let converted: ProjectFile["converted"];
		if (ext === "html" || ext === "htm" || ext === "xhtml") {
			text = htmlToText(text);
			converted = "html-to-text";
		}
		if (!text.trim()) {
			skipped.push({ name, reason: "empty after reading" });
			continue;
		}
		files.push({
			name,
			text,
			lines: lineCount(text),
			bytes: Buffer.byteLength(text),
			sha256: sha256(text),
			...(converted ? { converted } : {}),
		});
	}
	files.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
	const chars = files.reduce(
		(n, f) => n + f.text.length + f.name.length + 40 + f.lines * 6,
		0,
	);
	return { id, files, skipped, tokens_estimate: estimateTokens(chars) };
}

export function newId() {
	return `p-${new Date().toISOString().slice(0, 10)}-${randomBytes(4).toString("hex")}`;
}
export const validId = (id: unknown): id is string =>
	typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id);

// runs/user/<id>/project/: carpeta local, ignorada por git (se escribe un .gitignore propio).
export function userRunsDir(root: string) {
	const dir = join(root, "runs", "user");
	mkdirSync(dir, { recursive: true });
	const gi = join(dir, ".gitignore");
	if (!existsSync(gi))
		writeFileSync(gi, "# Local user projects; never committed.\n*\n");
	return dir;
}
export function storeProject(root: string, project: Project) {
	if (!validId(project.id)) throw new IntakeError("Invalid project id.");
	const base = join(userRunsDir(root), project.id);
	const dir = join(base, "project");
	for (const f of project.files) {
		const path = join(dir, ...f.name.split("/"));
		if (relative(dir, path).startsWith(".."))
			throw new IntakeError("Unsafe path.");
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, f.text);
	}
	const { files, ...rest } = project;
	writeFileSync(
		join(base, "project.json"),
		`${JSON.stringify({ ...rest, files: files.map(({ text: _t, ...m }) => m) }, null, 1)}\n`,
	);
	return base;
}
export function loadStored(root: string, id: string): Project {
	if (!validId(id)) throw new IntakeError("Invalid project id.");
	const base = join(root, "runs", "user", id);
	if (!existsSync(join(base, "project.json")))
		throw new IntakeError("Project not found.", 404);
	const meta = JSON.parse(readFileSync(join(base, "project.json"), "utf8"));
	const files: ProjectFile[] = meta.files.map(
		(m: Omit<ProjectFile, "text">) => ({
			...m,
			text: readFileSync(join(base, "project", ...m.name.split("/")), "utf8"),
		}),
	);
	return { ...meta, files };
}

// Lee una carpeta local (CLI). No sigue enlaces simbólicos.
export function readFolder(dir: string): Entry[] {
	const out: Entry[] = [];
	const walk = (d: string) => {
		for (const name of readdirSync(d).sort()) {
			const full = join(d, name);
			const st = lstatSync(full);
			if (st.isSymbolicLink()) continue;
			const rel = relative(dir, full).replaceAll("\\", "/");
			if (st.isDirectory()) {
				if (IGNORED_DIRS.has(name))
					out.push({ name: `${rel}/.skipped`, data: "" });
				else walk(full);
			} else if (statSync(full).size > LIMITS.maxFileBytes)
				out.push({ name: rel, data: new Uint8Array(LIMITS.maxFileBytes + 1) });
			else out.push({ name: rel, data: readFileSync(full) });
		}
	};
	walk(dir);
	return out;
}
