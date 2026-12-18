# P2 · Findings, round by round (contest `47a97dc9`)

Method: `docs/contest/ux/walk.mjs` walks the seven routes in headless Chrome through the shell's own test server (`tests/shell-helpers.mjs`), screenshots each step and records visible text, controls, console errors, failed requests and timings (`<round>/walk.json`). `probe.mjs` checks the City/Report links, keyboard order and loading. `time-report.mjs` times `/api/report`. `contrast-scan.mjs` measures WCAG contrast. No model calls. Tags: **[F]** measured · **[I]** inferred · **[P]** proposed.

## Visitors walked

| Round | Visitor and goal | Folder |
|---|---|---|
| r1 | Cold visitor, laptop, English, no run chosen: "what is this and what do I click?" | `r1-cold/` |
| r2 | Founder, run `bolsillo-a`: "is the price the problem?" (Report → City segment) | `r2-run-a/`, `r5-judge/` |
| r3 | Spanish speaker who switches to ES, run `bolsillo-b` | `r3-es/` |
| r4 | Phone user, 390 × 844 | `r4-phone/` |
| r5 | Judge with two minutes: README → run → `/proof`; keyboard only on `/data` | `r5-judge/`, `probe.mjs` |

## First 10 seconds on `/start` (cold, written before reading twice)

[F] The page says "Start · This room is not built yet. Task T10 builds it (module web/views/start.js)". I see a bar with six rooms, a run selector and "Synthetic people". I cannot say what Rastro does or what to click first. Internal task ids and file paths are shown to a visitor. [P] Words for T10 (short): **"Test a message on 10,000 synthetic Mexicans before you launch it."** Three buttons: **See an example report** (Replay, no key) · **Bring your project** · **How we know** (`/data`, `/proof`).

## List

