# Rastro · Where did the promise change?

> **DRAFT.** Not final. Items marked **TODO** are still undecided. See the list at the end.

**An offline photo album can save a picture without a connection. When Lía tells her friends, she says they can send it offline. Where did "save" turn into "send"?**

Rastro is a playable audit of a product claim. You follow a conversation in a simulated city, inspect the evidence behind an AI reading, and turn a disagreement into a question for a user interview. All bundled people, messages and field notes are fictional or synthetic. The interface is in Spanish.

[Watch the 59-second demo](demo/Rastro-ContextMax.mp4) · [Reproduction guide](rastro-app/docs/RERUN.md) · [Use your own notes](rastro-app/docs/NOTEBOOK.md) · [Guía en español](rastro-app/README.md) · [Third-party licenses](THIRD_PARTY.md)

![The moment Lía changes the promise in the six-person scripted scene](demo/Parque.png)

## What is in this repository

| Folder | What it is |
|---|---|
| `rastro-app/` | The application: deterministic simulation engine (TypeScript), local server, web interface, tests and the saved Savant readings (`evidence/`). |
| `mins/` | **Mins**: 10,000 synthetic people whose decisions the simulation needs, their rules (versions 0.2 to 0.9), calibration against public Mexican statistics, and the scripts that measure them. |
| `experimento/` | Experiment 235: how to ask a model to play many Mins (one per call, ten, one hundred, with and without SubQ Snap), with protocol, raw responses and report. |
| `datos/` | Aggregated public tables from INEGI, INE and others, and the scripts that rebuild them. No microdata. |
| `Rastro-Parque-Central/` | Design package: plan, art direction, fonts, sprites. |
| `demo/` | Screenshots and the demo video. |
| `scripts/` | `exportar-limpio.mjs`, the script that produced this clean copy from the private working repository. |

## Run it locally

Use Node 24.12 or newer in the 24.x series.

```sh
cd rastro-app
npm ci --ignore-scripts
npm start
```

Open <http://127.0.0.1:4179/>. Installation needs internet; replay and verification run locally without a model key. Keep the folders side by side as they are in this repository.

