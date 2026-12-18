// Reglas 0.6 (propuesta) · Roles de género y cuidado en la pareja. Funciones puras: sin red, sin leer reglas, sin escribir nada.
// bloqueRoles06 se pega en reglas-0.6.json bajo "roles_06" (JSON puro). Cifras: ENIGH 2024 vía datos/mexico/mins/mx-2024-lugares.json.
// Cómo se conecta: mins/tablas-roles-0.6.md. Pruebas: node mins/scripts/prueba-roles-genero.mjs
import { pathToFileURL } from "node:url";
import { campana, importar } from "./comun.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");

export const bloqueRoles06 = {
	"nota": "Roles de género y cuidado de reglas 0.6 (bloque «roles_06»). Reemplaza el reparto 55/45 de reglas.roles. Decisión de Alan, 2026-12-13: modo mexico por defecto; neutral para comparar (MINS_ROLES=neutral). Todo lo marcado «supuesto» no sale de datos.",
	"decisiones": {
		"fecha": "2026-12-13",
		"modo": "Alan: modo «mexico» por defecto, para calibrar contra México; «neutral» (MINS_ROLES=neutral) queda para comparar.",
		"ingreso_cuida_solo_uno": "Alan: quien solo cuida recibe el ingreso que dice el dato, 0.04 (antes 0.4, el valor de 0.5). Fuente: aporte_ella_pct_ingreso_propio de «solo_el» en datos/mexico/tablas/genero2024_arreglos_pareja.csv (ENIGH 2024): 4.1 % cdmx, 3.1 % ciudad grande, 3.3 % ciudad chica, 5.7 % rural (todas) y 2.4 % con menores de 12 en cdmx y ciudad grande; 4 % nacional en mins/investigacion-mexico/REPORTE-genero-dinero.md, §1. Solo en roles_06: 0.5 y anteriores conservan 0.4.",
		"quien_paga_el_cuidado": "Alan: lo paga todo el hogar. El costo del cuidado pagado se resta de los integrantes con disponible positivo, en proporción a su disponible (salud-familia.mjs); quienCubre rechaza «pagado» si el disponible del hogar no alcanza.",
		"decil_del_arreglo": "Alan acepta: el arreglo de pareja se sortea con el decil DENTRO del lugar (h.decil_lugar), no con el nacional equivalente. roles-genero.mjs normaliza el gradiente por decil con el promedio simple de los 10 deciles; con el decil nacional el nivel del lugar se contaba dos veces (cdmx +6.0 pp, rural −6.6 pp contra el dato). decil_pais final sigue siendo el nacional equivalente."
	},
	"modo": "mexico",
	"modos": ["neutral","mexico"],
	"env": "MINS_ROLES",
	"modo_nota": "mexico (por defecto): en pareja de distinto sexo cuida (o trabaja menos) la mujer con las probabilidades de los datos; en mismo sexo, sorteo neutral. neutral: el sexo no se lee; quien cuida se sortea entre los dos. MINS_ROLES sobreescribe.",
	"claves": {"arreglo":"vida.roles06.arreglo","quien":"vida.roles06.quien","cubre":"vida.roles06.cubre"},
	"fuente": {
		"archivo": "datos/mexico/mins/mx-2024-lugares.json",
		"base": "ENIGH 2024, parejas jefe(a)–cónyuge de distinto sexo, ella menor de 60; ENUT 2024 solo para contraste",
		"reporte": "mins/investigacion-mexico/REPORTE-genero-dinero.md §1–§4, §7–§8",
		"tablas": "genero2024_arreglos_pareja, _arreglos_por_decil, _quien_cuida_si_los_dos_trabajan, _empleo_y_menores_de_6, _trabajo_domestico_pagado_por_decil",
		"precios": {"pesos_de":"2024-08","inpc_dato":136.013,"inpc_destino":148.176,"mes_destino":"2026-11","factor":1.0894},
		"sin_menores": "No hay tabla sin hijos: con h.menores = 0 se usa «todas» (incluye parejas con hijos). Aproximación declarada."
	},
	"lugares": ["cdmx","ciudad_grande","ciudad_chica","rural"],
	"mezcla_pais": {"cdmx":0.0819,"ciudad_grande":0.4284,"ciudad_chica":0.2915,"rural":0.1982},
	"arreglos": {
		"cdmx": {
			"todas": {
				"los_dos": {
					"p": 0.557,
					"aporte_ella": 0.411,
					"horas_pagadas_ella": 38.3,
					"horas_pagadas_el": 47.6,
					"horas_no_pagadas_ella": 20.6,
					"horas_no_pagadas_el": 6.8
				},
				"solo_el": {
					"p": 0.348,
					"aporte_ella": 0.041,
					"horas_pagadas_ella": 0.7,
					"horas_pagadas_el": 48.9,
					"horas_no_pagadas_ella": 36.3,
					"horas_no_pagadas_el": 6.8
				},
				"solo_ella": {
					"p": 0.051,
					"aporte_ella": 0.665,
					"horas_pagadas_ella": 35.4,
					"horas_pagadas_el": 4.5,
					"horas_no_pagadas_ella": 22.2,
					"horas_no_pagadas_el": 14.1
				},
				"ninguno": {
					"p": 0.044,
					"aporte_ella": 0.303,
					"horas_pagadas_ella": 3.6,
					"horas_pagadas_el": 1.1,
					"horas_no_pagadas_ella": 36.2,
					"horas_no_pagadas_el": 13.6
				}
			},
			"con_menores_12": {
				"los_dos": {
					"p": 0.5115,
					"aporte_ella": 0.38,
					"horas_pagadas_ella": 36.5,
					"horas_pagadas_el": 48.2,
					"horas_no_pagadas_ella": 28,
					"horas_no_pagadas_el": 9.3
				},
				"solo_el": {
					"p": 0.4316,
					"aporte_ella": 0.024,
					"horas_pagadas_ella": 0.3,
					"horas_pagadas_el": 49.6,
					"horas_no_pagadas_ella": 42.8,
					"horas_no_pagadas_el": 7.8
				},
				"solo_ella": {
					"p": 0.038,
					"aporte_ella": 0.709,
					"horas_pagadas_ella": 39.6,
					"horas_pagadas_el": 1.9,
					"horas_no_pagadas_ella": 17.4,
					"horas_no_pagadas_el": 23.7
				},
				"ninguno": {
					"p": 0.019,
					"aporte_ella": 0.346,
					"horas_pagadas_ella": 7.3,
					"horas_pagadas_el": 0,
					"horas_no_pagadas_ella": 45.4,
					"horas_no_pagadas_el": 14.6
				}
			}
		},
		"ciudad_grande": {
			"todas": {
				"los_dos": {
					"p": 0.522,
					"aporte_ella": 0.394,
					"horas_pagadas_ella": 37.3,
					"horas_pagadas_el": 48,
					"horas_no_pagadas_ella": 25.2,
					"horas_no_pagadas_el": 8.7
				},
				"solo_el": {
					"p": 0.402,
					"aporte_ella": 0.031,
					"horas_pagadas_ella": 1,
					"horas_pagadas_el": 48.3,
					"horas_no_pagadas_ella": 42,
					"horas_no_pagadas_el": 7.1
				},
				"solo_ella": {
					"p": 0.036,
					"aporte_ella": 0.639,
					"horas_pagadas_ella": 37.3,
					"horas_pagadas_el": 3.3,
					"horas_no_pagadas_ella": 22.5,
					"horas_no_pagadas_el": 16.4
				},
				"ninguno": {
					"p": 0.04,
					"aporte_ella": 0.154,
					"horas_pagadas_ella": 0.6,
					"horas_pagadas_el": 3.1,
					"horas_no_pagadas_ella": 37.4,
					"horas_no_pagadas_el": 12.2
				}
			},
			"con_menores_12": {
				"los_dos": {
					"p": 0.503,
					"aporte_ella": 0.378,
					"horas_pagadas_ella": 35.9,
					"horas_pagadas_el": 48.5,
					"horas_no_pagadas_ella": 32.1,
					"horas_no_pagadas_el": 11.5
				},
				"solo_el": {
					"p": 0.448,
					"aporte_ella": 0.024,
					"horas_pagadas_ella": 1,
					"horas_pagadas_el": 49.7,
					"horas_no_pagadas_ella": 49.1,
					"horas_no_pagadas_el": 9
				},
				"solo_ella": {
					"p": 0.026,
					"aporte_ella": 0.698,
					"horas_pagadas_ella": 39.9,
					"horas_pagadas_el": 4.6,
					"horas_no_pagadas_ella": 26.7,
					"horas_no_pagadas_el": 21.3
				},
				"ninguno": {
					"p": 0.023,
					"aporte_ella": 0.117,
					"horas_pagadas_ella": 0.7,
					"horas_pagadas_el": 7,
					"horas_no_pagadas_ella": 45.5,
					"horas_no_pagadas_el": 13.4
				}
			}
		},
		"ciudad_chica": {
			"todas": {
				"los_dos": {
					"p": 0.5205,
					"aporte_ella": 0.368,
					"horas_pagadas_ella": 35.2,
					"horas_pagadas_el": 48.2,
					"horas_no_pagadas_ella": 29.8,
					"horas_no_pagadas_el": 8.3
				},
				"solo_el": {
					"p": 0.4176,
					"aporte_ella": 0.033,
					"horas_pagadas_ella": 0.9,
					"horas_pagadas_el": 48.6,
					"horas_no_pagadas_ella": 45.6,
					"horas_no_pagadas_el": 7.4
				},
				"solo_ella": {
					"p": 0.029,
					"aporte_ella": 0.665,
					"horas_pagadas_ella": 37.3,
					"horas_pagadas_el": 4,
					"horas_no_pagadas_ella": 26.3,
					"horas_no_pagadas_el": 16.3
				},
				"ninguno": {
					"p": 0.033,
					"aporte_ella": 0.128,
					"horas_pagadas_ella": 0.5,
					"horas_pagadas_el": 3.4,
					"horas_no_pagadas_ella": 38.1,
					"horas_no_pagadas_el": 11.7
				}
			},
			"con_menores_12": {
				"los_dos": {
					"p": 0.499,
					"aporte_ella": 0.355,
					"horas_pagadas_ella": 34,
					"horas_pagadas_el": 48.9,
					"horas_no_pagadas_ella": 35.7,
					"horas_no_pagadas_el": 10.5
				},
				"solo_el": {
					"p": 0.464,
					"aporte_ella": 0.031,
					"horas_pagadas_ella": 0.9,
					"horas_pagadas_el": 49.6,
					"horas_no_pagadas_ella": 50.9,
					"horas_no_pagadas_el": 8.9
				},
				"solo_ella": {
					"p": 0.02,
					"aporte_ella": 0.692,
					"horas_pagadas_ella": 34.7,
					"horas_pagadas_el": 4.2,
					"horas_no_pagadas_ella": 33.6,
					"horas_no_pagadas_el": 20.6
				},
				"ninguno": {
					"p": 0.017,
					"aporte_ella": 0.077,
					"horas_pagadas_ella": 0.3,
					"horas_pagadas_el": 4.3,
					"horas_no_pagadas_ella": 50.6,
					"horas_no_pagadas_el": 14.5
				}
			}
		},
		"rural": {
			"todas": {
				"los_dos": {
					"p": 0.494,
					"aporte_ella": 0.307,
					"horas_pagadas_ella": 27.1,
					"horas_pagadas_el": 45.2,
					"horas_no_pagadas_ella": 34.2,
					"horas_no_pagadas_el": 6.9
				},
				"solo_el": {
					"p": 0.456,
					"aporte_ella": 0.057,
					"horas_pagadas_ella": 0.8,
					"horas_pagadas_el": 45.3,
					"horas_no_pagadas_ella": 46.3,
					"horas_no_pagadas_el": 6.3
				},
				"solo_ella": {
					"p": 0.025,
					"aporte_ella": 0.632,
					"horas_pagadas_ella": 30.5,
					"horas_pagadas_el": 4.2,
					"horas_no_pagadas_ella": 30.1,
					"horas_no_pagadas_el": 13.1
				},
				"ninguno": {
					"p": 0.025,
					"aporte_ella": 0.189,
					"horas_pagadas_ella": 0.7,
					"horas_pagadas_el": 4.5,
					"horas_no_pagadas_ella": 39.8,
					"horas_no_pagadas_el": 9.7
				}
			},
			"con_menores_12": {
				"los_dos": {
					"p": 0.4825,
					"aporte_ella": 0.288,
					"horas_pagadas_ella": 25.6,
					"horas_pagadas_el": 46,
					"horas_no_pagadas_ella": 39.1,
					"horas_no_pagadas_el": 8.3
				},
				"solo_el": {
					"p": 0.4845,
					"aporte_ella": 0.056,
					"horas_pagadas_ella": 0.9,
					"horas_pagadas_el": 46.1,
					"horas_no_pagadas_ella": 50.9,
					"horas_no_pagadas_el": 7.5
				},
				"solo_ella": {
					"p": 0.018,
					"aporte_ella": 0.667,
					"horas_pagadas_ella": 32.3,
					"horas_pagadas_el": 5.8,
					"horas_no_pagadas_ella": 34.8,
					"horas_no_pagadas_el": 17.6
				},
				"ninguno": {
					"p": 0.015,
					"aporte_ella": 0.224,
					"horas_pagadas_ella": 0.9,
					"horas_pagadas_el": 7,
					"horas_no_pagadas_ella": 44.7,
					"horas_no_pagadas_el": 13.3
				}
			}
		}
	},
	"arreglos_nota": "p: los_dos, solo_el, solo_ella, ninguno suman 1. aporte_ella: parte del ingreso propio de la pareja que aporta ella. Horas por semana. con_menores_12: parejas con menores de 12 años. Mapa a los arreglos del módulo: los_dos+uno_y_medio = los_dos del dato; solo_uno = solo_el + solo_ella; ninguno = ninguno.",
	"decil_con_menores": [
		{"los_dos":0.415,"solo_el":0.545,"solo_ella":0.016,"ninguno":0.024},
		{"los_dos":0.383,"solo_el":0.59,"solo_ella":0.011,"ninguno":0.016},
		{"los_dos":0.37,"solo_el":0.6,"solo_ella":0.019,"ninguno":0.012},
		{"los_dos":0.413,"solo_el":0.543,"solo_ella":0.02,"ninguno":0.024},
		{"los_dos":0.444,"solo_el":0.52,"solo_ella":0.017,"ninguno":0.018},
		{"los_dos":0.517,"solo_el":0.438,"solo_ella":0.029,"ninguno":0.016},
		{"los_dos":0.543,"solo_el":0.409,"solo_ella":0.03,"ninguno":0.018},
		{"los_dos":0.57,"solo_el":0.388,"solo_ella":0.023,"ninguno":0.019},
		{"los_dos":0.632,"solo_el":0.315,"solo_ella":0.029,"ninguno":0.023},
		{"los_dos":0.661,"solo_el":0.295,"solo_ella":0.027,"ninguno":0.018}
	],
	"decil_nota": "Parejas con menores por decil nacional. Se usa la razón fila_decil / media simple de los 10 deciles (los deciles del Min son de igual tamaño), por arreglo, y se renormaliza. La misma razón se aplica a «todas» (supuesto: el gradiente por decil es igual sin hijos).",
	"menores_6": {
		"empleo_mujer": {
			"cdmx": {"0":0.674,"1":0.515,"2+":0.609},
			"ciudad_grande": {"0":0.638,"1":0.517,"2+":0.449},
			"ciudad_chica": {"0":0.615,"1":0.49,"2+":0.404},
			"rural": {"0":0.57,"1":0.457,"2+":0.429}
		},
		"mezcla": {"0":0.35,"1":0.4,"2+":0.25},
		"piso": 0.05,
		"nota": "Solo si el hogar trae h.menores_6. La probabilidad de que ella trabaje (los_dos + solo_ella) se escala por empleo_mujer[k] / media ponderada con «mezcla». mezcla es SUPUESTO (reparto de menores de 6 entre parejas con menores de 12), pendiente de sacar de la ENIGH. En cdmx «2+» tiene pocos casos."
	},
	"papeles": {
		"los_dos": {"cuida":"trabaja_y_cuida","otro":"trabaja"},
		"uno_y_medio": {"cuida":"cuida_y_trabaja_poco","otro":"provee"},
		"solo_uno": {"cuida":"cuida","otro":"provee"},
		"ninguno": {"cuida":"cuida","otro":"sin_empleo"}
	},
	"uno_y_medio": {
		"umbral_horas": 30,
		"horas_completo": 45,
		"horas_poco": 15,
		"f_max": 0.75,
		"nota": "SUPUESTO: las horas pagadas de ella en «los dos trabajan» son una mezcla de dos grupos, jornada completa (horas_completo, cerca de las 47.6 h de él) y poca (horas_poco, menos del umbral de 30 h). f = (horas_completo − media del lugar) / (horas_completo − horas_poco), con tope f_max. No es la distribución real: pendiente medir en la ENIGH la parte de ellas con menos de 30 h. uno_y_medio y los_dos juntos conservan la media de horas y el aporte del dato."
	},
	"efectos": {
		"horas_ref_total": 55.5,
		"tiempo_por_hora": 0.0081,
		"energia_por_hora_exceso": 0.01,
		"ingreso_cuida_solo_uno": 0.04,
		"nivel_ninguno": 0.6,
		"fijos": {
			"solo_uno/cuida": {"tiempo":0.15,"energia":0.05},
			"ninguno/cuida": {"tiempo":0.15,"energia":0.05},
			"ninguno/sin_empleo": {"tiempo":0,"energia":0}
		},
		"nota": "tiempo = tiempo_por_hora × (horas_ref_total − horas totales del papel) [pagadas + no pagadas del dato del lugar]. horas_ref_total = 55.5 h (él cuando los dos trabajan, país, §2). tiempo_por_hora = 0.15 / (55.5 − 37.0): hace que quien solo cuida (37 h) tenga el +0.15 vigente de Alan, y deja a quien trabaja y cuida (≈63 h) en ≈ −0.06. energia = −energia_por_hora_exceso × horas sobre horas_ref_total; energia_por_hora_exceso es SUPUESTO sin calibrar. «fijos» conserva el supuesto de Alan (+0.15 tiempo, +0.05 energía mental) para quien cuida sin empleo; ninguno/sin_empleo en 0 porque la ocupación ya mueve su tiempo. ingreso_cuida_solo_uno = 0.04: el dato (aporte_ella de «solo_el», ENIGH 2024: 2.4 % a 5.7 % según lugar e hijos; 4 % nacional); decisión de Alan 2026-12-13 (en 0.5 era 0.4, que no sale de datos). El multiplicador se aplica al ingreso base de quien cuida: con ingresos base parecidos su aporte al ingreso de la pareja es ≈ 0.04 / 1.04 = 3.8 %. nivel_ninguno = 0.6 es SUPUESTO: ingreso (pensión o programas) de un adulto sin empleo respecto al que provee; su pareja que cuida recibe nivel × odds(aporte_ella de «ninguno»).",
		"aporte": "En los_dos y uno_y_medio, quien cuida recibe el multiplicador odds = a/(1−a) (a = aporte_ella del lugar y de «todas» o «con_menores_12»), con odds de uno_y_medio × horas_poco/horas_completo, calibrados para que el aporte medio de los dos arreglos juntos sea aporte_ella. El otro recibe 1.",
		"supuesto_alan": {
			"fecha": "2026-12-13",
			"decision": "[internal message]",
			"texto": "Quien cuida la casa tiene más tiempo libre (+0.15) y +0.05 de energía mental.",
			"advertencia_revisor": "Revisión del modelo, punto 4: la ENUT dice que quien cuida tiene más carga de trabajo no pagado."
		}
	},
	"cubre": {
		"grupos_decil": {"I-III":[1,3],"IV-VII":[4,7],"VIII-X":[8,10]},
		"por_lugar": {
			"cdmx": {
				"I-III": {"otro_adulto":0.423,"pagado":0,"nadie":0.577,"n_muestra":25},
				"IV-VII": {"otro_adulto":0.224,"pagado":0,"nadie":0.775,"n_muestra":102},
				"VIII-X": {"otro_adulto":0.157,"pagado":0.216,"nadie":0.627,"n_muestra":114}
			},
			"ciudad_grande": {
				"I-III": {"otro_adulto":0.092,"pagado":0.008,"nadie":0.9,"n_muestra":231},
				"IV-VII": {"otro_adulto":0.15,"pagado":0.03,"nadie":0.819,"n_muestra":1450},
				"VIII-X": {"otro_adulto":0.183,"pagado":0.124,"nadie":0.692,"n_muestra":2234}
			},
			"ciudad_chica": {
				"I-III": {"otro_adulto":0.118,"pagado":0.01,"nadie":0.871,"n_muestra":594},
				"IV-VII": {"otro_adulto":0.169,"pagado":0.031,"nadie":0.8,"n_muestra":1397},
				"VIII-X": {"otro_adulto":0.181,"pagado":0.141,"nadie":0.678,"n_muestra":1033}
			},
			"rural": {
				"I-III": {"otro_adulto":0.131,"pagado":0.005,"nadie":0.863,"n_muestra":1787},
				"IV-VII": {"otro_adulto":0.198,"pagado":0.021,"nadie":0.781,"n_muestra":2113},
				"VIII-X": {"otro_adulto":0.242,"pagado":0.099,"nadie":0.659,"n_muestra":1007}
			}
		},
		"gasto_mes_por_decil": [387,700,600,500,1006,968,1161,1355,1548,2419],
		"gasto_nota": "Mediana mensual de trabajo doméstico pagado por decil (pesos de 2024-08); se multiplica por factor_precios. En cdmx los deciles I-III tienen 25 casos y IV-VII 102: dato frágil.",
		"factor_precios": 1.0894,
		"colchon": 1,
		"colchon_nota": "pagado solo si h.disponible ≥ costo × colchon; si no alcanza, el hogar queda en «nadie».",
		"rel_otro_adulto": ["padre_mayor","hijo"],
		"ocupaciones_sin_empleo": ["hogar","retiro","sin_empleo"],
		"efectos_adultos": {"otro_adulto":{"tiempo":0,"energia":0},"pagado":{"tiempo":0,"energia":0},"nadie":{"tiempo":-0.03,"energia":-0.02}},
		"efectos_nota": "tiempo y energía que suma cada uno de los dos adultos. nadie es SUPUESTO sin dato; los otros dos en 0 porque las horas de los papeles ya promedian los tres casos (doble conteo menor). Si en el hogar hay un hijo adulto o un mayor sin empleo, se usa otro_adulto sin sorteo; si no, se sortea con la tabla del lugar y grupo de decil (otro_adulto incluye ayuda familiar que el hogar sintético no modela)."
	},
	"supuestos": [
		"uno_y_medio.* (mezcla de horas)",
		"menores_6.mezcla",
		"efectos.energia_por_hora_exceso",
		"efectos.nivel_ninguno",
		"cubre.efectos_adultos.nadie",
		"efectos.ingreso_cuida_solo_uno = 0.04 es el dato (aporte de «solo_el»), aplicado como multiplicador del ingreso base: el aporte real depende de los ingresos base de la pareja",
		"El decil que lee sortearArreglo es el previo a los roles (decilesPrevios); calibrar() lo recalcula después"
	]
};

