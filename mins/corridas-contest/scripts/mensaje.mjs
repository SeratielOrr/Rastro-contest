// Concurso (T19) · Mensaje de cada corrida registrada: el anuncio A del protocolo; para B, el mismo anuncio con el titular B de la campaña
// (mismo autor, tipo, oferta y precio). Comprueba que el texto registrado coincide con la campaña.
import { campana } from "../../scripts/comun.mjs";
import { mensaje } from "../../scripts/estado.mjs";
export function mensajeDe(C) {
	const Mx = mensaje("m2_anuncioA");
	if (Mx.msg.texto !== campana.headlines.A) throw Error("el anuncio A no coincide con la campaña");
	// Placebo (R8): texto registrado en protocolo-contest.json, no viene de la campaña.
	const texto = C.titular === "placebo" ? C.texto : campana.headlines[C.titular];
	if (texto !== C.texto) throw Error("el texto registrado no coincide con la campaña");
	return { ...Mx, id: C.mensaje, msg: { ...Mx.msg, id: C.mensaje, origen: C.titular === "placebo" ? "Bolsillo · anuncio placebo P-1 (protocolo-contest.json)" : `Bolsillo · titular del anuncio ${C.titular} (configuration.json headlines.${C.titular})`, texto } };
}