| Id | Class | Where | What happens [F] | Expected | Smallest fix | Owner | Test |
|---|---|---|---|---|---|---|---|
| **B1** | **blocker** | `/project` from the bar | "Could not open this room: (mod.mount ?? mod.default) is not a function" in en, es, phone, every run. Behind it, `/api/intake/*` and `/api/model*` answer 404 under `npm start` and under `createApp()`: `projectRoom()` (T09) is never mounted, so the intake cannot load examples or read a project. Steps 1–2 of PLAN §3 are unreachable. | The intake form inside the bar, examples load | `proposals/P2-1-project-room.patch`: `export function mount` in `project.js` + `routes/project-api.ts` ({match, handle} for T05's loader) + 5 lines in `http.ts` so POST reaches loader routes | T09 (+ T05 for http.ts) | `ux-rooms.mjs` UX-B1 |
| **B2** | **blocker at G4** | `/start`, `/proof` | Placeholders with task ids | Built rooms | T10, T12 deliver | T10, T12 | `ux-g4.mjs` UX-G1 |
| **B3** | **blocker at G4** | `/city?run=bolsillo-a` and `bolsillo-b` | City ignores the run: always its built-in case "Bolsillo · 10,000 Mins · B" with "The report's campaign does not match this local case. The reference case is shown." Choosing **ad A** in the bar still shows **B**. | The run chosen in the bar | City reads the run bundle | T11 | `ux-g4.mjs` UX-G2 |
| **B4** | **blocker at G4** | Report → segment link → City | Link `/city?run=…&segment=sector:…`; the City reads `segmento`, not `segment`, and rewrites the URL without it. The founder never sees the segment. | City filtered on that segment (PLAN §2.1 point 5) | City accepts `segment` as alias of `segmento` | T11 (or T08) | `ux-g4.mjs` UX-G2 |
| C1 | confusing | `/report` first open of a run | `/api/report/<run>` takes **6.9–8.8 s** cold (`bolsillo-a` 8,522 ms, `bolsillo-b` 8,805 ms, `bolsillo-a-1.0` 6,880 ms), then 20 ms. Meanwhile the room is **blank** (no text, no `aria-busy`). | "Loading…" | `proposals/P2-2-loading-state.patch` (shell loader: status line + `aria-busy`) | T06 | `ux-rooms.mjs` UX-C1 |
| C2 | confusing | `/report?lang=es` | English in Spanish mode: "RUN, SIZE, MODE, OVERALL ADOPTION, READING", "repeatable: pass", "price never lowers", "money lock", legend "Values are age-weighted…", "small n", "fixture proposal" | All Spanish | add strings to `report.js` `ES` | T08 | `ux-rooms.mjs` UX-C2 |
| C3 | confusing | `/report` header | "fixture proposal" badge: build jargon | "Example proposal (hand-made)" | label | T08 | `ux-rooms.mjs` UX-C3 |
| C4 | confusing | Story lens header | "Proof of Savant"; the bar says "Savant proof" | One name | `en.json` value → "Savant proof" | T06 | `ux-rooms.mjs` UX-C3 |
| C5 | confusing | Run selector, every room | "Bolsillo · ad A · 10,000 Mins · **rules 1.1 (contest)**". Contest rules are **1.1c** (`b28a03a5`); the bundles are 1.1 (`bundle.json` rules.version "1.1", sha `1418d382…`). "(contest)" now misleads a judge. | Bundles on 1.1c (pending, STATUS) or drop "(contest)" | T19 rebuild | T19 / T05 | label follows the rebuild |
| C6 | confusing | `/data` rules selector | 0.7–1.1 only; no **1.1c** | 1.1c listed and default | country index for 1.1c | T07 | `ux-g4.mjs` UX-G3 |
| C7 | confusing | Run option "Bolsillo · **m2_anuncioA** · rules 1.0" | Internal id in a label | "ad A (rules 1.0, reference)" | bundle title | T05/T19 | — |
| C8 | confusing | City vs Report vs Project | **"Neighbourhood"** = one of 10 drawn districts (City) and the Min's colonia (Report "Neighbourhood safety"). **"gap"** (Report) vs **"Objections"** (Project) for one list. | Glossary words | `GLOSSARY.md` | T08, T09, T11 | — |
| C9 | confusing | README | "The interface is in Spanish", links to `/?savant`, `/?campana`; the app is English by default with `/proof`, `/project` | README follows rooms | rewrite | T16 | — |
| C10 | confusing | `/report` with no run | Picks `bolsillo-a-1.0` (rules 1.0) silently, not the contest run `bolsillo-a` | default = contest run | `report.js` mount default | T08 | — |
| K1 | cosmetic | `/report` segment names in en | "(no trabaja por pago) (Not in paid work)": raw Spanish + English | English, raw value as tooltip | `segName` | T08 | — |
| K2 | cosmetic | `/data` | Licence "INEGI, Términos de libre uso" in en (allow-listed source text) | add "(free-use terms)" | — | T07 | — |
| K3 | cosmetic | `/data` on phone | 29,737 px tall at 390 px (11,726 on laptop) | collapsible sections; first screen = the 3 red checks | `<details>` | T07 | — |
| K4 | cosmetic | all rooms | No dark theme (`prefers-color-scheme` unused). Light contrast passes AA on every visible text node (`contrast.json`; the only hit is the off-screen skip link, scanner artefact). | — | after contest | T06 | — |

## Standing checks
- **Synthetic visible:** [F] "Synthetic people" badge on all seven routes (en, es; phone "Synthetic"); Report footer "Synthetic people. Not validated against real people." B7.4 holds for what exists.
- **Number → source in one click:** `/data` checks name their source row. Report numbers carry interval + legend but no link to `exact.json`; City counts have no source link. [P] T08: "exact.json" link in the legend.
- **Loading / empty:** no run → Report silent default (C10); run without reading → "No reading for this run." (good); unknown run → error shown (T06 test); run in progress → no runner yet (T13); loading → blank (C1).
- **Keyboard:** [F] Tab on `/data`: skip link, logo, six rooms, run, EN, ES, badge, then the room; each stop shows a 3 px solid outline.
- **Judge path:** [F] README → `npm start` → `/` (Nimbo, legacy) → `/proof` is a placeholder; README's own link goes to the legacy `/?savant`. [P] P2-3.

## Performance (dev laptop, headless Chrome, `walk.json`)

| Room | Ready | FCP | Transfer |
|---|---:|---:|---:|
| /start, /proof (placeholder) | 0.3–0.7 s | 0.7–0.9 s | 125 KB |
| /data | 0.3 s | 40 ms | 317 KB |
| /story | 0.3 s | 0.26–0.37 s | 3.0 MB |
| /city (10,000) | 5.1–6.9 s | 40–60 ms | 588 KB |
| /report cold | 7.8–10.6 s | 40 ms | 193 KB + 53 KB JSON |

## Dropped
- CPU-throttled browser profile: the cold report is 8.7 s of server work; throttling the page would not change it. Measured the server.
- `web/contrast.js` (brief): it computes arm differences, not colour contrast; wrote `contrast-scan.mjs`.
- Diagrams for density: `/start` and `/proof` not built yet; post-contest list.