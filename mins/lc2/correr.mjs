// LC-2 (T02) · Único script de LC-2 que abre la red. Sin --red solo arma el plan desde la caché y dice qué falta.
// Uso:
//   node mins/lc2/correr.mjs --id piloto [--red]
//   node mins/lc2/correr.mjs --id confirmar --corrida <dir con decisiones.jsonl y difusion.jsonl> --mundo <dir con trabajo.jsonl> [--red]
// Confirmar exige protocolo «frozen» y sin cambios sin commit en mins/lc2; corre primero los controles (K0 y barajado), los califica,
// y solo si el barajado pasa sigue con K1-K3. Cuentas SubQ 3 y SubQ 2 (nunca «SubQ»); caché por huella en mins/raw/.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { CONGELADOS, LC2, RAIZ, arg, archivoProtocolo, escribir, escribirJSON, flag, huellasCongeladas, leerProtocolo, sePuedeLlamar, sha, solo429, textoProtocolo } from "./comun-lc2.mjs";
import { clave as hacerClave, costuras } from "./keys.mjs";
import { contexto, mapasM, peticion, siguienteM } from "./tareas.mjs";
import { calificar } from "./calificar.mjs";

if (arg("--base", null)) process.env.LC2_BASE = arg("--base", null);
const P = leerProtocolo(), ID = arg("--id", "piloto"), RED = flag("--red"), DIR = join(LC2, "resultados", ID), PILOTO = ID.startsWith("piloto"), SOLO = arg("--solo", null);
const CORTO = P.presupuesto.contexto_corto_tokens;
const rawDe = (h) => { const p = join(RAIZ, "mins/raw", h + ".json"); return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null; };
const ok = (h) => rawDe(h)?.estado_final === "ok";
const R429 = !!P.llamada.reintentar429, SIMULT = P.llamada.simultaneas_por_cuenta ?? Number(arg("--simultaneas", 3));
const llamable = (h) => sePuedeLlamar(rawDe(h), !PILOTO, R429);
const ARCH_CONG = P.protocolo === "lc2-v1.1" ? "CONGELADO.json" : `CONGELADO-${P.protocolo}.json`;
const git = (...a) => execFileSync("git", a, { cwd: RAIZ, encoding: "utf8" }).trim();

// Datos de la corrida
const D = PILOTO ? P.datos.piloto : { ...P.datos.confirmar, corrida: P.datos.confirmar.corrida_ruta ?? arg("--corrida", "mins/corridas-contest/bolsillo-b"), mundo: P.datos.confirmar.mundo_ruta ?? arg("--mundo", "mins/corridas-1.1/bolsillo-10000") };
if (!D.corrida || !D.mundo) { console.log("confirmar necesita --corrida y --mundo (R4 bolsillo-b de T19)"); process.exit(2); }
const { clave, corrida } = hacerClave({ corrida: D.corrida, mundo: D.mundo, pack: D.pack });
if (clave.barajado_azar) clave.barajado_azar = (await import("./keys.mjs")).azarBarajado(corrida.filas, clave.K1.celdas, 1000);
const ctx = contexto({ corrida, clave, dirPack: D.pack });
const S = costuras(D.pack);

// Congelado (solo confirmar, P3 B2): contenido de cada archivo congelado igual al de CONGELADO.json; entradas iguales al manifiesto previo,
// que debe estar en un commit antes de la primera llamada.
let congelado = null;
const RUTA_PREVIO = join(DIR, "manifiesto-previo.json");
if (!PILOTO) {
	if (P.estado !== "frozen") { console.log("el protocolo no está congelado (estado != frozen); no se corre confirmar"); process.exit(2); }
	if (SOLO) { console.log("--solo no se permite en confirmar"); process.exit(2); }
	if (git("status", "--porcelain", "--", "mins/lc2/" + ARCH_CONG)) { console.log("archivo de congelado sin commit"); process.exit(2); }
	const C = JSON.parse(readFileSync(join(LC2, ARCH_CONG), "utf8")), ahora = huellasCongeladas();
	C.commit = git("log", "-1", "--format=%H", "--", "mins/lc2/" + ARCH_CONG);
	if (!C.commit || C.protocolo !== P.protocolo) { console.log(ARCH_CONG + " no está en un commit o no es de " + P.protocolo); process.exit(2); }
	const distintos = CONGELADOS.filter((p) => C.archivos[p] !== ahora[p]);
	if (distintos.length || Object.keys(C.archivos).length !== CONGELADOS.length) { console.log("archivos distintos del congelado " + C.commit + ":\n" + distintos.join("\n")); process.exit(2); }
	congelado = { commit: C.commit, protocolo: C.protocolo, sha256_protocolo: sha(textoProtocolo()), archivos: ahora };
	if (clave.filas !== 10000) console.log(`AVISO: la corrida tiene ${clave.filas} filas (no 10,000); debe estar declarado en el manifiesto previo antes de la primera llamada`);
}

