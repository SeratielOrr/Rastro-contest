# Rights, licences and what cannot be published (T04)

Branch `c/t04` from `contest` at `5d9e23cf`. Written 2026-12-13. Machine-readable copy: [`rights.json`](rights.json) (schema `rastro-rights/1`), checked by `node scripts/contest/rights-check.mjs`.
Tags: **[F]** read or measured · **[I]** inferred · **[P]** proposed · **[A]** assumed. This is not legal advice; it records what each source says and a default.

**Status values** (T15 excludes by these): `keep` · `keep-attribute` · `keep-redact` · `decide-D4` (unknown rights, default = replace) · `exclude` · `release-archive`.

## 0. Decisions for Alan (one minute each)

**D4 · Sprites. Closed 15-Dec: keep under MIT.** [F] Alan Ricardo Fuentes Orrala, 15-Dec-2026: «total es mío» (the characters are his); the licence is MIT. All park characters are his work, made for Rastro and MIT: they are drawn by `generar.mjs` in this repository. The families are six neutral ones (`brote`, `nube`, `chispa`, `luna`, `teo`, `jefe`) with the same 144×148 viewBox and pose names, so the loaders did not change; `teo` keeps the owner's silhouette and palette idea, redrawn kawaii. Demo PNGs and the video still show older characters until T17 re-shoots them.

**D7 · Publish and size. Recommendation: public Tue 15-Dec 12:00 from the T15 export, with `mins/raw/` as a release archive.** [F] `contest` tracks 37,407 files, 399.5 MB; 32,761 of them (108 MB) are `mins/raw/`, and `mins-1-0` adds 42,293 tracked + 58,332 ignored raw files (≈ 400 MB). No single file exceeds 13.4 MB, so GitHub's 100 MiB per-file block does not bite, but a 400+ MB first push of ~80 k small files is slow and fragile (2 GiB push cap [F docs.github.com]). [F] A 3,000-file sample of `raw` compresses to 15.3 % with tar.gz, so the whole cache is ≈ 60 MB as one release asset [I]. Default: public repo ≤ 60 MB (code, data tables, the bundles of the contest runs, manifests); `mins/raw` and old heavy runs go to `rastro-mins-raw-<commit>.tar.gz` attached to a GitHub release with its sha256 in the README and a script that verifies the hash and unpacks it before `--sin-red`. Not public until you say so.

## 1. Assets (images, sprites, fonts, video, PDF)

