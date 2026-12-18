# Where did the launch promise change?

Compare your original promise with every note from a launch. The tool puts all notes into one prompt without ranking or filtering. A reader looks for faithful retellings, changes and possible explanations. The local checker then matches the reader's quotations to the original notes.

## Start with fictional notes

Run from the app root with Node 24.12 or later in the 24.x series. These commands use only Node and the supplied files.

```sh
node scripts/notebook.mjs example tidecard.json
node scripts/notebook.mjs prepare tidecard.json .private/tidecard
```

The example concerns an offline ferry timetable. One flyer promises live alerts without a signal. Another note says those alerts need connectivity. The deck map comment is a distraction.

1. Read `.private/tidecard/prompt.txt`. It contains the complete promise and all notes. The tool sends nothing. Remove personal information, credentials and confidential material before sharing. Use a local model if your notes must stay on your machine.
2. Paste the entire prompt into a fresh Savant or other long-context session with tools disabled. Check that the complete prompt and reply fit the model's context window. A truncated prompt invalidates the whole-file comparison. Instructions are in Spanish and request prose in the language of the promise.
3. Save only the returned JSON as UTF-8 in `.private/tidecard/response.json`. Leave the prepared files unchanged. Then run the check.

```sh
node scripts/notebook.mjs verify .private/tidecard
```

Open `summary.txt` for the evidence and suggested human test. `report.json` contains the checked fields, errors and SHA-256 hashes. An invalid answer exits with code 1 and withholds the interpretation. For another attempt, pass a separate answer file as the last argument. The tool numbers later reports and keeps the first one.

```sh
node scripts/notebook.mjs verify .private/tidecard another-response.json
```

## Use your own notes

Create a UTF-8 JSON file with this structure. Each note needs a unique, case-sensitive source ID of 1–64 ASCII characters. Start with a letter or digit. Subsequent characters may also include periods, underscores, colons or hyphens. The promise and note texts may use any language. Use a fresh output directory for each new input.

```json
{
  "promise": "The last saved ferry timetable works offline. Live alerts need a connection.",
  "notes": [
    {"id":"dock-1","text":"I opened yesterday's saved schedule in airplane mode."},
    {"id":"flyer-2","text":"Get live alerts even without a signal."}
  ]
}
```

## Interpret the check

The reader returns `verdict`, `reading`, `support`, `counter`, `alternative`, `humanTest` and `limits`. Each evidence list takes up to four objects with exactly `id` and `quote`. A quote must be a continuous, case-sensitive passage from that source with at least 12 Unicode code points after trimming, or the whole trimmed note when shorter. The checker rejects duplicate JSON keys, reused source IDs and repeated quotations across both lists. For duplicate detection it normalizes Unicode and whitespace.

| Verdict | Evidence supplied |
| --- | --- |
| `preserved` | Support only |
| `mutation` | Counterexamples only |
| `mixed` | Both kinds |
| `uncertain` | Neither kind |

An accepted answer proves only that the structure and quoted passages check out. A reader can still miss a correction or interpret a quote incorrectly. Review the original context, especially for ambiguous notes or notes supporting both sides. These labels describe examples and cannot measure prevalence or customer impact.

Run the offline tests with `node --test tests/notebook.mjs`.

## Reproduce the two recorded Nimbo readings

Run `node scripts/check-notes.mjs` for a read-only check. It rebuilds both prompts, checks their bytes against the files in `evidence/notes/`, verifies the two archived receipt hashes and compares the input and output hashes recorded by the client. It then grades the unedited responses locally. No provider access is required. Hashes establish local consistency. They cannot independently certify a provider call or its cost.

| Recorded Savant 1.4 reading | Notes | Exact structured quotes | Evidence pattern |
| --- | ---: | ---: | --- |
| `blind` | 1,815 | 8 of 8 | mixed |
| `compact` | 115 | 7 of 7 | mixed |

The promise covers local saving and when other people receive photos. The first input mixes all 1,105 public posts in the archived city audit with 710 case-file notes after withdrawn drafts are excluded. Seed 419 shuffles the collection. The reader sees new IDs and note text. The mapping to original IDs, thread links, worlds and author labels stays outside the prompt. The compact input keeps the first occurrence of each distinct text in that same order, retaining its assigned ID. There is no keyword filter.

To regenerate the two files and replay the archived answers through the standalone checker, use fresh paths from the app root.

```sh
node -e "require('node:fs').mkdirSync('.private',{recursive:true})"
node scripts/mix.mjs .private/blind-input.json
node scripts/mix.mjs .private/compact-input.json --compact
node scripts/notebook.mjs prepare .private/blind-input.json .private/blind
node scripts/notebook.mjs prepare .private/compact-input.json .private/compact
node scripts/notebook.mjs verify .private/blind evidence/notes/blind-response.txt
node scripts/notebook.mjs verify .private/compact evidence/notes/compact-response.txt
```

For new readings, paste each regenerated `prompt.txt` into a separate fresh session following the manual steps above. Save the returned JSON in the corresponding folder and run `verify` without the archived response argument. The original receipts identify OpenCode 2.5.1 with SubQ Savant 1.4. A new session may choose different evidence.

**Read these results narrowly.** All 15 structured quotations across the two responses come from the scripted case file, including several of the same passages in both runs. The prose also mentions city posts. The scores cover only the structured lists. For example, the long reading attributes 79 MXN to `n0009`, which mentions a price per album and event without giving a number. Both readings list `n0193` as a counterexample, although it describes nearby device transfer and leaves remote album delivery unresolved. Review such interpretations before changing a promise.

This is one synthetic comparison with one response per input. Deduplication removes repetition while preserving every distinct text here. The shared verdict and exact quote counts do not establish better reasoning, full coverage, a real-world frequency or a general advantage for either input size.
