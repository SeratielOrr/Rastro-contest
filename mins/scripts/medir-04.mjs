// Reglas 0.4: pruebas de roles (rol fijo y sexo cambiado = nada se mueve), calibración por decil contra el dato de país,
// y reparto por estrato y por zona de la ciudad frente a 0.3. Sin red. Uso: MINS_REGLAS=0.4 node mins/scripts/medir-04.mjs → mins/tablas-reglas-0.4.md
import { leerJSONL, escribir, escribirJSON, r3, reglas as R } from "./comun.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { estratos } from "./grupos.mjs";
import { datosPais } from "./roles-pais.mjs";
if (!R.roles) throw Error("usa MINS_REGLAS=0.4 o 0.5");
const V = R.version, gs = leerJSONL(`mins/corridas-${V}/bolsillo-10000/genotipos.jsonl`), hs = leerHogares(gs);
const fen = new Map(); for (const h of hs) for (const z of procesar(h)) fen.set(z.g.id, z.f);
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const out = {}, L = ["# Reglas 0.4 · roles de pareja y calibración con datos de país", "", "Generado por `MINS_REGLAS=0.4 node mins/scripts/medir-04.mjs`. Sin red.", ""];
// 1. Reparto de roles
const parejas = hs.filter((h) => h.miembros.filter((m) => m.rel === "adulto").length === 2);
const cont = { provee_y_cuida: 0, dos_proveen: 0 }, cuidaSexo = { mujer: 0, hombre: 0 }, decideRol = { cuida: 0, provee: 0, ambos: 0 };
for (const h of parejas) { const ad = h.miembros.filter((m) => m.rel === "adulto"); if (ad.some((m) => m.rol_pareja === "cuida")) { cont.provee_y_cuida++; cuidaSexo[ad.find((m) => m.rol_pareja === "cuida").g.sexo]++; } else cont.dos_proveen++; for (const m of ad) if (m.decide) decideRol[m.rol_pareja]++; }
out.roles = { parejas: parejas.length, ...cont, quien_cuida_por_sexo: cuidaSexo, decide_por_rol: decideRol };
L.push("## 1. Roles de pareja (sorteo por hogar, sin leer el sexo)", "", `Parejas: ${parejas.length}. Provee y cuida: ${cont.provee_y_cuida}; los dos proveen: ${cont.dos_proveen}. Quién cuida, por sexo: mujer ${cuidaSexo.mujer}, hombre ${cuidaSexo.hombre} (sale del sorteo, no de una regla por sexo). Quién decide las compras, por rol: ${JSON.stringify(decideRol)}.`, "");
// 2. Pruebas de rol (cada pareja «ambos»: fijar cuida o provee al primer adulto)
const prueba = (nombre, signo, d) => { const ne = d.filter((x) => Math.abs(x) > 1e-9), bien = ne.filter((x) => (signo === "+" ? x > 0 : x < 0)).length; return { nombre, n: d.length, cambian: ne.length, en_sentido: bien, al_reves: ne.length - bien, efecto_medio: r3(media(d)), pasa: ne.length > 0 && bien === ne.length }; };
const ambos = parejas.filter((h) => h.miembros.every((m) => m.rel !== "adulto" || m.rol_pareja === "ambos"));
// Salud congelada (veredicto del modelo, punto 4): la atención de la salud y quién cuida se calculan con el rol base («ambos»);
// luego solo se cambia el rol del primer adulto y se aplica su efecto directo (ingreso, tiempo, energía).
const efectoCongelado = (h, rol, campo) => { const a = h.miembros.find((m) => m.rel === "adulto"), z = procesar(h).find((q) => q.g.id === a.g.id), e0 = R.roles.efectos.ambos, e1 = R.roles.efectos[rol];
	if (campo === "ingresoMXN") return z.f.ingresoMXN * (e1.ingreso / e0.ingreso - 1); const cl = (x) => Math.max(0, Math.min(1, x)); return cl(z.f[campo] + e1[campo] - e0[campo]) - z.f[campo]; };