1. **Follow the claim.** Choose round 3 and **Comparar**. In the scripted A case, Teo and Lía lose a condition that Rui restores. In B the condition survives. Select a character to see their synthetic traits and history.
2. **Inspect the receipt.** Open [Prueba Savant](http://127.0.0.1:4179/?savant) and select R3. Rastro rebuilds a 10,000-person world and verifies the event against the model's citation before opening the thread.
3. **Try another intervention.** Choose **Nimbo**, edit the headlines, hold the seed fixed and toggle neighborhood links. A deterministic model applies explicit rules. This is an experiment in how messages travel. It cannot estimate human demand.
4. **Bring your own evidence.** Open [Cuaderno](http://127.0.0.1:4179/?cuaderno), add a promise and de-identified notes, export the prompt, optionally ask Savant and paste the JSON answer. The browser checks the exact quotes and source IDs. The notebook makes no external calls.
5. **Campaign study.** [Bolsillo](http://127.0.0.1:4179/?bolsillo) and [campaña](http://127.0.0.1:4179/?campana) follow 10,000 synthetic Mins from first exposure to a reaction.

## How Rastro uses SubQ Savant

Savant is used in **three different ways**. The first is the core long-context work. The other two are real but secondary, and we describe them as they are.

### 1. Reading a whole collection in one request (core)

We used `subq/subq-savant-1.4` through OpenCode 2.5.1. The repository includes **seven saved model readings** with inputs, answers, hashes and comparison conditions (`rastro-app/evidence/`). Three of them gave Savant a complete collection in a single request, with no prior relevance ranking.

| Task | Full input, one request | Smaller input or deterministic control |
|---|---|---|
| [Find the same cross-district exchange](rastro-app/evidence/city/audit-response.txt) | 1,105 public posts across A and B. Six exact citations for the only eligible pair. | BM25 plus links picked 24 posts. None of the six was present; the reader abstained correctly. A purpose-built graph filter found all six. |
| [Trace a known claim into the meeting minutes](rastro-app/evidence/known/full-response.txt) | 714 records. Both verdicts and ten exact citations. | BM25 selected 12 records with three sources. Expanding links from the named case recovered all ten within the same budget. |
| [Find conflicting versions without links](rastro-app/evidence/notes/blind-response.txt) | 1,815 notes. Eight verified quotations and a mixed verdict. | Deduplication left 115 different texts. Seven verified quotations and the same verdict. |

TypeScript regenerates the simulation and verifies every quote and source ID. **The model did not play 10,000 characters.**

**What this does and does not show.** A graph filter works well once an investigator knows the relation to query. A complete reading lets the investigator start with all the language, including exceptions and corrections. These tests demonstrate traceability on constructed cases. They do **not** establish a general advantage over retrieval, and each model condition was run once.

### 2. The Mins (synthetic people): honest status

Today the Mins **decide with a formula plus SubQ Snap**, not with Savant. The official form ("GH-P34, b = 2", `mins/DECISION-forma-oficial.md`) is a hybrid: the rules in `mins/reglas-0.9.json` produce each Min's profile and limits, and Snap (`subq-snap-1.3`) is called for the decision. Savant is not in that decision path.

Savant's role in the Mins is:

- **The voice.** Savant writes, in batches of ten, the reasons and short messages that give each Min's decision a voice; Snap checks that the message stays on topic; a blind judge reads the result (`mins/scripts/voz/`, `mins/REPORTE-fase-4.md`).
- **The proposal.** Savant reads each campaign proposal and fills in and adjusts its card (`mins/propuestas/`, `mins/REPORTE-fase-2.md`).
- **The calibration loop.** The rules were calibrated in a loop over versions 0.2 to 0.9 (logged in `mins/BITACORA-bucle.md` and the `REPORTE-*.md` files). Each version was fixed *before* running its acceptance gate (`mins/protocolo.json`). The project owner's account is that Savant carried this loop with a long context holding the rules, the public statistics and the measured gaps.

Known weaknesses are listed with every decision, for example that agreement is measured against Savant's reading and not against people (`mins/DECISION-forma-oficial.md`).

> **TODO (verify before publishing):** the saved reports for rules 0.7 and 0.8 count the model calls of their gate runs as Snap calls (about 2,976 for 0.7, with 0 Savant calls). Show from the logs which calibration steps Savant actually performed (cycles, context size per call, proposed versus kept), or reword this bullet to match the records.

### 3. Building the software

Savant also helped implement [audience accounting](rastro-app/docs/subq.json), [cascades, voices and citation checks](rastro-app/docs/subq-paralelo.json) and [live counts and comparison views](rastro-app/docs/savant-ui/receipt.json). Other coding agents built the simulation, local server, interface and independent checks.

## Reproduce and test (no network, no key)

From `rastro-app`, in bash / sh:

```sh
npm run check        # tsc + biome lint
npm run build
npm test             # vitest
npm run test:web     # node --test
npm run evidence:check
npm run campaign:check
```

The same commands in PowerShell:

```powershell
npm run check; npm run build; npm test; npm run test:web; npm run evidence:check; npm run campaign:check
```

From the repository root, the Mins checks that need no network (rules version 0.9 shown). In bash / sh:

```sh
node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=0.9 node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=0.9 node mins/scripts/medir-07.mjs
node mins/harness.mjs --sin-red --reglas 0.9
```

In PowerShell (`MINS_REGLAS=0.9 cmd` is not valid syntax here):

```powershell
node mins/scripts/revisar-reglas.mjs
$env:MINS_REGLAS = "0.9"; node mins/scripts/revisar-reglas.mjs
$env:MINS_REGLAS = "0.9"; node mins/scripts/medir-07.mjs
Remove-Item Env:MINS_REGLAS
node mins/harness.mjs --sin-red --reglas 0.9
```

The harness compares the chosen rules against the 0.2 base run. That base run is generated, not versioned: if it is missing, the harness prints `requiere-datos` and skips only the 0.2 comparison. To have it, run once (a few minutes):

```sh
node mins/harness.mjs --sin-red --reglas 0.2
```

Some saved runs these checks read are not in git: they travel in the release data archive (see below). Without it, those tests stop with `ENOENT` under `mins/corridas-*`.

The optional runner only contacts OpenCode with an explicit `--send`. Provider charges may apply. Local hashes detect changed content; they cannot certify what a remote service processed or billed.

## The data archive

The heavy data is not in git. It ships as one asset of the `data-v1` release, `rastro-mins-archive.tar.gz`: the model response cache (`mins/raw`), the runs of rules versions 0.2 to 1.0 and other large saved files. The app and the replay of the example run work without it; the full test suite and some Mins checks need it. To restore it, download the asset from the repository's Releases page, put it in `release/` and run, from the repository root:

```sh
node scripts/fetch-archive.mjs
```

It checks `release/SHA256SUMS.txt` and unpacks the archive over this tree.

## About this copy

This is a clean copy of a private working repository, made on 2026-12-13 from internal snapshot `{{SOURCE_COMMIT}}`, without history. [`scripts/exportar-limpio.mjs`](scripts/exportar-limpio.mjs) is the script that made it: it removes caches, credentials, personal paths and heavy files, and reports what it found. All simulated people, messages and notes are synthetic. Data under `datos/` are aggregated public statistics; see [`THIRD_PARTY.md`](THIRD_PARTY.md).

## TODO (draft status)

- **TODO · dashboards.** The population-by-place dashboard (control of places, roles and campaign simulation by place, branch `mexico-datos`) is **not** in this copy. Decide how it integrates with the campaign view and merge it before the final README.
- **TODO · city of 10,000 Mins.** The isometric city (branch `ciudad-mins`) is **not** in this copy either.
- **TODO · demo.** The demo video and screenshots show the earlier park and Bolsillo interface. Record a new demo that covers the final dashboards and the Mins.
- **TODO · Savant calibration numbers** (see section 2).
- **TODO · art and sprite rights** (see `THIRD_PARTY.md` section 4).
- **TODO · repository size.** About 470 MB, mostly `mins/raw/` (cached model responses) and the per-version 10,000-Min runs. Decide what to keep or move to releases.

## License

[MIT](LICENSE) © 2026 Alan Ricardo Fuentes Orrala, for the code and original text. Data, fonts and artwork keep their own terms; see [THIRD_PARTY.md](THIRD_PARTY.md).