// Trabajos simples por fase
const R = P.repeticiones, reps = (n) => Array.from({ length: n }, (_, i) => i + 1);
function simples(fase) {
	const L = [];
	if (PILOTO) {
		if (fase === "controles") L.push(peticion(ctx, { tarea: "K0", cond: "L", rep: 1, etapa: "K0-L" }));
		if (fase === "tareas") {
			for (const c of ["L", "R", "R+"]) L.push(peticion(ctx, { tarea: "K1", cond: c, rep: 1, etapa: "K1-" + c }));
			L.push(peticion(ctx, { tarea: "K1", cond: "L", rep: 1, cod: "compact", etapa: "K1-L-compact" }));
			for (const t of ["K2", "K3"]) for (const c of ["L", "R"]) L.push(peticion(ctx, { tarea: t, cond: c, rep: 1, etapa: t + "-" + c }));
		}
		return L;
	}
	if (fase === "controles") for (const r of reps(R)) { L.push(peticion(ctx, { tarea: "K0", cond: "L", rep: r, etapa: "K0-L" })); L.push(peticion(ctx, { tarea: "BAR", cond: "L", rep: r, etapa: "BAR-L" })); }
	if (fase === "tareas") for (const t of ["K1", "K2", "K3"]) for (const c of ["L", "S", "R", "R+"]) for (const r of reps(R)) L.push(peticion(ctx, { tarea: t, cond: c, rep: r, etapa: `${t}-${c}` }));
	return L;
}
const gruposM = () => (PILOTO ? [{ tarea: "K1", rep: 1, limite: 1 }] : ["K1", "K2", "K3"].flatMap((t) => reps(R).map((r) => ({ tarea: t, rep: r }))));

// Topes
const TOPES = PILOTO ? { total: P.corridas["R6-piloto"].tope_savant } : { largas: P.corridas.R6.tope_largas + P.corridas.R7.tope_largas, cortas: P.corridas.R6.tope_cortas };
const FAMILIA = PILOTO ? "R6-piloto" : "R6+R7", RUTA_CUENTA = join(LC2, "resultados", "llamadas.json");
const CUENTA = existsSync(RUTA_CUENTA) ? JSON.parse(readFileSync(RUTA_CUENTA, "utf8")) : {};
const usados = (CUENTA[FAMILIA] ??= { largas: 0, cortas: 0 });
const guardarCuenta = () => escribirJSON(RUTA_CUENTA, CUENTA);
const esLarga = (t) => t.est_tokens > CORTO;
function revisarTope(pend) {
	const n = { largas: pend.filter(esLarga).length, cortas: pend.filter((t) => !esLarga(t)).length };
	if (TOPES.total !== undefined && usados.largas + usados.cortas + n.largas + n.cortas > TOPES.total) return `tope ${TOPES.total} llamadas: usadas ${usados.largas + usados.cortas}, pide ${n.largas + n.cortas}`;
	if (TOPES.largas !== undefined && usados.largas + n.largas > TOPES.largas) return `tope largas ${TOPES.largas}: usadas ${usados.largas}, pide ${n.largas}`;
	if (TOPES.cortas !== undefined && usados.cortas + n.cortas > TOPES.cortas) return `tope cortas ${TOPES.cortas}: usadas ${usados.cortas}, pide ${n.cortas}`;
	return null;
}
let red = null;
async function ejecutar(trabajos, etiqueta) {
	const pend = trabajos.filter((t) => llamable(t.huella) && (!SOLO || t.etapa === SOLO));
	if (!RED || !pend.length) return { pendientes: pend.length };
	if (!PILOTO) exigirPrevio();
	const motivo = revisarTope(pend); if (motivo) { console.log("ALTO: " + motivo); bitacora(`ALTO ${etiqueta}: ${motivo}`); process.exit(4); }
	red ??= await import(pathToFileURL(join(RAIZ, "mins/scripts/red.mjs")).href);
	if (!manifiesto.primera_llamada) { manifiesto.primera_llamada = new Date().toISOString(); guardar(); }
	const opc = { cuentas: { savant: [{ etiqueta: "SubQ 3", simultaneas: SIMULT }, { etiqueta: "SubQ 2", simultaneas: SIMULT }] },
		urls: { savant: P.modelo.url }, prohibida: P.cuentas.prohibida, limite: Date.parse(P.cuentas.limite_gratis ?? "2026-12-14T01:59:00-06:00"), tope: pend.length, etiqueta: "lc2-" + ID + "-" + etiqueta };
	let r = await red.correr(pend.map((t) => ({ ...t })), opc);
	// lc2-v2: un 429 sin respuesta del modelo se vuelve a pedir con espera creciente hasta que conteste (o el límite de hora).
	for (let ronda = 0; R429; ronda++) {
		const otra = pend.filter((t) => solo429(rawDe(t.huella)));
		if (!otra.length || Date.now() >= opc.limite) break;
		const espera = Math.min(300, 30 * 2 ** ronda);
		bitacora(`${etiqueta}: ${otra.length} con 429, espera ${espera} s (ronda ${ronda + 1})`);
		await new Promise((ok) => setTimeout(ok, espera * 1000));
		const r2 = await red.correr(otra.map((t) => ({ ...t })), { ...opc, tope: otra.length });
		r = { hechos: r.hechos + r2.hechos, llamadas: r.llamadas + r2.llamadas, malos: r2.malos + pend.filter((t) => rawDe(t.huella)?.estado_final !== "ok").length - r2.malos, sin_hacer: r2.sin_hacer, rondas_429: ronda + 1 };
	}
	for (const t of pend) if (rawDe(t.huella)) usados[esLarga(t) ? "largas" : "cortas"]++;
	usados.intentos_429 = (usados.intentos_429 ?? 0) + (r.rondas_429 ? r.llamadas - pend.length : 0);
	guardarCuenta();
	bitacora(`${etiqueta}: ${JSON.stringify(r)}`);
	return r;
}
// Manifiesto previo: congelado + entradas + plan. Se escribe con --preparar; con --red debe estar en un commit y coincidir.
function previo() { return { id: ID, protocolo: P.protocolo, archivo_protocolo: archivoProtocolo(), congelado, entradas: { corrida: D.corrida, mundo: D.mundo, pack: D.pack, sha256: clave.sha256, filas: clave.filas, sha256_pack: S.sha256_pack },
	sha256_clave: sha(JSON.stringify(clave)), fingerprints: [...new Set(plan.todas)].length }; }
