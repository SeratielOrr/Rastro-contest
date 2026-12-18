# Reporte 236-F1b · ok con pendientes · pasos 25/70
Hice: reglas 0.3 aparte (`mins/reglas-0.3.json` = 0.2 + sexo, hogar, salud, transferencias, grupos y red), hogares, dinero en familia, enfermedad y cuidado, estratos y grupos, pruebas de hogar, caso `familias-tipo`, extensiones (carga, validación, lente y receta) y harness con `--reglas 0.2|0.3` (por defecto 0.3). Las salidas de 0.3 van en `mins/corridas-0.3/`; las de 0.2 no se tocan. Tablas en `mins/tablas-fase-1b.md`.
Cambié (solo `mins/`): nuevos `reglas-0.3.json`, `scripts/{hogares,salud-familia,fenotipo-hogar,grupos,medir-1b,manifiesto-1b,extensiones,lente,receta}.mjs`, `esquemas/extension.schema.json`, `extensiones/{deuda,jovenes-con-apoyo,barrio-con-dinero}.json`, `GUIA-EXTENSIONES.md`, `referencias/prototipo-familias.json`; compatibles: `comun.mjs` (versión por `MINS_REGLAS`), `fenotipo.mjs` (exporta `campos()`, el recálculo que el prototipo copiaba), `genotipo.mjs` (sorteos `vida.*` solo con 0.3), `sensibilidad.mjs`, `revisar-reglas.mjs`, `harness.mjs`.
Comprobé:
- `node mins/harness.mjs` (0.3) dos veces → mismos sha256 (10,000: `97951459…d2e6`), también con `--sin-red`.
- `node mins/harness.mjs --reglas 0.2 --sin-red` → los archivos de la fase 1 (genotipos, fenotipos, sensibilidad, mundo) tienen **el mismo sha256** que `congelado/fase-1`. El manifiesto cambia solo en `sha256_reglas`, porque `reglas-0.2.json` ganó en las fases 3 y 5 los bloques `decision_formula` y `rondas`, que no tocan genotipo ni fenotipo.
- Prototipo contra construido: **66 números, 66 dentro** de ±2 % o ±0.02 (`tablas-fase-1b.md` §1). Hogares 5,410; jóvenes con sus padres 726; triángulo 0.3 joven 0.671/0.286/0.853.
- Pruebas de hogar: 12, **0 al revés** (más las 42 de la fase 1 con 0.3: 0 al revés).
- Identidad: edad, rasgos, modificadores y sensibilidad al precio idénticos a `makeWorld`/`minProfile` en los tres casos (`corridas-0.3/identidad.json`).
- `revisar-reglas.mjs --extensiones <copia temporal>` → exit 1 y nombra: «sin-pruebas: decorado (sin pruebas)», «sin-prefijo: clave de sorteo sin prefijo ext.sin-prefijo.», «forma-rara: forma desconocida «exponencial»». Con las 3 de muestra: ok.
- `lente.mjs jovenes-con-apoyo --corrida bolsillo-10000` → 91 Mins; intención en Bolsillo 0.368 frente a 0.204 del resto.
- `harness.mjs --receta barrio-con-dinero` → `corridas-0.3/bolsillo-10000@barrio-con-dinero/`; las 2 pruebas pasan (mismo estrato 0.652 → 0.905; dinero 0.635 → 0.751) y la base no cambió ni un byte (hash de todos los archivos antes y después).

## Familias tipo
## 7. Familias tipo (caso `familias-tipo`)

**Estrato 1** · h-p00228 · adulto 55 (empleo), adulto 55 (empleo), hijo 23 (estudia) + 1 menor(es)

| Variante | El joven recibe | Su disponible | Su dinero | Intención Bolsillo | Intención servicio 399 |
|---|---:|---:|---:|---:|---|
| familia tal cual | 0 | 86 | 0 | 0 | 0 (no le alcanza) |
| padres con dinero (×2.5) | 73 | 159 | 0 | 0.12 | 0 (no le alcanza) |
| padres sin dinero (×0.4) | 0 | 86 | 0 | 0 | 0 (no le alcanza) |
| padres avaros (+30) | 0 | 86 | 0 | 0 | 0 (no le alcanza) |
| un padre enfermo grave sin cobertura | 0 | 86 | 0 | 0 | 0 (no le alcanza) |

**Estrato 3** · h-p00096 · adulto 56 (sin_empleo), hijo 24 (independiente), adulto 57 (empleo) + 1 menor(es)

