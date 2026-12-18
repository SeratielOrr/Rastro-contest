// Ajustes de modelo por rol (lector y decisor). La llave vive solo en la memoria de este proceso:
// nunca se escribe en disco, registros, recibos ni el paquete. Las respuestas solo dicen si hay llave.
export type Role = "reader" | "decider";
export interface ModelSettings {
	baseUrl: string;
	model: string;
	contextTokens: number;
	keySource: "none" | "typed" | "env";
	envName: string | null;
}
export const DEFAULTS: Record<Role, ModelSettings> = {
	reader: {
		baseUrl: "https://api.subq.ai/v1",
		model: "subq-savant-1.4",
		contextTokens: 4_000_000,
		keySource: "none",
		envName: null,
	},
	decider: {
		baseUrl: "https://api.subq.ai/v1",
		model: "subq-snap-1.3",
		contextTokens: 32_000,
		keySource: "none",
		envName: null,
	},
};
export class SettingsError extends Error {}

const ENV = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
export function createModelStore(env: NodeJS.ProcessEnv = process.env) {
	const settings: Record<Role, ModelSettings> = structuredClone(DEFAULTS);
	const keys = new Map<Role, string>();
	const role = (r: unknown): Role => {
		if (r !== "reader" && r !== "decider")
			throw new SettingsError("Role must be reader or decider.");
		return r;
	};
	return {
		role,
		// Vista pública: nunca contiene la llave.
		view() {
			const out = {} as Record<Role, ModelSettings & { hasKey: boolean }>;
			for (const r of ["reader", "decider"] as const)
				out[r] = { ...settings[r], hasKey: this.key(r) !== null };
			return out;
		},
		update(r: Role, input: Record<string, unknown>) {
			const s = { ...settings[r] };
			if (input.baseUrl !== undefined) {
				let u: URL;
				try {
					u = new URL(String(input.baseUrl));
				} catch {
					throw new SettingsError("Base URL is not a valid URL.");
				}
				const local = u.hostname === "127.0.0.1" || u.hostname === "localhost";
				if (u.protocol !== "https:" && !(u.protocol === "http:" && local))
					throw new SettingsError(
						"Base URL must use https (http only for localhost).",
					);
				if (u.username || u.password || u.search || u.hash)
					throw new SettingsError(
						"Base URL must not contain credentials, a query or a fragment.",
					);
				s.baseUrl = u.toString().replace(/\/+$/, "");
			}
			if (input.model !== undefined) {
				const m = String(input.model).trim();
				if (!/^[\w.:/@-]{1,120}$/.test(m))
					throw new SettingsError("Model name has unexpected characters.");
				s.model = m;
			}
			if (input.contextTokens !== undefined) {
				const n = Number(input.contextTokens);
				if (!Number.isSafeInteger(n) || n < 1000 || n > 20_000_000)
					throw new SettingsError(
						"Context size must be a whole number between 1,000 and 20,000,000 tokens.",
					);
				s.contextTokens = n;
			}
			if (
				input.envName !== undefined &&
				input.envName !== null &&
				input.envName !== ""
			) {
				const e = String(input.envName);
				if (!ENV.test(e))
					throw new SettingsError("Environment variable name is not valid.");
				s.envName = e;
				s.keySource = "env";
				keys.delete(r);
			}
			if (typeof input.key === "string" && input.key !== "") {
				const k = input.key.trim();
				if (k.length < 8 || /\s/.test(k))
					throw new SettingsError("The key looks incomplete.");
				keys.set(r, k);
				s.keySource = "typed";
				s.envName = null;
			}
			if (input.clearKey === true) {
				keys.delete(r);
				s.keySource = "none";
				s.envName = null;
			}
			settings[r] = s;
			return this.view()[r];
		},
		reset(r: Role) {
			settings[r] = structuredClone(DEFAULTS[r]);
			keys.delete(r);
		},
		settings: (r: Role) => ({ ...settings[r] }),
		key(r: Role): string | null {
			const s = settings[r];
			if (s.keySource === "typed") return keys.get(r) ?? null;
			if (s.keySource === "env" && s.envName) {
				const v = env[s.envName]?.trim();
				return v && !/\s/.test(v) ? v : null;
			}
			return null;
		},
	};
}
export type ModelStore = ReturnType<typeof createModelStore>;

// Un solo almacén por proceso del servidor: lo comparten las rutas de intake.ts y model.ts.
let session: ModelStore | undefined;
export function sessionStore() {
	session ??= createModelStore();
	return session;
}