function exigirPrevio() {
	if (!existsSync(RUTA_PREVIO)) { console.log("falta manifiesto-previo.json: corre --preparar y haz commit antes de llamar"); process.exit(2); }
	const rel = "mins/lc2/resultados/" + ID + "/manifiesto-previo.json";
	try { execFileSync("git", ["ls-files", "--error-unmatch", rel], { cwd: RAIZ, stdio: "ignore" }); } catch { console.log("manifiesto-previo.json no está en un commit"); process.exit(2); }
	if (git("status", "--porcelain", "--", rel)) { console.log("manifiesto-previo.json tiene cambios sin commit"); process.exit(2); }
	const p = JSON.parse(readFileSync(RUTA_PREVIO, "utf8")), a = previo();
	for (const k of ["protocolo", "congelado", "entradas", "sha256_clave"]) if (JSON.stringify(p[k]) !== JSON.stringify(a[k])) { console.log("el manifiesto previo no coincide en " + k); process.exit(2); }
}
function bitacora(linea) { appendFileSync(join(LC2, "BITACORA.md"), `- ${new Date().toISOString()} · ${ID} · ${linea}\n`); }

// Manifiesto y plan
const manifiesto = existsSync(join(DIR, "manifiesto.json")) ? JSON.parse(readFileSync(join(DIR, "manifiesto.json"), "utf8")) : {};
Object.assign(manifiesto, { id: ID, protocolo: P.protocolo, congelado: manifiesto.congelado ?? congelado, datos: { corrida: D.corrida, mundo: D.mundo, pack: D.pack, sha256: clave.sha256, filas: clave.filas, sha256_pack: S.sha256_pack } });
function guardar() { escribirJSON(join(DIR, "manifiesto.json"), manifiesto); }
const plan = { id: ID, datos: { corrida: D.corrida, mundo: D.mundo, pack: D.pack, sha256: clave.sha256 }, costuras: S.costuras, finales: [], todas: [], respaldo_compacto: [] };
const registrar = (t, final = true, extra = {}) => { plan.todas.push(t.huella); if (final) plan.finales.push({ huella: t.huella, tarea: t.tarea, cond: t.cond, rep: t.rep, est_tokens: t.est_tokens, cod: t.cod ?? null, ...extra }); };