const CATS = ["los_dos", "solo_el", "solo_ella", "ninguno"];
const clip = (v, a, b) => Math.max(a, Math.min(b, v));
const B = (ctx) => ctx.bloque ?? bloqueRoles06;
const semilla = (ctx) => ctx.seed ?? campana.seed;
const cache = new WeakMap();
const guardar = (b, k, f) => { let m = cache.get(b); if (!m) cache.set(b, (m = new Map())); if (!m.has(k)) m.set(k, f()); return m.get(k); };
const tabla = (b, lg, hijos) => { const t = b.arreglos[lg]; if (!t) throw new Error(`roles_06: lugar desconocido «${lg}»`); return hijos ? t.con_menores_12 : t.todas; };
const porPersona = (x, y) => (x.g.person < y.g.person ? -1 : x.g.person > y.g.person ? 1 : 0);
const parejaDe = (h) => h.miembros.filter((m) => m.rel === "adulto");

// MINS_ROLES (env) manda sobre ctx.modo, y ctx.modo sobre bloque.modo.
export function modoRoles(ctx = {}) {
	const b = B(ctx), m = process.env[b.env] || ctx.modo || b.modo;
	if (!b.modos.includes(m)) throw new Error(`roles_06: modo «${m}» no válido (${b.modos.join(" | ")})`);
	return m;
}

