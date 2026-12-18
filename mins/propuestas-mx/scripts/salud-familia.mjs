// Fase 1b · Salud, dinero dentro de la familia y cuidado (plan-familias §2 y §3). Usa fenotipo() y campos() de fenotipo.mjs.
// procesar(h, opciones) devuelve, por integrante, su fenotipo 0.3. Las opciones sirven para las pruebas de hogar y las variantes.
import { reglas as R } from "./comun.mjs";
import { campos, fenotipo, x } from "./fenotipo.mjs";
import { quienCubre } from "./roles-genero.mjs";
const ref = (g) => g.mediana_segmento * (g.margen_pct / 100);
const T = R.transferencias, SA = R.salud;
const dar = (g) => T.dar.base + T.dar.escala * T.dar.terminos.reduce((n, t) => n + t.peso * (t.inverso ? 1 - x(g, t.var) : x(g, t.var)), 0);
function vinculo(d, r) {
	if (d.rel === "companero" || r.rel === "companero") return T.vinculo.companeros;
	if (d.rel === "adulto" && r.rel === "adulto") return T.vinculo.conyuge;
	if ((d.rel === "adulto" && r.rel === "hijo") || (d.rel === "padre_mayor" && r.rel === "adulto")) return T.vinculo.padre_hijo;
	if ((d.rel === "hijo" && r.rel === "adulto") || (d.rel === "adulto" && r.rel === "padre_mayor")) return T.vinculo.hijo_padre;
	return 0;
}
export function etiquetaApoyo(z, n) {
	if (n === 1) return "vive solo";
	if (z.dado > z.recibido) return "aporta a su casa";
	if (z.apoyo >= T.etiquetas.con_apoyo) return "con apoyo";
	if (z.apoyo > 0) return "poco apoyo";
	return "sin apoyo: su familia no tiene holgura";
}
export function procesar(h, o = {}) {
	const M = h.miembros.map((mm) => {
		const g = { ...mm.g, ...(o.cambiar?.(mm) ?? {}), a_cargo: mm.a_cargo03 };
		const f = fenotipo(g);
		const k = o.factorIngreso?.(mm) ?? 1; f.ingresoMXN *= k; f.disponibleMXN *= k;
		// Reglas 0.4: efectos del rol de pareja y calibración de país (por hogar). El sexo no entra.
		const rol = o.rol?.(mm) ?? mm.rol_pareja;
		const e = mm.efectos06 ?? (R.roles && rol ? R.roles.efectos[rol] : null);
		if (e) { f.ingresoMXN *= e.ingreso; f.disponibleMXN *= e.ingreso; f.tiempo += e.tiempo; f.energia += e.energia; }
		if (R.datos_pais && (h.factor_pais ?? 1) !== 1) { f.ingresoMXN *= h.factor_pais; f.disponibleMXN *= h.factor_pais; }
		if (R.datos_pais?.margen && (h.factor_margen ?? 1) !== 1) f.disponibleMXN *= h.factor_margen;
		return { mm, g, f, rol_pareja: rol ?? null, decide: mm.decide ?? false, rel: mm.rel, salud: o.salud?.(mm) ?? mm.g.salud, recibido: 0, dado: 0, gasto: 0, cobertura: null, cuida: 0, atendido: null, sinCuidador: false };
	});
	// Reglas 0.6: quién cubre el cuidado cuando los dos trabajan y hay menores (otro adulto, pagado o nadie). El costo del pagado se resta
	// del disponible de quienes tienen disponible positivo, en proporción a él: nadie baja de 0 por el cuidado ni gana con un disponible negativo.
	if (R.roles_06 && h.roles06) {
		const c = quienCubre({ ...h, disponible: M.reduce((n, z) => n + z.f.disponibleMXN, 0) }, { bloque: R.roles_06, arreglo: h.roles06.arreglo });
		h.roles06.cubre = c.cubre; h.roles06.costo_cuidado = c.costo;
		for (const z of M) if (z.rel === "adulto") { z.f.tiempo += c.tiempo; z.f.energia += c.energia; }
		const pos = M.filter((z) => z.f.disponibleMXN > 0), suma = pos.reduce((n, z) => n + z.f.disponibleMXN, 0);
		if (c.costo && suma > 0) for (const z of pos) z.f.disponibleMXN -= (c.costo * z.f.disponibleMXN) / suma;
	}
	const hayEmpleo = (yo) => M.some((z) => z !== yo && z.rel !== "companero" && yo.rel !== "companero" && z.g.ocupacion === "empleo");
	for (const z of M) {
		let cob = SA.cobertura[z.g.ocupacion] ?? SA.cobertura.otra;
		if (hayEmpleo(z)) cob = Math.max(cob, SA.cobertura.familiar);
		if (o.sinCobertura?.(z.mm)) cob = 0;
		z.cobertura = cob;
		if (z.salud === "sano") continue;
		z.gasto = SA.costo_ref[z.salud] * ref(z.g) * (1 - cob);
		z.f.disponibleMXN -= z.gasto; z.f.energia += SA.energia[z.salud];
		if (z.salud === "leve") z.f.tiempo += SA.tiempo.leve;
	}
	for (const z of M) z.disp0 = z.f.disponibleMXN;
	const vin = (d, r) => (d.disp0 > r.disp0 ? vinculo(d, r) : 0);
	for (const z of M) { const R0 = ref(z.g); z.holgura = Math.max(0, z.f.disponibleMXN - T.reserva_ref * R0); z.necesidad = Math.max(0, T.objetivo_ref * R0 - z.f.disponibleMXN); z.pot = T.tasa * dar(z.g) * z.holgura; }
	for (const r of M) r.respaldo = Math.min(1, M.reduce((n, d) => n + (d === r ? 0 : vin(d, r) * d.pot), 0) / ref(r.g));
	if (!o.sinTransferencias) for (const d of [...M].sort((a, b) => b.holgura - a.holgura || (a.g.person < b.g.person ? -1 : 1))) {
		if (d.pot <= 0) continue;
		const pesos = M.map((r) => (r === d ? 0 : vin(d, r) * r.necesidad)), W = pesos.reduce((a, b) => a + b, 0);
		if (W <= 0) continue;
		M.forEach((r, i) => { const q = Math.min(r.necesidad, (d.pot * pesos[i]) / W); if (q > 0) { r.recibido += q; r.necesidad -= q; r.f.disponibleMXN += q; d.dado += q; d.f.disponibleMXN -= q; } });
	}
	for (const z of M) {
		if (z.salud !== "grave") continue;
		z.atendido = z.f.disponibleMXN >= 0;
		z.f.tiempo += z.atendido ? SA.tiempo.grave_atendido : SA.tiempo.grave_sin_atencion;
		if (!z.atendido) z.f.energia += SA.energia.sin_atencion;
		const otros = M.filter((y) => y !== z);
		if (!otros.length) { z.f.tiempo += SA.tiempo.solo_sin_cuidador; z.sinCuidador = true; continue; }
		const c = otros.reduce((a, b) => (b.f.tiempo > a.f.tiempo ? b : a)); c.cuida++;
		c.f.tiempo += SA.cuidador.tiempo; c.f.energia += SA.cuidador.energia;
	}
	for (const z of M) {
		campos(z.g, z.f, { recortar: true });
		z.f.teme_riesgo *= 1 - T.respaldo_riesgo * z.respaldo;
		z.apoyo = z.recibido / ref(z.g);
		z.etiqueta_apoyo = etiquetaApoyo(z, M.length);
	}
	return M;
}
