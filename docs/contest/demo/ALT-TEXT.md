# T17 · alt text for the still images

Each text is under 420 characters, describes what is shown (not what it means), and works
without the others. The images are produced by `scripts/demo-capture.mjs` from the G4 build
(see STORYBOARD.md); they are not committed until D4 and D8 are settled.

## 1 · Project intake (`/project`, example loaded, Replay read)
The Project room after an example project was loaded and read in Replay mode: the project text and file list on the left; on the right the proposal card (promise, price, audience) and a Contradictions section quoting two lines from different files, each with its file and line number, and one sentence on why they conflict.

## 2 · City (`/city?run=<run>`)
The City room: an isometric city of blocks and homes on a light background, one home per synthetic person in the run. A legend colours each home by how the person met the message - ad, contact, not reached. A filter row sits above the map and a profile card opens beside it for the selected Min.

## 3 · Report with a citation open (`/report?run=<run>`)
The Report room: a sector-by-sector reading as cards. One claim is open with its exact number, 95% interval and cited Min ids, each a link. Below, a table of segments with counts, adoption and confidence intervals; a segment links to the same people in the City.

## 4 · Savant proof (`/proof`)
The Savant proof room: a receipt line with the headline token count, the verdict box with the LC-2 tier, the K1-K3 tasks with five conditions side by side and their pass marks, and a key panel that opens the rows behind an item. Controls and limits follow below.

## 5 - Story, following the run (`/story?run=<run>`)
The Story lens over the Bolsillo run: the isometric small city with the message chain highlighted, a header reading "Story - 6 Mins out of 10,000", the day selector on day 1 of 6, the thread of the same message passed from Min to Min, and the card of the selected Min with its day-by-day journey.

## 6 - Full report (`/report/full?run=<run>`)
The full printable report of the Bolsillo run: a header with the run id, people, mode, rules and seed, the R-A-S-T-R-O section menu, and the Audience section with a pie of reactions, the intent bands and the main objections as bars, every number printed by script from the run tables.