const refDecil = (b) => guardar(b, "refDecil", () => Object.fromEntries(CATS.map((c) => [c, b.decil_con_menores.reduce((n, f) => n + f[c], 0) / b.decil_con_menores.length])));
// Fracción de «los dos trabajan» donde ella hace menos de 30 h: mezcla de dos grupos (horas_completo y horas_poco) con la media de horas del dato.
const fraccionUnoYMedio = (b, t) => { const U = b.uno_y_medio; return clip((U.horas_completo - t.los_dos.horas_pagadas_ella) / (U.horas_completo - U.horas_poco), 0, U.f_max); };

// Probabilidad de cada arreglo para el hogar: tabla lugar × hijos, × razón decil/nacional por arreglo, renormalizada; con menores de 6 si el hogar lo trae.
export function probabilidades(h, ctx = {}) {
	const b = B(ctx), hijos = (h.menores ?? 0) > 0, t = tabla(b, h.lugar, hijos);
	let p = Object.fromEntries(CATS.map((c) => [c, t[c].p]));
	const norm = () => { const s = CATS.reduce((n, c) => n + p[c], 0); for (const c of CATS) p[c] /= s; };
	if (h.decil_pais != null) {
		const fila = b.decil_con_menores[h.decil_pais - 1], ref = refDecil(b);
		if (!fila) throw new Error(`roles_06: decil_pais fuera de 1–10 («${h.decil_pais}»)`);
		for (const c of CATS) p[c] *= fila[c] / ref[c];
		norm();
	}
	if (hijos && h.menores_6 != null) {
		const M = b.menores_6, q = M.empleo_mujer[h.lugar], k = h.menores_6 >= 2 ? "2+" : String(h.menores_6);
		const qref = Object.entries(M.mezcla).reduce((n, [kk, w]) => n + w * q[kk], 0), A = p.los_dos + p.solo_ella, A2 = clip((A * q[k]) / qref, M.piso, 1 - M.piso);
		p.los_dos *= A2 / A; p.solo_ella *= A2 / A; p.solo_el *= (1 - A2) / (1 - A); p.ninguno *= (1 - A2) / (1 - A);
		norm();
	}
	const f = fraccionUnoYMedio(b, t);
	return { los_dos: p.los_dos * (1 - f), uno_y_medio: p.los_dos * f, solo_el: p.solo_el, solo_ella: p.solo_ella, ninguno: p.ninguno };
}

