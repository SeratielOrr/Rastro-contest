

https://github.com/user-attachments/assets/7fc6ef4a-f230-48fb-bcb9-0991e28f4ba3

# Rastro

**Drop in your project. Watch 10,000 synthetic people react. Savant reads your whole project and every reaction in one request, and the report keeps only claims a script has checked.**

**Start here:** run the app with the commands below, open <http://127.0.0.1:4179/start>, and bring one idea or a whole folder. What comes out is the sector report in the **Report** room: exact tables, what to change, and every line backed by a claim you can open.

Rastro is a local simulator of a product launch. You give it your whole project: pitch, landing page, prices, terms, docs. It builds a population of 10,000 synthetic people calibrated to Mexico's official statistics, and each person decides with a formula plus Snap. Then Savant reads the project, every person's answer and who told whom in one request, and writes a sector-by-sector report: exact tables computed by script, plus a reading whose claims are verified one by one.

It is not reality. It helps you see how complex the networks are.

## Watch the 1-minute video

[![Rastro in one minute](docs/contest/demo/rastro-commercial-poster.jpg)](docs/contest/demo/rastro-commercial-en.mp4)

![The Report room: exact tables, verified claims, and links to the people behind each claim](docs/contest/ux/r2-run-a/06-report.png)

## Screens

From the final build on the bundled Bolsillo run; every person and message is synthetic.

| Room | Screenshot |
|---|---|
| Start | ![The Start room: the six steps of a run and the three ways to start, Replay, Quick or Full, with the bundled Bolsillo example selected](docs/contest/screens/start.png) |
| City | ![The City room: an isometric city of blocks and homes, one home per synthetic person, a legend coloured by how each person met the message, a filter row and the profile card of the selected Min](docs/contest/screens/ciudad.png) |
| Story | ![The Story lens over the Bolsillo run: the small isometric city with the message chain highlighted, the day selector, the thread of the same message passed from Min to Min and the card of the selected Min with its day-by-day journey](docs/contest/screens/historia.png) |
| Report | ![The Report room: a sector-by-sector reading as cards with exact numbers, intervals and cited Min ids as links, and a table of segments with counts, adoption and confidence intervals](docs/contest/screens/reporte.png) |
| Full report | ![The full printable report of the Bolsillo run: a header with the run id, people, mode, rules and seed, the R-A-S-T-R-O section menu and the Audience section with a pie of reactions, intent bands and the main objections as bars](docs/contest/screens/reporte-completo.png) |
| Savant proof | ![The Savant proof room: a receipt line with the headline token count, the verdict box with the LC-2 tier, the K1-K3 tasks with five conditions side by side and their pass marks, and a key panel that opens the rows behind an item](docs/contest/screens/prueba-savant.png) |
## Try it in a minute (Replay, no key)

Requires Node 24.12+ (24.x).

```sh
cd rastro-app
npm ci --ignore-scripts
npm start
```

Open <http://127.0.0.1:4179/start>, choose a bundled run and follow the six rooms: Start, Project, Country data, City, Report, Savant proof. Replay needs no key and no network. The bundled Bolsillo runs are a campaign under the contest rules, already simulated and read.

## Bring your project

1. **Drop it in.** A project can be one sentence and a price, or text, files, a folder or a zip. Rastro counts tokens and says what fits one request and what was skipped.
2. **Let Savant fill the proposal.** One intake read returns the proposal card, the claims with exact quotes, the contradictions and the objection catalogue. Edit anything.
3. **Choose your people.** Mexico and INEGI by default; pick where they live, roles mode and size.
4. **Connect your model.** Replay and Formula need no key. Quick and Full ask Snap for each Min, so they need one: keep the default (Savant reads, Snap decides) or point Rastro at any endpoint that speaks the Chat Completions API. The key stays in memory.
5. **Simulate.** In this copy only Replay and Formula run as shipped: Quick and Full need the network limit raised (`limite` in `experimento/config.json` and `mins/config.json`) and your own account. Quick mode takes minutes; Full mode runs at the measured Snap rate. Health checks run automatically and a job resumes from cache.
6. **Read the report and prove it.** Click a claim to open the person or the project line behind it; open Savant proof for the receipts and the long-context control.

## Why ten thousand voices

