// Fase 1b · Salud, dinero dentro de la familia y cuidado (plan-familias §2 y §3). Usa fenotipo() y campos() de fenotipo.mjs.
// procesar(h, opciones) devuelve, por integrante, su fenotipo 0.3. Las opciones sirven para las pruebas de hogar y las variantes.
import { calib, porHasta, reglas as R } from "./comun.mjs";
// Reglas 0.7: horas de internet al día por persona (ENDUTIH) según lugar, estrato de la vivienda (por decil del país) y edad.
export function horasInternet(lugar, decilNacional, edad) {
	const X = calib.exposicion, est = X.estrato_por_decil_nacional[Math.min(10, Math.max(1, decilNacional)) - 1];
	return porHasta(X.horas_dia_por_persona[lugar][est], edad).horas;
}
import { campos, fenotipo, x } from "./fenotipo.mjs";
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
		if (R.roles && rol) { const e = R.roles.efectos[rol], DJ = R.roles.doble_jornada, doble = rol === "cuida" && DJ && DJ.tiempo !== null && DJ.ocupaciones.includes(g.ocupacion);
			f.ingresoMXN *= e.ingreso; f.disponibleMXN *= e.ingreso; f.tiempo += doble ? DJ.tiempo : e.tiempo; f.energia += doble ? DJ.energia : e.energia; }
		if (R.datos_pais && (h.factor_pais ?? 1) !== 1) { f.ingresoMXN *= h.factor_pais; f.disponibleMXN *= h.factor_pais; }
		if (R.datos_pais?.margen && (h.factor_margen ?? 1) !== 1) f.disponibleMXN *= h.factor_margen;
		if (calib && R.ingreso_pais) { const ri = f.ingresoMXN ? f.disponibleMXN / f.ingresoMXN : 0, kD = R.ingreso_pais.dispersion_margen?.k ?? 1;
			if ((h.factor_pais ?? 1) !== 1) { f.ingresoMXN *= h.factor_pais; f.disponibleMXN *= h.factor_pais; } f.disponibleMXN += (h.margen_aditivo ?? 0) * f.ingresoMXN;
			if (kD !== 1) f.disponibleMXN += (kD - 1) * (ri - ((h.margen_objetivo_hogar ?? h.margen_objetivo ?? 0) - (h.margen_aditivo ?? 0))) * f.ingresoMXN;
			const ex = o.sinExtra ? 0 : mm.extra_ingreso ?? 0; if (ex) { f.ingresoMXN += ex; f.disponibleMXN += ex * Math.max(0, h.margen_objetivo ?? 0); } }
		if (calib && R.exposicion?.datos) f.horas_internet = horasInternet(h.lugar, o.decilNacional ?? h.decil_nacional ?? 5, g.edad);
		return { mm, g, f, rol_pareja: rol ?? null, decide: mm.decide ?? false, rel: mm.rel, salud: o.salud?.(mm) ?? mm.g.salud, recibido: 0, dado: 0, gasto: 0, cobertura: null, cuida: 0, atendido: null, sinCuidador: false };
	});
	const CF = calib ? SA.cobertura_por_formalidad : null, formal = CF ? (o.lugar ?? h.lugar) && calib.formalidad[o.lugar ?? h.lugar] : null;
	const hayEmpleo = (yo) => M.some((z) => z !== yo && z.rel !== "companero" && yo.rel !== "companero" && (CF ? CF.ocupaciones.includes(z.g.ocupacion) : z.g.ocupacion === "empleo"));
	for (const z of M) {
		let cob = CF && CF.ocupaciones.includes(z.g.ocupacion) ? formal : SA.cobertura[z.g.ocupacion] ?? SA.cobertura.otra;
		if (hayEmpleo(z)) cob = Math.max(cob, CF ? CF.familiar * formal : SA.cobertura.familiar);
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
		if (R.patrimonio) z.f.teme_riesgo *= 1 + R.patrimonio.efecto_teme_riesgo * (o.colchon ?? h.colchon ?? 0);
		z.apoyo = z.recibido / ref(z.g);
		z.etiqueta_apoyo = etiquetaApoyo(z, M.length);
	}
	return M;
}