// los_dos | uno_y_medio | solo_uno | ninguno. Clave vida.roles06.arreglo (ordinal 0 el arreglo, ordinal 1 la separación los_dos / uno_y_medio).
export function sortearArreglo(h, ctx = {}) {
	const b = B(ctx), S = semilla(ctx), p = probabilidades(h, ctx), ld = p.los_dos + p.uno_y_medio, su = p.solo_el + p.solo_ella;
	const u = worldDraw(S, h.id, b.claves.arreglo);
	if (u < ld) return worldDraw(S, h.id, b.claves.arreglo, "profile", 1) < p.uno_y_medio / ld ? "uno_y_medio" : "los_dos";
	return u < ld + su ? "solo_uno" : "ninguno";
}

// Reparte los papeles entre los dos adultos. «mexico»: en pareja de distinto sexo, la mujer es quien cuida (o trabaja menos); en solo_uno provee
// ella con p = solo_ella / (solo_el + solo_ella) del lugar, hijos y decil. «neutral» o mismo sexo: se sortea entre los dos sin leer el sexo.
export function repartirRoles(h, ctx = {}) {
	const b = B(ctx), S = semilla(ctx), ad = parejaDe(h);
	if (ad.length !== 2) return null;
	const arreglo = sortearArreglo(h, ctx), modo = modoRoles(ctx), u = worldDraw(S, h.id, b.claves.quien);
	const ella = ad.find((m) => m.g.sexo === "mujer"), el = ad.find((m) => m.g.sexo === "hombre");
	let cuida;
	if (modo === "mexico" && ella && el) {
		if (arreglo === "solo_uno") { const p = probabilidades(h, ctx); cuida = u < p.solo_ella / (p.solo_el + p.solo_ella) ? el : ella; }
		else cuida = ella;
	} else cuida = [...ad].sort(porPersona)[u < 0.5 ? 0 : 1];
	const P = b.papeles[arreglo], otro = ad.find((m) => m !== cuida);
	return { arreglo, modo, cuida: cuida.g.person, papeles: { [cuida.g.person]: P.cuida, [otro.g.person]: P.otro } };
}