// Respaldo compacto: si una L falla por tamaño (rechazo o tiempo), un reintento con la codificación compacta.
const porTamano = (raw) => raw && raw.estado_final === "fallo_llamada" && /timeout|http_413|http_400.*(context|length|token)/i.test(String(raw.error ?? ""));
async function fase(nombre) {
	const T = simples(nombre);
	await ejecutar(T, nombre);
	const comp = [];
	for (const t of T) if (t.cond === "L" && t.cod !== "compact" && porTamano(rawDe(t.huella)) && t.tarea !== "K3") { const c = peticion(ctx, { tarea: t.tarea, cond: "L", rep: t.rep, cod: "compact", etapa: t.etapa + "-compact" }); comp.push([t, c]); }
	if (comp.length) await ejecutar(comp.map(([, c]) => c), nombre + "-compacto");
	const sust = new Map(comp.map(([t, c]) => [t.huella, c]));
	for (const t of T) { if (sust.has(t.huella)) { plan.todas.push(t.huella); plan.respaldo_compacto.push(t.huella); registrar(sust.get(t.huella), true, { respaldo_de: t.huella }); } else registrar(t); }
}
async function faseM() {
	const G = gruposM().map((g) => ({ ...g, mapas: mapasM(ctx, { ...g, etapa: g.tarea + "-M" }) }));
	await ejecutar(G.flatMap((g) => g.mapas), "M-mapas");
	for (const g of G) { g.mapas.forEach((t) => registrar(t, false)); g.notas = g.mapas.map((t) => (ok(t.huella) ? rawDe(t.huella).texto : null)); g.nivel = 0; g.partes = g.mapas[0].partes; }
	let vivos = G;
	while (vivos.length) {
		const sig = vivos.map((g) => ({ g, s: siguienteM(ctx, { tarea: g.tarea, rep: g.rep, etapa: g.tarea + "-M", nivel: g.nivel, notas: g.notas, partesTotales: g.partes }) }));
		const fus = sig.filter((x) => x.s.fusiones), fin = sig.filter((x) => x.s.final);
		if (fin.length) await ejecutar(fin.map((x) => x.s.final), "M-final");
		for (const x of fin) registrar(x.s.final, true, { llamadas: x.g.mapas.length + x.g.nivel + 1 });
		if (fus.length) await ejecutar(fus.flatMap((x) => x.s.fusiones), "M-fusion");
		for (const x of fus) { x.s.fusiones.forEach((t) => registrar(t, false)); x.g.notas = x.s.fusiones.map((t) => (ok(t.huella) ? rawDe(t.huella).texto : null)); x.g.nivel++; }
		vivos = fus.map((x) => x.g);
	}
}
function volcar() {
	const lineas = [...new Set(plan.todas)].map(rawDe).filter(Boolean).map(({ cuerpo, intentos, ...r }) => ({ ...r, intentos: (intentos ?? []).map(({ n, inicio_iso, segundos, http_status, cuenta, seed, error, usage }) => ({ n, inicio_iso, segundos, http_status, cuenta, seed, error, usage })) }));
	escribir(join(DIR, "respuestas.jsonl"), lineas.map((l) => JSON.stringify(l)).join("\n") + (lineas.length ? "\n" : ""));
	escribirJSON(join(DIR, "plan.json"), plan); escribirJSON(join(DIR, "clave.json"), clave);
	return lineas;
}
function resumenPend() { const u = [...new Set(plan.todas)]; return { trabajos: u.length, hechos: u.filter(ok).length, largas_estimadas: plan.finales.filter((f) => f.est_tokens > CORTO).length }; }

escribirJSON(join(DIR, "clave.json"), clave); guardar();
if (flag("--preparar")) {
	if (PILOTO) { console.log("--preparar es para confirmar"); process.exit(2); }
	for (const f of ["controles", "tareas"]) simples(f).forEach((t) => plan.todas.push(t.huella));
	gruposM().forEach((g) => mapasM(ctx, { ...g, etapa: g.tarea + "-M" }).forEach((t) => plan.todas.push(t.huella)));
	escribirJSON(RUTA_PREVIO, previo()); console.log(JSON.stringify(previo(), null, 1)); process.exit(0);
}
await fase("controles");
if (!PILOTO) {
	const lin = volcar(), res = calificar({ plan, clave, corrida, lineas: ctx.lineas, respuestas: lin });
	const ctl = { escrito: new Date().toISOString(), K0: res.umbrales.K0 ?? null, barajado: res.umbrales.barajado ?? null, tareas: { K0: res.tareas.K0 ?? null, BAR: res.tareas.BAR ?? null } };
	if (RED) escribirJSON(join(DIR, "controles.json"), ctl);
	if (RED && !ctl.barajado?.pasa) { console.log("ALTO: el control barajado no pasa o no está completo; se arregla el verificador antes de cualquier resultado"); bitacora("ALTO: control barajado " + JSON.stringify(ctl.barajado)); process.exit(5); }
}
await fase("tareas");
await faseM();
volcar();
manifiesto.ultima_corrida = RED ? new Date().toISOString() : manifiesto.ultima_corrida ?? null;
manifiesto.llamadas_nuevas = usados; manifiesto.plan = resumenPend(); guardar();
console.log(JSON.stringify({ id: ID, red: RED, plan: resumenPend(), usados, finales: plan.finales.length }, null, 1));