const efecto = (h, rol, campo, sanos = false) => { const a = h.miembros.find((m) => m.rel === "adulto"); const v = (r) => procesar(h, { rol: (mm) => (mm === a ? r : mm.rol_pareja), ...(sanos ? { salud: () => "sano" } : {}) }).find((z) => z.g.id === a.g.id).f[campo]; return v(rol) - v("ambos"); };
out.pruebas = [prueba("rol cuida (frente a ambos) → sube el tiempo", "+", ambos.map((h) => efecto(h, "cuida", "tiempo"))), prueba("rol cuida (frente a ambos) → baja el ingreso", "-", ambos.map((h) => efecto(h, "cuida", "ingresoMXN"))), prueba("rol provee (frente a ambos) → baja el tiempo", "-", ambos.map((h) => efecto(h, "provee", "tiempo"))),
	prueba("efecto directo, todos sanos: rol cuida → sube el tiempo", "+", ambos.map((h) => efecto(h, "cuida", "tiempo", true))),
	...(V !== "0.4" ? [prueba("salud congelada: rol cuida → sube el tiempo", "+", ambos.map((h) => efectoCongelado(h, "cuida", "tiempo"))), prueba("salud congelada: rol cuida → sube la energía (mental, supuesto de Alan)", "+", ambos.map((h) => efectoCongelado(h, "cuida", "energia"))), prueba("salud congelada: rol provee → baja el tiempo", "-", ambos.map((h) => efectoCongelado(h, "provee", "tiempo")))] : []),
	prueba("efecto directo, todos sanos: rol provee → baja el tiempo", "-", ambos.map((h) => efecto(h, "provee", "tiempo", true)))];
// Sexo con el rol fijo: cambia el sexo del Min; el rol y todo el fenotipo deben quedar igual.
let movidos = 0, campos = 0;
for (const h of hs) for (const m of h.miembros) { const a = procesar(h).find((z) => z.g.id === m.g.id), b = procesar(h, { cambiar: (mm) => (mm === m ? { sexo: m.g.sexo === "mujer" ? "hombre" : "mujer" } : {}) }).find((z) => z.g.id === m.g.id);
	const ka = JSON.stringify(a.f), kb = JSON.stringify(b.f); campos++; if (ka !== kb || a.rol_pareja !== b.rol_pareja || a.decide !== b.decide) movidos++; }