// Aportes: odds (ingreso de quien cuida / ingreso del otro) con los que la media del aporte en «los dos trabajan» (los_dos + uno_y_medio) da aporte_ella del dato.
const calibrarAporte = (b, lg, hijos) => guardar(b, `aporte/${lg}/${hijos}`, () => {
	const t = tabla(b, lg, hijos), a = t.los_dos.aporte_ella, f = fraccionUnoYMedio(b, t), r = b.uno_y_medio.horas_poco / b.uno_y_medio.horas_completo;
	const media = (o) => (1 - f) * (o / (1 + o)) + f * ((o * r) / (1 + o * r));
	let lo = 1e-9, hi = 1e9;
	for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (media(m) < a) lo = m; else hi = m; }
	const o = Math.sqrt(lo * hi);
	return { f, odds_ld: o, odds_uyh: o * r, share_ld: o / (1 + o), share_uyh: (o * r) / (1 + o * r), odds_ninguno: t.ninguno.aporte_ella / (1 - t.ninguno.aporte_ella) };
});

// Multiplicador de ingreso y suma de tiempo y energía de un papel. ctx: { lugar, menores, razon_ingreso? }.
// razon_ingreso = ingreso base del otro / ingreso base de quien cuida: con ella el aporte del hogar sale exacto; sin ella, el aporte medio.
export function efectosRol(arreglo, papel, ctx = {}) {
	const b = B(ctx), E = b.efectos, U = b.uno_y_medio, P = b.papeles[arreglo];
	if (!P || (P.cuida !== papel && P.otro !== papel)) throw new Error(`roles_06: papel «${papel}» no existe en «${arreglo}»`);
	const hijos = (ctx.menores ?? 0) > 0, t = tabla(b, ctx.lugar, hijos), c = calibrarAporte(b, ctx.lugar, hijos), z = ctx.razon_ingreso ?? 1, L = t.los_dos;
	const F = {
		"los_dos/trabaja_y_cuida": [c.odds_ld * z, U.horas_completo, L.horas_no_pagadas_ella],
		"los_dos/trabaja": [1, L.horas_pagadas_el, L.horas_no_pagadas_el],
		"uno_y_medio/cuida_y_trabaja_poco": [c.odds_uyh * z, U.horas_poco, L.horas_no_pagadas_ella],
		"uno_y_medio/provee": [1, L.horas_pagadas_el, L.horas_no_pagadas_el],
		"solo_uno/provee": [1, t.solo_el.horas_pagadas_el, t.solo_el.horas_no_pagadas_el],
		"solo_uno/cuida": [E.ingreso_cuida_solo_uno, t.solo_el.horas_pagadas_ella, t.solo_el.horas_no_pagadas_ella],
		"ninguno/cuida": [E.nivel_ninguno * c.odds_ninguno * z, t.ninguno.horas_pagadas_ella, t.ninguno.horas_no_pagadas_ella],
		"ninguno/sin_empleo": [E.nivel_ninguno, t.ninguno.horas_pagadas_el, t.ninguno.horas_no_pagadas_el],
	};
	const [ingreso, pag, nopag] = F[`${arreglo}/${papel}`], total = pag + nopag, fijo = E.fijos[`${arreglo}/${papel}`];
	return {
		ingreso,
		tiempo: fijo ? fijo.tiempo : E.tiempo_por_hora * (E.horas_ref_total - total),
		energia: fijo ? fijo.energia : -E.energia_por_hora_exceso * Math.max(0, total - E.horas_ref_total),
		horas: { pagadas: pag, no_pagadas: nopag, total },
	};
}