Rastro runs 10,000 small chatbots, the Mins. Each one looks at your project from its own perspective, so you get wider, more critical and more complete feedback than from a single reviewer.

The harness lets each one express itself and then they talk to each other, so you can see where they differ.

Snap produces each Min's decision; Savant reads and interprets all 10,000 together and gives you perspectives from many different kinds of people.

The people are calibrated to Mexico's official statistics, and you can change where they live, how many there are and the roles at home; our system adds the randomness.

It is open source: anyone can improve the Mins and add more perspectives over time.

Honestly: asking about a social context or validating a product this way is not fully real; simulators exist to get closer to reality step by step. This flow, with a model this large in context, is the proof, and the statistics are in the Savant proof room below: run the app and open /proof.

## How Rastro uses Savant

Savant does three reads in this product:

- **Intake.** The whole project in one request, verbatim, with file names and line numbers. Output: proposal card, claims with quotes, internal contradictions, objection catalogue.
- **Sector read.** The proposal, all decisions, the delivery network, the exact aggregates and the country summary in one request. Output: structured claims (levels, comparisons, gaps, changes, rare cases, chains, links, advice), never free numbers.
- **Calibration read (optional).** Country tables, rules and check results together, to show where the simulated people drift from the country.

**What goes in one request.** For the bundled Bolsillo run (rules 1.1c), the sector read carried the project, 10,000 people, who told whom and the exact aggregates: 862,586 input tokens in a single request, finish reason "stop" (`rastro-app/runs/bolsillo-a-1.1c/receipts/sector-read.json`).

**What scripts verify.** Every quote must match the project file byte for byte at the cited line; every cited person must belong to the segment it is cited for and have the gap it is cited for; every direction must agree with the exact table; every chain must be a real path in the delivery log; no claim may cite a withheld one. On that run the checker verified 36 of 36 claims, the two link claims included; nothing was withheld. Failed claims would be withheld and counted on screen, never shown.

**Generating a reading in the app.** Not available in this copy: the button needs the network limit raised and your own account, because the reading runs in a separate process that uses the account credentials, not the key you added in Connect your model. The bundled readings replay offline; using the SubQ account already configured on the machine is a separate checkbox, off by default.

**The control.** LC-2 gives the same model the same tasks under five context conditions: everything in one request (L), a random sample (S), retrieval (R), map-reduce (M), and a purpose-built filter (R+). Short conditions are capped at 32,000 tokens; each condition runs five repeats; keys are computed by script. On the held-out run, the second LC-2 run reached **Tier A**: K2 (delivery chains) and K3 (planted contradictions) passed, K1 (rare segments) did not. The first run reached Tier B and is **not valid** because a control was incomplete. Both are published: the valid run first, the earlier invalid one below it.

**What L lost.** L did not beat the overall-mean baseline on adoption error, and the purpose-built filter matched it on chains. That is the honest picture: once you know the question, a filter wins. Savant's advantage is that you do not know the question in advance and the evidence is spread across the whole context.

Snap decides each Min together with a formula. Savant reads. Other coding agents also helped build the software.

Open the Savant proof room (run the app and open /proof) or read [SAVANT-PROOF.md](rastro-app/docs/SAVANT-PROOF.md) for every number and its file.

## Why you can check it

- **Calibration is measured, not asserted.** The Country data room compares the simulated people with INEGI tables indicator by indicator, with source, date and tolerance. Three checks are just outside tolerance and are named in red: zone by income decile, insecure neighbourhood in a small city, and TikTok use among young adults in the low zone. None was moved.
- **The gate was fixed before the run.** The acceptance gate of the Mins passed in both the original and the replica sample, with its thresholds written down before the run.
- **The simulation is deterministic.** Fixed seeds; draws by hash. Two builds without network give the same content hash for every file in a run bundle, and the bundle verifies its own manifest.
- **The claims are checked by a script.** `node scripts/contest/claims-check.mjs` re-reads every evidence file behind this README, compares each stated number with its value, and fails on any number or forbidden wording that is not in the ledger `docs/contest/CLAIMS.json`.

## What is not proven

- Not validated against real people: the reactions are simulated.
- Agreement is measured against another model, not against people.
- Network closeness and ad exposure are assumptions.
- The gate was measured on one campaign, Bolsillo; a new proposal gets the automatic health checks, not the full gate.
- One world seed in the shipped runs.
- LC-2 has limits: K1 did not pass; the tier came from several tests without correction; K3 seams stand out by their words; an agent with tools was not tested.