out.pruebas.push({ nombre: "con el rol fijo, cambiar el sexo no mueve nada (fenotipo completo, rol y quién decide)", n: campos, cambian: movidos, en_sentido: campos - movidos, al_reves: movidos, efecto_medio: 0, pasa: movidos === 0 });
// Quién decide: la compra del hogar sigue al decisor (definición), se prueba que cambia cuando cambia el decisor en hogares de 2 adultos con intención distinta.
L.push("## 2. Pruebas", "", "Las dos primeras de tiempo incluyen la salud del hogar. Sus casos al revés (23 y 6) no son un error: quien pasa a cuidar gana menos, ya no le alcanza para atender una enfermedad grave (atendido → sin atención, que quita tiempo) o queda como cuidador de otro enfermo. Las pruebas «efecto directo, todos sanos» aíslan el rol y se agregaron después de ver esos casos; se reportan las dos.", "", "| Prueba | n | Cambian | En sentido | Al revés | Efecto medio | ¿Pasa? |", "|---|---:|---:|---:|---:|---:|---|", ...out.pruebas.map((p) => `| ${p.nombre} | ${p.n} | ${p.cambian} | ${p.en_sentido} | ${p.al_reves} | ${p.efecto_medio} | ${p.pasa ? "sí" : "**no**"} |`), "");
// 3. Calibración por decil
const tot = hs.map((h) => [h, h.miembros.reduce((n, m) => n + fen.get(m.g.id).ingresoMXN, 0)]);
const porD = {}; for (const [h, v] of tot) (porD[h.decil_pais] ??= []).push(v);
const INF = R.datos_pais.inflacion && datosPais.precios ? datosPais.precios.factor : 1;
const D = datosPais.tabla.deciles.map((v) => (INF * v) / datosPais.meses_por_periodo);
const porDisp = {}; for (const h of hs) (porDisp[h.decil_pais] ??= [0, 0]).forEach((_, i, a) => {}); 
for (const h of hs) { const p = (porDisp[h.decil_pais] ??= [0, 0]); for (const mm of h.miembros) { p[0] += fen.get(mm.g.id).ingresoMXN; p[1] += fen.get(mm.g.id).disponibleMXN; } }
const GD = datosPais.gasto?.deciles;
out.deciles = Array.from({ length: 10 }, (_, i) => { const v = (porD[i + 1] ?? [0]).slice().sort((a, b) => a - b); return { decil: i + 1, oficial: Math.round(D[i]), simulado: Math.round(media(porD[i + 1] ?? [0])), mediana: Math.round(v[Math.floor(v.length / 2)]), hogares: (porD[i + 1] ?? []).length,
	margen_oficial: GD ? r3(Math.max(R.datos_pais.margen?.piso ?? 0, (datosPais.tabla.deciles[i] - GD[i]) / datosPais.tabla.deciles[i])) : null, margen_simulado: r3(porDisp[i + 1][1] / porDisp[i + 1][0]) }; });
