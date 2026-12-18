# T17 · Demo storyboard (88 s)

**Status:** draft for Alan (D8 approves the final cut). Capture needs the G4 build; every number in a caption is a placeholder filled from `CLAIMS.json` (T16).
**Rules this follows:** the post needs a demo video **or** screenshots; Most Viral is judged on how clearly the post and demo show what the project does. Every claim shown must be in the ledger. Never show a number that is not in it.

## The cut

| # | Seconds | Route | What happens on screen | Ledger ids |
|---|---|---|---|---|
| 1 | 0:00–0:08 (8 s) | `/start` | The founder's question, one line on screen over the Start room. Nothing is clicked. | `not-reality` (only in beat 6) |
| 2 | 0:08–0:26 (18 s) | `/project` | Load the bundled example, then **Replay the recorded read**. The proposal card fills in. Scroll to **Contradictions**: two quoted lines from far-apart files, each with file and line, and why they conflict. | `intake-whole-project`, `contradiction-quoted` |
| 3 | 0:26–0:43 (17 s) | `/data?run=<run>` then `/city?run=<run>` | The calibration checks: green ones and the red ones, each named. Cut to the City: it fills with {{mins-count}} people. | `mins-count`, `city-calibrated`, `checks-named` |
| 4 | 0:43–1:05 (22 s) | `/report?run=<run>` | The sector report. Click a **citation** → the cited person opens in the City. Back, then click a **chain** → the path draws on the map. | `claims-verified`, `citation-member`, `chain-path` |
| 5 | 1:05–1:20 (15 s) | `/proof` | The receipt line: one request, {{ctx-one-request}} tokens against a 32k window. The keys. The tier sentence, including what did not pass. | `ctx-one-request`, `proof-keys`, `proof-tier` |
| 6 | 1:20–1:28 (8 s) | `/start` | The honest line, then the repo link. | `not-reality` |

Total 88 s, under the 90 s target. No beat depends on a paid call: everything is Replay mode from bundled runs.

## Beat detail

