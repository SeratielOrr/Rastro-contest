# Reporte 236-F2 · ok · pasos 16/60
Hice: describí las propuestas por lo que ofrecen y lo que piden (`esquemas/propuesta.schema.json`, 5 a mano en `propuestas/`), Savant leyó los anuncios A y B de Bolsillo y armé la tarjeta de porqué de cada Min y las palancas para los tres casos. Etapas nuevas del harness: `propuesta → lectura → palancas`. Tablas en `mins/tablas-fase-2.md`.
Cambié (solo `mins/`): `scripts/{propuesta,llamar-propuesta,lectura,palancas}.mjs`, `config.json` (bloque `fase2`), `harness.mjs`, `.gitignore`, `raw/` (2 respuestas válidas y 2 fallidas en `raw/_fallidas`), `corridas/*/<propuesta>/{lecturas.jsonl,palancas.json}`, `corridas/fase-2.json`, `referencias/prototipo-formulas.json` (copia de solo lectura). Para no pisar la fase 1 y preparar la 1b: `congelado/fase-1/` (copia de reglas, tablas y manifiestos), etiqueta git `mins-fase-1`, raíz de corridas configurable (`config.corridas`) y sorteo genérico: toda variable con `sorteo` en `reglas-0.2.json` se sortea por tramo con su clave propia, sin tocar código.
Comprobé:
- Interés medio por tramo de los 10,000 con las 5 propuestas a mano contra `prototipo-formulas.md` §2 → diferencia máxima de 0.
- Casos de Alan → 4 de 4 en el mismo sentido y con los mismos números (p. ej., intención en el servicio de 399 MXN: 0 en los pobres avaros frente a 0.517 en los holgados desprendidos).
- Savant leyó A y B (2 llamadas válidas de las 10 permitidas; 4 en total con las fallidas). Las diferencias con la tabla a mano están listadas sin juzgar en `tablas-fase-2.md` §1. Citas no nulas: 16; literales: 16, así que no hubo campos marcados.
- Palancas: las tres rebajas nunca reducen los interesados en ninguna propuesta ni caso (`fallas_palancas` vacío en `corridas/fase-2.json`).
- `node mins/harness.mjs --sin-red` → los mismos cuatro sha256 de manifiesto (10,000: `e94a1bb7…8560`). Los sha256 de genotipos, fenotipos y sensibilidad son iguales a los de `congelado/fase-1` en los tres casos.
Falta o riesgo:
- La primera llamada fue con `temperature 0` y la API respondió 400 («must be 1»). Se cambió a 1, con fecha y motivo en `config.fase2.cambios`. Por eso la lectura de Savant no es repetible: se fija guardándola en `raw/`.
- «Más claridad» no mueve el interés: en la fórmula del plan, la claridad solo entra en la atención. Esto es del diseño, no un error.
- La etapa de palancas tarda unos 140 s con los 10,000.

## Fallas y mejoras
- Falla mía: no revisé que la API de Savant exige `temperature 1` (el experimento 235 ya lo usaba) y gasté 2 llamadas.
- Mejora: Savant leyó una presión de 0.5 en A y de 0.05 en B, pero la fórmula todavía no usa la presión. La fase 5 o una versión posterior de las reglas podría usarla.
- Mejora: `palancas.mjs` recalcula las tarjetas por cada palanca. Se puede acelerar guardando el fenotipo en memoria y calculando solo la lectura.