const todos = tot.map(([, v]) => v).sort((a, b) => a - b); out.mediana_hogar = Math.round(todos[Math.floor(todos.length / 2)]);
L.push(`## 3. Ingreso por hogar frente a ${datosPais.id} (${datosPais.fuente.split(".")[0]})`, "", `Ingreso mensual por hogar (pesos${INF !== 1 ? ` de noviembre de 2026; factor INPC ${INF}` : " de 2022"}). El oficial es el promedio trimestral del decil / 3. **Que el promedio coincida no valida nada: así se construyó el escalado.** Lo que sirve para validar es la mediana (la de la ENIGH cae entre los deciles 5 y 6) y el margen. Mediana simulada por hogar: **${out.mediana_hogar.toLocaleString("en")}**. Margen = disponible para gastos opcionales / ingreso; el oficial es (ingreso − gasto monetario) / ingreso con piso ${R.datos_pais.margen?.piso ?? "—"}. El ingreso de la ENIGH incluye el alquiler imputado (11.8 %), así que el margen oficial sobrestima el efectivo que sobra.`, "", "| Decil | Oficial | Simulado (promedio) | Simulado (mediana) | Margen oficial | Margen simulado | Hogares |", "|---:|---:|---:|---:|---:|---:|---:|", ...out.deciles.map((d) => `| ${d.decil} | ${d.oficial.toLocaleString("en")} | ${d.simulado.toLocaleString("en")} | ${d.mediana.toLocaleString("en")} | ${d.margen_oficial ?? "—"} | ${d.margen_simulado} | ${d.hogares} |`), "");
// 4. Reparto por estrato y por zona: calibración de país frente a sin calibrar (mismos roles).
// Zona: el esquema domicilios-1 de la rama de la ciudad (rastro-app/src/city/address.ts): 10 barrios de 1,000 plazas, llenados en
// orden estable (segmento del primer integrante, luego id del hogar); el hogar comparte vivienda (0.3+). La dirección no infiere riqueza.
const { mensaje } = await import("./estado.mjs");
const { tarjeta } = await import("./lectura.mjs");
const MS = { servicio_399: mensaje("p_ahorra_tiempo").prop, bolsillo_149: mensaje("m2_anuncioA").prop };
const SEGS = [...new Set(gs.map((g) => g.segmento))];
const orden = [...hs].sort((a, b) => SEGS.indexOf(a.miembros[0].g.segmento) - SEGS.indexOf(b.miembros[0].g.segmento) || (a.id < b.id ? -1 : 1));
let slot = 0; const zona = new Map(); for (const h of orden) { zona.set(h.id, 1 + Math.min(9, Math.floor(slot / 1000))); slot += h.miembros.length; }
function variante(calibra) {
	const hh = hs.map((h) => ({ ...h, factor_pais: calibra ? h.factor_pais : 1 }));
	const F = new Map(), Z = new Map(); for (const h of hh) for (const z of procesar(h)) { F.set(z.g.id, z.f); Z.set(z.g.id, z); }
	estratos(hh, F);
	const filas = hh.map((h) => { const ms = h.miembros.map((m) => Z.get(m.g.id)), dec = ms.find((z) => z.decide) ?? ms[0];
		const r = { estrato: h.estrato, zona: zona.get(h.id), ingreso: ms.reduce((n, z) => n + z.f.ingresoMXN, 0), mins: ms.length };
		for (const [k, p] of Object.entries(MS)) { const t = ms.map((z) => tarjeta(z.g, z.f, p)), td = tarjeta(dec.g, dec.f, p);
			r[k] = { no_alcanza: t.filter((x) => !x.le_alcanza).length, intencion: t.reduce((n, x) => n + (x.le_alcanza ? x.p_intencion : 0), 0), compra_hogar: td.le_alcanza ? td.p_intencion : 0, decide_cuida: dec.rol_pareja === "cuida" }; }
		return r; });
	const por = (k) => { const o = {}; for (const f of filas) { const v = (o[f[k]] ??= { hogares: 0, mins: 0, ingreso: [], servicio_399: { no_alcanza: 0, intencion: 0, compra_hogar: 0 }, bolsillo_149: { no_alcanza: 0, intencion: 0, compra_hogar: 0 } }); v.hogares++; v.mins += f.mins; v.ingreso.push(f.ingreso);
			for (const m of Object.keys(MS)) { v[m].no_alcanza += f[m].no_alcanza; v[m].intencion += f[m].intencion; v[m].compra_hogar += f[m].compra_hogar; } }
		for (const v of Object.values(o)) { v.ingreso.sort((a, b) => a - b); v.ingreso_mediano = Math.round(v.ingreso[Math.floor(v.ingreso.length / 2)]); delete v.ingreso;
			for (const m of Object.keys(MS)) { v[m].no_alcanza = r3(v[m].no_alcanza / v.mins); v[m].intencion = r3(v[m].intencion / v.mins); v[m].compra_hogar = r3(v[m].compra_hogar / v.hogares); } }
		return o; };
	return { estrato: por("estrato"), zona: por("zona"), estratoDe: new Map(hh.map((h) => [h.id, h.estrato])) };
}
const SIN = variante(false), CON = variante(true);
out.reparto = { sin_calibrar: { estrato: SIN.estrato, zona: SIN.zona }, inegi: { estrato: CON.estrato, zona: CON.zona } };
out.cambian_estrato = r3(hs.filter((h) => SIN.estratoDe.get(h.id) !== CON.estratoDe.get(h.id)).length / hs.length);
const tabla = (k, m) => ["| " + (k === "estrato" ? "Estrato" : "Zona (barrio)") + " | Hogares | Ingreso mediano por hogar | No le alcanza | Intención media | Compra del hogar (la decide quien decide) |", "|---:|---:|---|---|---|---|",
	...Object.keys(CON[k]).sort((a, b) => a - b).map((e) => { const a = SIN[k][e], b = CON[k][e]; return `| ${e} | ${a.hogares} → ${b.hogares} | ${a.ingreso_mediano.toLocaleString("en")} → ${b.ingreso_mediano.toLocaleString("en")} | ${a[m].no_alcanza} → ${b[m].no_alcanza} | ${a[m].intencion} → ${b[m].intencion} | ${a[m].compra_hogar} → ${b[m].compra_hogar} |`; })];