| Row | Files | Origin | Licence | Proof | Redistribute | Where it appears | Status |
|---|---|---|---|---|---|---|---|
| `sprite-brote` | `Rastro-Parque-Central/recursos/sprites/brote/**` | Rastro original SVG drawn by `generar.mjs` (round body, big eyes, leaf ornament) | MIT (repo) | generator and sha256 in `inventario.json` | **yes** | app park, market and campaign views (/sprites/); `docs/contest/characters-preview.svg` | `keep` |
| `sprite-nube` | `Rastro-Parque-Central/recursos/sprites/nube/**` | Rastro original SVG drawn by `generar.mjs` (round body, big eyes, cloud ornament) | MIT (repo) | generator and sha256 in `inventario.json` | **yes** | app park, market and campaign views (/sprites/); `docs/contest/characters-preview.svg` | `keep` |
| `sprite-chispa` | `Rastro-Parque-Central/recursos/sprites/chispa/**` | Rastro original SVG drawn by `generar.mjs` (round body, big eyes, spark tuft) | MIT (repo) | generator and sha256 in `inventario.json` | **yes** | app park, market and campaign views (/sprites/); `docs/contest/characters-preview.svg` | `keep` |
| `sprite-luna` | `Rastro-Parque-Central/recursos/sprites/luna/**` | Rastro original SVG drawn by `generar.mjs` (round body, big eyes, crescent ornament) | MIT (repo) | generator and sha256 in `inventario.json` | **yes** | app park, market and campaign views (/sprites/); `docs/contest/characters-preview.svg` | `keep` |
| `sprite-teo` | `Rastro-Parque-Central/recursos/sprites/teo/**` | Rastro original SVG drawn by `generar.mjs`; keeps the owner's silhouette and palette idea (gold body, cream face, three-bump crown) redrawn kawaii. Plays 'Teo' in `rastro-app/src/server/data.ts` | MIT (repo) | generator and sha256 in `inventario.json` | **yes** | park (Teo), campaign banner, market view | `keep` |
| `sprite-jefe` | `Rastro-Parque-Central/recursos/sprites/jefe/**` | Rastro original SVG drawn by `generar.mjs` (round body, big eyes, round cap) | MIT (repo) | generator and sha256 in `inventario.json` | **yes** | app park, market and campaign views (/sprites/); `docs/contest/characters-preview.svg` | `keep` |
| `sprite-inventory` | `Rastro-Parque-Central/recursos/inventario.json` | Rastro (own manifest with sha256 per sprite, written by `generar.mjs`) | MIT (repo) | file | **yes** | repo only | `keep` |
| `sprite-generator` | `Rastro-Parque-Central/recursos/sprites/generar.mjs` | Sprite generator written for Rastro (Node, no dependencies; deterministic SVG from parameters) | MIT (repo) | file | **yes** | repo only; draws the families, `inventario.json` and the preview | `keep` |
| `font-fraunces` | `Rastro-Parque-Central/recursos/fuentes/fraunces.woff2`, `Rastro-Parque-Central/recursos/fuentes/fraunces-OFL.txt` | Fraunces, Copyright 2018 The Fraunces Project Authors | SIL Open Font License 1.1 | Rastro-Parque-Central/recursos/fuentes/fraunces-OFL.txt | **yes** | every app page (/fonts/, style.css) | `keep` |
| `font-plex` | `Rastro-Parque-Central/recursos/fuentes/plex.woff2`, `Rastro-Parque-Central/recursos/fuentes/plex-OFL.txt` | IBM Plex Mono, Copyright 2017 IBM Corp., Reserved Font Name 'Plex' | SIL Open Font License 1.1 | Rastro-Parque-Central/recursos/fuentes/plex-OFL.txt | **yes** | every app page (/fonts/, style.css) | `keep` |
| `font-source` | `Rastro-Parque-Central/recursos/fuentes/source.woff2`, `Rastro-Parque-Central/recursos/fuentes/source-OFL.txt` | Source Sans 3, Copyright 2010-2020 Adobe, Reserved Font Name 'Source' | SIL Open Font License 1.1 | Rastro-Parque-Central/recursos/fuentes/source-OFL.txt | **yes** | every app page (/fonts/, style.css) | `keep` |
| `art-backgrounds` | `rastro-app/web/art/bg1.png`, `rastro-app/web/art/bg2.png`, `rastro-app/web/art/bg3.png` | AI-generated park backgrounds made for Rastro with the built-in 'imagegen' tool; exact prompts in Rastro-Parque-Central/visual/arte.md; empty scenes, no characters, no text | Rastro (owner holds output under the image tool's terms) [I] | Rastro-Parque-Central/visual/arte.md 'Producción' and prompts; bg3 checked visually: no figures or text | **yes** | park background (style.css, map.js), campaign (campaign.css) | `keep` |
| `art-logo` | `rastro-app/web/art/rastro.svg` | Rastro logo, 362-byte hand-made SVG path | MIT (repo) | file content | **yes** | favicon and header of index.html and city.html | `keep` |
| `visual-four-scales` | `Rastro-Parque-Central/visual/*.png`, `Rastro-Parque-Central/Escalas.png` | AI backgrounds composited with Rastro's characters and UI text (arte.md) | backgrounds: Rastro (MIT) [I]; characters inside: MIT (Rastro characters, generar.mjs) | Rastro-Parque-Central/visual/arte.md line 16; Escalas.png checked visually (sprites visible) | **yes** | design package, README of Rastro-Parque-Central | `exclude` (by choice, not for rights) |
| `visual-notes` | `Rastro-Parque-Central/visual/arte.md` | Rastro | MIT (repo) | file | **yes** | repo | `keep` |
| `resumen-pdf` | `Rastro-Parque-Central/Resumen.pdf` | Project summary document made by the team (13.4 MB) | Rastro | THIRD_PARTY §4 says it contains captures with the sprites | **unknown** | not linked by the app | `exclude` |
| `demo-captures` | `demo/*.png` | Screenshots generated from the Rastro app itself | MIT (Rastro app screenshots; characters by Alan, same as D4) | checked visually: Parque.png, Movil.png show sprites in front; Informe, Laboratorio, Savant, Preparacion, Perfiles, Plan-Movil show sprites blurred behind a dialog | **yes** | contest submission | `exclude` — the 13 old PNGs were deleted (fix 7); the screenshots the README links are in `docs/contest/screens/` |
| `demo-video` | `demo/Rastro-ContextMax.mp4` | Screen recording of the old app (59 s, 8.5 MB) | Rastro | THIRD_PARTY §4 | **pending: Alan records it** | not linked | `decide-D4` |
| `city-captures` | `ciudad/capturas/*.png` | Screenshots of the isometric city (branch ciudad-mins) | Rastro | 01-ciudad and 04-mesa checked visually: code-drawn buildings and figures only, no park sprites; 02 and 03 checked in this task (see RIGHTS.md §1) | **yes** | ciudad/ docs | `keep` |
| `audit-captures` | `docs/auditoria/**/*.png` | Internal audit screenshots (126 files, 54.8 MB) | Rastro | names (bolsillo-*, campana-*, nimbo-*) are UI captures with sprites | **unknown** | internal audit docs only | `exclude` |
| `data-readme` | `datos/mexico/README.md`, `datos/mexico/fuentes.md` | Rastro | MIT (repo) | file | **yes** | repo; /data | `keep-redact` |
| `data-scripts` | `datos/mexico/scripts/**` | Rastro | MIT (repo) | file | **yes** | repo | `keep` |

Notes. [F] The app loads only: `/sprites/*` (park characters), `/fonts/*.woff2` (OFL), `/art/bg1-3.png` and `/art/rastro.svg` (`src/server/http.ts:38-49`, `web/style.css`, `web/map.js:57,704`, `web/campaign.js:89`, `web/app.js:102`, `web/market.js:97`). The city lens (`city*.js`) draws its own shapes and loads no sprite. [I] The backgrounds are AI output from a tool named only "imagegen" in `visual/arte.md`; the owner should name the provider in THIRD_PARTY §4 (no third-party characters or text were seen in `bg3.png`).

## 2. Data sources

| Row | Files | Source | Terms (read 2026-12-13) | Redistribute | Status |
|---|---|---|---|---|---|
| `data-readme` | `datos/mexico/README.md`, `datos/mexico/fuentes.md` | Rastro | MIT (repo). file | **yes** | `keep-redact` |
| `data-inegi-tables` | `datos/mexico/tablas/censo2020_*`, `datos/mexico/tablas/enigh2024_*`, `datos/mexico/tablas/endutih2024_*`, `datos/mexico/tablas/genero2024_*`, `datos/mexico/tablas/margen2024_*` | Aggregates computed by our scripts from INEGI Censo 2020 (ITER), ENIGH 2024 microdata, ENDUTIH 2024 microdata | INEGI Términos de libre uso. https://www.inegi.org.mx/contenidos/inegi/doc/terminos_info_t.pdf (read 2026-12-13) | **yes** | `keep-attribute` |
| `data-inegi-tables-1x` | `datos/mexico/tablas/denue2026_*`, `datos/mexico/tablas/enoe2026t3_*`, `datos/mexico/tablas/envipe2026_*`, `datos/mexico/tablas/sinco2019_*`, `datos/mexico/tablas/zlfn_*`, `datos/mexico/tablas/zonas_canales_*` | Aggregates added on mins-1-0 (rules 1.0/1.1): INEGI DENUE (25-nov-2026 bulk download), ENOE 3T2026, ENVIPE 2026 microdata, SINCO 2019 catalogue, ZLFN, UPM socioeconomic stratum | INEGI Términos de libre uso. https://www.inegi.org.mx/contenidos/inegi/doc/terminos_info_t.pdf (read 2026-12-13); download URLs and sha256 in each *_origen.txt | **yes** | `keep-attribute` |
| `data-ine-prep` | `datos/mexico/tablas/prep2024_*` | Aggregates from INE PREP 2024 polling-station file (no personal data) | INE Términos de libre uso (datos abiertos). https://sicee.ine.mx/ and http://siceef.ine.mx/terminos.html (read 2026-12-13) | **yes** | `keep-attribute` |
| `data-published-wealth` | `datos/mexico/tablas/riqueza_publicada.csv` | Figures copied from WID/WIR 2026, CEPAL LC/TS.2023/44, UBS (via press), Forbes (via La Jornada), DOF | mixed: WIR 2026 CC BY-NC-SA 4.0; CEPAL © UN; press citations. WIR 2026 PDF colophon 'Creative Commons Licence: World Inequality Report 2026, CC BY-NC-SA 4.0'; wid.world chart share links to CC BY-NC-SA 4.0 (read 2026-12-13) | **yes** | `keep-attribute` |
| `data-quotas` | `datos/mexico/cuotas/**`, `datos/mexico/dashboard/**`, `datos/mexico/mins/**` | Rastro, derived from the INEGI and INE tables above | MIT for our work; INEGI/INE attribution applies. datos/mexico/scripts/cuotas_mins.py, mezclas_dashboard.py, parametros_mins.py | **yes** | `keep-attribute` |
| `data-inegi-pdfs` | `datos/mexico/originales/inegi-*.pdf` | INEGI press releases and results presentation (6 PDFs) | INEGI Términos de libre uso. https://www.inegi.org.mx/contenidos/inegi/doc/terminos_info_t.pdf; URLs and sha256 in fuentes.md | **yes** | `keep-attribute` |
| `data-coneval-pdf` | `datos/mexico/originales/coneval-*.pdf` | CONEVAL, Líneas de pobreza por ingresos, oct-2024 | CONEVAL Términos de Uso Libre del sitio web. https://www.coneval.org.mx/Paginas/Pie/terminos-uso-libre.aspx §IV (read 2026-12-13) | **yes** | `keep-attribute` |
| `mins-country-pack` | `mins/datos-pais/**/*.json`, `mins/datos-pais/**/*.pdf`, `mins/datos-pais/**/*.html` | INEGI ENIGH 2022/2024, ENDUTIH 2023, ENOE 3T2026, INPC bulletins and derived JSON; DOF minimum wage page (mins-1-0) | INEGI Términos de libre uso; DOF official text (LFDA art. 14 fr. VIII, not protected). https://www.inegi.org.mx/contenidos/inegi/doc/terminos_info_t.pdf; https://www.diputados.gob.mx/LeyesBiblio/pdf/LFDA.pdf art. 14 (read 2026-12-13) | **yes** | `keep-attribute` |

Per source, exact terms and attribution:

| Source | Terms, URL, date read | What they require | We ship |
|---|---|---|---|
| **INEGI** — Censo 2020, ENIGH 2024, ENDUTIH 2024, ENOE 3T2026, ENVIPE 2026, DENUE (25-nov-2026), INPC, ENUT, CSTNRHM | *Términos de libre uso de la información del INEGI*, https://www.inegi.org.mx/contenidos/inegi/doc/terminos_info_t.pdf (EN) and https://www.inegi.org.mx/inegi/terminos.html, 2026-12-13 [F] | copy, adapt, reorder, extract, commercial use allowed; must credit *"Fuente: INEGI, <producto>"*, keep metadata, tell users of any analysis or transformation, and not suggest an official INEGI position or endorsement. | aggregates + 6 unaltered PDF releases; microdata stay outside the repo |
| **INE** — PREP 2024 | *Términos de libre uso* of INE open data, https://sicee.ine.mx/ and http://siceef.ine.mx/terminos.html, 2026-12-13 [F]. The PREP download page shows no separate licence. | copy, adapt, commercial use, derived datasets allowed; cite *"name of the dataset, INE, URL, date consulted [AAAA-MM-DD]"*; do not mislead; do not suggest an official position; third-party works inside the data are not licensed. | aggregates by place and state |
| **CONEVAL** — Líneas de pobreza oct-2024 | *Términos de Uso Libre del sitio web del CONEVAL* §IV, https://www.coneval.org.mx/Paginas/Pie/terminos-uso-libre.aspx, 2026-12-13 [F] | copy, distribute, adapt allowed; credit CONEVAL as author per its citation guide (https://www.coneval.org.mx/Normateca/Documents/Citacion-de-contenidos-de-la-web-CONEVAL.pdf); no misleading use; no suggestion of endorsement. | one unaltered PDF + derived thresholds |
| **DOF** — INPC Aug-2024, minimum wages 2026 | Ley Federal del Derecho de Autor art. 14 fr. VIII: official legislative/administrative texts are not protected, https://www.diputados.gob.mx/LeyesBiblio/pdf/LFDA.pdf [F] | none beyond accurate citation | figures + one saved HTML page |
| **WID / World Inequality Report 2026** | WIR 2026 colophon: *"Creative Commons Licence: World Inequality Report 2026, CC BY-NC-SA 4.0"*; wid.world series link to https://creativecommons.org/licenses/by-nc-sa/4.0/ ; 2026-12-13 [F] | attribution, **non-commercial**, share-alike for adaptations. **`fuentes.md` and THIRD_PARTY say "CC BY": that is wrong.** | 8 quoted figures with page and URL in `riqueza_publicada.csv`; we cite them, we do not ship the report |
| **CEPAL** (LC/TS.2023/44) | CEPAL repository terms, https://repositorio.cepal.org/info/terms-use (site blocked our fetch; text from search result) [F partial] | © United Nations; reproduction needs permission; citing figures with source is normal scholarly use [I] | a few quoted figures |
| UBS, Forbes via press (La Jornada, myfinancetools) | press articles | quotation with source | a few quoted figures, low confidence, row-by-row source |

**The three TODOs, resolved.** WID: CC BY-NC-SA 4.0, not CC BY (fix wording; MIT does not cover those rows). INE: free use with attribution and date, from INE's own open-data terms. CONEVAL: free use with attribution per its citation guide. **Still unknown:** CEPAL's page text could not be fetched (Cloudflare); the quoted figures are citations [I].

### 2.1 Attribution text (exact; T07 and T16 place it)

> **Data sources.** Fuente: INEGI, Censo de Población y Vivienda 2020; Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024; Encuesta Nacional sobre Disponibilidad y Uso de Tecnologías de la Información en los Hogares (ENDUTIH) 2024; Encuesta Nacional de Ocupación y Empleo (ENOE), 3.er trimestre 2026; Encuesta Nacional de Victimización y Percepción sobre Seguridad Pública (ENVIPE) 2026; Directorio Estadístico Nacional de Unidades Económicas (DENUE), 25-nov-2026; Índice Nacional de Precios al Consumidor (INPC). PREP 2024, INE, https://prep2024.ine.mx/publicacion/nacional/base-datos, consultado 2026-12-13. Líneas de pobreza por ingresos, octubre 2024, CONEVAL. World Inequality Report 2026, World Inequality Lab, CC BY-NC-SA 4.0. Rastro aggregated, reordered and transformed these data; the analysis is Rastro's and is not an official position of INEGI, INE or CONEVAL, nor endorsed by them.

Where it must appear: README "Data" section, the `/data` room footer, every exported report footer, `datos/mexico/README.md`. Short form for chart captions: *"Fuente: INEGI, ENIGH 2024. Elaboración de Rastro."*

## 3. Internal material (files with coordinator names, message ids, orders, personal paths)

Scan [F]: every tracked text file outside `mins/raw` for `the coordinator`, `orca`, `msg_<hex>`, user paths, emails, phones, key patterns. 22 files with strong marks, 0 keys, 1 email (`x@example.invalid` in a test), 0 phones; 0 binaries contain the local user name.

| Files | Marks | Recommendation |
|---|---|---|
| `Kit-ContextMax.md` | submission kit, placeholders, internal plan | **exclude** |
| `mins/revision-*/**` | internal review order, the coordinator | **exclude** |
| `mins/scripts/__pycache__/**` | bytecode with a personal path | **exclude** |
| `mins/BITACORA-bucle.md` | the coordinator ×15, msg_ ×10, internal orders | **keep-redact** — replace the coordinator→'the coordinator', msg_<id>→'[internal message]'; keep the log (it is evidence for the calibration claim) |
| `mins/protocolo.json`, `mins/reglas-0.5.json`, `mins/reglas-0.6.json`, `mins/REPORTE-fase-3.md`, `mins/REPORTE-fase-4.md`, `mins/REPORTE-reglas-0.5.md`, `mins/COMPARACION-0.2-0.4.md`, `mins/COMPARACION-antes-despues.md`, `mins/scripts/bucle.py`, `mins/scripts/voz/ciegas.mjs`, `mins/scripts/roles-genero.mjs`, `mins/investigacion-mexico/REPORTE-238.md`, `experimento/REPORTE.md`, `experimento/ensayo.json`, `experimento/protocolo/protocolo.md`, `datos/mexico/fuentes.md` | the coordinator and/or msg_ ids in text | **keep-redact** — same redaction; for protocolo.json, reglas-*.json, ensayo.json and protocolo.md redact ONLY in the export copy and record the sha256 change, because they are registered protocol/rule files whose hashes are cited |
| `docs/AUDITORIA-dashboards.md`, `docs/auditoria/**` | the coordinator, personal worktree paths (docs/auditoria/bolsillo.md lines 3 and 39), 54.8 MB of captures | **exclude** |
| `Rastro-Parque-Central/encargos/**`, `Rastro-Parque-Central/tareas/**`, `Rastro-Parque-Central/plan/**`, `Rastro-Parque-Central/Plan.html`, `Rastro-Parque-Central/Ciudad-Mins.html`, `Rastro-Parque-Central/Visuales.html`, `Rastro-Parque-Central/01-ENCARGO-SUBQ.txt` | agent orders, task cards, 'coordinador', 'Alan' | **exclude** — exclude; fix the links from Rastro-Parque-Central/README.md (T16) |
| `rastro-app/docs/PLAN-COMPETENCIA.md`, `rastro-app/docs/avance.md`, `rastro-app/docs/operacion.md` | internal contest calendar and progress notes | **exclude** — exclude; fix the link in rastro-app/README.md |
| `ciudad/DECISIONES-PARA-ALAN.md`, `docs/MEJORAS-PROACTIVAS.md` | decision memos addressed to the owner | **exclude** |
| `rastro-app/src/**`, `rastro-app/tests/**`, `mins/scripts/**` | code comments 'decisión de Alan', 'Supuesto de Alan' (owner's first name, not a third party) | **keep** — keep; optional wording change to 'owner decision' |
| `rastro-app/evidence/**` | 'coordinador' is a fictional character role inside the synthetic corpus | **keep** — keep; never edit model inputs or outputs |

Model inputs and outputs [F]: scanned `mins/raw` on `mins-1-0` (105,925 files, tracked + ignored), `experimento/` (3,313) and `rastro-app/evidence/` (31): **0 key patterns, 0 email addresses, 0 phone-like strings**. Names in them are synthetic Mins and fictional characters. The `cuenta_etiqueta` field holds only the labels "SubQ 2"/"SubQ 3" (no key).

## 4. Size

| Path | Files | MB | Status |
|---|---:|---:|---|
| `mins/raw/**` | 32761 | 108 | `release-archive` |
| `mins/corridas*/**` | 483 | 154.5 | `keep` — keep only the manifests and the run(s) the contest replays; move 0.3-0.6 heavy jsonl (each 8-9 MB) to the archive [P] |
| `docs/auditoria/**` | 126 | 54.8 | `exclude` |
| `Rastro-Parque-Central/Resumen.pdf` | 1 | 13.4 | `exclude` |
| `demo/**` | 1 | 8.5 | `decide-D4` (the 13 old PNGs are deleted; the video is pending: Alan records it) |
| `experimento/raw/**` | 2499 | 6.7 | `keep` |
| `rastro-app/**` | 223 | 11.8 | `keep` |
| all of `contest` | 37,407 | 399.5 | — |

What the no-network replay of the **contest runs** needs from `mins/raw` [F counted by `etapa` field on `mins-1-0`]: the gate R1 reads the `f3-0.3`, `f3-0.3-int`, `f3-0.3-s12` entries (≈ 5,940 ignored + matching tracked ones, ≈ 25 MB); the 10,000-Min runs read `10k-P3`, `10k-P4`, `10k-critica` (52,389 files, 245 MB, **ignored, never in git**); the sector reads `informe-*` (4 files, 2.9 MB). R3/R4 on `contest` will add ≈ 30,000 files per message. The tracked 108 MB on `contest` are older phases (0.2–0.9) needed only to rebuild those old reports. So: **the contest replay cannot run from git today; it needs the archive either way.**

GitHub limits [F docs.github.com]: files > 100 MiB blocked (50 MiB warning); a push ≤ 2 GiB; release assets < 2 GiB each, ≤ 1,000 per release, no total cap. Fastest safe path [P]: one `tar.gz` per rules version (≈ 40 MB for the 10k runs, ≈ 60 MB for everything [I, from the 15.3 % sample]) attached to a release, sha256 in README, `scripts/fetch-raw.mjs` (T15) checks the hash before unpacking, and `--sin-red` fails clearly if a fingerprint is missing. Target: public repo **≤ 60 MB, < 3,000 files**.

## 5. Defaults (each "unknown" or "no")

| Item | Default that keeps the demo working | Owner |
|---|---|---|
| park sprites | all made for Rastro, MIT, drawn by `generar.mjs`; the ornament set that came from elsewhere was removed on 18-Dec | done (18-Dec) |
| old family names | neutral names (`brote`, `nube`, `chispa`, `luna`, `teo`, `jefe`) in `data.ts` and `map.js:54` | done (item 240) |
| demo video | re-shoot after the swap; drop `Rastro-ContextMax.mp4` until then (the old PNGs are already deleted) | T17 |
| `visual/*.png`, `Escalas.png`, `Resumen.pdf`, `docs/auditoria/*.png` | exclude from export (not loaded by the app) | T15 |
| WID figures | keep as cited figures, label CC BY-NC-SA 4.0 | T07, T16 |
| AI backgrounds | keep; name the tool in THIRD_PARTY | T16 |
| `mins/raw` | release archive with sha256 | T15 |
| internal files | exclude or redact per §3 | T15 |

## 6. Tried and dropped

- Searching for a separate sprite licence: not needed; D4 closed it: they are Alan Ricardo Fuentes Orrala's work, MIT.
- Reading CEPAL terms directly: blocked by Cloudflare (403).
