# Project intake: your whole project in one request

This is the first step of Rastro's new-user flow. You give Rastro your project: one paragraph, a few files, a folder or a zip. A long-context reader (Savant by default) reads all of it in **one request** and fills a proposal card. A script then checks every quote the reader used against your files.

## What you can load

- **Paste text**, or add **files**, a **folder** or a **zip** in the `/project` room.
- **Read:** Markdown, plain text, HTML (tags removed, read as text), JSON, YAML, TOML, CSV and source code.
- **Skipped, with the reason shown:** images, PDF, Word and other binary files, anything that is not valid UTF-8, files over 2 MB, and anything inside `.git/`, `node_modules/`, `dist/`, `build/` and similar folders. Nothing is skipped silently.
- **Limits:** 2,000 files, 2 MB per file, 24 MB in total, 4,000 entries per zip. Paths with `..`, a leading `/`, a drive letter or control characters are refused, both in uploads and inside zips.
- Files are kept **verbatim** under `rastro-app/runs/user/<id>/project/`. That folder has its own `.gitignore`, so nothing you load is committed.

The room shows a token estimate (about 3.6 characters per token; the receipt records the real count from the provider). If the project is larger than the reader's context, the room tells you which files or line ranges would be left out. A sampled read only runs after you tick the box, and the proposal then says "Sampled read" with the list of what was left out.

## What the reader returns

`proposal.json`, defined by `spec/v1/contratos/proposal.schema.json`:

| Part | What it holds |
|---|---|
| `card` | name, promise, price (text, amount, currency), what it asks of the person (money, time, data, risk), audience, channels, message variants A and B. Each field may carry a quote. |
| `claims` | `{id, claim, file, line, quote}`: what the project states as fact. |
| `contradictions` | `{id, a:{file,line,quote}, b:{file,line,quote}, why}`: two passages that cannot both be true. |
| `objections` | 8–12 reasons this audience would not try it, each with the quote that triggers it, plus the fixed items "Does not need it" and "None". |
| `changes` | 8–12 changes that would remove an objection, each with a quote, plus "No change would help" and "Would try it as it is". |
| `verification` | quotes checked, verified, and every dropped item with its reason. |
| `reader` | mode (live, replay, fixture, manual), model, full or sampled read, what was left out, request and response hashes, token usage. |
| `warnings` | plain-language notes: a thin project, a sampled read, possible duplicate catalogue items, dropped quotes. |

## How quotes are checked

Every quote must appear in the cited file, **starting on the cited line** (it may run on for up to four more lines). The only normalisation is whitespace: any run of spaces, tabs or line breaks counts as one space. Case, punctuation and quote marks must match exactly. A quote shorter than 8 characters is refused.

An item whose quote fails is **dropped and counted**, never repaired. The room shows "n quotes verified, m dropped". If the reader's answer does not match the schema, the proposal is left empty and marked invalid, and you can use the manual form instead. When you edit the proposal in the room and save it, every quote is checked again.

The catalogue check also flags **possible duplicates**: two items that cite the same passage, or whose labels share a stem ("Price too high" and "Prices unclear"). These are warnings, not deletions.

## Three ways to fill the proposal

1. **Live read:** needs a key for the reader (see `MODELS.md`).
2. **Replay:** the bundled examples (Bolsillo, Nimbo) carry a recorded read in `src/intake/examples/`. Replay rebuilds the same proposal with no network and no key.
3. **Manual form:** no model at all. You get an empty card and the generic catalogue items, and you fill them in yourself.

## From the command line

```sh
cd rastro-app
node scripts/intake-read.mjs --example nimbo                 # replay the recorded read
node scripts/intake-read.mjs --dir ../my-project --out /tmp/p  # manual form, or a replay if /tmp/p/recorded.json exists
node scripts/intake-read.mjs --text "One idea in a paragraph."
node scripts/intake-read.mjs --dir ../my-project --live --label "SubQ 2"   # team use: key by OpenCode label
```

`--live` is the team's call script. It reads the key into memory by account label, refuses the account "SubQ", and logs every call with its token usage in `src/intake/evidence/calls.jsonl`. There is no call cap by default; `--max-calls N` sets one. Each run writes `proposal.json`, `receipt.json` and, when live, `recorded.json` (the answer, so the read can be replayed).

## Server routes (mounted by the shell)

`src/server/routes/intake.ts` exports `projectRoom({ root })`, a handler that returns `true` when it served the request: `/project`, `/views/project.{js,css}`, `/api/intake/{load,example,examples,read,manual,save,project}` and `/api/model{,/test,/reset}`. It accepts only the local origin, like the rest of the server.

## Evidence (R10)

`src/intake/evidence/r10/` holds three live reads (Savant 1.4): the Bolsillo pack with planted seams (8 files, about 229,000 input tokens), Plausible Analytics' README and public pages (a real open-source project), and a one-paragraph idea. All three proposals are schema-valid, and 100% of the quotes shown are verified. Run `node scripts/intake-read.mjs --dir <same input> --out src/intake/evidence/r10/<name>` to rebuild any of them from `recorded.json` without network.