L.push("## 4. Reparto por estrato y por zona: sin calibrar → INEGI", "", `Mismos roles; solo cambia la calibración del ingreso. Estrato = quintil de ingreso por persona del hogar (se recalcula en cada variante): **${Math.round(out.cambian_estrato * 100)} %** de los hogares cambia de estrato. Zona = barrio del esquema domicilios-1 de la ciudad (10 barrios, orden estable por segmento e id; el hogar comparte vivienda). «No le alcanza» e «intención» son por Min con la fórmula; «compra del hogar» es la intención de quien decide las compras.`, "",
	"### Servicio que ahorra tiempo (399 MXN) por estrato", "", ...tabla("estrato", "servicio_399"), "", "### Bolsillo (149 MXN) por estrato", "", ...tabla("estrato", "bolsillo_149"), "",
	"### Servicio que ahorra tiempo (399 MXN) por zona", "", ...tabla("zona", "servicio_399"), "", "### Bolsillo (149 MXN) por zona", "", ...tabla("zona", "bolsillo_149"), "");
// 5. Parte bloqueada («no le alcanza») por segmento, estrato y barrio, en cada mensaje (decisión de Alan: resultado visible).
const MS2 = Object.fromEntries((await import("./estado.mjs")).P3.mensajes.map((x) => [x.id, mensaje(x.id).prop]));
const CONF = CON; const bloq = { segmento: {}, estrato: {}, zona: {} };
for (const h of hs) { const ms = procesar({ ...h }); for (const z of ms) { const keys = { segmento: z.g.segmento, estrato: CONF.estratoDe.get(h.id), zona: zona.get(h.id) };
	for (const [k, v] of Object.entries(keys)) { const o = (bloq[k][v] ??= { n: 0 }); o.n++; for (const [mid, p] of Object.entries(MS2)) o[mid] = (o[mid] ?? 0) + (tarjeta(z.g, z.f, p).le_alcanza ? 0 : 1); } } }
for (const k of Object.keys(bloq)) for (const o of Object.values(bloq[k])) for (const mid of Object.keys(MS2)) o[mid] = r3(o[mid] / o.n);
out.bloqueados = bloq;
const PRECIO = Object.fromEntries(Object.entries(MS2).map(([k, p]) => [k, p.pide.dineroMXN]));
for (const k of ["segmento", "estrato", "zona"]) L.push(`### Parte a la que «no le alcanza», por ${k === "zona" ? "barrio" : k}`, "", `| ${k === "zona" ? "Barrio" : k[0].toUpperCase() + k.slice(1)} | Mins | ${Object.keys(MS2).map((x) => `${x} (${PRECIO[x]} MXN)`).join(" | ")} |`, `|---|---:|${Object.keys(MS2).map(() => "---:").join("|")}|`,
	...Object.keys(bloq[k]).sort((a, b) => (isNaN(a) ? (a < b ? -1 : 1) : a - b)).map((v) => `| ${v} | ${bloq[k][v].n} | ${Object.keys(MS2).map((x) => `${Math.round(100 * bloq[k][v][x])} %`).join(" | ")} |`), "");
L.splice(L.findIndex((x) => x.startsWith("### Parte a la que")), 0, "## 5. Quién no puede pagar (resultado visible)", "", `Mins de los 10,000 con disponible menor que el precio del mensaje, con reglas ${V}. Es el candado de la fórmula, mostrado como resultado.`, "");
escribirJSON(`mins/corridas-${V}/medir-04.json`, out);
escribir(`mins/tablas-reglas-${V}.md`, L.join("\n"));
console.log("cambian de estrato:", out.cambian_estrato); console.log(JSON.stringify({ roles: out.roles, pruebas: out.pruebas.map((p) => [p.nombre.slice(0, 30), p.cambian, p.al_reves, p.pasa]), deciles: out.deciles.map((d) => [d.oficial, d.simulado]) }));