// Papeles y efectos de cada adulto de la pareja del hogar. ctx.ingresoBase(mm) (opcional) activa razon_ingreso.
export function rolesHogar(h, ctx = {}) {
	const r = repartirRoles(h, ctx);
	if (!r) return null;
	const ad = parejaDe(h), miembros = {};
	for (const m of ad) {
		const otro = ad.find((x) => x !== m), razon = ctx.ingresoBase ? ctx.ingresoBase(otro) / ctx.ingresoBase(m) : undefined;
		miembros[m.g.person] = { papel: r.papeles[m.g.person], ...efectosRol(r.arreglo, r.papeles[m.g.person], { ...ctx, lugar: h.lugar, menores: h.menores ?? 0, razon_ingreso: razon }) };
	}
	return { ...r, miembros };
}

// Quién cubre el cuidado cuando los dos trabajan (solo arreglo los_dos con menores). h.disponible = MXN al mes del hogar, h.decil_pais 1–10.
// Devuelve { cubre, costo, sin_alcance, tiempo, energia (de cada adulto), disponible_despues }; no cambia h. El que llama resta el costo.
export function quienCubre(h, ctx = {}) {
	const b = B(ctx), C = b.cubre, disp = Number.isFinite(h.disponible) ? h.disponible : null;
	const arreglo = ctx.arreglo ?? h.roles06?.arreglo ?? sortearArreglo(h, ctx);
	if (arreglo !== "los_dos" || !((h.menores ?? 0) > 0)) return { arreglo, cubre: "no_aplica", costo: 0, sin_alcance: false, tiempo: 0, energia: 0, disponible_despues: disp };
	const d = h.decil_pais;
	if (!Number.isInteger(d) || d < 1 || d > 10) throw new Error("roles_06: quienCubre necesita h.decil_pais (1–10)");
	const grupo = Object.keys(C.grupos_decil).find((g) => d >= C.grupos_decil[g][0] && d <= C.grupos_decil[g][1]), tb = C.por_lugar[h.lugar]?.[grupo];
	if (!tb) throw new Error(`roles_06: sin tabla de cuidado para «${h.lugar}» / «${grupo}»`);
	const libre = h.miembros.some((m) => C.rel_otro_adulto.includes(m.rel) && C.ocupaciones_sin_empleo.includes(m.g.ocupacion));
	let cubre = "otro_adulto";
	if (!libre) {
		const s = tb.otro_adulto + tb.pagado + tb.nadie, u = worldDraw(semilla(ctx), h.id, b.claves.cubre) * s;
		cubre = u < tb.otro_adulto ? "otro_adulto" : u < tb.otro_adulto + tb.pagado ? "pagado" : "nadie";
	}
	let costo = 0, sin_alcance = false;
	if (cubre === "pagado") {
		if (disp === null) throw new Error("roles_06: quienCubre necesita h.disponible (MXN al mes del hogar)");
		costo = Math.round(C.gasto_mes_por_decil[d - 1] * C.factor_precios);
		if (disp < costo * C.colchon) { cubre = "nadie"; costo = 0; sin_alcance = true; }
	}
	const e = C.efectos_adultos[cubre];
	return { arreglo, cubre, costo, sin_alcance, tiempo: e.tiempo, energia: e.energia, disponible_despues: disp === null ? null : disp - costo };
}

// Pone h.decil_pais (1–10, tamaños iguales) con el ingreso que dé ingresoHogar(h). Para usarlo antes de sortear los roles, que cambian el ingreso.
export function decilesPrevios(hogares, ingresoHogar) {
	const o = hogares.map((h) => [h, ingresoHogar(h)]).sort((p, q) => p[1] - q[1] || (p[0].id < q[0].id ? -1 : 1));
	o.forEach(([h], i) => { h.decil_pais = Math.floor((i * 10) / o.length) + 1; });
	return hogares;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(bloqueRoles06, null, 1));