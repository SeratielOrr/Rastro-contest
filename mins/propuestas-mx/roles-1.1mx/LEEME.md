# roles-1.1mx · "as in Mexico" couple roles over rules 1.1 (T18 proposal)

**Status:** proposal, gated (passes in both samples, see `REPORTE-roles-1.1mx.md`). Not official, and it does not replace 1.1, 1.1b or 0.8.

## Switch
`reglas-1.1mx.json → roles_mx.modo` is `mx` (default for the Mexico pack, decision D1). Set `MINS_ROLES=neutral` and every output is byte-equal to rules 1.1. This is checked by `laboratorio.ps1` (`control-neutral`).

## Another country
1. Copy `datos-pais/mx-inegi-2024/calibracion-roles.json` to `datos-pais/<id>/calibracion-roles.json`.
2. Fill `roles_pareja` with your tables, keeping the same shape. You need `arreglos[lugar].{todas,con_menores_12}.{los_dos,solo_el,solo_ella,ninguno}` with `p`, `aporte_ella` and the four hours fields, plus `decil_con_menores` (10 rows), `cubre_por_lugar[lugar][I-III|IV-VII|VIII-X]`, `gasto_cuidado_mes_por_decil` (10) and `factor_precios`. The places must be the `lugares` of your `calibracion.json`.
3. Point `roles_mx.archivo` in a copy of `reglas-1.1mx.json` to your file. The assumptions in `roles_mx` (effects, one-and-a-half split, care effects) are not data; review them.
4. Run `node prueba-roles-mx.mjs`, then `laboratorio.ps1 -SoloCapa` (checks h–m against your file), then the gate before using it for decisions.

## Files
`construir.mjs` builds the pack (from `datos/mexico/tablas/genero2024_*.csv`, ENIGH 2024) and the rules · `roles-mx.mjs` is the module (port of `propuestas-mx/scripts/roles-genero.mjs`) · `aplicar.mjs` holds the patches, applied only in a lab copy · `laboratorio.ps1` does everything (`-Red` calls Snap for missing answers only) · `medir-roles.mjs`, `puerta.mjs`, `comparar-sector.mjs`, `sensibilidad-cuida.mjs` measure · `protocolo-1.1mx.json` was fixed before any call · `resultados/` holds outputs and hashes.