### 1 · The question (8 s)
- **Route:** `/start`. **Click:** none.
- **On screen:** one line, large: "Will this land - and with whom?" (The founder's question; no product claim.)
- **Why:** the viewer needs the question before the answer.

### 2 · Intake: the whole project in one request (18 s)
- **Route:** `/project`.
- **Clicks:** the first example button in `#pj-examples` → `[data-read="replay"]` → scroll to `.pj-contra`.
- **On screen:** the proposal card (promise, price, audience) and then the Contradictions list with `<q>` quotes and file:line links. Prefer a contradiction between a landing page and the terms, if the example has one; otherwise the first.
- **Caption:** "Drop the project in. Savant reads all of it at once and fills the proposal - and shows a contradiction it found, with the file, the line and the quote."
- **Ledger:** `intake-whole-project` → A1.5/A4.1(3); `contradiction-quoted` → intake read output, quotes verified byte for byte.

### 3 · A city of 10,000 calibrated people (17 s)
- **Routes:** `/data?run=<run>` (8 s) → `/city?run=<run>` (9 s).
- **Clicks:** scroll to the first red `.cd-pair[data-state="fail"]` if one exists, else the first check; no filter changes in the City.
- **On screen:** the checks summary ("n checks · f red"), pass and fail rows in colour, each failed check by name. Then the isometric city filling the frame, "How it arrived" layer on.
- **Caption:** "{{mins-count}} synthetic people, calibrated to Mexico's official statistics. The city fills up. The checks are green - and the red ones are named."
- **Ledger:** `mins-count` → A4.1(1), B2; `city-calibrated` → A4.1(1), B2.2; `checks-named` → B2.2 ("every failed check is listed by name").

### 4 · The report, with people behind it (22 s)
- **Route:** `/report?run=<run>`.
- **Clicks:** (a) scroll through the claims; (b) click the first `.rp-claim .rp-city` → the cited Min opens in `/city?run=…&min=…`; (c) back; (d) click the first chain's Min link, then Hop + if the path is not drawn yet.
- **On screen:** claim cards with their exact number, 95 % interval and cited ids; the Min card in the City; then the chain path highlighted on the map.
- **Caption:** "The report says what to change, by sector. Click a citation and you meet the person. Click a chain and you see how the idea travelled."
- **Ledger:** `claims-verified` → A1.4/B4; `citation-member` → B4.4; `chain-path` → B4.4 (chain is a real path in `diffusion.jsonl`).

### 5 · The proof (15 s)
- **Route:** `/proof`.
- **Clicks:** scroll to the receipt line (7 s), then to the K1–K3 keys and the tier sentence (8 s).
- **On screen:** one request, {{ctx-one-request}} tokens, the 32k window row, the key panel for one item, the tier verdict box (whatever it is at G4, including "Did not pass: …").
- **Caption:** "The proof: one request, {{ctx-one-request}} tokens against a 32k window - and the keys it was scored against."
- **Ledger:** `ctx-one-request` → A1.2; `proof-keys` → B6; `proof-tier` → A1.1/B6.

### 6 · The honest close (8 s)
- **Route:** `/start` (or the last frame of the report, if Alan prefers no cut).
- **On screen:** "It is not reality. It helps you see how complex it is." + `github.com/SeratielOrr/Rastro-contest`.
- **Ledger:** `not-reality` → B7.2 (the sentence is already in the README and the Report room).

## Provisional ledger map

`CLAIMS.json` is T16's. These slugs are the ids this kit uses in `{{placeholders}}`; T16 either adopts them or maps them in a `demo` section. Nothing here is final until P3's claims check passes.

| Slug | What the caption says | Criteria row | Evidence (to confirm at G4) |
|---|---|---|---|
| `mins-count` | the run size | A4.1(1), B2 | `rastro-app/runs/<run>/bundle.json` |
| `city-calibrated` | calibrated to official statistics | A4.1(1), B2.2 | `population.json` + `/data` checks |
| `checks-named` | red checks are named | B2.2 | `/data` rows |
| `intake-whole-project` | the whole project in one request | A4.1(3) | intake read from `<run>/readings/` |
| `contradiction-quoted` | a contradiction with quote and line | B4.4 (quotes verbatim) | intake read output |
| `claims-verified` | claims verified by script | A1.4, B4 | `readings/sector-check.json` |
| `citation-member` | a citation belongs to its segment | B4.4 | `report:check` output |
| `chain-path` | a chain is a real path | B4.4 | `diffusion.jsonl` |
| `ctx-one-request` | tokens in one request | A1.2 | `receipts/sector-read.json` |
| `proof-keys` | keys fixed in advance | B6 | `evidence/lc2/proof.json` |
| `proof-tier` | the tier sentence | A1.1, B6 | `evidence/lc2/proof.json` |
| `not-reality` | the honest line | B7.2 | README §"What is not proven" |

## Explore: three candidate "most striking true moments"

Capture all three in the frame set; recommend **the contradiction** as the opening image (it is the only one that shows long context doing something a chunked reader cannot), and **the unusual person** as the third still for the README.

1. **A contradiction between two far-apart files** - `/project`, `.pj-contra`. *Recommend as the hook.*
2. **The unusual person the sample missed** - `/city?run=<run>&min=<rare Min from a rare-cell claim>`, or the `rare_case` filter. Honest only if the claim is in the ledger.
3. **The A/B map where a different headline changes who reacts** - `/report` A/B table or the City A/B highlight (T19's table; may not be in this build).

## Tier C variant (ready, not used unless the tier is C)

If LC-2 lands Tier C, beats 1–4 stay; beat 5 becomes: the Nimbo evidence (the saved story run) and the verified narrative, and the tier box is shown first, not last. The proof beat says plainly what did not pass. The closing line stays.

## Never
- Publish or upload anything (D8).
- Use the old `demo/` video or screenshots while sprite rights are unresolved (D4).
- Show a claim that is not in the ledger.
