# Getting started

Open `/start` and follow six steps. You go from "here is my project" to "here is the sector report" without reading anything else. Every step says what it will do, how long it takes and what it costs **before** you click.

```sh
cd rastro-app
npm ci
npm start            # then open http://127.0.0.1:4179/start
```

> Everyone in Rastro is a synthetic person built from public statistics (Mexico: INEGI). This is not a forecast, and nothing here has been validated against real people. The report always shows "What is not proven".

## Three ways to start

| Door | What it does | Time | Model calls | Key |
|---|---|---|---|---|
| **See an example** (Replay) | Replays a finished run of Bolsillo, a savings app, with 10,000 people. | under a minute | 0 | not needed |
| **Try your own idea, quick** (Quick) | Your idea with 300 people. One sentence and a price are enough. | a few minutes | about 600 | needed to read and simulate |
| **Run the full city** (Full) | Your whole project with 10,000 people. | about an hour | about 20,000 | needed |

Times are defaults from the measured Snap rate (about 580 calls a minute). After your first run, Start shows the minutes measured on your computer instead.

## The six steps

<!-- Screenshots: taken by T17 into docs/img/start-<n>.png -->

1. **Drop your project.** Write one sentence and a price, or paste text, or add files, a folder or a zip (pitch, landing copy, pricing, FAQ, terms). Loading is local and free. Files Rastro cannot read (images, PDF, Word) are listed as skipped, with the reason. ![Step 1](img/start-1.png)
2. **Check what Savant understood.** The reader (Savant by default) reads the whole project in one request and fills a proposal card: name, promise, price, what it asks of the person, contradictions and the reasons people may say no. Every quote is checked against your files. No key? Fill the card by hand. ![Step 2](img/start-2.png)
3. **Choose your people.** Where they live (as the country, or your own mix), and how many (300 or 10,000). Roles at home are neutral: who cares for the home is drawn without reading sex. You see the people next to the country and how many calibration checks pass. ![Step 3](img/start-3.png)
4. **Connect your model.** Keep the defaults (Savant reads, Snap decides) or point to any compatible chat-completions endpoint. Type a key or name an environment variable. **Test connection** makes one tiny call. The key stays in the server's memory and is never written to disk. ![Step 4](img/start-4.png)
5. **Simulate.** Start the run; you can close the tab and come back. Without a key, replay the example run. ![Step 5](img/start-5.png)
6. **Read the report.** Exact numbers by script, Savant's reading with only verified claims, and "What is not proven". Change the message and run again to compare. ![Step 6](img/start-6.png)

## Coming back

Your place is saved: reload the page, or open `/start` again, and you land on the step where you stopped. Back and forward in the browser work. "Start again" begins a new run.

## When something goes wrong

| You see | What to do |
|---|---|
| **No key yet** | Add a key in step 4, or fill the card by hand and replay the example. |
| **The key was rejected** | Type the key again (all of it) and press Test connection. |
| **The project is too big** | Load only the text files. Limits: 2,000 files, 2 MB per file, 24 MB in total. |
| **The reader's context is too small** | Tick "Read it sampled" (the report says so), or choose a reader with a larger context. |
| **The run was interrupted** | Press Resume. Decisions already made are kept and not paid for twice. |

## For developers

- View: `web/views/start.js` (+ `start.css`), mounted by the shell (`docs/SHELL.md`). It embeds T09's `modelPanel`, T07's `whoPreview`, T08's report view and T13's `simulate-panel.js` when present; it copies none of them.
- State: `{ step, reached, mode, project, proposal, people, run }` per session id (`?sid=`), saved in the browser and, when the server offers `/api/start/<id>`, in `runs/user/<id>/start.json`.
- Tests: `node --test tests/start.mjs` (Chrome headless): Replay from a freshly spawned `node src/server.ts` to a rendered report in ≤ 60 s, Quick with a fixture provider (no network), reload and history, keyboard only, 390 px, rejected key, oversized project, and no Spanish in English.