| Variante | El joven recibe | Su disponible | Su dinero | Intención Bolsillo | Intención servicio 399 |
|---|---:|---:|---:|---:|---|
| familia tal cual | 8 | 463 | 0.308 | 0.377 | 0.488 |
| padres con dinero (×2.5) | 333 | 788 | 0.462 | 0.433 | 0.612 |
| padres sin dinero (×0.4) | 0 | 455 | 0.303 | 0.375 | 0.483 |
| padres avaros (+30) | 6 | 461 | 0.307 | 0.377 | 0.487 |
| un padre enfermo grave sin cobertura | 0 | 455 | 0.303 | 0.375 | 0.483 |

**Estrato 5** · h-p00103 · adulto 52 (empleo), hijo 19 (sin_empleo), adulto 52 (independiente) + 1 menor(es)

| Variante | El joven recibe | Su disponible | Su dinero | Intención Bolsillo | Intención servicio 399 |
|---|---:|---:|---:|---:|---|
| familia tal cual | 493 | 900 | 0.5 | 0.484 | 0.472 |
| padres con dinero (×2.5) | 493 | 900 | 0.5 | 0.484 | 0.472 |
| padres sin dinero (×0.4) | 126 | 533 | 0.349 | 0.435 | 0.331 |
| padres avaros (+30) | 493 | 900 | 0.5 | 0.484 | 0.472 |
| un padre enfermo grave sin cobertura | 340 | 747 | 0.446 | 0.44 | 0.49 |


## Pruebas de sensibilidad de hogar
## 6. Pruebas de sensibilidad de hogar

| Prueba | Casos | En sentido | Sin cambio | Al revés |
|---|---:|---:|---:|---:|
| Ingreso de los padres ×2 → sube el apoyo al joven | 526 | 341 | 185 | 0 |
| Ingreso de los padres ×0.4 → baja el apoyo al joven | 526 | 282 | 244 | 0 |
| Avaricia de los padres +30 → baja el apoyo al joven | 526 | 190 | 336 | 0 |
| Generosidad de los padres +30 → sube el apoyo al joven | 526 | 203 | 323 | 0 |
| Sin transferencias → baja la intención en Bolsillo del joven que recibe | 285 | 269 | 16 | 0 |
| Sin transferencias → baja el dinero del joven que recibe | 285 | 268 | 17 | 0 |
| Ingreso de los padres ×2 → baja el temor al riesgo del joven | 526 | 452 | 74 | 0 |
| Enfermedad grave → baja la energía del enfermo | 2000 | 1917 | 83 | 0 |
| Enfermedad grave → sube lo que le vale ahorrar esfuerzo | 2000 | 1917 | 83 | 0 |
| Enfermedad grave → baja el tiempo de los demás del hogar | 2000 | 1902 | 98 | 0 |
| Grave sin cobertura → baja su dinero | 2000 | 1991 | 9 | 0 |
| Un menor más → sube a_cargo del adulto (tope 3) | 896 | 896 | 0 | 0 |
| Homofilia 0.5 → 0.8 → 1 → sube la parte del mismo estrato | global | 31.6 → 65.2 → 100 |  | 0 |


## Decisiones de Alan aplicadas (12-dic)
- La familia comparte casa en el mapa de la ciudad, solo en 0.3: `reglas-0.3.json → hogar.vivienda.comparte_casa = true` y la columna `vivienda` (= id del hogar) en `hogares.jsonl`. La ciudad (fase 7) aún no la usa.
- Código abierto con licencia por decidir: no agregué archivo de licencia; las extensiones son datos y nunca se ejecutan (sin `eval`, `Function` ni `import` dinámico).

Falta o riesgo:
- Las extensiones de tipo **variable** se validan, pero aún no corren como mundo aparte (`--ext`) ni tienen `sensibilidad --solo`; tampoco el armado de un tipo de hogar nuevo. Lo anoté en `GUIA-EXTENSIONES.md` §11.
- Las pruebas de hogar están en `medir-1b.mjs`, no en el registro de 0.3 como pruebas ejecutables; el registro las declara con `tipo: hogar|global`.

## Fallas y mejoras
- Falla: el primer `fenotipo.mjs` con 0.3 creó un ciclo de importación con `salud-familia.mjs`; lo separé en `fenotipo-hogar.mjs`.
- Mejora: llevar las pruebas de hogar al registro como datos y correrlas desde `sensibilidad.mjs`.
- Mejora: guardar `sha256_reglas` por bloque usado, para que agregar un bloque que no toca una etapa no cambie su manifiesto.
