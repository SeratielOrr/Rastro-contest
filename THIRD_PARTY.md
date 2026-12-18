# Third-party licenses, data and assets

The MIT license in [`LICENSE`](LICENSE) covers the original code and text of this repository.
It does **not** relicense anything listed below. Each item keeps its own terms.

> Every asset and data source has a row with a status in [`docs/contest/rights.json`](docs/contest/rights.json), checked by `node scripts/contest/rights-check.mjs`. The export only ships rows marked as redistributable.

## 1. Code dependencies (installed with `npm ci`, not bundled)

Direct dependencies of `rastro-app/package.json`:

| Package | Use | License |
|---|---|---|
| [ajv](https://github.com/ajv-validator/ajv) ^8.17 | JSON Schema validation (runtime) | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript) ~5.9 | type checking, build | Apache-2.0 |
| [Vitest](https://github.com/vitest-dev/vitest) ^4 | unit tests | MIT |
| [Biome](https://github.com/biomejs/biome) ^2.3 | lint | MIT OR Apache-2.0 |
| [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped) ^24 | Node type declarations | MIT |

Transitive dependencies are pinned in `rastro-app/package-lock.json`, which records each package's license.
The license mix of the installed tree was summarized at export time (see the section "Transitive licenses" below).
Node.js itself is used as a runtime under its own license ([nodejs/node LICENSE](https://github.com/nodejs/node/blob/main/LICENSE)).

Not part of the runtime: `docs/contest/usertest/projects/p2-opensource/repo/` vendors a copy of [@sindresorhus/slugify](https://github.com/sindresorhus/slugify) 4.0.1 (MIT, with its `license` file) as a user-test fixture.

### Transitive licenses (from `rastro-app/package-lock.json`, generated at export time)

| License | Packages |
|---|---:|
| MIT | 60 |
| MPL-2.0 | 12 |
| MIT OR Apache-2.0 | 11 |
| Apache-2.0 | 3 |
| BSD-3-Clause | 2 |
| ISC | 2 |

Packages whose license is not plain MIT:

- @biomejs/biome@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-android-arm64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-android-x64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-darwin-arm64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-darwin-x64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-linux-arm64-musl@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-linux-arm64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-linux-x64-musl@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-linux-x64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-win32-arm64@2.6.11 — MIT OR Apache-2.0
- @biomejs/cli-win32-x64@2.6.11 — MIT OR Apache-2.0
- detect-libc@2.1.2 — Apache-2.0
- expect-type@1.4.0 — Apache-2.0
- fast-uri@3.1.9 — BSD-3-Clause
- lightningcss-android-arm64@1.33.0 — MPL-2.0
- lightningcss-darwin-arm64@1.33.0 — MPL-2.0
- lightningcss-darwin-x64@1.33.0 — MPL-2.0
- lightningcss-freebsd-x64@1.33.0 — MPL-2.0
- lightningcss-linux-arm-gnueabihf@1.33.0 — MPL-2.0
- lightningcss-linux-arm64-gnu@1.33.0 — MPL-2.0
- lightningcss-linux-arm64-musl@1.33.0 — MPL-2.0
- lightningcss-linux-x64-gnu@1.33.0 — MPL-2.0
- lightningcss-linux-x64-musl@1.33.0 — MPL-2.0
- lightningcss-win32-arm64-msvc@1.33.0 — MPL-2.0
- lightningcss-win32-x64-msvc@1.33.0 — MPL-2.0
- lightningcss@1.33.0 — MPL-2.0
- picocolors@1.1.1 — ISC
- siginfo@2.0.0 — ISC
- source-map-js@1.3.0 — BSD-3-Clause
- typescript@5.9.3 — Apache-2.0

## 2. Fonts

Local copies with their notices are in `Rastro-Parque-Central/recursos/fuentes/`.

| Font | License |
|---|---|
| Fraunces (Copyright 2018 The Fraunces Project Authors) | SIL Open Font License 1.1 |
| Source Sans 3 | SIL Open Font License 1.1 |
| IBM Plex Mono | SIL Open Font License 1.1 |

## 3. Data sources

All data in `datos/` and `mins/datos-pais/` are **aggregated, public tables**. There are no records of people.
Anonymous microdata (ENIGH 2024, ENDUTIH 2024) and the PREP 2024 polling-station file are downloaded by script into a cache outside the repository
and are not redistributed here. Source URLs, download dates and sha256 hashes are in [`datos/mexico/fuentes.md`](datos/mexico/fuentes.md).

| Source | What we use | Terms |
|---|---|---|
| **INEGI** — Censo de Población y Vivienda 2020, ENIGH 2024, ENDUTIH 2024, INPC, press releases | aggregated tables and published figures (`datos/mexico/tablas/`, `mins/datos-pais/`), five small PDF releases in `datos/mexico/originales/` | [Términos de libre uso de la información del INEGI](https://www.inegi.org.mx/inegi/terminos.html): copy, distribute, adapt, reorder, extract and use commercially, **provided that** INEGI is credited as author ("Fuente: INEGI, …"), metadata is not altered or removed, users are told when the data were analyzed or transformed, and the result is not presented as an official INEGI position. |
| **INE** (México) — PREP 2024 | aggregated results by place | *Términos de libre uso* of INE open data (https://sicee.ine.mx/, http://siceef.ine.mx/terminos.html, read 2026-12-13): copy, adapt and commercial use allowed with attribution of the dataset name, INE, URL and date consulted. |
| **CONEVAL** — Líneas de pobreza por ingresos, Oct 2024 | one PDF in `datos/mexico/originales/` | *Términos de Uso Libre del sitio web del CONEVAL* §IV (https://www.coneval.org.mx/Paginas/Pie/terminos-uso-libre.aspx, read 2026-12-13): copy, distribute and adapt allowed, credit CONEVAL as author, no endorsement implied. |
| **DOF** (Diario Oficial de la Federación) — minimum wage, INPC publication | figures | Public official gazette. |
| **World Inequality Database / World Inequality Report 2026** (WID.world) | top-1 % income share and Pareto tail for México, published figures only | **CC BY-NC-SA 4.0** (WIR 2026 colophon and wid.world series links, read 2026-12-13), not CC BY. Attribution, non-commercial, share-alike. We quote figures with page and URL; the report itself is not redistributed. |
| CEPAL / ONU (del Castillo Negrete, LC/TS.2023/44), UBS Global Wealth Report/Databook, Forbes | a few published wealth figures with low confidence, listed row by row in `datos/mexico/tablas/riqueza_publicada.csv` | Cited as published figures, not redistributed. Confidence and source are in the CSV. |

## 3.1 Required attribution (exactly as the sources require)

> **Data sources.** Fuente: INEGI, Censo de Población y Vivienda 2020; Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024; Encuesta Nacional sobre Disponibilidad y Uso de Tecnologías de la Información en los Hogares (ENDUTIH) 2024; Encuesta Nacional de Ocupación y Empleo (ENOE), 3.er trimestre 2026; Encuesta Nacional de Victimización y Percepción sobre Seguridad Pública (ENVIPE) 2026; Directorio Estadístico Nacional de Unidades Económicas (DENUE), 25-nov-2026; Índice Nacional de Precios al Consumidor (INPC). PREP 2024, INE, https://prep2024.ine.mx/publicacion/nacional/base-datos, consultado 2026-12-13. Líneas de pobreza por ingresos, octubre 2024, CONEVAL. World Inequality Report 2026, World Inequality Lab, CC BY-NC-SA 4.0. Rastro aggregated, reordered and transformed these data; the analysis is Rastro's and is not an official position of INEGI, INE or CONEVAL, nor endorsed by them.

Short form for chart captions: *Fuente: INEGI, ENIGH 2024. Elaboración de Rastro.*

## 4. Artwork and media

| Asset | Status |
|---|---|
| `Rastro-Parque-Central/recursos/sprites/` — SVG characters and embellishments made for Rastro | MIT, covered by the repository licence: drawn for this repository by Alan Ricardo Fuentes Orrala with `generar.mjs` (manifest with sha256 in `Rastro-Parque-Central/recursos/inventario.json`). |
| `Rastro-Parque-Central/visual/`, `demo/*.png` backgrounds and scenes | AI-assisted illustrations made for Rastro. |
| `demo/Rastro-ContextMax.mp4`, `demo/*.png`, `Rastro-Parque-Central/Resumen.pdf` | Captures of Rastro's own interface and characters. |

## 5. Models and services

Rastro's runtime uses SubQ Savant (`subq-savant-1.4`) for the long-context readings and SubQ Snap (`subq-snap-1.3`) for the per-Min decisions, through the SubQ API and OpenCode.
Saved model inputs and outputs under `rastro-app/evidence/`, `experimento/` and `mins/raw/` are kept as evidence. Use of these services follows their own terms.
Names of tools and companies are used only to identify them. No endorsement is implied.