The full list, item by item, is in [NOT-PROVEN.md](docs/contest/NOT-PROVEN.md).

## Data and licences

The population is calibrated to aggregated public statistics from INEGI and other official sources. No microdata is redistributed. INEGI is the source of the official tables used for calibration; it does not endorse Rastro. Data, fonts and artwork keep their own terms; see [rastro-app/docs/CREDITS.md](rastro-app/docs/CREDITS.md).

All people, messages and field notes in the bundled runs are synthetic. Every screen that shows a Min says so.

Language: the Mins read and answer in Spanish because they are Mexican; the interface is English. Model-facing prompts stay in Spanish; translating them would invalidate the pre-registered gate.

## Reproduce and test

A fresh clone runs these with no network, no key and no extra data.

From `rastro-app`:

```sh
npm run check
npm run city:verify
npm run campaign:check
```

From the repository root:

```sh
node scripts/contest/claims-check.mjs
node scripts/contest/claims-check.mjs --self-test
```

The rest of the suites need the `data-v1` archive: the older runs and the cached model answers, kept out of git for size. Download `rastro-mins-archive.tar.gz` from the `data-v1` release page, put it in `release/`, and restore it:

```sh
node scripts/fetch-archive.mjs
```

`release/ARCHIVE.md` has the file name and its checksum. With the archive restored, run from `rastro-app`:

```sh
npm test
npm run test:web
npm run proof:check
npm run lc2:check
```

and from the repository root:

```sh
node mins/escala/probe.mjs --n 10000
```

Without the archive, `node mins/escala/probe.mjs` stops with a message that names the missing data; `npm test`, `npm run test:web`, `npm run proof:check` and `npm run lc2:check` fail with file-not-found errors for files the archive restores (for example under `mins/corridas-1.0/`), so restore it first. Provider charges may apply only if you send a read yourself. Local hashes detect changed content; they cannot certify what a remote service processed.

## Repository map

| Folder | What it is |
|---|---|
| `rastro-app/` | The application: server, web rooms, deterministic simulation, tests, bundled runs and the saved Savant readings. |
| `rastro-app/runs/` | Run bundles: decisions, delivery log, exact aggregates, readings and receipts, with a manifest of hashes. |
| `mins/` | The Mins: rules, calibration, country pack, scale probe, and the LC-2 control with its results. |
| `datos/` | Aggregated public tables and the scripts that rebuild them. |
| `docs/contest/` | The contest README (also at the repository root), the claims ledger, the post texts, the form answers and the reports. |
| `docs/contest/demo/` | Storyboard, captions and recording notes for the demo; the screenshots linked above are in `docs/contest/screens/`. |

## Licence

MIT for the code and original text, © Alan Ricardo Fuentes Orrala. Data, fonts and artwork keep their own terms.

## About this copy

This is a clean copy of a private working repository, made from internal snapshot `95cc3bbf`, without the original history: the copy's own git history starts at its first commit. [`scripts/exportar-limpio.mjs`](scripts/exportar-limpio.mjs) is the script that made it: it removes caches, credentials, personal paths and heavy files, and reports what it found. All simulated people, messages and notes are synthetic. Data under `datos/` are aggregated public statistics; see [`THIRD_PARTY.md`](THIRD_PARTY.md).

## The data archive

The heavy data is not in git. It ships as one asset of the `data-v1` release, `rastro-mins-archive.tar.gz`: the model response cache (`mins/raw`), the runs of rules versions 0.2 to 1.0 and other large saved files. The app and the replay of the example run work without it; the full test suite and some Mins checks need it. To restore it, download the asset from the repository's Releases page, put it in `release/` and run, from the repository root:

```sh
node scripts/fetch-archive.mjs
```

It checks `release/SHA256SUMS.txt` and unpacks the archive over this tree.

## Mins checks and PowerShell

The Mins checks that need no network, in bash / sh (rules version 0.9 shown):

```sh
node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=0.9 node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=0.9 node mins/scripts/medir-07.mjs
node mins/harness.mjs --sin-red --reglas 0.9
```

In PowerShell, `MINS_REGLAS=0.9 cmd` is not valid syntax:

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
